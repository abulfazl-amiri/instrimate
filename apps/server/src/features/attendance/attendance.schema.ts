import * as z from "zod";

export const attendanceStatusSchema = z.enum(["PRESENT", "ABSENT", "LATE", "EXCUSED"], {
  error: "Invalid status",
});

export const attendanceRecordSchema = z.object({
  studentId: z.uuid(),
  status: attendanceStatusSchema,
  note: z
    .string({ error: "Must be a string" })
    .trim()
    .max(200, { error: "Note can't be more than 200 chars" })
    .nullish(),
  performance: z.enum(["EXCELLENT", "GOOD", "WEAK"]).nullish(),
  homework: z.enum(["DONE", "INCOMPLETE", "NOT_DONE", "NO_HOMEWORK"]).nullish(),
});

const reportEntrySchema = z.object({
  studentId: z.uuid(),
  status: attendanceStatusSchema,
  note: z.string().trim().max(200).nullish(),
  performance: z.enum(["EXCELLENT", "GOOD", "WEAK"]).nullish(),
  homework: z.enum(["DONE", "INCOMPLETE", "NOT_DONE", "NO_HOMEWORK"]).nullish(),
  expectedUpdatedAt: z.date().nullish(),
});

export const saveDailyReportSchema = z.object({
  classId: z.uuid(),
  date: z.iso.date(),
  records: z.array(reportEntrySchema).superRefine((records, ctx) => {
    const ids = records.map((record) => record.studentId);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", message: "Student IDs must be unique" });
    }
  }),
});

export const dailyReportQuerySchema = z.object({
  classId: z.uuid(),
  date: z.iso.date(),
});

export const markAttendanceSchema = z.object({
  classSessionId: z.uuid(),
  records: z.array(attendanceRecordSchema),
});

export const attendanceQuerySchema = z.uuid();

export type MarkAttendanceInput = z.infer<typeof markAttendanceSchema>;
export type AttendanceRecordInput = z.infer<typeof attendanceRecordSchema>;
export type SaveDailyReportInput = z.infer<typeof saveDailyReportSchema>;
export type DailyReportQuery = z.infer<typeof dailyReportQuerySchema>;
