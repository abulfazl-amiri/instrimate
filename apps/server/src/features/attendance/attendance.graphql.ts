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

@InputType()
export class AttendanceRecordInput {
  @Field(() => ID)
  studentId!: string;

  @Field(() => AttendanceStatus)
  status!: AttendanceStatus;

  @Field(() => String, { nullable: true })
  note?: string | null;
}

@ObjectType()
export class AttendanceRecord {
  @Field(() => ID)
  studentId!: string;

  @Field(() => String)
  studentName!: string;

  @Field(() => AttendanceStatus, { nullable: true })
  status!: string | null;

  @Field(() => String, { nullable: true })
  note!: string | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  markedAt!: Date | null;
}
