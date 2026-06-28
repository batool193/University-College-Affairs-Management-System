import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

// ─── Better Auth tables ────────────────────────────────────────────────────────

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" })
    .notNull()
    .default(false),
  image: text("image"),
  role: text("role", {
    enum: ["student", "teacher", "supervisor", "admin", "assistant"],
  })
    .notNull()
    .default("student"),
  studentId: text("student_id"),
  academicYear: text("academic_year"),
  major: text("major"),
  classSection: text("class_section"),
  department: text("department"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
});

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  accessTokenExpiresAt: integer("access_token_expires_at", {
    mode: "timestamp",
  }),
  refreshTokenExpiresAt: integer("refresh_token_expires_at", {
    mode: "timestamp",
  }),
  scope: text("scope"),
  idToken: text("id_token"),
  password: text("password"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }),
  updatedAt: integer("updated_at", { mode: "timestamp" }),
});

// ─── Courses ───────────────────────────────────────────────────────────────────

export const course = sqliteTable("course", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code"),
  academicYear: text("academic_year").notNull(),
  semester: text("semester").notNull(),
  classSection: text("class_section"),
  teacherId: text("teacher_id")
    .notNull()
    .references(() => user.id),
  status: text("status", { enum: ["active", "inactive"] })
    .notNull()
    .default("active"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const courseAssistant = sqliteTable("course_assistant", {
  id: text("id").primaryKey(),
  courseId: text("course_id")
    .notNull()
    .references(() => course.id, { onDelete: "cascade" }),
  assistantId: text("assistant_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// ─── Course content ────────────────────────────────────────────────────────────

export const lecture = sqliteTable("lecture", {
  id: text("id").primaryKey(),
  courseId: text("course_id")
    .notNull()
    .references(() => course.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  fileUrl: text("file_url"),
  createdBy: text("created_by")
    .notNull()
    .references(() => user.id),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const courseMaterial = sqliteTable("course_material", {
  id: text("id").primaryKey(),
  courseId: text("course_id")
    .notNull()
    .references(() => course.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  fileUrl: text("file_url").notNull(),
  createdBy: text("created_by")
    .notNull()
    .references(() => user.id),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const courseReference = sqliteTable("course_reference", {
  id: text("id").primaryKey(),
  courseId: text("course_id")
    .notNull()
    .references(() => course.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  url: text("url").notNull(),
  createdBy: text("created_by")
    .notNull()
    .references(() => user.id),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// ─── Announcements ─────────────────────────────────────────────────────────────

export const announcement = sqliteTable("announcement", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  authorId: text("author_id")
    .notNull()
    .references(() => user.id),
  authorRole: text("author_role", {
    enum: ["teacher", "supervisor", "assistant"],
  }).notNull(),
  targetType: text("target_type", {
    enum: ["all", "year", "section", "course", "semester"],
  })
    .notNull()
    .default("all"),
  targetYear: text("target_year"),
  targetSection: text("target_section"),
  targetCourseId: text("target_course_id").references(() => course.id),
  targetSemester: text("target_semester"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

// ─── Assignments ───────────────────────────────────────────────────────────────

export const assignment = sqliteTable("assignment", {
  id: text("id").primaryKey(),
  courseId: text("course_id")
    .notNull()
    .references(() => course.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  dueDate: integer("due_date", { mode: "timestamp" }),
  fileUrl: text("file_url"),
  createdBy: text("created_by")
    .notNull()
    .references(() => user.id),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const assignmentSubmission = sqliteTable("assignment_submission", {
  id: text("id").primaryKey(),
  assignmentId: text("assignment_id")
    .notNull()
    .references(() => assignment.id, { onDelete: "cascade" }),
  studentId: text("student_id")
    .notNull()
    .references(() => user.id),
  fileUrl: text("file_url"),
  submittedAt: integer("submitted_at", { mode: "timestamp" }),
  grade: text("grade"),
  feedback: text("feedback"),
  status: text("status", {
    enum: ["pending", "submitted", "graded", "late", "returned"],
  })
    .notNull()
    .default("pending"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

// ─── Requests ──────────────────────────────────────────────────────────────────

export const request = sqliteTable("request", {
  id: text("id").primaryKey(),
  studentId: text("student_id")
    .notNull()
    .references(() => user.id),
  supervisorId: text("supervisor_id").references(() => user.id),
  category: text("category", {
    enum: ["official_document", "academic_request"],
  }).notNull(),
  type: text("type").notNull(),
  fieldsJson: text("fields_json").notNull().default("{}"),
  status: text("status", {
    enum: ["new", "in_progress", "approved", "rejected"],
  })
    .notNull()
    .default("new"),
  responseMessage: text("response_message"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

// ─── Schedule ──────────────────────────────────────────────────────────────────

export const scheduleEntry = sqliteTable("schedule_entry", {
  id: text("id").primaryKey(),
  academicYear: text("academic_year").notNull(),
  semester: text("semester").notNull(),
  classSection: text("class_section").notNull(),
  dayOfWeek: text("day_of_week", {
    enum: ["sunday", "monday", "tuesday", "wednesday", "thursday"],
  }).notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  courseId: text("course_id")
    .notNull()
    .references(() => course.id),
  teacherId: text("teacher_id")
    .notNull()
    .references(() => user.id),
  assistantId: text("assistant_id").references(() => user.id),
  room: text("room"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// ─── Availability ──────────────────────────────────────────────────────────────

export const availability = sqliteTable("availability", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  dayOfWeek: text("day_of_week", {
    enum: ["sunday", "monday", "tuesday", "wednesday", "thursday"],
  }).notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// ─── Notifications ─────────────────────────────────────────────────────────────

export const notification = sqliteTable("notification", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  message: text("message").notNull(),
  type: text("type", {
    enum: [
      "general",
      "request_update",
      "assignment_feedback",
      "new_announcement",
      "new_assignment",
    ],
  })
    .notNull()
    .default("general"),
  read: integer("read", { mode: "boolean" }).notNull().default(false),
  relatedId: text("related_id"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
