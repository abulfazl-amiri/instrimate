import { Module } from "@nestjs/common";

import { SecurityModule } from "../../common/security/security.module.js";
import { RedisModule } from "../../infrastructure/redis/redis.module.js";
import { ClassSchedulesResolver } from "./class-schedules.resolver.js";
import { ClassSchedulesService } from "./class-schedules.service.js";

@Module({
  imports: [SecurityModule, RedisModule],
  providers: [ClassSchedulesResolver, ClassSchedulesService],
  exports: [ClassSchedulesService],
})
export class ClassSchedulesModule {}
