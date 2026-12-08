import * as z from "zod";

export const enrollmentSchema = z.object({
  classId: z.uuid(),
  studentId: z.uuid(),
});

export const reorderClassStudentsSchema = z.object({
  classId: z.uuid(),
  studentIds: z.array(z.uuid()).max(500).refine(
    (studentIds) => new Set(studentIds).size === studentIds.length,
    "Student IDs must be unique",
  ),
});

export type EnrollmentInput = z.infer<typeof enrollmentSchema>;
export type ReorderClassStudentsInput = z.infer<typeof reorderClassStudentsSchema>;
