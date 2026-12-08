import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Class, Student } from "@prisma/client";

import AppError from "../../common/errors/app-error.js";
import { PrismaService } from "../../database/prisma.service.js";
import type {
  EnrollmentInput,
  ReorderClassStudentsInput,
} from "./enrollment.schema.js";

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
      const current = await this.prisma.enrollment.aggregate({
        where: { classId: input.classId },
        _max: { position: true },
      });
      await this.prisma.enrollment.create({
        data: {
          classId: input.classId,
          studentId: input.studentId,
          position: (current._max.position ?? -1) + 1,
        },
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

    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        classId,
        student: { teacherId },
      },
      include: { student: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });
    return enrollments.map(({ student }) => student);
  }

  async reorderStudents(
    teacherId: string,
    input: ReorderClassStudentsInput,
  ): Promise<boolean> {
    const foundClass = await this.prisma.class.findFirst({
      where: { id: input.classId, teacherId },
      select: { id: true },
    });
    if (!foundClass) throw new AppError(CLASS_NOT_FOUND, 404);
    const enrolled = await this.prisma.enrollment.findMany({
      where: { classId: input.classId },
      select: { studentId: true },
    });
    if (
      enrolled.length !== input.studentIds.length ||
      enrolled.some(({ studentId }) => !input.studentIds.includes(studentId))
    ) {
      throw new AppError("Roster must contain every enrolled student exactly once", 422);
    }

    await this.prisma.$transaction(async (tx) => {
      for (const [position, studentId] of input.studentIds.entries()) {
        await tx.enrollment.update({
          where: {
            classId_studentId: { classId: input.classId, studentId },
          },
          data: { position },
        });
      }
    });
    return true;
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
