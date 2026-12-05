import { UseGuards } from "@nestjs/common";
import { Args, Query, Resolver } from "@nestjs/graphql";

import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe.js";
import type { AuthUser } from "../../common/security/auth-user.type.js";
import { AccessTokenGuard, TeacherGuard } from "../../common/security/auth.guards.js";
import { CurrentUser } from "../../common/security/current-user.decorator.js";
import {
  TeacherDashboard,
  TeacherDashboardFilterInput,
} from "./teacher-dashboard.graphql.js";
import { teacherDashboardFilterSchema } from "./teacher-dashboard.schema.js";
import { TeacherDashboardService } from "./teacher-dashboard.service.js";

@Resolver(() => TeacherDashboard)
@UseGuards(AccessTokenGuard, TeacherGuard)
export class TeacherDashboardResolver {
  constructor(private readonly dashboardService: TeacherDashboardService) {}

  @Query(() => TeacherDashboard)
  teacherDashboard(
    @CurrentUser() user: AuthUser,
    @Args(
      "filter",
      { type: () => TeacherDashboardFilterInput },
      new ZodValidationPipe(teacherDashboardFilterSchema),
    )
    filter: TeacherDashboardFilterInput,
  ): Promise<TeacherDashboard> {
    return this.dashboardService.get(user.id, filter.from, filter.to);
  }
}
