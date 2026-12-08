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

const registrationFields = {
  registrationFee: z.number().finite().min(0).nullish(),
  registrationStart: z.date().nullish(),
  registrationEnd: z.date().nullish(),
};

const validateRegistrationDates = <T extends {
  registrationStart?: Date | null;
  registrationEnd?: Date | null;
}>(schema: z.ZodType<T>) =>
  schema.superRefine((input, ctx) => {
    if (
      input.registrationStart &&
      input.registrationEnd &&
      input.registrationEnd < input.registrationStart
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationEnd"],
        message: "Registration end must not be before its start",
      });
    }
  });

export const createStudentSchema = validateRegistrationDates(z.object({
  name: nameField,
  phone: phoneField,
  guardianName: optionalNameField,
  guardianPhone: phoneField,
  fatherName: optionalNameField,
  registrationId: z.string().trim().max(100).nullish(),
  ...registrationFields,
  profileNote: z.string().trim().max(1000).nullish(),
  legacyId: z.string().trim().min(1).max(100).nullish(),
}));

export const updateStudentSchema = validateRegistrationDates(z.object({
  name: nameField.optional(),
  phone: phoneField,
  guardianName: optionalNameField,
  guardianPhone: phoneField,
  fatherName: optionalNameField,
  registrationId: z.string().trim().max(100).nullish(),
  ...registrationFields,
  profileNote: z.string().trim().max(1000).nullish(),
}));

export const renewStudentRegistrationSchema =
  validateRegistrationDates(z.object(registrationFields));

export const updateRegistrationHistorySchema = renewStudentRegistrationSchema;
export const createRegistrationHistorySchema = validateRegistrationDates(z.object({
  ...registrationFields,
  legacyId: z.string().trim().min(1).max(150).nullish(),
}));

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
export type RenewStudentRegistrationInput = z.infer<typeof renewStudentRegistrationSchema>;
export type UpdateRegistrationHistoryInput = z.infer<typeof updateRegistrationHistorySchema>;
export type CreateRegistrationHistoryInput = z.infer<typeof createRegistrationHistorySchema>;
export type StudentFilterInput = z.infer<typeof studentFilterSchema>;
