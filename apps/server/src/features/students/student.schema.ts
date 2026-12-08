import * as z from "zod";

const requiredString = () =>
  z.string({
    error: (issue) => (issue.input === undefined ? "This field is required" : "Must be a string"),
  });

const nameField = requiredString()
  .trim()
  .min(1, { error: "Name can't be empty" })
  .max(100, { error: "Name can't be more than 100 chars" });

const optionalNameField = z
  .string({ error: "Must be a string" })
  .trim()
  .min(1, { error: "Name can't be empty" })
  .max(100, { error: "Name can't be more than 100 chars" })
  .nullish();

const phoneField = z
  .string({ error: "Must be a string" })
  .regex(/^\+?\d{7,15}$/, {
    error: "Phone must contain 7 to 15 digits, optionally prefixed with +",
  })
  .nullish();

export const createStudentSchema = z.object({
  name: nameField,
  phone: phoneField,
  guardianName: optionalNameField,
  guardianPhone: phoneField,
});

export const updateStudentSchema = z.object({
  name: nameField.optional(),
  phone: phoneField,
  guardianName: optionalNameField,
  guardianPhone: phoneField,
});

export const studentFilterSchema = z
  .object({
    search: z.string().optional(),
    limit: z.number().int().optional(),
    page: z.number().int().optional(),
    sort: z.string().optional(),
  })
  .nullish();

export const studentIdSchema = z.uuid();

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
export type StudentFilterInput = z.infer<typeof studentFilterSchema>;
