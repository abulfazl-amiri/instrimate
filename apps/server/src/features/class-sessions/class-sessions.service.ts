import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { ClassSession } from "@prisma/client";
import * as z from "zod";

import AppError from "../../common/errors/app-error.js";
import { PrismaService } from "../../database/prisma.service.js";
import type {
  ClassSessionFilterInput,
  CreateClassSessionInput,
  UpdateClassSessionInput,
} from "./class-session.schema.js";

type PaginatedClassSessions = {
  results: number;
  data: ClassSession[];
  totalCount: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

const CLASS_NOT_FOUND = "Class not found";
const SESSION_NOT_FOUND = "ClassSession not found";

@Injectable()
export class ClassSessionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(teacherId: string, input: CreateClassSessionInput): Promise<ClassSession> {
    await this.assertOwnedClass(teacherId, input.classId);

    return this.prisma.classSession.create({
      data: {
        classId: input.classId,
        startsAt: input.startsAt,
        endsAt: input.endsAt ?? null,
        topic: input.topic ?? null,
        status: input.status ?? "SCHEDULED",
      },
    });
  }

  async getFiltered(
    teacherId: string,
    classId: string,
    filter: NonNullable<ClassSessionFilterInput>,
  ): Promise<PaginatedClassSessions> {
    if (!z.uuid().safeParse(classId).success) throw new AppError(CLASS_NOT_FOUND, 404);
    await this.assertOwnedClass(teacherId, classId);

    const where: Prisma.ClassSessionWhereInput = {
      classId,
      class: { teacherId },
    };
    if (filter.from || filter.to) {
      where.startsAt = {};
      if (filter.from) (where.startsAt as Prisma.DateTimeFilter).gte = filter.from;
      if (filter.to) (where.startsAt as Prisma.DateTimeFilter).lte = filter.to;
    }

    const limit = Math.min(Math.max(filter.limit ?? 10, 1), 100);
    const page = Math.max(filter.page ?? 1, 1);
    const [sessions, totalCount] = await Promise.all([
      this.prisma.classSession.findMany({
        where,
        orderBy: [{ startsAt: "asc" }, { id: "asc" }],
        skip: limit * (page - 1),
        take: limit,
      }),
      this.prisma.classSession.count({ where }),
    ]);
    const totalPages = Math.ceil(totalCount / limit);

    return {
      results: sessions.length,
      data: sessions,
      totalCount,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    };
  }

  async getById(teacherId: string, id: string): Promise<ClassSession> {
    if (!z.uuid().safeParse(id).success) throw new AppError(SESSION_NOT_FOUND, 404);

    const found = await this.prisma.classSession.findFirst({
      where: { id, class: { teacherId } },
    });
    if (!found) throw new AppError(SESSION_NOT_FOUND, 404);
    return found;
  }

  async updateById(
    teacherId: string,
    id: string,
    input: UpdateClassSessionInput,
  ): Promise<ClassSession> {
    if (!z.uuid().safeParse(id).success) throw new AppError(SESSION_NOT_FOUND, 404);

    const existing = await this.prisma.classSession.findFirst({
      where: { id, class: { teacherId } },
    });
    if (!existing) throw new AppError(SESSION_NOT_FOUND, 404);

    const startsAt = input.startsAt ?? existing.startsAt;
    const endsAt = input.endsAt !== undefined ? input.endsAt : existing.endsAt;
    if (endsAt && endsAt <= startsAt) {
      throw new AppError("Validation failed", 422, [
        { path: ["endsAt"], code: "custom", message: "Ends at must be after starts at" },
      ]);
    }

    const data: Prisma.ClassSessionUpdateInput = {};
    if (input.startsAt !== undefined) data.startsAt = input.startsAt;
    if (input.endsAt !== undefined) data.endsAt = input.endsAt;
    if (input.topic !== undefined) data.topic = input.topic || null;
    if (input.status !== undefined) data.status = input.status;

    if (Object.keys(data).length === 0) return existing;
    return this.prisma.classSession.update({ where: { id }, data });
  }

  async deleteById(teacherId: string, id: string): Promise<void> {
    if (!z.uuid().safeParse(id).success) throw new AppError(SESSION_NOT_FOUND, 404);

    const { count } = await this.prisma.classSession.deleteMany({
      where: { id, class: { teacherId } },
    });
    if (count === 0) throw new AppError(SESSION_NOT_FOUND, 404);
  }

  private async assertOwnedClass(teacherId: string, classId: string): Promise<void> {
    if (!z.uuid().safeParse(classId).success) throw new AppError(CLASS_NOT_FOUND, 404);
    const found = await this.prisma.class.findFirst({
      where: { id: classId, teacherId },
      select: { id: true },
    });
    if (!found) throw new AppError(CLASS_NOT_FOUND, 404);
  }
}
