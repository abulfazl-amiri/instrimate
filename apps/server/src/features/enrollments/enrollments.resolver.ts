import { UseGuards } from "@nestjs/common";
import { Args, ID, Mutation, Resolver } from "@nestjs/graphql";

import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe.js";
import type { AuthUser } from "../../common/security/auth-user.type.js";
import { AccessTokenGuard, TeacherGuard } from "../../common/security/auth.guards.js";
import { CurrentUser } from "../../common/security/current-user.decorator.js";
import * as z from "zod";
import { EnrollmentsService } from "./enrollments.service.js";
import { reorderClassStudentsSchema } from "./enrollment.schema.js";

@Resolver()
@UseGuards(AccessTokenGuard, TeacherGuard)
export class EnrollmentsResolver {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Mutation(() => Boolean)
  enrollStudent(
    @CurrentUser() user: AuthUser,
    @Args("classId", { type: () => ID }, new ZodValidationPipe(z.uuid())) classId: string,
    @Args("studentId", { type: () => ID }, new ZodValidationPipe(z.uuid())) studentId: string,
  ): Promise<boolean> {
    return this.enrollmentsService.enroll(user.id, { classId, studentId });
  }

  @Mutation(() => Boolean)
  unenrollStudent(
    @CurrentUser() user: AuthUser,
    @Args("classId", { type: () => ID }, new ZodValidationPipe(z.uuid())) classId: string,
    @Args("studentId", { type: () => ID }, new ZodValidationPipe(z.uuid())) studentId: string,
  ): Promise<boolean> {
    return this.enrollmentsService.unenroll(user.id, { classId, studentId });
  }

  @Mutation(() => Boolean)
  reorderClassStudents(
    @CurrentUser() user: AuthUser,
    @Args("classId", { type: () => ID }, new ZodValidationPipe(z.uuid()))
    classId: string,
    @Args(
      "studentIds",
      { type: () => [ID] },
      new ZodValidationPipe(reorderClassStudentsSchema.shape.studentIds),
    )
    studentIds: string[],
  ): Promise<boolean> {
    return this.enrollmentsService.reorderStudents(user.id, { classId, studentIds });
  }
}
