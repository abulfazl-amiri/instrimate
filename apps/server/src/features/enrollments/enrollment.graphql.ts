import { Field, ID, ObjectType } from "@nestjs/graphql";

@ObjectType()
export class Enrollment {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  classId!: string;

  @Field(() => ID)
  studentId!: string;
}
