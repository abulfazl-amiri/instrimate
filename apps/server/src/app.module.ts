import { Module } from "@nestjs/common";
import { ApolloDriver, type ApolloDriverConfig } from "@nestjs/apollo";
import { GraphQLModule } from "@nestjs/graphql";
import { join } from "node:path";
import type { Request, Response } from "express";

import { AppController } from "./app.controller.js";
import { AppResolver } from "./app.resolver.js";
import { PrismaModule } from "./database/prisma.module.js";
import { AuthModule } from "./features/auth/auth.module.js";
import { AttendanceModule } from "./features/attendance/attendance.module.js";
import { ClassesModule } from "./features/classes/classes.module.js";
import { ClassSessionsModule } from "./features/class-sessions/class-sessions.module.js";
import { ClassSchedulesModule } from "./features/class-schedules/class-schedules.module.js";
import { EnrollmentsModule } from "./features/enrollments/enrollments.module.js";
import { StudentsModule } from "./features/students/students.module.js";
import { TeacherDashboardModule } from "./features/teacher-dashboard/teacher-dashboard.module.js";
import { UsersModule } from "./features/users/users.module.js";
import { WaitlistController } from "./features/waitlist/waitlist.controller.js";

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: join(process.cwd(), "schema.gql"),
      sortSchema: true,
      context: ({ req, res }: { req: Request; res: Response }) => ({ req, res }),
    }),
    PrismaModule,
    AuthModule,
    AttendanceModule,
    UsersModule,
    ClassesModule,
    ClassSessionsModule,
    ClassSchedulesModule,
    StudentsModule,
    EnrollmentsModule,
    TeacherDashboardModule,
  ],
  controllers: [AppController, WaitlistController],
  providers: [AppResolver],
})
export default class AppModule {}
