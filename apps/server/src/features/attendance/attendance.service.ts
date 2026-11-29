import { Injectable } from "@nestjs/common";
import * as z from "zod";

import AppError from "../../common/errors/app-error.js";
import { PrismaService } from "../../database/prisma.service.js";
import type { AttendanceRecord } from "./attendance.graphql.js";
import type { MarkAttendanceInput } from "./attendance.schema.js";

const SESSION_NOT_FOUND = "ClassSession not found";
const STUDENT_NOT_ENROLLED = "Student not enrolled";

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  async mark(teacherId: string, input: MarkAttendanceInput): Promise<boolean> {
    if (!z.uuid().safeParse(input.classSessionId).success) {
      throw new AppError(SESSION_NOT_FOUND, 404);
    }

    const session = await this.prisma.classSession.findFirst({
      where: { id: input.classSessionId, class: { teacherId } },
      select: { id: true, classId: true },
    });
    if (!session) throw new AppError(SESSION_NOT_FOUND, 404);

    const studentIds = [...new Set(input.records.map((record) => record.studentId))];
    if (studentIds.length > 0) {
      const enrolled = await this.prisma.enrollment.findMany({
        where: { classId: session.classId, studentId: { in: studentIds } },
        select: { studentId: true },
      });
      const enrolledIds = new Set(enrolled.map((record) => record.studentId));
      const invalidStudentIds = studentIds.filter((studentId) => !enrolledIds.has(studentId));

      if (invalidStudentIds.length > 0) {
        throw new AppError(STUDENT_NOT_ENROLLED, 422, invalidStudentIds.map((studentId) => ({
          path: ["records"],
          code: "custom",
          message: `${STUDENT_NOT_ENROLLED}: ${studentId}`,
        })));
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await Promise.all(input.records.map((record) =>
        tx.attendance.upsert({
          where: {
            classSessionId_studentId: {
              classSessionId: session.id,
              studentId: record.studentId,
            },
          },
          create: {
            classSessionId: session.id,
            studentId: record.studentId,
            status: record.status,
            note: record.note ?? null,
          },
          update: {
            status: record.status,
            note: record.note ?? null,
            markedAt: new Date(),
          },
        }),
      ));
    });

    return true;
  }

  async get(teacherId: string, classSessionId: string): Promise<AttendanceRecord[]> {
    if (!z.uuid().safeParse(classSessionId).success) {
      throw new AppError(SESSION_NOT_FOUND, 404);
    }

    const session = await this.prisma.classSession.findFirst({
      where: { id: classSessionId, class: { teacherId } },
      select: { id: true, classId: true },
    });
    if (!session) throw new AppError(SESSION_NOT_FOUND, 404);

    const [students, attendance] = await Promise.all([
      this.prisma.student.findMany({
        where: {
          teacherId,
          enrollments: { some: { classId: session.classId } },
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
      this.prisma.attendance.findMany({
        where: { classSessionId: session.id },
      }),
    ]);
    const markedByStudent = new Map(attendance.map((record) => [record.studentId, record]));

    return students.map((student) => {
      const record = markedByStudent.get(student.id);
      return {
        studentId: student.id,
        studentName: student.name,
        status: record?.status ?? null,
        note: record?.note ?? null,
        markedAt: record?.markedAt ?? null,
      };
    });
  }
}
