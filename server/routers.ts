import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME, SUBMISSION_DEADLINE, SUBMISSION_DEADLINE_LABEL } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import {
  createSubmission,
  getSubmissionsByUser,
  getSubmissionById,
  getAllSubmissions,
  updateSubmissionStatus,
  updateSubmissionOutline,
  updateSubmissionCriteria,
  saveDraft,
  getDraftByUser,
  deleteSubmission,
  updateCourseDetails,
  createExperientialComponent,
  getComponentsBySubmission,
  deleteComponentsBySubmission,
  countComponentsBySubmission,
  upsertBudgetSupport,
  getBudgetBySubmission,
  getDeadlineConfig,
  updateDeadlineConfig,
  isSubmissionOpen,
} from "./db";
import { storagePut } from "./storage";
import { notifyOwner } from "./_core/notification";
import { getAllSubmissionsWithUsers, getSubmissionWithUser } from "./db";
import {
  createNotification,
  getNotificationsByUser,
  markNotificationRead,
  markAllNotificationsRead,
  getUnreadNotificationCount,
  upsertComponentComment,
  getCommentsBySubmission,
  deleteCommentsBySubmission,
  getAllUsers,
  updateUserRole,
  deleteUser,
} from "./db";

// ── Admin guard ───────────────────────────────────────────────────────────────

const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required." });
  }
  return next({ ctx });
});

// ── Routers ───────────────────────────────────────────────────────────────────

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ── Deadline info (public) ──────────────────────────────────────────────────
  deadline: publicProcedure.query(async () => {
    const config = await getDeadlineConfig();
    const open = isSubmissionOpen(config);
    return {
      deadline: config.deadlineDate,
      label: config.deadlineDate.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
      isPast: !open,
      isOpen: open,
      isOpenOverride: config.isOpenOverride,
    };
  }),

  // ── Deadline management (admin-only) ────────────────────────────────────────
  deadlineAdmin: router({
    update: adminProcedure
      .input(
        z.object({
          deadlineDate: z.string().optional(), // ISO date string
          isOpenOverride: z.boolean().nullable().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const fields: { deadlineDate?: Date; isOpenOverride?: boolean | null } = {};
        if (input.deadlineDate) fields.deadlineDate = new Date(input.deadlineDate);
        if (input.isOpenOverride !== undefined) fields.isOpenOverride = input.isOpenOverride;
        await updateDeadlineConfig(fields);
        const config = await getDeadlineConfig();
        const open = isSubmissionOpen(config);
        return {
          deadline: config.deadlineDate,
          label: config.deadlineDate.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
          isOpen: open,
          isOpenOverride: config.isOpenOverride,
        };
      }),
  }),

  // ── Submissions ─────────────────────────────────────────────────────────────
  submissions: router({
    // Create a new draft submission (returns id for subsequent steps)
    create: protectedProcedure
      .input(
        z.object({
          courseCode: z.string().min(1).max(32),
          courseTitle: z.string().min(1).max(256),
          department: z.string().min(1).max(128),
          semester: z.string().min(1).max(64),
          enrollmentCount: z.number().int().min(1),
        })
      )
      .mutation(async ({ ctx, input }) => {
        // Enforce submission deadline (DB-driven)
        const deadlineCfg = await getDeadlineConfig();
        if (!isSubmissionOpen(deadlineCfg)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `The submission window has closed. The deadline was ${deadlineCfg.deadlineDate.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`,
          });
        }
        const id = await createSubmission({
          userId: ctx.user.id,
          ...input,
          status: "pending",
        });
        return { id };
      }),

    // Upload course outline file — accepts base64 encoded file
    uploadOutline: protectedProcedure
      .input(
        z.object({
          submissionId: z.number().int(),
          fileName: z.string(),
          mimeType: z.string(),
          base64Data: z.string(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const submission = await getSubmissionById(input.submissionId);
        if (!submission || submission.userId !== ctx.user.id) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
        if (submission.status !== "pending" && submission.status !== "draft") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Only pending or draft submissions can be edited." });
        }
        const buffer = Buffer.from(input.base64Data, "base64");
        if (buffer.byteLength > 10 * 1024 * 1024) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "File exceeds 10 MB limit." });
        }
        const key = `outlines/${ctx.user.id}/${input.submissionId}/${Date.now()}_${input.fileName}`;
        const { url } = await storagePut(key, buffer, input.mimeType);
        await updateSubmissionOutline(input.submissionId, key, input.fileName);
        return { url, fileName: input.fileName };
      }),

    // Save experiential components (replaces existing ones for this submission)
    saveComponents: protectedProcedure
      .input(
        z.object({
          submissionId: z.number().int(),
          components: z.array(
            z.object({
              componentType: z.string().min(1),
              description: z.string().min(1),
              learningObjectives: z.string().min(1),
            })
          ),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const submission = await getSubmissionById(input.submissionId);
        if (!submission || submission.userId !== ctx.user.id) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
        if (submission.status !== "pending" && submission.status !== "draft" && submission.status !== "revision_requested") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Only pending, draft, or revision-requested submissions can be edited." });
        }
        await deleteComponentsBySubmission(input.submissionId);
        for (const c of input.components) {
          await createExperientialComponent({
            submissionId: input.submissionId,
            componentType: c.componentType,
            description: c.description,
            learningObjectives: c.learningObjectives,
            hoursInvolved: "0",
          });
        }
        return { success: true };
      }),

    // Save budget & support needs
    saveBudget: protectedProcedure
      .input(
        z.object({
          submissionId: z.number().int(),
          travelSupport: z.string().optional(),
          softwareSubscriptions: z.string().optional(),
          otherSupport: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const submission = await getSubmissionById(input.submissionId);
        if (!submission || submission.userId !== ctx.user.id) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
        if (submission.status !== "pending" && submission.status !== "draft") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Only pending or draft submissions can be edited." });
        }
        await upsertBudgetSupport({
          submissionId: input.submissionId,
          travelSupport: input.travelSupport,
          softwareSubscriptions: input.softwareSubscriptions,
          otherSupport: input.otherSupport,
        });
        return { success: true };
      }),

    // Save curriculum compliance criteria checkboxes
    saveCriteria: protectedProcedure
      .input(
        z.object({
          submissionId: z.number().int(),
          criteriaWrittenExamBelow50: z.boolean(),
          criteriaMinThreeEvalParams: z.boolean(),
          criteriaExperientialComponent: z.boolean(),
          criteriaContactHours: z.boolean(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const submission = await getSubmissionById(input.submissionId);
        if (!submission || submission.userId !== ctx.user.id) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
        if (submission.status !== "pending" && submission.status !== "draft") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Only pending or draft submissions can be edited." });
        }
        await updateSubmissionCriteria(input.submissionId, {
          criteriaWrittenExamBelow50: input.criteriaWrittenExamBelow50,
          criteriaMinThreeEvalParams: input.criteriaMinThreeEvalParams,
          criteriaExperientialComponent: input.criteriaExperientialComponent,
          criteriaContactHours: input.criteriaContactHours,
        });
        return { success: true };
      }),

    // Final submit — changes status from draft to pending and notifies committee
    finalSubmit: protectedProcedure
      .input(z.object({ submissionId: z.number().int() }))
      .mutation(async ({ ctx, input }) => {
        // Enforce submission deadline (DB-driven)
        const deadlineCfg = await getDeadlineConfig();
        if (!isSubmissionOpen(deadlineCfg)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `The submission window has closed. The deadline was ${deadlineCfg.deadlineDate.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`,
          });
        }
        const submission = await getSubmissionById(input.submissionId);
        if (!submission || submission.userId !== ctx.user.id) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
        // Enforce mandatory criteria — all four must be ticked
        if (
          !submission.criteriaWrittenExamBelow50 ||
          !submission.criteriaMinThreeEvalParams ||
          !submission.criteriaExperientialComponent ||
          !submission.criteriaContactHours
        ) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "All four curriculum compliance criteria must be confirmed before submitting.",
          });
        }
                // Move status from draft to pending
        const db = await import("./db").then((m) => m.getDb());
        if (db) {
          const { courseSubmissions: cs } = await import("../drizzle/schema");
          const { eq } = await import("drizzle-orm");
          await db.update(cs).set({ status: "pending", currentStep: 5 }).where(eq(cs.id, input.submissionId));
        }
        // Notify committee (owner)
        await notifyOwner({
          title: "New Course Submission",
          content: `${ctx.user.name ?? ctx.user.email} submitted "${submission.courseTitle}" (${submission.courseCode}) for Curriculum Innovation Committee review.`,
        });
        return { success: true };
      }),

    // Save as draft — persist current step and any updated course fields
    saveDraft: protectedProcedure
      .input(
        z.object({
          submissionId: z.number().int(),
          currentStep: z.number().int().min(1).max(5),
          courseCode: z.string().optional(),
          courseTitle: z.string().optional(),
          department: z.string().optional(),
          semester: z.string().optional(),
          enrollmentCount: z.number().int().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const submission = await getSubmissionById(input.submissionId);
        if (!submission || submission.userId !== ctx.user.id) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
        const { submissionId, currentStep, ...fields } = input;
        const filteredFields = Object.fromEntries(
          Object.entries(fields).filter(([, v]) => v !== undefined)
        ) as Parameters<typeof saveDraft>[2];
        await saveDraft(submissionId, currentStep, filteredFields);
        return { success: true };
      }),

    // Get the current user's draft submission (if any)
    getDraft: protectedProcedure.query(async ({ ctx }) => {
      const submission = await getDraftByUser(ctx.user.id);
      return { submission: submission ?? null };
    }),

    // Update course details for a pending submission
    updateDetails: protectedProcedure
      .input(
        z.object({
          submissionId: z.number().int(),
          courseCode: z.string().min(1).max(32),
          courseTitle: z.string().min(1).max(256),
          department: z.string().min(1).max(128),
          semester: z.string().min(1).max(64),
          enrollmentCount: z.number().int().min(1),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const submission = await getSubmissionById(input.submissionId);
        if (!submission || submission.userId !== ctx.user.id) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Submission not found or access denied." });
        }
        if (submission.status !== "pending") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Only pending submissions can be edited.",
          });
        }
        const { submissionId, ...fields } = input;
        await updateCourseDetails(submissionId, fields);
        return { success: true };
      }),

    // Withdraw a pending submission — only the owner can withdraw, only while status is pending
    withdraw: protectedProcedure
      .input(z.object({ submissionId: z.number().int() }))
      .mutation(async ({ ctx, input }) => {
        const submission = await getSubmissionById(input.submissionId);
        if (!submission || submission.userId !== ctx.user.id) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Submission not found or access denied." });
        }
        if (submission.status !== "pending" && submission.status !== "draft") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Only submissions in Pending or Draft status can be withdrawn. Once the committee begins review, the submission is locked.",
          });
        }
        await deleteSubmission(input.submissionId);
        return { success: true };
      }),

    // Get all submissions for the current faculty user
    mySubmissions: protectedProcedure.query(async ({ ctx }) => {
      const submissions = await getSubmissionsByUser(ctx.user.id);
      return Promise.all(
        submissions.map(async (s) => ({
          ...s,
          componentCount: await countComponentsBySubmission(s.id),
        }))
      );
    }),

    // Get full detail for a single submission (faculty can only see their own)
    detail: protectedProcedure
      .input(z.object({ id: z.number().int() }))
      .query(async ({ ctx, input }) => {
        const submission = await getSubmissionById(input.id);
        if (!submission) throw new TRPCError({ code: "NOT_FOUND" });
        if (submission.userId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
        const components = await getComponentsBySubmission(input.id);
        const budget = await getBudgetBySubmission(input.id);
        const comments = await getCommentsBySubmission(input.id);
        return { submission, components, budget, comments };
      }),

    // Re-submit after revision — resets status from revision_requested back to pending
    resubmit: protectedProcedure
      .input(z.object({ submissionId: z.number().int() }))
      .mutation(async ({ ctx, input }) => {
        const submission = await getSubmissionById(input.submissionId);
        if (!submission) throw new TRPCError({ code: "NOT_FOUND" });
        if (submission.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        if (submission.status !== "revision_requested") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Only submissions with status 'Revision Requested' can be re-submitted." });
        }
        await updateSubmissionStatus(input.submissionId, "pending");
        // Notify owner
        await notifyOwner({
          title: `Re-submission — ${submission.courseCode}: ${submission.courseTitle}`,
          content: `Faculty has re-submitted "${submission.courseCode}: ${submission.courseTitle}" after addressing the requested revisions.`,
        }).catch(() => {});
        return { success: true };
      }),
  }),

  // ── Admin ────────────────────────────────────────────────────────────────────
  admin: router({
    allSubmissions: adminProcedure.query(async () => {
      return getAllSubmissions();
    }),

    submissionDetail: adminProcedure
      .input(z.object({ id: z.number().int() }))
      .query(async ({ input }) => {
        const submission = await getSubmissionById(input.id);
        if (!submission) throw new TRPCError({ code: "NOT_FOUND" });
        const components = await getComponentsBySubmission(input.id);
        const budget = await getBudgetBySubmission(input.id);
        const comments = await getCommentsBySubmission(input.id);
        return { submission, components, budget, comments };
      }),

    /** Save (upsert) a reviewer comment on a single component */
    saveComponentComment: adminProcedure
      .input(
        z.object({
          submissionId: z.number().int(),
          componentId: z.number().int(),
          comment: z.string(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await upsertComponentComment({
          submissionId: input.submissionId,
          componentId: input.componentId,
          reviewerId: ctx.user.id,
          comment: input.comment,
        });
        return { success: true };
      }),

    /** Get all component comments for a submission (for admin detail view refresh) */
    componentComments: adminProcedure
      .input(z.object({ submissionId: z.number().int() }))
      .query(async ({ input }) => {
        return getCommentsBySubmission(input.submissionId);
      }),
    updateStatus: adminProcedure
      .input(
        z.object({
          id: z.number().int(),
          status: z.enum(["pending", "under_review", "approved", "rejected", "revision_requested"]),
          adminNotes: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        await updateSubmissionStatus(input.id, input.status, input.adminNotes);
        // Notify the portal owner about the status change
        const sub = await getSubmissionWithUser(input.id);
        if (sub) {
          const statusLabel: Record<string, string> = {
            pending: "Pending",
            under_review: "Under Review",
            approved: "Approved",
            rejected: "Rejected",
            revision_requested: "Revision Requested",
          };
          const notified = await notifyOwner({
            title: `Submission Status Updated — ${sub.courseCode}: ${sub.courseTitle}`,
            content: [
              `Faculty: ${sub.facultyName ?? "Unknown"} (${sub.facultyEmail ?? "no email"})`,
              `Course: ${sub.courseCode} — ${sub.courseTitle}`,
              `New Status: ${statusLabel[input.status] ?? input.status}`,
              input.adminNotes ? `Committee Notes: ${input.adminNotes}` : "",
            ]
              .filter(Boolean)
              .join("\n"),
          }).catch(() => false);
          // Send in-portal notification to faculty for approved/rejected/revision_requested
          if ((input.status === "approved" || input.status === "rejected" || input.status === "revision_requested") && sub.userId) {
            const statusEmoji = input.status === "approved" ? "✅" : input.status === "revision_requested" ? "🔄" : "❌";
            const notifTitle = input.status === "revision_requested"
              ? `${statusEmoji} Revision requested for your submission`
              : `${statusEmoji} Your submission has been ${statusLabel[input.status]}`;
            const notifMessage = [
              input.status === "revision_requested"
                ? `The Curriculum Innovation Committee has requested revisions to your course proposal "${sub.courseCode}: ${sub.courseTitle}". Please review the committee's comments on each component and re-submit.`
                : `Your course proposal "${sub.courseCode}: ${sub.courseTitle}" has been ${statusLabel[input.status].toLowerCase()} by the Curriculum Innovation Committee.`,
              input.adminNotes ? `Committee Notes: ${input.adminNotes}` : "",
            ]
              .filter(Boolean)
              .join(" ");
            await createNotification({
              userId: sub.userId,
              title: notifTitle,
              message: notifMessage,
              submissionId: input.id,
            }).catch(() => {});
          }
          return { success: true, notified };
        }
        return { success: true, notified: false };
      }),
    exportCsv: adminProcedure.query(async () => {
      const rows = await getAllSubmissionsWithUsers();
      const headers = [
        "ID", "Course Code", "Course Title", "Department", "Semester",
        "Enrollment", "Status", "Faculty Name", "Faculty Email",
        "Criteria: Written Exam <50%", "Criteria: ≥3 Eval Params",
        "Criteria: Experiential Component", "Criteria: Contact Hours",
        "Admin Notes", "Submitted At",
      ];
      const escape = (v: unknown) => {
        const s = v == null ? "" : String(v);
        return s.includes(",") || s.includes('"') || s.includes("\n")
          ? `"${s.replace(/"/g, '""')}"`
          : s;
      };
      const lines = [
        headers.join(","),
        ...rows.map((r) =>
          [
            r.id, r.courseCode, r.courseTitle, r.department, r.semester,
            r.enrollmentCount, r.status, r.facultyName, r.facultyEmail,
            r.criteriaWrittenExamBelow50 ? "Yes" : "No",
            r.criteriaMinThreeEvalParams ? "Yes" : "No",
            r.criteriaExperientialComponent ? "Yes" : "No",
            r.criteriaContactHours ? "Yes" : "No",
            r.adminNotes,
            new Date(r.submittedAt).toISOString(),
          ]
            .map(escape)
            .join(",")
        ),
      ];
      return { csv: lines.join("\n"), count: rows.length };
    }),

    /** List all registered users (admin only) */
    listUsers: adminProcedure.query(async () => {
      return getAllUsers();
    }),

    /** Promote or demote a user's role (admin only; cannot demote yourself) */
    updateUserRole: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          role: z.enum(["admin", "user"]),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (input.userId === ctx.user.id) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "You cannot change your own role.",
          });
        }
        const affected = await updateUserRole(input.userId, input.role);
        if (affected === 0) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "User not found or database is unavailable.",
          });
        }
        return { success: true };
      }),

    /** Permanently delete a user and all their data (admin only; cannot delete yourself) */
    deleteUser: adminProcedure
      .input(z.object({ userId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        if (input.userId === ctx.user.id) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "You cannot delete your own account.",
          });
        }
        const deleted = await deleteUser(input.userId);
        if (deleted === 0) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "User not found.",
          });
        }
        return { success: true };
      }),
  }),

  // ── Faculty Notifications ──────────────────────────────────────────────────────────
  notifications: router({
    /** List all notifications for the logged-in faculty member */
    list: protectedProcedure.query(async ({ ctx }) => {
      return getNotificationsByUser(ctx.user.id);
    }),

    /** Count of unread notifications */
    unreadCount: protectedProcedure.query(async ({ ctx }) => {
      const count = await getUnreadNotificationCount(ctx.user.id);
      return { count };
    }),

    /** Mark a single notification as read */
    markRead: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        await markNotificationRead(input.id, ctx.user.id);
        return { success: true };
      }),

    /** Mark all notifications as read */
    markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
      await markAllNotificationsRead(ctx.user.id);
      return { success: true };
    }),
  }),
});
export type AppRouter = typeof appRouter;
