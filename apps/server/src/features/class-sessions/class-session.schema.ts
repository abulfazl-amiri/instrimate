import * as z from "zod";

const statusField = z.enum(["SCHEDULED", "HELD", "CANCELLED"], {
  error: "Invalid status",
});

const dateField = z.date({ error: "Must be a valid date" });

export const createClassSessionSchema = z
  .object({
    classId: z.uuid(),
    startsAt: dateField,
    endsAt: dateField.nullish(),
    topic: z
      .string({ error: "Must be a string" })
      .trim()
      .max(200, { error: "Topic can't be more than 200 chars" })
      .nullish(),
    status: statusField.optional(),
  })
  .superRefine((input, ctx) => {
    if (input.endsAt && input.endsAt <= input.startsAt) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Ends at must be after starts at",
      });
    }
  });

export const updateClassSessionSchema = z
  .object({
    startsAt: dateField.optional(),
    endsAt: dateField.nullish(),
    topic: z
      .string({ error: "Must be a string" })
      .trim()
      .max(200, { error: "Topic can't be more than 200 chars" })
      .nullish(),
    status: statusField.optional(),
  })
  .superRefine((input, ctx) => {
    if (input.startsAt && input.endsAt && input.endsAt <= input.startsAt) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Ends at must be after starts at",
      });
    }
  });

export const classSessionFilterSchema = z
  .object({
    from: dateField.optional(),
    to: dateField.optional(),
    limit: z.number().int().optional(),
    page: z.number().int().optional(),
    sort: z.string().optional(),
  })
  .nullish();

export const classSessionIdSchema = z.uuid();

export type CreateClassSessionInput = z.infer<typeof createClassSessionSchema>;
export type UpdateClassSessionInput = z.infer<typeof updateClassSessionSchema>;
export type ClassSessionFilterInput = z.infer<typeof classSessionFilterSchema>;
