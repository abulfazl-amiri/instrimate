import { Module } from "@nestjs/common";

import { SecurityModule } from "../../common/security/security.module.js";
import { RedisModule } from "../../infrastructure/redis/redis.module.js";
import { ClassesResolver } from "./classes.resolver.js";
import { ClassesService } from "./classes.service.js";
import { EnrollmentsModule } from "../enrollments/enrollments.module.js";

@Module({
  imports: [SecurityModule, RedisModule, EnrollmentsModule],
  providers: [ClassesResolver, ClassesService],
  exports: [ClassesService],
})
export class ClassesModule {}
