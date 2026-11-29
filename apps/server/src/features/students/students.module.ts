import { Module } from "@nestjs/common";

import { SecurityModule } from "../../common/security/security.module.js";
import { RedisModule } from "../../infrastructure/redis/redis.module.js";
import { StudentsResolver } from "./students.resolver.js";
import { StudentsService } from "./students.service.js";
import { EnrollmentsModule } from "../enrollments/enrollments.module.js";

@Module({
  imports: [SecurityModule, RedisModule, EnrollmentsModule],
  providers: [StudentsResolver, StudentsService],
  exports: [StudentsService],
})
export class StudentsModule {}
