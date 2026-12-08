import * as z from "zod";

export const teacherDashboardFilterSchema = z
  .object({
    from: z.date(),
    to: z.date(),
  })
  .superRefine(({ from, to }, context) => {
    const duration = to.getTime() - from.getTime();
    if (duration <= 0 || duration > 26 * 60 * 60 * 1000) {
      context.addIssue({
        code: "custom",
        path: ["to"],
        message: "Dashboard date range must be a positive local day",
      });
    }
  });
