import { Module } from "@nestjs/common";

import { SecurityModule } from "../../common/security/security.module.js";
import { RedisModule } from "../../infrastructure/redis/redis.module.js";
import { StudentsResolver } from "./students.resolver.js";
import { StudentsService } from "./students.service.js";

@Module({
  imports: [SecurityModule, RedisModule],
  providers: [StudentsResolver, StudentsService],
  exports: [StudentsService],
})
export class StudentsModule {}
