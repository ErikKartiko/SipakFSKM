import { sql } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  uuid,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  date,
  time,
  numeric,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* ============================= ENUMS ============================= */

export const roleEnum = pgEnum("role_code", [
  "STUDENT",
  "LECTURER",
  "ADMIN",
  "FACILITY_ADMIN",
  "ACTIVITY_ADMIN",
  "LEADERSHIP",
  "SUPER_ADMIN",
]);

export const requestTypeEnum = pgEnum("request_type", [
  "EVENT_ONLY",
  "ROOM_ONLY",
  "EVENT_AND_ROOM",
]);

export const requestStatusEnum = pgEnum("request_status", [
  "DRAFT",
  "SUBMITTED",
  "ADMIN_REVIEW",
  "REVISION_REQUIRED",
  "VERIFIED",
  "WAITING_BUDGET",
  "WAITING_ROOM",
  "APPROVED",
  "READY",
  "IN_PROGRESS",
  "COMPLETED",
  "REPORT_PENDING",
  "CLOSED",
  "REJECTED",
  "CANCELLED",
]);

export const bookingStatusEnum = pgEnum("booking_status", [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
]);

export const fundStatusEnum = pgEnum("fund_status", [
  "UNKNOWN",
  "AVAILABLE",
  "UNAVAILABLE",
  "PENDING_CONFIRMATION",
  "APPROVED",
]);

export const roomStatusEnum = pgEnum("room_status", [
  "ACTIVE",
  "MAINTENANCE",
  "INACTIVE",
]);

export const taskStatusEnum = pgEnum("task_status", [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);

export const speakerStatusEnum = pgEnum("speaker_status", [
  "CONFIRMED",
  "TENTATIVE",
  "UNCERTAIN",
]);

export const activityTypeEnum = pgEnum("activity_type", [
  "RAPAT",
  "SEMINAR",
  "WORKSHOP",
  "PELATIHAN",
  "KULIAH_UMUM",
  "KOMPETISI",
  "KEGIATAN_MAHASISWA",
  "PENELITIAN",
  "PENGABDIAN",
  "KEGIATAN_FAKULTAS",
  "LAINNYA",
]);

export const docTypeEnum = pgEnum("doc_type", [
  "PROPOSAL",
  "TOR",
  "RUNDOWN",
  "SURAT_PENDUKUNG",
  "SURAT_UNDANGAN",
  "SURAT_TUGAS_NARASUMBER",
  "SURAT_TUGAS_PANITIA",
  "SURAT_TUGAS_PESERTA",
  "SPPD",
  "DAFTAR_HADIR",
  "MOM",
  "LAPORAN_KEGIATAN",
  "DOKUMENTASI",
  "LAINNYA",
]);

/* ============================= MASTER ============================= */

export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  code: roleEnum("code").notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const departments = pgTable("departments", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  code: varchar("code", { length: 30 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  type: varchar("type", { length: 30 }).notNull().default("PRODI"), // PRODI | UNIT
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    email: varchar("email", { length: 255 }).notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    fullName: varchar("full_name", { length: 200 }).notNull(),
    nipNim: varchar("nip_nim", { length: 50 }),
    phone: varchar("phone", { length: 30 }),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    avatarUrl: text("avatar_url"),
    isActive: boolean("is_active").notNull().default(true),
    emailVerified: boolean("email_verified").notNull().default(false),
    verificationToken: text("verification_token"),
    resetToken: text("reset_token"),
    resetExpiresAt: timestamp("reset_expires_at", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("users_email_idx").on(t.email)],
);

export const userRoles = pgTable(
  "user_roles",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
    assignedBy: uuid("assigned_by").references(() => users.id, {
      onDelete: "set null",
    }),
  },
  (t) => [uniqueIndex("user_roles_unique").on(t.userId, t.roleId)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    userAgent: text("user_agent"),
    ip: varchar("ip", { length: 60 }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/* ============================= ROOMS ============================= */

export const buildings = pgTable(
  "buildings",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    code: varchar("code", { length: 30 }).notNull().unique(),
    name: varchar("name", { length: 200 }).notNull(),
    description: text("description"),
    floors: integer("floors").notNull().default(1),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("buildings_code_idx").on(t.code)],
);

export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    buildingId: uuid("building_id")
      .notNull()
      .references(() => buildings.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 30 }).notNull().unique(),
    name: varchar("name", { length: 200 }).notNull(),
    floor: integer("floor").notNull().default(1),
    capacity: integer("capacity").notNull().default(0),
    facilities: jsonb("facilities").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    photoUrl: text("photo_url"),
    status: roomStatusEnum("status").notNull().default("ACTIVE"),
    operationalStart: time("operational_start").default("07:00"),
    operationalEnd: time("operational_end").default("21:00"),
    isLab: boolean("is_lab").notNull().default(false),
    requiresLabApproval: boolean("requires_lab_approval").notNull().default(false),
    allowedRoles: jsonb("allowed_roles").$type<string[]>().default(sql`'[]'::jsonb`),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("rooms_building_idx").on(t.buildingId),
    index("rooms_status_idx").on(t.status),
  ],
);

export const roomRules = pgTable(
  "room_rules",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    minDaysBefore: integer("min_days_before"),
    maxHoursPerBooking: integer("max_hours_per_booking"),
    maxAdvanceDays: integer("max_advance_days"),
    requiresApproval: boolean("requires_approval").notNull().default(true),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("room_rules_room_idx").on(t.roomId)],
);

export const roomBlackoutDates = pgTable(
  "room_blackout_dates",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    roomId: uuid("room_id").references(() => rooms.id, { onDelete: "cascade" }), // null = semua ruangan
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    reason: text("reason").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("blackout_room_idx").on(t.roomId)],
);

/* ============================= REQUESTS ============================= */

export const requests = pgTable(
  "requests",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    requestNumber: varchar("request_number", { length: 30 }).notNull().unique(),
    type: requestTypeEnum("type").notNull(),
    status: requestStatusEnum("status").notNull().default("DRAFT"),
    title: varchar("title", { length: 300 }),
    description: text("description"),
    participantCount: integer("participant_count"),
    // identitas pengusul
    applicantName: varchar("applicant_name", { length: 200 }).notNull(),
    applicantNipNim: varchar("applicant_nip_nim", { length: 50 }),
    applicantEmail: varchar("applicant_email", { length: 255 }),
    applicantPhone: varchar("applicant_phone", { length: 30 }),
    applicantProdi: varchar("applicant_prodi", { length: 200 }),
    applicantUnit: varchar("applicant_unit", { length: 200 }),
    picName: varchar("pic_name", { length: 200 }),
    picContact: varchar("pic_contact", { length: 60 }),
    // payload lengkap form multi-step (draft)
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    isDraft: boolean("is_draft").notNull().default(true),
    urgentException: boolean("urgent_exception").notNull().default(false),
    exceptionReason: text("exception_reason"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelReason: text("cancel_reason"),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [
    index("requests_status_idx").on(t.status),
    index("requests_type_idx").on(t.type),
    index("requests_created_by_idx").on(t.createdBy),
    index("requests_number_idx").on(t.requestNumber),
  ],
);

export const activities = pgTable(
  "activities",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    requestId: uuid("request_id")
      .notNull()
      .unique()
      .references(() => requests.id, { onDelete: "cascade" }),
    activityType: activityTypeEnum("activity_type").notNull().default("RAPAT"),
    organizer: varchar("organizer", { length: 200 }),
    purpose: text("purpose"),
    targetAudience: text("target_audience"),
    participantCount: integer("participant_count"),
    speakerName: varchar("speaker_name", { length: 200 }),
    speakerStatus: speakerStatusEnum("speaker_status"),
    scheduleDate: date("schedule_date"),
    scheduleEndDate: date("schedule_end_date"),
    startTime: time("start_time"),
    endTime: time("end_time"),
    prepDate: date("prep_date"),
    scheduleNotes: text("schedule_notes"),
    extraNotes: text("extra_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("activities_request_idx").on(t.requestId)],
);

export const roomBookings = pgTable(
  "room_bookings",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    bookingDate: date("booking_date").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    purpose: text("purpose"),
    facilityNeeds: text("facility_needs"),
    participantCount: integer("participant_count"),
    status: bookingStatusEnum("status").notNull().default("PENDING"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("bookings_request_idx").on(t.requestId),
    index("bookings_room_idx").on(t.roomId),
    index("bookings_date_idx").on(t.bookingDate),
    index("bookings_status_idx").on(t.status),
  ],
);

// Slot yang ditahan saat booking PENDING — dilindungi exclusion constraint (dibuat via SQL bootstrap)
export const roomBookingSlots = pgTable(
  "room_booking_slots",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => roomBookings.id, { onDelete: "cascade" }),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("HELD"), // HELD | RELEASED
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("slots_room_idx").on(t.roomId),
    index("slots_range_idx").on(t.startAt, t.endAt),
    index("slots_booking_idx").on(t.bookingId),
  ],
);

export const budgets = pgTable(
  "budgets",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    requestId: uuid("request_id")
      .notNull()
      .unique()
      .references(() => requests.id, { onDelete: "cascade" }),
    fundingSource: varchar("funding_source", { length: 200 }),
    fundStatus: fundStatusEnum("fund_status").notNull().default("UNKNOWN"),
    estimatedAmount: numeric("estimated_amount", { precision: 18, scale: 2 }).default("0"),
    requestedAmount: numeric("requested_amount", { precision: 18, scale: 2 }).default("0"),
    approvedAmount: numeric("approved_amount", { precision: 18, scale: 2 }),
    notes: text("notes"),
    decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("budgets_request_idx").on(t.requestId)],
);

export const activityRequirements = pgTable(
  "activity_requirements",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    requestId: uuid("request_id")
      .notNull()
      .unique()
      .references(() => requests.id, { onDelete: "cascade" }),
    items: jsonb("items")
      .$type<
        Array<{
          key: string;
          label: string;
          quantity: number | null;
          detail: Record<string, unknown>;
        }>
      >()
      .notNull()
      .default(sql`'[]'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("requirements_request_idx").on(t.requestId)],
);

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    docType: docTypeEnum("doc_type").notNull().default("LAINNYA"),
    title: varchar("title", { length: 255 }).notNull(),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    storagePath: text("storage_path").notNull(),
    mimeType: varchar("mime_type", { length: 120 }).notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    version: integer("version").notNull().default(1),
    isLatest: boolean("is_latest").notNull().default(true),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("documents_request_idx").on(t.requestId),
    index("documents_type_idx").on(t.docType),
  ],
);

export const committees = pgTable("committees", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  requestId: uuid("request_id")
    .notNull()
    .references(() => requests.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 200 }).notNull(), // nama panitia / jabatan
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const committeeMembers = pgTable(
  "committee_members",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    committeeId: uuid("committee_id")
      .notNull()
      .references(() => committees.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    name: varchar("name", { length: 200 }).notNull(),
    role: varchar("role", { length: 120 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("committee_members_committee_idx").on(t.committeeId)],
);

export const approvals = pgTable(
  "approvals",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    action: varchar("action", { length: 60 }).notNull(), // SUBMIT, VERIFY, REVISION, APPROVE, REJECT, CANCEL, COMMENT...
    note: text("note"),
    fromStatus: requestStatusEnum("from_status"),
    toStatus: requestStatusEnum("to_status"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("approvals_request_idx").on(t.requestId),
    index("approvals_actor_idx").on(t.actorId),
  ],
);

export const requestComments = pgTable(
  "request_comments",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    comment: text("comment").notNull(),
    isInternal: boolean("is_internal").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("comments_request_idx").on(t.requestId)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    message: text("message").notNull(),
    link: varchar("link", { length: 300 }),
    type: varchar("type", { length: 40 }).notNull().default("INFO"), // INFO, SUCCESS, WARNING, ERROR
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("notifications_user_idx").on(t.userId),
    index("notifications_read_idx").on(t.userId, t.isRead),
  ],
);

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorEmail: varchar("actor_email", { length: 255 }),
    action: varchar("action", { length: 100 }).notNull(),
    entityType: varchar("entity_type", { length: 60 }),
    entityId: uuid("entity_id"),
    detail: jsonb("detail").$type<Record<string, unknown>>(),
    ip: varchar("ip", { length: 60 }),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("activity_logs_actor_idx").on(t.actorId),
    index("activity_logs_entity_idx").on(t.entityType, t.entityId),
    index("activity_logs_created_idx").on(t.createdAt),
  ],
);

export const internalTasks = pgTable(
  "internal_tasks",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    requestId: uuid("request_id").references(() => requests.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    picUserId: uuid("pic_user_id").references(() => users.id, { onDelete: "set null" }),
    dueDate: date("due_date"),
    status: taskStatusEnum("status").notNull().default("PENDING"),
    notes: text("notes"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("tasks_request_idx").on(t.requestId),
    index("tasks_pic_idx").on(t.picUserId),
    index("tasks_status_idx").on(t.status),
  ],
);

export const holidays = pgTable(
  "holidays",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    date: date("date").notNull().unique(),
    name: varchar("name", { length: 200 }).notNull(),
    type: varchar("type", { length: 30 }).notNull().default("NASIONAL"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("holidays_date_idx").on(t.date)],
);

export const emailLogs = pgTable(
  "email_logs",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    toEmail: varchar("to_email", { length: 255 }).notNull(),
    subject: varchar("subject", { length: 300 }).notNull(),
    body: text("body"),
    status: varchar("status", { length: 30 }).notNull(), // SENT | FAILED | SKIPPED_NO_SMTP
    error: text("error"),
    requestId: uuid("request_id").references(() => requests.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("email_logs_request_idx").on(t.requestId)],
);

export const systemSettings = pgTable("system_settings", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  description: text("description"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
});

/* ============================= RELATIONS (optional, untuk query) ============================= */

import { relations } from "drizzle-orm";

export const usersRelations = relations(users, ({ many, one }) => ({
  userRoles: many(userRoles),
  department: one(departments, { fields: [users.departmentId], references: [departments.id] }),
  sessions: many(sessions),
}));

export const rolesRelations = relations(roles, ({ many }) => ({
  userRoles: many(userRoles),
}));

export const requestsRelations = relations(requests, ({ one, many }) => ({
  creator: one(users, { fields: [requests.createdBy], references: [users.id] }),
  activity: one(activities, { fields: [requests.id], references: [activities.requestId] }),
  bookings: many(roomBookings),
  budget: one(budgets, { fields: [requests.id], references: [budgets.requestId] }),
  requirements: one(activityRequirements, {
    fields: [requests.id],
    references: [activityRequirements.requestId],
  }),
  documents: many(documents),
  approvals: many(approvals),
  comments: many(requestComments),
}));

export const roomsRelations = relations(rooms, ({ one, many }) => ({
  building: one(buildings, { fields: [rooms.buildingId], references: [buildings.id] }),
  rules: many(roomRules),
  bookings: many(roomBookings),
}));
