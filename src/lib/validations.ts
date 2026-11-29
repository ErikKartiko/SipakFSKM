import { z } from "zod";
import { ACTIVITY_TYPES, DOC_TYPES, FUND_STATUSES, REQUEST_TYPES, REQUIREMENT_KEYS } from "./constants";

export const emailSchema = z.string().email("Format email tidak valid").max(255);
export const passwordSchema = z
  .string()
  .min(8, "Password minimal 8 karakter")
  .max(100)
  .regex(/[A-Za-z]/, "Password harus mengandung huruf")
  .regex(/[0-9]/, "Password harus mengandung angka");

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: z.string().min(3, "Nama lengkap minimal 3 karakter").max(200),
  nipNim: z.string().max(50).optional().or(z.literal("")),
  phone: z.string().max(30).optional().or(z.literal("")),
  departmentId: z.string().uuid().optional().or(z.literal("")),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password wajib diisi"),
});

export const forgotSchema = z.object({ email: emailSchema });
export const resetSchema = z.object({
  token: z.string().min(10),
  password: passwordSchema,
});

export const profileSchema = z.object({
  fullName: z.string().min(3).max(200),
  nipNim: z.string().max(50).optional().or(z.literal("")),
  phone: z.string().max(30).optional().or(z.literal("")),
  departmentId: z.string().uuid().optional().or(z.literal("")),
});

export const userPatchSchema = z.object({
  fullName: z.string().min(3).max(200).optional(),
  nipNim: z.string().max(50).nullable().optional(),
  phone: z.string().max(30).nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().optional(),
  emailVerified: z.boolean().optional(),
});

const ROLE_VALUES = [
  "STUDENT",
  "LECTURER",
  "ADMIN",
  "FACILITY_ADMIN",
  "ACTIVITY_ADMIN",
  "LEADERSHIP",
  "SUPER_ADMIN",
] as const;

export const rolesPatchSchema = z.object({
  roles: z.array(z.enum(ROLE_VALUES)).min(1, "Minimal satu role"),
});

export const buildingSchema = z.object({
  code: z.string().min(2).max(30),
  name: z.string().min(3).max(200),
  description: z.string().optional(),
  floors: z.coerce.number().int().min(1).max(50).default(1),
  isActive: z.boolean().default(true),
});

export const roomSchema = z.object({
  buildingId: z.string().uuid(),
  code: z.string().min(2).max(30),
  name: z.string().min(3).max(200),
  floor: z.coerce.number().int().min(0).max(50).default(1),
  capacity: z.coerce.number().int().min(1, "Kapasitas minimal 1").max(100000),
  facilities: z.array(z.string()).default([]),
  photoUrl: z.string().max(500).optional().or(z.literal("")),
  status: z.enum(["ACTIVE", "MAINTENANCE", "INACTIVE"]).default("ACTIVE"),
  operationalStart: z.string().regex(/^\d{2}:\d{2}$/).default("07:00"),
  operationalEnd: z.string().regex(/^\d{2}:\d{2}$/).default("21:00"),
  isLab: z.boolean().default(false),
  requiresLabApproval: z.boolean().default(false),
  allowedRoles: z.array(z.string()).default([]),
  description: z.string().optional(),
});

export const roomRuleSchema = z.object({
  roomId: z.string().uuid(),
  minDaysBefore: z.coerce.number().int().min(0).nullable().optional(),
  maxHoursPerBooking: z.coerce.number().int().min(1).max(24).nullable().optional(),
  maxAdvanceDays: z.coerce.number().int().min(1).nullable().optional(),
  requiresApproval: z.boolean().default(true),
  description: z.string().optional(),
});

export const blackoutSchema = z.object({
  roomId: z.string().uuid().nullable().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().min(3, "Alasan wajib diisi"),
});

export const requirementItemSchema = z.object({
  key: z.enum(REQUIREMENT_KEYS as unknown as [string, ...string[]]),
  label: z.string(),
  quantity: z.coerce.number().int().min(0).nullable().optional(),
  detail: z.record(z.string(), z.unknown()).default({}),
});

export const bookingItemSchema = z.object({
  roomId: z.string().uuid("Ruangan wajib dipilih"),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal YYYY-MM-DD"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Format jam HH:mm"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Format jam HH:mm"),
  purpose: z.string().max(500).optional(),
  facilityNeeds: z.string().max(500).optional(),
  participantCount: z.coerce.number().int().min(1).optional(),
});

export const requestSchema = z.object({
  type: z.enum(REQUEST_TYPES),
  // identitas
  applicantName: z.string().min(3).max(200),
  applicantNipNim: z.string().max(50).optional().or(z.literal("")),
  applicantEmail: emailSchema.optional().or(z.literal("")),
  applicantPhone: z.string().max(30).optional().or(z.literal("")),
  applicantProdi: z.string().max(200).optional().or(z.literal("")),
  applicantUnit: z.string().max(200).optional().or(z.literal("")),
  picName: z.string().max(200).optional().or(z.literal("")),
  picContact: z.string().max(60).optional().or(z.literal("")),
  // kegiatan
  title: z.string().max(300).optional().or(z.literal("")),
  activityType: z.enum(ACTIVITY_TYPES as unknown as [string, ...string[]]).optional(),
  organizer: z.string().max(200).optional().or(z.literal("")),
  description: z.string().max(5000).optional().or(z.literal("")),
  purpose: z.string().max(3000).optional().or(z.literal("")),
  targetAudience: z.string().max(1000).optional().or(z.literal("")),
  participantCount: z.coerce.number().int().min(0).max(100000).optional(),
  speakerName: z.string().max(200).optional().or(z.literal("")),
  speakerStatus: z.enum(["CONFIRMED", "TENTATIVE", "UNCERTAIN"]).optional(),
  extraNotes: z.string().max(3000).optional().or(z.literal("")),
  // jadwal
  scheduleDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  scheduleEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  prepDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  scheduleNotes: z.string().max(2000).optional().or(z.literal("")),
  // peminjaman ruangan
  bookings: z.array(bookingItemSchema).default([]),
  // anggaran
  fundingSource: z.string().max(200).optional().or(z.literal("")),
  fundStatus: z.enum(FUND_STATUSES as unknown as [string, ...string[]]).optional(),
  estimatedAmount: z.coerce.number().min(0).max(1e15).optional(),
  requestedAmount: z.coerce.number().min(0).max(1e15).optional(),
  budgetNotes: z.string().max(2000).optional().or(z.literal("")),
  // kebutuhan
  requirements: z.array(requirementItemSchema).default([]),
  // draft / submit
  isDraft: z.boolean().default(true),
});

export type RequestInput = z.infer<typeof requestSchema>;

export const commentSchema = z.object({
  comment: z.string().min(1, "Komentar tidak boleh kosong").max(3000),
  isInternal: z.boolean().default(false),
});

export const budgetPatchSchema = z.object({
  fundingSource: z.string().max(200).optional(),
  fundStatus: z.enum(FUND_STATUSES as unknown as [string, ...string[]]).optional(),
  estimatedAmount: z.coerce.number().min(0).optional(),
  requestedAmount: z.coerce.number().min(0).optional(),
  approvedAmount: z.coerce.number().min(0).nullable().optional(),
  notes: z.string().max(2000).optional(),
});

export const taskSchema = z.object({
  requestId: z.string().uuid().nullable().optional(),
  title: z.string().min(3, "Nama tugas minimal 3 karakter").max(255),
  description: z.string().max(2000).optional(),
  picUserId: z.string().uuid().nullable().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
  notes: z.string().max(2000).optional(),
});

export const adminActionSchema = z.object({
  note: z.string().max(3000).optional().or(z.literal("")),
  urgentException: z.boolean().optional(),
  exceptionReason: z.string().max(1000).optional().or(z.literal("")),
});

export const holidaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  name: z.string().min(3).max(200),
  type: z.string().max(30).default("NASIONAL"),
});

export const settingsSchema = z.object({
  emailWhitelistDomains: z.array(z.string().min(3)).default([]),
  minDaysWithTor: z.coerce.number().int().min(0).max(60).default(5),
  minDaysMeeting: z.coerce.number().int().min(0).max(60).default(3),
  maxFileSizeMb: z.coerce.number().int().min(1).max(100).default(10),
  appName: z.string().max(100).default("SIPAK FASILKOM"),
  facultyName: z.string().max(200).default("Fakultas Ilmu Komputer Universitas Jember"),
});

export const docMetaSchema = z.object({
  docType: z.enum(DOC_TYPES as unknown as [string, ...string[]]),
  title: z.string().min(1).max(255),
});

export function isValidTimeRange(start: string, end: string): boolean {
  return start < end;
}
