import {
  Field,
  GraphQLISODateTime,
  ID,
  InputType,
  Int,
  ObjectType,
} from "@nestjs/graphql";

import { ClassSessionStatus } from "../class-sessions/class-session.graphql.js";

@InputType()
export class TeacherDashboardFilterInput {
  @Field(() => GraphQLISODateTime)
  from!: Date;

  @Field(() => GraphQLISODateTime)
  to!: Date;
}

@ObjectType()
export class TeacherDashboardAttendanceSummary {
  @Field(() => Int)
  enrolled!: number;

  @Field(() => Int)
  present!: number;

  @Field(() => Int)
  absent!: number;

  @Field(() => Int)
  late!: number;

  @Field(() => Int)
  excused!: number;

  @Field(() => Int)
  unmarked!: number;
}

@ObjectType()
export class TeacherDashboardSession {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  classId!: string;

  @Field()
  className!: string;

  @Field(() => GraphQLISODateTime)
  startsAt!: Date;

  @Field(() => GraphQLISODateTime, { nullable: true })
  endsAt!: Date | null;

  @Field(() => String, { nullable: true })
  topic!: string | null;

  @Field(() => ClassSessionStatus)
  status!: string;

  @Field(() => TeacherDashboardAttendanceSummary)
  attendance!: TeacherDashboardAttendanceSummary;
}

@ObjectType()
export class TeacherDashboard {
  @Field(() => Int)
  activeClassCount!: number;

  @Field(() => Int)
  enrolledStudentCount!: number;

  @Field(() => [TeacherDashboardSession])
  todaySessions!: TeacherDashboardSession[];

  @Field(() => TeacherDashboardSession, { nullable: true })
  nextSession!: TeacherDashboardSession | null;
}
