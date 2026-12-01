import { UseGuards } from "@nestjs/common";
import { Args, ID, Int, Mutation, Query, Resolver } from "@nestjs/graphql";

import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe.js";
import type { AuthUser } from "../../common/security/auth-user.type.js";
import { AccessTokenGuard, TeacherGuard } from "../../common/security/auth.guards.js";
import { CurrentUser } from "../../common/security/current-user.decorator.js";
import {
  ClassSchedule,
  CreateClassScheduleInput,
  UpdateClassScheduleInput,
} from "./class-schedule.graphql.js";
import {
  classScheduleIdSchema,
  createClassScheduleSchema,
  updateClassScheduleSchema,
} from "./class-schedule.schema.js";
import { ClassSchedulesService } from "./class-schedules.service.js";

@Resolver(() => ClassSchedule)
@UseGuards(AccessTokenGuard, TeacherGuard)
export class ClassSchedulesResolver {
  constructor(private readonly schedulesService: ClassSchedulesService) {}

  @Query(() => [ClassSchedule])
  classSchedules(
    @CurrentUser() user: AuthUser,
    @Args("classId", { type: () => ID }) classId: string,
  ) {
    return this.schedulesService.list(user.id, classId);
  }

  @Query(() => ClassSchedule)
  classSchedule(
    @CurrentUser() user: AuthUser,
    @Args("id", { type: () => ID }, new ZodValidationPipe(classScheduleIdSchema)) id: string,
  ) {
    return this.schedulesService.getById(user.id, id);
  }

  @Mutation(() => ClassSchedule)
  createClassSchedule(
    @CurrentUser() user: AuthUser,
    @Args("input", new ZodValidationPipe(createClassScheduleSchema)) input: CreateClassScheduleInput,
  ) {
    return this.schedulesService.create(user.id, input);
  }

  @Mutation(() => ClassSchedule)
  updateClassSchedule(
    @CurrentUser() user: AuthUser,
    @Args("id", { type: () => ID }, new ZodValidationPipe(classScheduleIdSchema)) id: string,
    @Args("input", new ZodValidationPipe(updateClassScheduleSchema)) input: UpdateClassScheduleInput,
  ) {
    return this.schedulesService.updateById(user.id, id, input);
  }

  @Mutation(() => ClassSchedule)
  cancelClassSchedule(
    @CurrentUser() user: AuthUser,
    @Args("id", { type: () => ID }, new ZodValidationPipe(classScheduleIdSchema)) id: string,
  ) {
    return this.schedulesService.cancel(user.id, id);
  }

  @Mutation(() => Boolean)
  async deleteClassSchedule(
    @CurrentUser() user: AuthUser,
    @Args("id", { type: () => ID }, new ZodValidationPipe(classScheduleIdSchema)) id: string,
  ): Promise<boolean> {
    await this.schedulesService.deleteById(user.id, id);
    return true;
  }

  @Mutation(() => Int)
  generateClassScheduleOccurrences(
    @CurrentUser() user: AuthUser,
    @Args("id", { type: () => ID }, new ZodValidationPipe(classScheduleIdSchema)) id: string,
  ): Promise<number> {
    return this.schedulesService.generateForSchedule(user.id, id);
  }
}
