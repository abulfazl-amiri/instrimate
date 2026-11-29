import { UseGuards } from "@nestjs/common";
import { Args, ID, Mutation, Parent, Query, ResolveField, Resolver } from "@nestjs/graphql";

import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe.js";
import type { AuthUser } from "../../common/security/auth-user.type.js";
import { AccessTokenGuard, TeacherGuard } from "../../common/security/auth.guards.js";
import { CurrentUser } from "../../common/security/current-user.decorator.js";
import {
  CreateStudentInput,
  Student,
  StudentFilterInput,
  StudentsResult,
  UpdateStudentInput,
} from "./student.graphql.js";
import {
  createStudentSchema,
  studentFilterSchema,
  studentIdSchema,
  updateStudentSchema,
} from "./student.schema.js";
import { StudentsService } from "./students.service.js";
import { EnrollmentsService } from "../enrollments/enrollments.service.js";
import { Class } from "../classes/class.graphql.js";

@Resolver(() => Student)
@UseGuards(AccessTokenGuard, TeacherGuard)
export class StudentsResolver {
  constructor(
    private readonly studentsService: StudentsService,
    private readonly enrollmentsService: EnrollmentsService,
  ) {}

  @ResolveField(() => [Class])
  classes(@CurrentUser() user: AuthUser, @Parent() studentRecord: Student) {
    return this.enrollmentsService.getClasses(user.id, studentRecord.id);
  }

  @Query(() => StudentsResult)
  students(
    @CurrentUser() user: AuthUser,
    @Args(
      "filter",
      { type: () => StudentFilterInput, nullable: true },
      new ZodValidationPipe(studentFilterSchema),
    )
    filter?: StudentFilterInput | null,
  ): Promise<StudentsResult> {
    return this.studentsService.getFiltered(user.id, filter ?? {});
  }

  @Query(() => Student)
  student(
    @CurrentUser() user: AuthUser,
    @Args("id", { type: () => ID }, new ZodValidationPipe(studentIdSchema)) id: string,
  ) {
    return this.studentsService.getById(user.id, id);
  }

  @Mutation(() => Student)
  createStudent(
    @CurrentUser() user: AuthUser,
    @Args("input", new ZodValidationPipe(createStudentSchema)) input: CreateStudentInput,
  ) {
    return this.studentsService.create(user.id, input);
  }

  @Mutation(() => Student)
  updateStudent(
    @CurrentUser() user: AuthUser,
    @Args("id", { type: () => ID }, new ZodValidationPipe(studentIdSchema)) id: string,
    @Args("input", new ZodValidationPipe(updateStudentSchema)) input: UpdateStudentInput,
  ) {
    return this.studentsService.updateById(user.id, id, input);
  }

  @Mutation(() => Boolean)
  async deleteStudent(
    @CurrentUser() user: AuthUser,
    @Args("id", { type: () => ID }, new ZodValidationPipe(studentIdSchema)) id: string,
  ): Promise<boolean> {
    await this.studentsService.deleteById(user.id, id);
    return true;
  }
}
