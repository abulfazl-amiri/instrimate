import {
  Field,
  Float,
  GraphQLISODateTime,
  ID,
  InputType,
  Int,
  ObjectType,
} from "@nestjs/graphql";

@ObjectType()
export class Student {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  teacherId!: string;

  @Field()
  name!: string;

  @Field(() => String, { nullable: true })
  phone!: string | null;

  @Field(() => String, { nullable: true })
  guardianName!: string | null;

  @Field(() => String, { nullable: true })
  guardianPhone!: string | null;

  @Field(() => String, { nullable: true })
  fatherName!: string | null;

  @Field(() => String, { nullable: true })
  registrationId!: string | null;

  @Field(() => Float, { nullable: true })
  registrationFee!: number | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  registrationStart!: Date | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  registrationEnd!: Date | null;

  @Field(() => String, { nullable: true })
  profileNote!: string | null;

  @Field(() => String, { nullable: true })
  legacyId!: string | null;

  @Field(() => GraphQLISODateTime)
  createdAt!: Date;

  @Field(() => GraphQLISODateTime)
  updatedAt!: Date;
}

@ObjectType()
export class StudentRegistration {
  @Field(() => ID)
  id!: string;

  @Field(() => Float, { nullable: true })
  registrationFee!: number | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  registrationStart!: Date | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  registrationEnd!: Date | null;

  @Field(() => GraphQLISODateTime)
  archivedAt!: Date;

  @Field(() => String, { nullable: true })
  legacyId!: string | null;
}

@ObjectType()
export class StudentsResult {
  @Field(() => [Student])
  items!: Student[];

  @Field(() => Int)
  totalCount!: number;

  @Field(() => Int)
  page!: number;

  @Field(() => Int)
  limit!: number;
}

@InputType()
export class StudentFilterInput {
  @Field({ nullable: true })
  search?: string;

  @Field(() => Int, { nullable: true })
  limit?: number;

  @Field(() => Int, { nullable: true })
  page?: number;

  @Field({ nullable: true })
  sort?: string;
}

@InputType()
export class CreateStudentInput {
  @Field()
  name!: string;

  @Field(() => String, { nullable: true })
  phone?: string | null;

  @Field(() => String, { nullable: true })
  guardianName?: string | null;

  @Field(() => String, { nullable: true })
  guardianPhone?: string | null;

  @Field(() => String, { nullable: true })
  fatherName?: string | null;

  @Field(() => String, { nullable: true })
  registrationId?: string | null;

  @Field(() => Float, { nullable: true })
  registrationFee?: number | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  registrationStart?: Date | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  registrationEnd?: Date | null;

  @Field(() => String, { nullable: true })
  profileNote?: string | null;

  @Field(() => String, { nullable: true })
  legacyId?: string | null;
}

@InputType()
export class UpdateStudentInput {
  @Field({ nullable: true })
  name?: string;

  @Field(() => String, { nullable: true })
  phone?: string | null;

  @Field(() => String, { nullable: true })
  guardianName?: string | null;

  @Field(() => String, { nullable: true })
  guardianPhone?: string | null;

  @Field(() => String, { nullable: true })
  fatherName?: string | null;

  @Field(() => String, { nullable: true })
  registrationId?: string | null;

  @Field(() => Float, { nullable: true })
  registrationFee?: number | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  registrationStart?: Date | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  registrationEnd?: Date | null;

  @Field(() => String, { nullable: true })
  profileNote?: string | null;
}

@InputType()
export class StudentRegistrationInput {
  @Field(() => Float, { nullable: true })
  registrationFee?: number | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  registrationStart?: Date | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  registrationEnd?: Date | null;

  @Field(() => String, { nullable: true })
  legacyId?: string | null;
}
