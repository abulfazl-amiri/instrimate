import { Body, Controller, HttpCode, HttpStatus, Post, ServiceUnavailableException } from "@nestjs/common";
import * as z from "zod";

import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe.js";
import { PrismaService } from "../../database/prisma.service.js";

const waitlistSchema = z.object({
  email: z.string().trim().toLowerCase().max(320).pipe(z.email()),
});

@Controller("waitlist")
export class WaitlistController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async join(@Body(new ZodValidationPipe(waitlistSchema)) { email }: z.infer<typeof waitlistSchema>): Promise<void> {
    try {
      await this.prisma.proWaitlistEntry.createMany({ data: [{ email }], skipDuplicates: true });
    } catch {
      throw new ServiceUnavailableException("Unable to register for the waitlist");
    }
  }
}
