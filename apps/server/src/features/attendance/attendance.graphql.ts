import {
  Field,
  GraphQLISODateTime,
  ID,
  InputType,
  ObjectType,
  registerEnumType,
} from "@nestjs/graphql";

export enum AttendanceStatus {
  PRESENT = "PRESENT",
  ABSENT = "ABSENT",
  LATE = "LATE",
  EXCUSED = "EXCUSED",
}

registerEnumType(AttendanceStatus, { name: "AttendanceStatus" });

export enum StudentPerformance {
  EXCELLENT = "EXCELLENT",
  GOOD = "GOOD",
  WEAK = "WEAK",
}

export enum HomeworkStatus {
  DONE = "DONE",
  INCOMPLETE = "INCOMPLETE",
  NOT_DONE = "NOT_DONE",
  NO_HOMEWORK = "NO_HOMEWORK",
}

registerEnumType(StudentPerformance, { name: "StudentPerformance" });
registerEnumType(HomeworkStatus, { name: "HomeworkStatus" });

@InputType()
export class AttendanceRecordInput {
  @Field(() => ID)
  studentId!: string;

  @Field(() => AttendanceStatus)
  status!: AttendanceStatus;

  @Field(() => String, { nullable: true })
  note?: string | null;

  @Field(() => StudentPerformance, { nullable: true })
  performance?: StudentPerformance | null;

  @Field(() => HomeworkStatus, { nullable: true })
  homework?: HomeworkStatus | null;
}

@ObjectType()
export class AttendanceRecord {
  @Field(() => ID)
  studentId!: string;

  @Field(() => String)
  studentName!: string;

  @Field(() => AttendanceStatus, { nullable: true })
  status!: AttendanceStatus | null;

  @Field(() => String, { nullable: true })
  note!: string | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  markedAt!: Date | null;

  @Field(() => StudentPerformance, { nullable: true })
  performance!: StudentPerformance | null;

  @Field(() => HomeworkStatus, { nullable: true })
  homework!: HomeworkStatus | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  updatedAt!: Date | null;
}

@ObjectType()
export class DailyReport {
  @Field(() => ID, { nullable: true })
  sessionId!: string | null;

  @Field(() => [AttendanceRecord])
  records!: AttendanceRecord[];
}

@InputType()
export class DailyReportRecordInput extends AttendanceRecordInput {
  @Field(() => GraphQLISODateTime, { nullable: true })
  expectedUpdatedAt?: Date | null;
}

@InputType()
export class SaveDailyReportInput {
  @Field(() => ID)
  classId!: string;

  @Field()
  date!: string;

  @Field(() => [DailyReportRecordInput])
  records!: DailyReportRecordInput[];
}
