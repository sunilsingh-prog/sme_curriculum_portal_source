import { eq, desc, and, count } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser,
  users,
  courseSubmissions,
  InsertCourseSubmission,
  experientialComponents,
  InsertExperientialComponent,
  budgetSupport,
  InsertBudgetSupport,
  deadlineConfig,
  notifications,
  componentComments,
  InsertComponentComment,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ── Users ────────────────────────────────────────────────────────────────────

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot upsert user: database not available"); return; }

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};

  const textFields = ["name", "email", "loginMethod"] as const;
  type TextField = (typeof textFields)[number];
  const assignNullable = (field: TextField) => {
    const value = user[field];
    if (value === undefined) return;
    const normalized = value ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  };
  textFields.forEach(assignNullable);

  if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
  if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
  else if (user.openId === ENV.ownerOpenId) { values.role = "admin"; updateSet.role = "admin"; }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ── Course Submissions ────────────────────────────────────────────────────────

export async function createSubmission(data: InsertCourseSubmission) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(courseSubmissions).values(data);
  return result[0].insertId as number;
}

export async function getSubmissionsByUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(courseSubmissions)
    .where(eq(courseSubmissions.userId, userId))
    .orderBy(desc(courseSubmissions.submittedAt));
}

export async function getSubmissionById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(courseSubmissions).where(eq(courseSubmissions.id, id)).limit(1);
  return result[0] ?? undefined;
}

export async function getAllSubmissions() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(courseSubmissions).orderBy(desc(courseSubmissions.submittedAt));
}

export async function saveDraft(
  id: number,
  currentStep: number,
  fields?: Partial<{
    courseCode: string;
    courseTitle: string;
    department: string;
    semester: string;
    enrollmentCount: number;
  }>
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(courseSubmissions)
    .set({ status: "draft", currentStep, ...(fields ?? {}) })
    .where(eq(courseSubmissions.id, id));
}

export async function getDraftByUser(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(courseSubmissions)
    .where(eq(courseSubmissions.userId, userId))
    .orderBy(desc(courseSubmissions.updatedAt));
  return result.find((s) => s.status === "draft") ?? undefined;
}

export async function updateSubmissionStatus(
  id: number,
  status: "pending" | "under_review" | "approved" | "rejected" | "revision_requested",
  adminNotes?: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(courseSubmissions)
    .set({ status, adminNotes: adminNotes ?? null })
    .where(eq(courseSubmissions.id, id));
}

export async function updateSubmissionOutline(id: number, fileKey: string, fileName: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(courseSubmissions)
    .set({ outlineFileKey: fileKey, outlineFileName: fileName })
    .where(eq(courseSubmissions.id, id));
}

export async function updateSubmissionCriteria(
  id: number,
  criteria: {
    criteriaWrittenExamBelow50: boolean;
    criteriaMinThreeEvalParams: boolean;
    criteriaExperientialComponent: boolean;
    criteriaContactHours: boolean;
  }
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(courseSubmissions).set(criteria).where(eq(courseSubmissions.id, id));
}

export async function updateCourseDetails(
  id: number,
  fields: {
    courseCode: string;
    courseTitle: string;
    department: string;
    semester: string;
    enrollmentCount: number;
  }
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(courseSubmissions).set(fields).where(eq(courseSubmissions.id, id));
}

export async function deleteSubmission(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Delete child records first to respect foreign key constraints
  await db.delete(experientialComponents).where(eq(experientialComponents.submissionId, id));
  await db.delete(budgetSupport).where(eq(budgetSupport.submissionId, id));
  await db.delete(courseSubmissions).where(eq(courseSubmissions.id, id));
}

// ── Experiential Components ───────────────────────────────────────────────────

export async function createExperientialComponent(data: InsertExperientialComponent) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(experientialComponents).values(data);
  return result[0].insertId as number;
}

export async function getComponentsBySubmission(submissionId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(experientialComponents)
    .where(eq(experientialComponents.submissionId, submissionId));
}

export async function deleteComponentsBySubmission(submissionId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(experientialComponents).where(eq(experientialComponents.submissionId, submissionId));
}

export async function countComponentsBySubmission(submissionId: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const result = await db
    .select({ value: count() })
    .from(experientialComponents)
    .where(eq(experientialComponents.submissionId, submissionId));
  return result[0]?.value ?? 0;
}

// ── Budget & Support ──────────────────────────────────────────────────────────

export async function upsertBudgetSupport(data: InsertBudgetSupport) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .insert(budgetSupport)
    .values(data)
    .onDuplicateKeyUpdate({
      set: {
        travelSupport: data.travelSupport ?? null,
        softwareSubscriptions: data.softwareSubscriptions ?? null,
        otherSupport: data.otherSupport ?? null,
      },
    });
}

export async function getBudgetBySubmission(submissionId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(budgetSupport)
    .where(eq(budgetSupport.submissionId, submissionId))
    .limit(1);
  return result[0] ?? undefined;
}

// ── Deadline Configuration ────────────────────────────────────────────────────

/** Returns the single deadline config row (id = 1). Falls back to July 3 2026 if not seeded. */
export async function getDeadlineConfig() {
  const db = await getDb();
  if (!db) {
    return { id: 1, deadlineDate: new Date("2026-07-03T23:59:59Z"), isOpenOverride: null, updatedAt: new Date() };
  }
  const result = await db.select().from(deadlineConfig).where(eq(deadlineConfig.id, 1)).limit(1);
  if (result.length > 0) return result[0];
  // Seed if missing
  await db.insert(deadlineConfig).values({ id: 1, deadlineDate: new Date("2026-07-03T23:59:59Z"), isOpenOverride: null });
  return { id: 1, deadlineDate: new Date("2026-07-03T23:59:59Z"), isOpenOverride: null, updatedAt: new Date() };
}

/** Compute whether submissions are currently open based on config. */
export function isSubmissionOpen(config: { deadlineDate: Date; isOpenOverride: boolean | null }): boolean {
  if (config.isOpenOverride === true) return true;
  if (config.isOpenOverride === false) return false;
  return new Date() <= config.deadlineDate;
}

export async function updateDeadlineConfig(fields: {
  deadlineDate?: Date;
  isOpenOverride?: boolean | null;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(deadlineConfig).set(fields).where(eq(deadlineConfig.id, 1));
}

/** Fetch all submissions joined with user info — used for CSV export and status notifications. */
export async function getAllSubmissionsWithUsers() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: courseSubmissions.id,
      courseCode: courseSubmissions.courseCode,
      courseTitle: courseSubmissions.courseTitle,
      department: courseSubmissions.department,
      semester: courseSubmissions.semester,
      enrollmentCount: courseSubmissions.enrollmentCount,
      status: courseSubmissions.status,
      adminNotes: courseSubmissions.adminNotes,
      criteriaWrittenExamBelow50: courseSubmissions.criteriaWrittenExamBelow50,
      criteriaMinThreeEvalParams: courseSubmissions.criteriaMinThreeEvalParams,
      criteriaExperientialComponent: courseSubmissions.criteriaExperientialComponent,
      criteriaContactHours: courseSubmissions.criteriaContactHours,
      submittedAt: courseSubmissions.submittedAt,
      updatedAt: courseSubmissions.updatedAt,
      facultyName: users.name,
      facultyEmail: users.email,
    })
    .from(courseSubmissions)
    .leftJoin(users, eq(courseSubmissions.userId, users.id))
    .orderBy(desc(courseSubmissions.submittedAt));
}

/** Get a single submission with its faculty user info — used for status-change notifications. */
export async function getSubmissionWithUser(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select({
      id: courseSubmissions.id,
      courseCode: courseSubmissions.courseCode,
      courseTitle: courseSubmissions.courseTitle,
      status: courseSubmissions.status,
      adminNotes: courseSubmissions.adminNotes,
      userId: courseSubmissions.userId,
      facultyName: users.name,
      facultyEmail: users.email,
    })
    .from(courseSubmissions)
    .leftJoin(users, eq(courseSubmissions.userId, users.id))
    .where(eq(courseSubmissions.id, id))
    .limit(1);
  return result[0] ?? undefined;
}

// ── Faculty Notifications ─────────────────────────────────────────────────────

export async function createNotification(data: {
  userId: number;
  title: string;
  message: string;
  submissionId?: number;
}): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.insert(notifications).values({
    userId: data.userId,
    title: data.title,
    message: data.message,
    submissionId: data.submissionId ?? null,
    isRead: false,
  });
}

export async function getNotificationsByUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt));
}

export async function markNotificationRead(id: number, userId: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(eq(notifications.id, id));
}

export async function markAllNotificationsRead(userId: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(eq(notifications.userId, userId));
}

export async function getUnreadNotificationCount(userId: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const rows = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  return rows.length;
}

// ── Component Review Comments ─────────────────────────────────────────────────

/**
 * Upsert a reviewer comment on a specific component.
 * One comment per (submissionId, componentId) — the last reviewer to save wins.
 * This keeps the faculty view simple: one authoritative comment per component.
 */
export async function upsertComponentComment(data: {
  submissionId: number;
  componentId: number;
  reviewerId: number;
  comment: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Check for existing row keyed by (submissionId, componentId)
  const existing = await db
    .select({ id: componentComments.id })
    .from(componentComments)
    .where(
      and(
        eq(componentComments.submissionId, data.submissionId),
        eq(componentComments.componentId, data.componentId)
      )
    );
  if (existing.length > 0) {
    await db
      .update(componentComments)
      .set({ comment: data.comment, reviewerId: data.reviewerId })
      .where(eq(componentComments.id, existing[0].id));
    return existing[0].id;
  }
  const result = await db.insert(componentComments).values(data);
  return (result as any)[0]?.insertId ?? null;
}

/** Get all reviewer comments for every component in a submission. */
export async function getCommentsBySubmission(submissionId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(componentComments)
    .where(eq(componentComments.submissionId, submissionId));
}

/** Delete all component comments for a submission (used when faculty re-submits after revision). */
export async function deleteCommentsBySubmission(submissionId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(componentComments).where(eq(componentComments.submissionId, submissionId));
}


// ── User management helpers ───────────────────────────────────────────────────

/** Return all registered users ordered by most-recently created. */
export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      loginMethod: users.loginMethod,
      createdAt: users.createdAt,
      lastSignedIn: users.lastSignedIn,
    })
    .from(users)
    .orderBy(desc(users.createdAt));
}

/** Update a user's role. Returns the number of rows affected. */
export async function updateUserRole(userId: number, role: "admin" | "user") {
  const db = await getDb();
  if (!db) return 0;
  const result = await db
    .update(users)
    .set({ role, updatedAt: new Date() })
    .where(eq(users.id, userId));
  // drizzle mysql2 returns [ResultSetHeader, FieldPacket[]] — affectedRows is on index 0
  const header = (result as unknown as [{ affectedRows: number }])[0];
  return header?.affectedRows ?? 0;
}

/** Delete a user and all their associated data. Returns 1 if the user existed and was deleted, 0 if not found. */
export async function deleteUser(userId: number): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // 0. Verify the user exists before doing any cleanup
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
  if (existing.length === 0) return 0;

  // 1. Get all submission IDs belonging to this user
  const userSubmissions = await db
    .select({ id: courseSubmissions.id })
    .from(courseSubmissions)
    .where(eq(courseSubmissions.userId, userId));

  const submissionIds = userSubmissions.map((s) => s.id);

  // 2. Delete child records for each submission
  for (const submissionId of submissionIds) {
    const components = await db
      .select({ id: experientialComponents.id })
      .from(experientialComponents)
      .where(eq(experientialComponents.submissionId, submissionId));

    for (const comp of components) {
      await db.delete(componentComments).where(eq(componentComments.componentId, comp.id));
    }
    await db.delete(experientialComponents).where(eq(experientialComponents.submissionId, submissionId));
    await db.delete(budgetSupport).where(eq(budgetSupport.submissionId, submissionId));
    await db.delete(notifications).where(eq(notifications.submissionId, submissionId));
  }

  // 3. Delete submissions
  if (submissionIds.length > 0) {
    await db.delete(courseSubmissions).where(eq(courseSubmissions.userId, userId));
  }

  // 4. Delete user notifications not linked to a submission
  await db.delete(notifications).where(eq(notifications.userId, userId));

  // 5. Delete any component comments this user left as a reviewer on other submissions
  await db.delete(componentComments).where(eq(componentComments.reviewerId, userId));

  // 6. Delete the user row
  await db.delete(users).where(eq(users.id, userId));
  return 1;
}
