import { UseGuards } from "@nestjs/common";
import { Args, ID, Mutation, Query, Resolver } from "@nestjs/graphql";

import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe.js";
import type { AuthUser } from "../../common/security/auth-user.type.js";
import { AccessTokenGuard, TeacherGuard } from "../../common/security/auth.guards.js";
import { CurrentUser } from "../../common/security/current-user.decorator.js";
import {
  ClassSession,
  ClassSessionFilterInput,
  ClassSessionsResult,
  CreateClassSessionInput,
  UpdateClassSessionInput,
} from "./class-session.graphql.js";
import {
  classSessionFilterSchema,
  classSessionIdSchema,
  createClassSessionSchema,
  updateClassSessionSchema,
} from "./class-session.schema.js";
import { ClassSessionsService } from "./class-sessions.service.js";

@Resolver(() => ClassSession)
@UseGuards(AccessTokenGuard, TeacherGuard)
export class ClassSessionsResolver {
  constructor(private readonly classSessionsService: ClassSessionsService) {}

  @Query(() => ClassSessionsResult)
  classSessions(
    @CurrentUser() user: AuthUser,
    @Args("classId", { type: () => ID }) classId: string,
    @Args(
      "filter",
      { type: () => ClassSessionFilterInput, nullable: true },
      new ZodValidationPipe(classSessionFilterSchema),
    )
    filter?: ClassSessionFilterInput | null,
  ): Promise<ClassSessionsResult> {
    return this.classSessionsService.getFiltered(user.id, classId, filter ?? {});
  }

  @Query(() => ClassSession)
  classSession(
    @CurrentUser() user: AuthUser,
    @Args("id", { type: () => ID }, new ZodValidationPipe(classSessionIdSchema)) id: string,
  ) {
    return this.classSessionsService.getById(user.id, id);
  }

  @Mutation(() => ClassSession)
  createClassSession(
    @CurrentUser() user: AuthUser,
    @Args("input", new ZodValidationPipe(createClassSessionSchema)) input: CreateClassSessionInput,
  ) {
    return this.classSessionsService.create(user.id, input);
  }

  @Mutation(() => ClassSession)
  updateClassSession(
    @CurrentUser() user: AuthUser,
    @Args("id", { type: () => ID }, new ZodValidationPipe(classSessionIdSchema)) id: string,
    @Args("input", new ZodValidationPipe(updateClassSessionSchema)) input: UpdateClassSessionInput,
  ) {
    return this.classSessionsService.updateById(user.id, id, input);
  }

  @Mutation(() => Boolean)
  async deleteClassSession(
    @CurrentUser() user: AuthUser,
    @Args("id", { type: () => ID }, new ZodValidationPipe(classSessionIdSchema)) id: string,
  ): Promise<boolean> {
    await this.classSessionsService.deleteById(user.id, id);
    return true;
  }
}
