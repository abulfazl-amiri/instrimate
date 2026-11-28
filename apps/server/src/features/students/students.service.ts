import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Student } from "@prisma/client";
import * as z from "zod";

import AppError from "../../common/errors/app-error.js";
import { PrismaService } from "../../database/prisma.service.js";
import type {
  CreateStudentInput,
  StudentFilterInput,
  UpdateStudentInput,
} from "./student.schema.js";

type PaginatedStudents = {
  results: number;
  data: Student[];
  totalCount: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};
type StudentSortField = "id" | "name" | "createdAt" | "updatedAt";

const STUDENT_NOT_FOUND = "Student not found";

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(teacherId: string, input: CreateStudentInput): Promise<Student> {
    return this.prisma.student.create({
      data: {
        teacherId,
        name: input.name,
        phone: input.phone ?? null,
        guardianName: input.guardianName ?? null,
        guardianPhone: input.guardianPhone ?? null,
      },
    });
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
    const totalPages = Math.ceil(totalCount / limit);

    return {
      results: students.length,
      data: students,
      totalCount,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    };
  }

  async getById(teacherId: string, id: string): Promise<Student> {
    if (!z.uuid().safeParse(id).success) throw new AppError(STUDENT_NOT_FOUND, 404);

    const found = await this.prisma.student.findFirst({ where: { id, teacherId } });
    if (!found) throw new AppError(STUDENT_NOT_FOUND, 404);

    return found;
  }

  async updateById(
    teacherId: string,
    id: string,
    input: UpdateStudentInput,
  ): Promise<Student> {
    if (!z.uuid().safeParse(id).success) throw new AppError(STUDENT_NOT_FOUND, 404);

    const data: Prisma.StudentUpdateInput = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.phone !== undefined) data.phone = input.phone;
    if (input.guardianName !== undefined) data.guardianName = input.guardianName;
    if (input.guardianPhone !== undefined) data.guardianPhone = input.guardianPhone;

    if (Object.keys(data).length === 0) return this.getById(teacherId, id);

    try {
      return await this.prisma.student.update({ where: { id, teacherId }, data });
    } catch (error) {
      if (this.isRecordNotFound(error)) throw new AppError(STUDENT_NOT_FOUND, 404);
      throw error;
    }
  }

  async deleteById(teacherId: string, id: string): Promise<void> {
    if (!z.uuid().safeParse(id).success) throw new AppError(STUDENT_NOT_FOUND, 404);

    const { count } = await this.prisma.student.deleteMany({ where: { id, teacherId } });
    if (count === 0) throw new AppError(STUDENT_NOT_FOUND, 404);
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
