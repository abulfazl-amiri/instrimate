import { Module } from "@nestjs/common";

import { SecurityModule } from "../../common/security/security.module.js";
import { RedisModule } from "../../infrastructure/redis/redis.module.js";
import { ClassSessionsResolver } from "./class-sessions.resolver.js";
import { ClassSessionsService } from "./class-sessions.service.js";

@Module({
  imports: [SecurityModule, RedisModule],
  providers: [ClassSessionsResolver, ClassSessionsService],
  exports: [ClassSessionsService],
})
export class ClassSessionsModule {}
