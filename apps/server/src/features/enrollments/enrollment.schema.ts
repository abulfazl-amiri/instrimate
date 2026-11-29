import * as z from "zod";

export const enrollmentSchema = z.object({
  classId: z.uuid(),
  studentId: z.uuid(),
});

export type EnrollmentInput = z.infer<typeof enrollmentSchema>;
