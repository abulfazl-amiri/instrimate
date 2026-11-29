import { Module } from "@nestjs/common";

import { SecurityModule } from "../../common/security/security.module.js";
import { RedisModule } from "../../infrastructure/redis/redis.module.js";
import { EnrollmentsResolver } from "./enrollments.resolver.js";
import { EnrollmentsService } from "./enrollments.service.js";

@Module({
  imports: [SecurityModule, RedisModule],
  providers: [EnrollmentsResolver, EnrollmentsService],
  exports: [EnrollmentsService],
})
export class EnrollmentsModule {}
