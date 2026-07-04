import {
  boolean,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  decimal,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ── Course Submissions ──────────────────────────────────────────────────────

export const courseSubmissions = mysqlTable("course_submissions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  courseCode: varchar("courseCode", { length: 32 }).notNull(),
  courseTitle: varchar("courseTitle", { length: 256 }).notNull(),
  department: varchar("department", { length: 128 }).notNull(),
  semester: varchar("semester", { length: 64 }).notNull(),
  enrollmentCount: int("enrollmentCount").notNull(),
  outlineFileKey: text("outlineFileKey"),
  outlineFileName: varchar("outlineFileName", { length: 256 }),
  status: mysqlEnum("status", ["draft", "pending", "under_review", "approved", "rejected", "revision_requested"])
    .default("draft")
    .notNull(),
  /** Which step the faculty was on when they last saved a draft (1-5) */
  currentStep: int("currentStep").default(1).notNull(),
  adminNotes: text("adminNotes"),
  // ── Curriculum Compliance Criteria ──────────────────────────────────────
  /** Written exam comprises less than 50% (mid + end term) */
  criteriaWrittenExamBelow50: boolean("criteriaWrittenExamBelow50").default(false).notNull(),
  /** At least 3 evaluation parameters in the assessment structure */
  criteriaMinThreeEvalParams: boolean("criteriaMinThreeEvalParams").default(false).notNull(),
  /** At least one experiential component in assessment: min 20%, max 50% */
  criteriaExperientialComponent: boolean("criteriaExperientialComponent").default(false).notNull(),
  /** Class contact hours maintained as per credit norms */
  criteriaContactHours: boolean("criteriaContactHours").default(false).notNull(),
  submittedAt: timestamp("submittedAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type CourseSubmission = typeof courseSubmissions.$inferSelect;
export type InsertCourseSubmission = typeof courseSubmissions.$inferInsert;

// ── Experiential Learning Components ────────────────────────────────────────

export const experientialComponents = mysqlTable("experiential_components", {
  id: int("id").autoincrement().primaryKey(),
  submissionId: int("submissionId").notNull(),
  componentType: varchar("componentType", { length: 128 }).notNull(),
  description: text("description").notNull(),
  learningObjectives: text("learningObjectives").notNull(),
  hoursInvolved: decimal("hoursInvolved", { precision: 6, scale: 2 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ExperientialComponent = typeof experientialComponents.$inferSelect;
export type InsertExperientialComponent = typeof experientialComponents.$inferInsert;

// ── Budget & Support Needs ───────────────────────────────────────────────────

export const budgetSupport = mysqlTable("budget_support", {
  id: int("id").autoincrement().primaryKey(),
  submissionId: int("submissionId").notNull().unique(),
  travelSupport: text("travelSupport"),
  softwareSubscriptions: text("softwareSubscriptions"),
  otherSupport: text("otherSupport"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type BudgetSupport = typeof budgetSupport.$inferSelect;
export type InsertBudgetSupport = typeof budgetSupport.$inferInsert;

// ── Deadline Configuration ───────────────────────────────────────────────────
// Single-row config table (id = 1 always). Admins can change deadlineDate or
// set isOpen to override the automatic date-based check.

export const deadlineConfig = mysqlTable("deadline_config", {
  id: int("id").autoincrement().primaryKey(),
  /** The submission deadline date (stored as UTC timestamp, time portion ignored) */
  deadlineDate: timestamp("deadlineDate").notNull(),
  /**
   * Override flag:
   *  null  → automatic (open if current date <= deadlineDate)
   *  true  → force-open regardless of date
   *  false → force-closed regardless of date
   */
  isOpenOverride: boolean("isOpenOverride"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type DeadlineConfig = typeof deadlineConfig.$inferSelect;
export type InsertDeadlineConfig = typeof deadlineConfig.$inferInsert;

// ── Faculty Notifications ────────────────────────────────────────────────────
// In-portal notifications sent to faculty when their submission status changes.

export const notifications = mysqlTable("notifications", {
  id: int("id").autoincrement().primaryKey(),
  /** The faculty member who receives this notification */
  userId: int("userId").notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  message: text("message").notNull(),
  isRead: boolean("isRead").default(false).notNull(),
  /** Optional link back to the related submission */
  submissionId: int("submissionId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;

// ── Component Review Comments ────────────────────────────────────────────────
// Per-component inline comments left by committee reviewers.
// One row per (submissionId, componentId) pair — upserted on save.

export const componentComments = mysqlTable("component_comments", {
  id: int("id").autoincrement().primaryKey(),
  submissionId: int("submissionId").notNull(),
  componentId: int("componentId").notNull(),
  /** The reviewer's comment text */
  comment: text("comment").notNull(),
  /** Reviewer's user id */
  reviewerId: int("reviewerId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ComponentComment = typeof componentComments.$inferSelect;
export type InsertComponentComment = typeof componentComments.$inferInsert;
