import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// ── Shared mock DB ────────────────────────────────────────────────────────────

// Rolling future deadline — always 1 year from now so tests never expire due to a past date
const futureDeadline = new Date();
futureDeadline.setFullYear(futureDeadline.getFullYear() + 1);

const mockDeadlineConfig = {
  id: 1,
  deadlineDate: futureDeadline,
  isOpenOverride: null as boolean | null,
  updatedAt: new Date(),
};

vi.mock("./db", () => ({
  createSubmission: vi.fn().mockResolvedValue(42),
  getSubmissionsByUser: vi.fn().mockResolvedValue([]),
  getSubmissionById: vi.fn().mockResolvedValue(null),
  getAllSubmissions: vi.fn().mockResolvedValue([]),
  updateSubmissionStatus: vi.fn().mockResolvedValue(undefined),
  updateSubmissionOutline: vi.fn().mockResolvedValue(undefined),
  createExperientialComponent: vi.fn().mockResolvedValue(1),
  getComponentsBySubmission: vi.fn().mockResolvedValue([]),
  deleteComponentsBySubmission: vi.fn().mockResolvedValue(undefined),
  countComponentsBySubmission: vi.fn().mockResolvedValue(0),
  upsertBudgetSupport: vi.fn().mockResolvedValue(undefined),
  getBudgetBySubmission: vi.fn().mockResolvedValue(null),
  getAllSubmissionsWithUsers: vi.fn().mockResolvedValue([]),
  getSubmissionWithUser: vi.fn().mockResolvedValue(null),
  getDeadlineConfig: vi.fn().mockImplementation(() => Promise.resolve({ ...mockDeadlineConfig })),
  updateDeadlineConfig: vi.fn().mockResolvedValue(undefined),
  isSubmissionOpen: vi.fn().mockImplementation((cfg: typeof mockDeadlineConfig) => {
    if (cfg.isOpenOverride === true) return true;
    if (cfg.isOpenOverride === false) return false;
    return new Date() <= cfg.deadlineDate;
  }),
  saveDraft: vi.fn().mockResolvedValue(undefined),
  getDraftByUser: vi.fn().mockResolvedValue(null),
  deleteSubmission: vi.fn().mockResolvedValue(undefined),
  updateCourseDetails: vi.fn().mockResolvedValue(undefined),
  updateSubmissionCriteria: vi.fn().mockResolvedValue(undefined),
  createNotification: vi.fn().mockResolvedValue(undefined),
  getNotificationsByUser: vi.fn().mockResolvedValue([]),
  markNotificationRead: vi.fn().mockResolvedValue(undefined),
  markAllNotificationsRead: vi.fn().mockResolvedValue(undefined),
  getUnreadNotificationCount: vi.fn().mockResolvedValue(0),
  upsertComponentComment: vi.fn().mockResolvedValue(1),
  getCommentsBySubmission: vi.fn().mockResolvedValue([]),
  deleteCommentsBySubmission: vi.fn().mockResolvedValue(undefined),
  getAllUsers: vi.fn().mockResolvedValue([
    { id: 1, name: "Alice Admin", email: "alice@example.com", role: "admin", loginMethod: "google", createdAt: new Date(), lastSignedIn: new Date() },
    { id: 2, name: "Bob Faculty", email: "bob@example.com", role: "user", loginMethod: "google", createdAt: new Date(), lastSignedIn: new Date() },
  ]),
  updateUserRole: vi.fn().mockImplementation(async (userId: number) => (userId === 999 ? 0 : 1)),
  deleteUser: vi.fn().mockImplementation(async (userId: number) => (userId === 888 ? 0 : 1)),
}));

vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({ key: "test-key", url: "/manus-storage/test-key" }),
}));

vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

// ── Context helpers ───────────────────────────────────────────────────────────

function makeCtx(overrides: Partial<TrpcContext["user"]> = {}): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "user-open-id",
      name: "Test Faculty",
      email: "faculty@example.com",
      loginMethod: "google",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      ...overrides,
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function makeAdminCtx(): TrpcContext {
  return makeCtx({ role: "admin", openId: "admin-open-id" });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("auth.me", () => {
  it("returns the current user when authenticated", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result?.email).toBe("faculty@example.com");
  });

  it("returns null when unauthenticated", async () => {
    const ctx: TrpcContext = { ...makeCtx(), user: null };
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result).toBeNull();
  });
});

describe("submissions.create", () => {
  it("creates a submission and returns an id", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.submissions.create({
      courseCode: "BUS401",
      courseTitle: "Strategic Management",
      department: "School of Business",
      semester: "Monsoon 2025",
      enrollmentCount: 35,
    });
    expect(result.id).toBe(42);
  });

  it("rejects unauthenticated users", async () => {
    const ctx: TrpcContext = { ...makeCtx(), user: null };
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.submissions.create({
        courseCode: "BUS401",
        courseTitle: "Strategic Management",
        department: "School of Business",
        semester: "Monsoon 2025",
        enrollmentCount: 35,
      })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects empty course code", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.submissions.create({
        courseCode: "",
        courseTitle: "Strategic Management",
        department: "School of Business",
        semester: "Monsoon 2025",
        enrollmentCount: 35,
      })
    ).rejects.toThrow();
  });
});

describe("submissions.mySubmissions", () => {
  it("returns an array for authenticated faculty", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.submissions.mySubmissions();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("admin.allSubmissions", () => {
  it("allows admin to list all submissions", async () => {
    const ctx = makeAdminCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.admin.allSubmissions();
    expect(Array.isArray(result)).toBe(true);
  });

  it("blocks non-admin users", async () => {
    const ctx = makeCtx({ role: "user" });
    const caller = appRouter.createCaller(ctx);
    await expect(caller.admin.allSubmissions()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("admin.updateStatus", () => {
  it("allows admin to update submission status", async () => {
    const ctx = makeAdminCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.admin.updateStatus({ id: 1, status: "approved", adminNotes: "Looks good!" });
    expect(result.success).toBe(true);
  });

  it("blocks non-admin from updating status", async () => {
    const ctx = makeCtx({ role: "user" });
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.admin.updateStatus({ id: 1, status: "approved" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("deadline", () => {
  it("returns deadline info with isPast=false for a future date", async () => {
    const ctx: TrpcContext = { ...makeCtx(), user: null };
    const caller = appRouter.createCaller(ctx);
    const result = await caller.deadline();
    // Label format depends on server locale; just check it includes the year
    const expectedYear = new RegExp(String(new Date().getFullYear() + 1));
    expect(result.label).toMatch(expectedYear);
    expect(result.isPast).toBe(false); // deadline is in the future
    expect(result.deadline).toBeInstanceOf(Date);
  });
});

describe("auth.logout", () => {
  it("clears the session cookie and returns success", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.logout();
    expect(result.success).toBe(true);
  });
});

describe("submissions.saveCriteria", () => {
  it("rejects saveCriteria for unauthenticated user", async () => {
    const ctx: TrpcContext = { ...makeCtx(), user: null };
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.submissions.saveCriteria({
        submissionId: 1,
        criteriaWrittenExamBelow50: true,
        criteriaMinThreeEvalParams: true,
        criteriaExperientialComponent: false,
        criteriaContactHours: true,
      })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects saveCriteria for a different user's submission", async () => {
    const ctx = makeCtx(); // user.id = 1
    const caller = appRouter.createCaller(ctx);
    // submissionId 9999 does not belong to user 1
    await expect(
      caller.submissions.saveCriteria({
        submissionId: 9999,
        criteriaWrittenExamBelow50: true,
        criteriaMinThreeEvalParams: false,
        criteriaExperientialComponent: true,
        criteriaContactHours: false,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("submissions.finalSubmit — mandatory criteria guard", () => {
  it("rejects finalSubmit when called by unauthenticated user", async () => {
    const ctx: TrpcContext = { ...makeCtx(), user: null };
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.submissions.finalSubmit({ submissionId: 1 })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects finalSubmit for a submission that does not belong to the user", async () => {
    const ctx = makeCtx(); // user.id = 1
    const caller = appRouter.createCaller(ctx);
    // submissionId 9999 does not exist / does not belong to user 1
    await expect(
      caller.submissions.finalSubmit({ submissionId: 9999 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("submissions.withdraw", () => {
  it("rejects withdraw for unauthenticated user", async () => {
    const ctx: TrpcContext = { ...makeCtx(), user: null };
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.submissions.withdraw({ submissionId: 1 })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects withdraw for a submission that does not belong to the user", async () => {
    const ctx = makeCtx(); // user.id = 1, submission 9999 does not exist
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.submissions.withdraw({ submissionId: 9999 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("admin.exportCsv", () => {
  it("allows admin to export CSV (returns empty when no submissions)", async () => {
    const ctx = makeAdminCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.admin.exportCsv();
    expect(typeof result.csv).toBe("string");
    expect(result.csv).toContain("Course Code");
    expect(result.count).toBe(0);
  });

  it("blocks non-admin from exporting CSV", async () => {
    const ctx = makeCtx({ role: "user" });
    const caller = appRouter.createCaller(ctx);
    await expect(caller.admin.exportCsv()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("deadlineAdmin.update", () => {
  it("rejects non-admin users with FORBIDDEN", async () => {
    const ctx = makeCtx({ role: "user" });
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.deadlineAdmin.update({ deadlineDate: "2026-08-01" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("allows admin to update deadline date", async () => {
    const ctx = makeAdminCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.deadlineAdmin.update({ deadlineDate: "2026-08-15" });
    expect(result.isOpen).toBe(true); // mock returns future date
    expect(result.deadline).toBeInstanceOf(Date);
  });

  it("allows admin to force-open the submission window", async () => {
    const ctx = makeAdminCtx();
    const caller = appRouter.createCaller(ctx);
    // After update, getDeadlineConfig should reflect the new override
    const { getDeadlineConfig } = await import("./db");
    (getDeadlineConfig as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ...mockDeadlineConfig,
      isOpenOverride: true,
    });
    const result = await caller.deadlineAdmin.update({ isOpenOverride: true });
    expect(result.isOpenOverride).toBe(true);
    expect(result.isOpen).toBe(true);
  });
});

describe("submissions.updateDetails", () => {
  it("rejects updateDetails for unauthenticated user", async () => {
    const ctx: TrpcContext = { ...makeCtx(), user: null };
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.submissions.updateDetails({
        submissionId: 1,
        courseCode: "X101",
        courseTitle: "Test",
        department: "Dept",
        semester: "Semester 1",
        enrollmentCount: 30,
      })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects updateDetails for a submission not owned by the user", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.submissions.updateDetails({
        submissionId: 9999,
        courseCode: "X101",
        courseTitle: "Test",
        department: "Dept",
        semester: "Semester 1",
        enrollmentCount: 30,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

// ── Notification Procedures ──────────────────────────────────────────────────

describe("notifications.list", () => {
  it("returns an array for authenticated user", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.notifications.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("rejects unauthenticated users", async () => {
    const ctx: TrpcContext = { ...makeCtx(), user: null };
    const caller = appRouter.createCaller(ctx);
    await expect(caller.notifications.list()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("notifications.unreadCount", () => {
  it("returns a count object for authenticated user", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.notifications.unreadCount();
    expect(result).toHaveProperty("count");
    expect(typeof result.count).toBe("number");
  });
});

describe("notifications.markAllRead", () => {
  it("returns success true for authenticated user", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.notifications.markAllRead();
    expect(result).toEqual({ success: true });
  });

  it("rejects unauthenticated users", async () => {
    const ctx: TrpcContext = { ...makeCtx(), user: null };
    const caller = appRouter.createCaller(ctx);
    await expect(caller.notifications.markAllRead()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("notifications.markRead", () => {
  it("returns success for authenticated user (mocked db always resolves)", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.notifications.markRead({ id: 9999 });
    expect(result).toEqual({ success: true });
  });

  it("rejects unauthenticated users", async () => {
    const ctx: TrpcContext = { ...makeCtx(), user: null };
    const caller = appRouter.createCaller(ctx);
    await expect(caller.notifications.markRead({ id: 1 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

// ── Revision Requested & Component Comments ──────────────────────────────────

describe("admin.updateStatus — revision_requested", () => {
  it("allows admin to set status to revision_requested", async () => {
    const ctx = makeAdminCtx();
    const caller = appRouter.createCaller(ctx);
    const { updateSubmissionStatus, getSubmissionWithUser } = await import("./db");
    (getSubmissionWithUser as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: 5,
      courseCode: "CS101",
      courseTitle: "Intro to CS",
      userId: 2,
      facultyName: "Jane Doe",
      facultyEmail: "jane@example.com",
    });
    const result = await caller.admin.updateStatus({
      id: 5,
      status: "revision_requested",
      adminNotes: "Please clarify the assessment breakdown.",
    });
    expect(result.success).toBe(true);
    expect(updateSubmissionStatus).toHaveBeenCalledWith(
      5,
      "revision_requested",
      "Please clarify the assessment breakdown."
    );
  });

  it("sends in-portal notification to faculty when revision is requested", async () => {
    const ctx = makeAdminCtx();
    const caller = appRouter.createCaller(ctx);
    const { createNotification, getSubmissionWithUser } = await import("./db");
    (createNotification as ReturnType<typeof vi.fn>).mockClear();
    (getSubmissionWithUser as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: 5,
      courseCode: "CS101",
      courseTitle: "Intro to CS",
      userId: 2,
      facultyName: "Jane Doe",
      facultyEmail: "jane@example.com",
    });
    await caller.admin.updateStatus({ id: 5, status: "revision_requested" });
    expect(createNotification).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 2, submissionId: 5 })
    );
  });

  it("blocks non-admin from setting revision_requested status", async () => {
    const ctx = makeCtx({ role: "user" });
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.admin.updateStatus({ id: 5, status: "revision_requested" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("admin.saveComponentComment", () => {
  it("allows admin to save a component comment", async () => {
    const ctx = makeAdminCtx();
    const caller = appRouter.createCaller(ctx);
    const { upsertComponentComment } = await import("./db");
    const result = await caller.admin.saveComponentComment({
      submissionId: 1,
      componentId: 10,
      comment: "Please add more detail to the description.",
    });
    expect(result.success).toBe(true);
    expect(upsertComponentComment).toHaveBeenCalledWith(
      expect.objectContaining({ submissionId: 1, componentId: 10 })
    );
  });

  it("blocks non-admin from saving component comments", async () => {
    const ctx = makeCtx({ role: "user" });
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.admin.saveComponentComment({
        submissionId: 1,
        componentId: 10,
        comment: "test",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("submissions.resubmit", () => {
  it("rejects unauthenticated users", async () => {
    const ctx: TrpcContext = { ...makeCtx(), user: null };
    const caller = appRouter.createCaller(ctx);
    await expect(caller.submissions.resubmit({ submissionId: 1 })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("rejects resubmit if submission not found", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const { getSubmissionById } = await import("./db");
    (getSubmissionById as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null);
    await expect(caller.submissions.resubmit({ submissionId: 999 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("rejects resubmit if submission belongs to another user", async () => {
    const ctx = makeCtx({ id: 1 });
    const caller = appRouter.createCaller(ctx);
    const { getSubmissionById } = await import("./db");
    (getSubmissionById as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: 7,
      userId: 99, // different user
      status: "revision_requested",
      courseCode: "BIO201",
      courseTitle: "Cell Biology",
    });
    await expect(caller.submissions.resubmit({ submissionId: 7 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects resubmit if status is not revision_requested", async () => {
    const ctx = makeCtx({ id: 1 });
    const caller = appRouter.createCaller(ctx);
    const { getSubmissionById } = await import("./db");
    (getSubmissionById as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: 7,
      userId: 1,
      status: "pending",
      courseCode: "BIO201",
      courseTitle: "Cell Biology",
    });
    await expect(caller.submissions.resubmit({ submissionId: 7 })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("successfully resubmits and resets status to pending", async () => {
    const ctx = makeCtx({ id: 1 });
    const caller = appRouter.createCaller(ctx);
    const { getSubmissionById, updateSubmissionStatus } = await import("./db");
    (getSubmissionById as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: 7,
      userId: 1,
      status: "revision_requested",
      courseCode: "BIO201",
      courseTitle: "Cell Biology",
    });
    const result = await caller.submissions.resubmit({ submissionId: 7 });
    expect(result.success).toBe(true);
    expect(updateSubmissionStatus).toHaveBeenCalledWith(7, "pending");
  });
});

// ── admin.listUsers ───────────────────────────────────────────────────────────

describe("admin.listUsers", () => {
  const adminCtx: TrpcContext = {
    user: { id: 99, name: "Super Admin", email: "sa@example.com", role: "admin" },
  };
  const userCtx: TrpcContext = {
    user: { id: 2, name: "Bob Faculty", email: "bob@example.com", role: "user" },
  };

  it("returns all users for an admin", async () => {
    const caller = appRouter.createCaller(adminCtx);
    const result = await caller.admin.listUsers();
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
  });

  it("throws FORBIDDEN for a non-admin user", async () => {
    const caller = appRouter.createCaller(userCtx);
    await expect(caller.admin.listUsers()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

// ── admin.updateUserRole ──────────────────────────────────────────────────────

describe("admin.updateUserRole", () => {
  const adminCtx: TrpcContext = {
    user: { id: 99, name: "Super Admin", email: "sa@example.com", role: "admin" },
  };

  it("promotes a user to admin", async () => {
    const caller = appRouter.createCaller(adminCtx);
    const result = await caller.admin.updateUserRole({ userId: 2, role: "admin" });
    expect(result.success).toBe(true);
  });

  it("demotes an admin to user", async () => {
    const caller = appRouter.createCaller(adminCtx);
    const result = await caller.admin.updateUserRole({ userId: 1, role: "user" });
    expect(result.success).toBe(true);
  });

  it("throws BAD_REQUEST when admin tries to change their own role", async () => {
    const caller = appRouter.createCaller(adminCtx);
    await expect(
      caller.admin.updateUserRole({ userId: 99, role: "user" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("throws NOT_FOUND when userId does not exist (zero rows affected)", async () => {
    const caller = appRouter.createCaller(adminCtx);
    await expect(
      caller.admin.updateUserRole({ userId: 999, role: "user" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("throws FORBIDDEN for a non-admin user", async () => {
    const userCtx: TrpcContext = {
      user: { id: 2, name: "Bob Faculty", email: "bob@example.com", role: "user" },
    };
    const caller = appRouter.createCaller(userCtx);
    await expect(
      caller.admin.updateUserRole({ userId: 1, role: "user" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

// ── admin.deleteUser ──────────────────────────────────────────────────────────

describe("admin.deleteUser", () => {
  const adminCtx: TrpcContext = {
    user: { id: 99, name: "Super Admin", email: "sa@example.com", role: "admin" },
  };

  it("deletes a faculty user successfully", async () => {
    const caller = appRouter.createCaller(adminCtx);
    const result = await caller.admin.deleteUser({ userId: 2 });
    expect(result.success).toBe(true);
  });

  it("throws BAD_REQUEST when admin tries to delete their own account", async () => {
    const caller = appRouter.createCaller(adminCtx);
    await expect(caller.admin.deleteUser({ userId: 99 })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("throws NOT_FOUND when userId does not exist", async () => {
    const caller = appRouter.createCaller(adminCtx);
    await expect(caller.admin.deleteUser({ userId: 888 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("throws FORBIDDEN for a non-admin user", async () => {
    const userCtx: TrpcContext = {
      user: { id: 2, name: "Bob Faculty", email: "bob@example.com", role: "user" },
    };
    const caller = appRouter.createCaller(userCtx);
    await expect(caller.admin.deleteUser({ userId: 1 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
