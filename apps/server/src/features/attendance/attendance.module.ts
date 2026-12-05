import { Module } from "@nestjs/common";

import { SecurityModule } from "../../common/security/security.module.js";
import { RedisModule } from "../../infrastructure/redis/redis.module.js";
import { AttendanceResolver } from "./attendance.resolver.js";
import { AttendanceService } from "./attendance.service.js";

@Module({
  imports: [SecurityModule, RedisModule],
  providers: [AttendanceResolver, AttendanceService],
  exports: [AttendanceService],
})
export class AttendanceModule {}
