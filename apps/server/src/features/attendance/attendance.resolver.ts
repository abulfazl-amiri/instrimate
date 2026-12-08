import { UseGuards } from "@nestjs/common";
import { Args, ID, Mutation, Query, Resolver } from "@nestjs/graphql";

import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe.js";
import type { AuthUser } from "../../common/security/auth-user.type.js";
import { AccessTokenGuard, TeacherGuard } from "../../common/security/auth.guards.js";
import { CurrentUser } from "../../common/security/current-user.decorator.js";
import { AttendanceRecord, AttendanceRecordInput } from "./attendance.graphql.js";
import { attendanceQuerySchema, attendanceRecordSchema } from "./attendance.schema.js";
import type { MarkAttendanceInput } from "./attendance.schema.js";
import { AttendanceService } from "./attendance.service.js";
import * as z from "zod";

@Resolver()
@UseGuards(AccessTokenGuard, TeacherGuard)
export class AttendanceResolver {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Mutation(() => Boolean)
  markAttendance(
    @CurrentUser() user: AuthUser,
    @Args("classSessionId", { type: () => ID }, new ZodValidationPipe(z.uuid()))
    classSessionId: string,
    @Args(
      "records",
      { type: () => [AttendanceRecordInput] },
      new ZodValidationPipe(z.array(attendanceRecordSchema)),
    )
    records: AttendanceRecordInput[],
  ): Promise<boolean> {
    const input: MarkAttendanceInput = {
      classSessionId,
      records,
    };
    return this.attendanceService.mark(user.id, input);
  }

  @Query(() => [AttendanceRecord])
  attendance(
    @CurrentUser() user: AuthUser,
    @Args("classSessionId", { type: () => ID }, new ZodValidationPipe(attendanceQuerySchema))
    classSessionId: string,
  ): Promise<AttendanceRecord[]> {
    return this.attendanceService.get(user.id, classSessionId);
  }
}
