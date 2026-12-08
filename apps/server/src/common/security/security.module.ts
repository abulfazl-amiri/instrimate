import { Module } from "@nestjs/common";

import {
  AccessTokenGuard,
  AdminGuard,
  RefreshTokenGuard,
  SudoTokenGuard,
  TeacherGuard,
} from "./auth.guards.js";
import { RedisModule } from "../../infrastructure/redis/redis.module.js";

@Module({
  imports: [RedisModule],
  providers: [AccessTokenGuard, AdminGuard, RefreshTokenGuard, SudoTokenGuard, TeacherGuard],
  exports: [AccessTokenGuard, AdminGuard, RefreshTokenGuard, SudoTokenGuard, TeacherGuard],
})
export class SecurityModule {}
