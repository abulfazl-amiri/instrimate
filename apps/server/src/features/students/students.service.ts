import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Student } from "@prisma/client";
import * as z from "zod";

import AppError from "../../common/errors/app-error.js";
import { PrismaService } from "../../database/prisma.service.js";
import type {
  CreateStudentInput,
  CreateRegistrationHistoryInput,
  RenewStudentRegistrationInput,
  StudentFilterInput,
  UpdateRegistrationHistoryInput,
  UpdateStudentInput,
} from "./student.schema.js";

type ApiStudent = Omit<Student, "registrationFee"> & {
  registrationFee: number | null;
};
type PaginatedStudents = {
  items: ApiStudent[];
  totalCount: number;
  page: number;
  limit: number;
};
type StudentSortField = "id" | "name" | "createdAt" | "updatedAt";

const STUDENT_NOT_FOUND = "Student not found";

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(teacherId: string, input: CreateStudentInput): Promise<ApiStudent> {
    const student = await this.prisma.student.create({
      data: {
        teacherId,
        name: input.name,
        phone: input.phone ?? null,
        guardianName: input.guardianName ?? null,
        guardianPhone: input.guardianPhone ?? null,
        fatherName: input.fatherName ?? null,
        registrationId: input.registrationId ?? null,
        registrationFee: input.registrationFee ?? null,
        registrationStart: input.registrationStart ?? null,
        registrationEnd: input.registrationEnd ?? null,
        profileNote: input.profileNote ?? null,
        legacyId: input.legacyId ?? null,
      },
    });
    return this.toApiStudent(student);
  }

  async getFiltered(
    teacherId: string,
    query: NonNullable<StudentFilterInput>,
  ): Promise<PaginatedStudents> {
    const where: Prisma.StudentWhereInput = { teacherId };
    if (query.search?.trim()) where.name = { contains: query.search.trim(), mode: "insensitive" };

    const limit = Math.min(Math.max(query.limit ?? 10, 1), 100);
    const page = Math.max(query.page ?? 1, 1);
    const [students, totalCount] = await Promise.all([
      this.prisma.student.findMany({
        where,
        orderBy: this.getOrderBy(query.sort),
        skip: limit * (page - 1),
        take: limit,
      }),
      this.prisma.student.count({ where }),
    ]);
    return {
      items: students.map((student) => this.toApiStudent(student)),
      totalCount,
      page,
      limit,
    };
  }

  async getById(teacherId: string, id: string): Promise<ApiStudent> {
    if (!z.uuid().safeParse(id).success) throw new AppError(STUDENT_NOT_FOUND, 404);

    const found = await this.prisma.student.findFirst({ where: { id, teacherId } });
    if (!found) throw new AppError(STUDENT_NOT_FOUND, 404);

    return this.toApiStudent(found);
  }

  async updateById(
    teacherId: string,
    id: string,
    input: UpdateStudentInput,
  ): Promise<ApiStudent> {
    if (!z.uuid().safeParse(id).success) throw new AppError(STUDENT_NOT_FOUND, 404);

    const data: Prisma.StudentUpdateInput = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.phone !== undefined) data.phone = input.phone;
    if (input.guardianName !== undefined) data.guardianName = input.guardianName;
    if (input.guardianPhone !== undefined) data.guardianPhone = input.guardianPhone;
    if (input.fatherName !== undefined) data.fatherName = input.fatherName;
    if (input.registrationId !== undefined) data.registrationId = input.registrationId;
    if (input.registrationFee !== undefined) data.registrationFee = input.registrationFee;
    if (input.registrationStart !== undefined) data.registrationStart = input.registrationStart;
    if (input.registrationEnd !== undefined) data.registrationEnd = input.registrationEnd;
    if (input.profileNote !== undefined) data.profileNote = input.profileNote;

    if (Object.keys(data).length === 0) return this.getById(teacherId, id);

    try {
      const updated = await this.prisma.student.update({ where: { id, teacherId }, data });
      return this.toApiStudent(updated);
    } catch (error) {
      if (this.isRecordNotFound(error)) throw new AppError(STUDENT_NOT_FOUND, 404);
      throw error;
    }
  }

  async getRegistrationHistory(teacherId: string, studentId: string) {
    if (!z.uuid().safeParse(studentId).success) throw new AppError(STUDENT_NOT_FOUND, 404);
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, teacherId },
      select: { id: true },
    });
    if (!student) throw new AppError(STUDENT_NOT_FOUND, 404);
    return this.prisma.studentRegistration.findMany({
      where: { studentId },
      orderBy: [{ archivedAt: "asc" }, { id: "asc" }],
    });
  }

  async renewRegistration(
    teacherId: string,
    studentId: string,
    input: RenewStudentRegistrationInput,
  ) {
    if (!z.uuid().safeParse(studentId).success) throw new AppError(STUDENT_NOT_FOUND, 404);
    const student = await this.getById(teacherId, studentId);
    return this.prisma.$transaction(async (tx) => {
      if (student.registrationFee !== null || student.registrationStart || student.registrationEnd) {
        await tx.studentRegistration.create({
          data: {
            studentId,
            registrationFee: student.registrationFee,
            registrationStart: student.registrationStart,
            registrationEnd: student.registrationEnd,
          },
        });
      }
      const renewed = await tx.student.update({
        where: { id: studentId, teacherId },
        data: {
          registrationFee: input.registrationFee ?? null,
          registrationStart: input.registrationStart ?? null,
          registrationEnd: input.registrationEnd ?? null,
        },
      });
      return this.toApiStudent(renewed);
    });
  }

  async updateRegistrationHistory(
    teacherId: string,
    studentId: string,
    historyId: string,
    input: UpdateRegistrationHistoryInput,
  ) {
    if (!z.uuid().safeParse(studentId).success || !z.uuid().safeParse(historyId).success) {
      throw new AppError("Registration history not found", 404);
    }
    const { count } = await this.prisma.studentRegistration.updateMany({
      where: { id: historyId, studentId, student: { teacherId } },
      data: {
        registrationFee: input.registrationFee ?? null,
        registrationStart: input.registrationStart ?? null,
        registrationEnd: input.registrationEnd ?? null,
      },
    });
    if (count === 0) throw new AppError("Registration history not found", 404);
    return this.prisma.studentRegistration.findUniqueOrThrow({ where: { id: historyId } });
  }

  async createRegistrationHistory(
    teacherId: string,
    studentId: string,
    input: CreateRegistrationHistoryInput,
  ) {
    await this.getById(teacherId, studentId);
    return this.prisma.studentRegistration.create({
      data: {
        studentId,
        registrationFee: input.registrationFee ?? null,
        registrationStart: input.registrationStart ?? null,
        registrationEnd: input.registrationEnd ?? null,
        legacyId: input.legacyId ?? null,
      },
    });
  }

  async deleteRegistrationHistory(teacherId: string, studentId: string, historyId: string) {
    if (!z.uuid().safeParse(studentId).success || !z.uuid().safeParse(historyId).success) {
      throw new AppError("Registration history not found", 404);
    }
    const { count } = await this.prisma.studentRegistration.deleteMany({
      where: { id: historyId, studentId, student: { teacherId } },
    });
    if (count === 0) throw new AppError("Registration history not found", 404);
  }

  async deleteById(teacherId: string, id: string): Promise<void> {
    if (!z.uuid().safeParse(id).success) throw new AppError(STUDENT_NOT_FOUND, 404);

    const { count } = await this.prisma.student.deleteMany({ where: { id, teacherId } });
    if (count === 0) throw new AppError(STUDENT_NOT_FOUND, 404);
  }

  private toApiStudent(student: Student): ApiStudent {
    return {
      ...student,
      registrationFee:
        student.registrationFee === null ? null : Number(student.registrationFee.toString()),
    };
  }

  private isRecordNotFound(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
  }

  private getOrderBy(value: unknown): Prisma.StudentOrderByWithRelationInput[] {
    if (typeof value !== "string" || !value.trim()) {
      return [{ createdAt: "desc" }, { id: "asc" }];
    }

    const orderBy: Prisma.StudentOrderByWithRelationInput[] = [];
    for (const field of value.split(",")) {
      const descending = field.startsWith("-");
      const name = (descending ? field.slice(1) : field) as StudentSortField;
      const direction = descending ? "desc" : "asc";

      switch (name) {
        case "id":
          orderBy.push({ id: direction });
          break;
        case "name":
          orderBy.push({ name: direction });
          break;
        case "createdAt":
          orderBy.push({ createdAt: direction });
          break;
        case "updatedAt":
          orderBy.push({ updatedAt: direction });
          break;
      }
    }

    if (orderBy.length === 0) return [{ createdAt: "desc" }, { id: "asc" }];
    if (!orderBy.some((field) => "id" in field)) orderBy.push({ id: "asc" });
    return orderBy;
  }
}
