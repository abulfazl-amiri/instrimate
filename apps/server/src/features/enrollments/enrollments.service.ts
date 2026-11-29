import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Class, Student } from "@prisma/client";

import AppError from "../../common/errors/app-error.js";
import { PrismaService } from "../../database/prisma.service.js";
import type { EnrollmentInput } from "./enrollment.schema.js";

const CLASS_NOT_FOUND = "Class not found";
const STUDENT_NOT_FOUND = "Student not found";
const ALREADY_ENROLLED = "Student is already enrolled";
const ENROLLMENT_NOT_FOUND = "Enrollment not found";

@Injectable()
export class EnrollmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async enroll(teacherId: string, input: EnrollmentInput): Promise<boolean> {
    await this.assertOwnedRecords(teacherId, input.classId, input.studentId);

    try {
      await this.prisma.enrollment.create({
        data: { classId: input.classId, studentId: input.studentId },
      });
      return true;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError(ALREADY_ENROLLED, 409);
      }
      throw error;
    }
  }

  async unenroll(teacherId: string, input: EnrollmentInput): Promise<boolean> {
    await this.assertOwnedRecords(teacherId, input.classId, input.studentId);

    const { count } = await this.prisma.enrollment.deleteMany({
      where: { classId: input.classId, studentId: input.studentId },
    });
    if (count === 0) throw new AppError(ENROLLMENT_NOT_FOUND, 404);
    return true;
  }

  async getStudents(teacherId: string, classId: string): Promise<Student[]> {
    const found = await this.prisma.class.findFirst({
      where: { id: classId, teacherId },
      select: { id: true },
    });
    if (!found) throw new AppError(CLASS_NOT_FOUND, 404);

    return this.prisma.student.findMany({
      where: {
        teacherId,
        enrollments: { some: { classId } },
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
  }

  async getClasses(teacherId: string, studentId: string): Promise<Class[]> {
    const found = await this.prisma.student.findFirst({
      where: { id: studentId, teacherId },
      select: { id: true },
    });
    if (!found) throw new AppError(STUDENT_NOT_FOUND, 404);

    return this.prisma.class.findMany({
      where: {
        teacherId,
        enrollments: { some: { studentId } },
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
  }

  private async assertOwnedRecords(
    teacherId: string,
    classId: string,
    studentId: string,
  ): Promise<void> {
    const [foundClass, foundStudent] = await Promise.all([
      this.prisma.class.findFirst({ where: { id: classId, teacherId }, select: { id: true } }),
      this.prisma.student.findFirst({
        where: { id: studentId, teacherId },
        select: { id: true },
      }),
    ]);
    if (!foundClass) throw new AppError(CLASS_NOT_FOUND, 404);
    if (!foundStudent) throw new AppError(STUDENT_NOT_FOUND, 404);
  }
}
