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
});

export const markAttendanceSchema = z.object({
  classSessionId: z.uuid(),
  records: z.array(attendanceRecordSchema),
});

export const attendanceQuerySchema = z.uuid();

export type MarkAttendanceInput = z.infer<typeof markAttendanceSchema>;
export type AttendanceRecordInput = z.infer<typeof attendanceRecordSchema>;
