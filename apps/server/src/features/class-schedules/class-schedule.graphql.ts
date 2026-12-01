import {
  Field,
  GraphQLISODateTime,
  ID,
  InputType,
  Int,
  ObjectType,
  registerEnumType,
} from "@nestjs/graphql";

export enum ClassScheduleFrequency {
  DAILY = "DAILY",
  WEEKLY = "WEEKLY",
  MONTHLY = "MONTHLY",
}

export enum ClassScheduleStatus {
  ACTIVE = "ACTIVE",
  CANCELLED = "CANCELLED",
}

registerEnumType(ClassScheduleFrequency, { name: "ClassScheduleFrequency" });
registerEnumType(ClassScheduleStatus, { name: "ClassScheduleStatus" });

@ObjectType()
export class ClassSchedule {
  @Field(() => ID) id!: string;
  @Field(() => ID) classId!: string;
  @Field(() => ClassScheduleFrequency) frequency!: ClassScheduleFrequency;
  @Field(() => Int) interval!: number;
  @Field(() => [Int]) weekdays!: number[];
  @Field(() => GraphQLISODateTime) startsAt!: Date;
  @Field(() => GraphQLISODateTime, { nullable: true }) endsAt!: Date | null;
  @Field(() => String) timezone!: string;
  @Field(() => String, { nullable: true }) topic!: string | null;
  @Field(() => Int, { nullable: true }) durationMinutes!: number | null;
  @Field(() => ClassScheduleStatus) status!: ClassScheduleStatus;
  @Field(() => GraphQLISODateTime) createdAt!: Date;
  @Field(() => GraphQLISODateTime) updatedAt!: Date;
}

@InputType()
export class CreateClassScheduleInput {
  @Field(() => ID) classId!: string;
  @Field(() => ClassScheduleFrequency) frequency!: ClassScheduleFrequency;
  @Field(() => Int, { defaultValue: 1 }) interval!: number;
  @Field(() => [Int], { defaultValue: [] }) weekdays!: number[];
  @Field(() => GraphQLISODateTime) startsAt!: Date;
  @Field(() => GraphQLISODateTime, { nullable: true }) endsAt?: Date | null;
  @Field(() => String) timezone!: string;
  @Field(() => String, { nullable: true }) topic?: string | null;
  @Field(() => Int, { nullable: true }) durationMinutes?: number | null;
}

@InputType()
export class UpdateClassScheduleInput {
  @Field(() => ClassScheduleFrequency, { nullable: true }) frequency?: ClassScheduleFrequency;
  @Field(() => Int, { nullable: true }) interval?: number;
  @Field(() => [Int], { nullable: true }) weekdays?: number[];
  @Field(() => GraphQLISODateTime, { nullable: true }) startsAt?: Date;
  @Field(() => GraphQLISODateTime, { nullable: true }) endsAt?: Date | null;
  @Field(() => String, { nullable: true }) timezone?: string;
  @Field(() => String, { nullable: true }) topic?: string | null;
  @Field(() => Int, { nullable: true }) durationMinutes?: number | null;
}
