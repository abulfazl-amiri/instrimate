import {
  Field,
  GraphQLISODateTime,
  ID,
  InputType,
  Int,
  ObjectType,
  registerEnumType,
} from "@nestjs/graphql";

export enum ClassSessionStatus {
  SCHEDULED = "SCHEDULED",
  HELD = "HELD",
  CANCELLED = "CANCELLED",
}

registerEnumType(ClassSessionStatus, { name: "ClassSessionStatus" });

@ObjectType()
export class ClassSession {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  classId!: string;

  @Field(() => GraphQLISODateTime)
  startsAt!: Date;

  @Field(() => GraphQLISODateTime, { nullable: true })
  endsAt!: Date | null;

  @Field(() => String, { nullable: true })
  topic!: string | null;

  @Field(() => ClassSessionStatus)
  status!: string;

  @Field(() => GraphQLISODateTime)
  createdAt!: Date;

  @Field(() => GraphQLISODateTime)
  updatedAt!: Date;
}

@ObjectType()
export class ClassSessionsResult {
  @Field(() => Int)
  results!: number;

  @Field(() => [ClassSession])
  data!: ClassSession[];

  @Field(() => Int)
  totalCount!: number;

  @Field(() => Int)
  page!: number;

  @Field(() => Int)
  limit!: number;

  @Field(() => Int)
  totalPages!: number;

  @Field()
  hasNextPage!: boolean;

  @Field()
  hasPreviousPage!: boolean;
}

@InputType()
export class ClassSessionFilterInput {
  @Field(() => GraphQLISODateTime, { nullable: true })
  from?: Date;

  @Field(() => GraphQLISODateTime, { nullable: true })
  to?: Date;

  @Field(() => Int, { nullable: true })
  limit?: number;

  @Field(() => Int, { nullable: true })
  page?: number;

  @Field({ nullable: true })
  sort?: string;
}

@InputType()
export class CreateClassSessionInput {
  @Field(() => ID)
  classId!: string;

  @Field(() => GraphQLISODateTime)
  startsAt!: Date;

  @Field(() => GraphQLISODateTime, { nullable: true })
  endsAt?: Date | null;

  @Field(() => String, { nullable: true })
  topic?: string | null;

  @Field(() => ClassSessionStatus, { nullable: true })
  status?: ClassSessionStatus;
}

@InputType()
export class UpdateClassSessionInput {
  @Field(() => GraphQLISODateTime, { nullable: true })
  startsAt?: Date;

  @Field(() => GraphQLISODateTime, { nullable: true })
  endsAt?: Date | null;

  @Field(() => String, { nullable: true })
  topic?: string | null;

  @Field(() => ClassSessionStatus, { nullable: true })
  status?: ClassSessionStatus;
}
