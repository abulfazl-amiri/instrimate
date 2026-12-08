import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import * as z from "zod";

import AppError from "../../common/errors/app-error.js";
import { PrismaService } from "../../database/prisma.service.js";
import {
  AttendanceStatus,
  HomeworkStatus,
  StudentPerformance,
  type AttendanceRecord,
} from "./attendance.graphql.js";
import type {
  DailyReportQuery,
  MarkAttendanceInput,
  SaveDailyReportInput,
} from "./attendance.schema.js";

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
            performance: record.performance ?? null,
            homework: record.homework ?? null,
          },
          update: {
            status: record.status,
            note: record.note ?? null,
            performance: record.performance ?? null,
            homework: record.homework ?? null,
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

    const [enrollments, attendance] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: { classId: session.classId, student: { teacherId } },
        include: { student: true },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      }),
      this.prisma.attendance.findMany({
        where: { classSessionId: session.id },
      }),
    ]);
    const markedByStudent = new Map(attendance.map((record) => [record.studentId, record]));

    return enrollments.map(({ student }) => {
      const record = markedByStudent.get(student.id);
      return {
        studentId: student.id,
        studentName: student.name,
        status: record?.status ? AttendanceStatus[record.status] : null,
        note: record?.note ?? null,
        markedAt: record?.markedAt ?? null,
        performance: record?.performance ? StudentPerformance[record.performance] : null,
        homework: record?.homework ? HomeworkStatus[record.homework] : null,
        updatedAt: record?.updatedAt ?? null,
      };
    });
  }

  async getDailyReport(teacherId: string, query: DailyReportQuery) {
    const classRecord = await this.prisma.class.findFirst({
      where: { id: query.classId, teacherId },
      select: { id: true },
    });
    if (!classRecord) throw new AppError("Class not found", 404);

    const reporterDate = new Date(`${query.date}T00:00:00.000Z`);
    const session = await this.prisma.classSession.findUnique({
      where: {
        classId_reporterDate: { classId: query.classId, reporterDate },
      },
      include: { attendance: true },
    });
    const enrollments = await this.prisma.enrollment.findMany({
      where: { classId: query.classId, student: { teacherId } },
      include: { student: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });
    const attendanceByStudent = new Map(
      (session?.attendance ?? []).map((record) => [record.studentId, record]),
    );

    return {
      sessionId: session?.id ?? null,
      records: enrollments.map(({ student }) => {
        const record = attendanceByStudent.get(student.id);
        return {
          studentId: student.id,
          studentName: student.name,
          status: record?.status ? AttendanceStatus[record.status] : null,
          note: record?.note ?? null,
          markedAt: record?.markedAt ?? null,
          performance: record?.performance ? StudentPerformance[record.performance] : null,
          homework: record?.homework ? HomeworkStatus[record.homework] : null,
          updatedAt: record?.updatedAt ?? null,
        };
      }),
    };
  }

  async saveDailyReport(teacherId: string, input: SaveDailyReportInput) {
    const classRecord = await this.prisma.class.findFirst({
      where: { id: input.classId, teacherId },
      select: { id: true },
    });
    if (!classRecord) throw new AppError("Class not found", 404);

    const studentIds = input.records.map((record) => record.studentId);
    if (studentIds.length > 0) {
      const enrolled = await this.prisma.enrollment.findMany({
        where: { classId: input.classId, studentId: { in: studentIds } },
        select: { studentId: true },
      });
      const enrolledIds = new Set(enrolled.map((record) => record.studentId));
      if (studentIds.some((studentId) => !enrolledIds.has(studentId))) {
        throw new AppError(STUDENT_NOT_ENROLLED, 422);
      }
    }

    const reporterDate = new Date(`${input.date}T00:00:00.000Z`);
    const startsAt = new Date(`${input.date}T12:00:00.000Z`);
    try {
      await this.prisma.$transaction(async (tx) => {
        const session = await tx.classSession.upsert({
          where: {
            classId_reporterDate: { classId: input.classId, reporterDate },
          },
          create: {
            classId: input.classId,
            reporterDate,
            startsAt,
            topic: "Daily report",
            status: "HELD",
          },
          update: {},
        });

        for (const record of input.records) {
          const unique = {
            classSessionId_studentId: {
              classSessionId: session.id,
              studentId: record.studentId,
            },
          };
          const existing = await tx.attendance.findUnique({ where: unique });
          const next = {
            status: record.status,
            note: record.note ?? null,
            performance: record.performance ?? null,
            homework: record.homework ?? null,
          };
          if (existing) {
            const unchanged =
              existing.status === next.status &&
              existing.note === next.note &&
              existing.performance === next.performance &&
              existing.homework === next.homework;
            if (unchanged) continue;
            if (
              !record.expectedUpdatedAt ||
              existing.updatedAt.getTime() !== record.expectedUpdatedAt.getTime()
            ) {
              throw new AppError("Daily report changed on another device", 409);
            }
            const updated = await tx.attendance.updateMany({
              where: { ...unique.classSessionId_studentId, updatedAt: existing.updatedAt },
              data: { ...next, markedAt: new Date() },
            });
            if (updated.count !== 1) {
              throw new AppError("Daily report changed on another device", 409);
            }
          } else {
            if (record.expectedUpdatedAt) {
              throw new AppError("Daily report changed on another device", 409);
            }
            await tx.attendance.create({
              data: {
                classSessionId: session.id,
                studentId: record.studentId,
                ...next,
              },
            });
          }
        }
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === "P2002" || error.code === "P2034")
      ) {
        throw new AppError("Daily report changed on another device", 409);
      }
      throw error;
    }

    return this.getDailyReport(teacherId, { classId: input.classId, date: input.date });
  }
}
