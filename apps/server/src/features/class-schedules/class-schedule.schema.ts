import * as z from "zod";

const frequencyField = z.enum(["DAILY", "WEEKLY", "MONTHLY"]);

export const createClassScheduleSchema = z
  .object({
    classId: z.uuid(),
    frequency: frequencyField,
    interval: z.number().int().min(1).max(365).default(1),
    weekdays: z.array(z.number().int().min(0).max(6)).max(7).default([]),
    startsAt: z.date(),
    endsAt: z.date().nullish(),
    timezone: z.string().trim().min(1).max(100),
    topic: z.string().trim().max(200).nullish(),
    durationMinutes: z.number().int().min(1).max(1440).nullish(),
  })
  .superRefine((input, ctx) => {
    if (input.endsAt && input.endsAt <= input.startsAt) {
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Ends at must be after starts at" });
    }
    if (input.frequency === "WEEKLY" && input.weekdays.length === 0) {
      ctx.addIssue({ code: "custom", path: ["weekdays"], message: "Weekly schedules require at least one weekday" });
    }
    if (input.frequency !== "WEEKLY" && input.weekdays.length > 0) {
      ctx.addIssue({ code: "custom", path: ["weekdays"], message: "Weekdays can only be used for weekly schedules" });
    }
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: input.timezone });
    } catch {
      ctx.addIssue({ code: "custom", path: ["timezone"], message: "Invalid IANA timezone" });
    }
  });

export const updateClassScheduleSchema = z
  .object({
    frequency: frequencyField.optional(),
    interval: z.number().int().min(1).max(365).optional(),
    weekdays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
    startsAt: z.date().optional(),
    endsAt: z.date().nullish(),
    timezone: z.string().trim().min(1).max(100).optional(),
    topic: z.string().trim().max(200).nullish(),
    durationMinutes: z.number().int().min(1).max(1440).nullish(),
  });

export const classScheduleIdSchema = z.uuid();

export type CreateClassScheduleInput = z.infer<typeof createClassScheduleSchema>;
export type UpdateClassScheduleInput = z.infer<typeof updateClassScheduleSchema>;
