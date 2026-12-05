import { Module } from "@nestjs/common";

import { SecurityModule } from "../../common/security/security.module.js";
import { RedisModule } from "../../infrastructure/redis/redis.module.js";
import { TeacherDashboardResolver } from "./teacher-dashboard.resolver.js";
import { TeacherDashboardService } from "./teacher-dashboard.service.js";

@Module({
  imports: [SecurityModule, RedisModule],
  providers: [TeacherDashboardResolver, TeacherDashboardService],
})
export class TeacherDashboardModule {}
