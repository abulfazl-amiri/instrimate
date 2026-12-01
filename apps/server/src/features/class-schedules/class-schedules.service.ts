import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { ClassSchedule } from "@prisma/client";
import * as z from "zod";

import AppError from "../../common/errors/app-error.js";
import { PrismaService } from "../../database/prisma.service.js";
import type {
  CreateClassScheduleInput,
  UpdateClassScheduleInput,
} from "./class-schedule.schema.js";

const SCHEDULE_NOT_FOUND = "ClassSchedule not found";
const CLASS_NOT_FOUND = "Class not found";
const HORIZON_DAYS = 180;

@Injectable()
export class ClassSchedulesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(teacherId: string, input: CreateClassScheduleInput): Promise<ClassSchedule> {
    await this.assertOwnedClass(teacherId, input.classId);
    const schedule = await this.prisma.classSchedule.create({
      data: {
        classId: input.classId,
        frequency: input.frequency,
        interval: input.interval ?? 1,
        weekdays: input.weekdays ?? [],
        startsAt: input.startsAt,
        endsAt: input.endsAt ?? null,
        timezone: input.timezone,
        topic: input.topic ?? null,
        durationMinutes: input.durationMinutes ?? null,
      },
    });
    await this.generateForSchedule(teacherId, schedule.id);
    return schedule;
  }

  async getById(teacherId: string, id: string): Promise<ClassSchedule> {
    if (!z.uuid().safeParse(id).success) throw new AppError(SCHEDULE_NOT_FOUND, 404);
    const schedule = await this.prisma.classSchedule.findFirst({
      where: { id, class: { teacherId } },
    });
    if (!schedule) throw new AppError(SCHEDULE_NOT_FOUND, 404);
    return schedule;
  }

  async list(teacherId: string, classId: string): Promise<ClassSchedule[]> {
    await this.assertOwnedClass(teacherId, classId);
    return this.prisma.classSchedule.findMany({
      where: { classId, class: { teacherId } },
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    });
  }

  async updateById(
    teacherId: string,
    id: string,
    input: UpdateClassScheduleInput,
  ): Promise<ClassSchedule> {
    const existing = await this.getById(teacherId, id);
    const startsAt = input.startsAt ?? existing.startsAt;
    const endsAt = input.endsAt !== undefined ? input.endsAt : existing.endsAt;
    if (endsAt && endsAt <= startsAt) {
      throw new AppError("Validation failed", 422, [
        { path: ["endsAt"], code: "custom", message: "Ends at must be after starts at" },
      ]);
    }
    const frequency = input.frequency ?? existing.frequency;
    const weekdays = input.weekdays ?? existing.weekdays;
    if (frequency === "WEEKLY" && weekdays.length === 0) {
      throw new AppError("Validation failed", 422, [
        { path: ["weekdays"], code: "custom", message: "Weekly schedules require at least one weekday" },
      ]);
    }
    if (frequency !== "WEEKLY" && weekdays.length > 0) {
      throw new AppError("Validation failed", 422, [
        { path: ["weekdays"], code: "custom", message: "Weekdays can only be used for weekly schedules" },
      ]);
    }
    const data: Prisma.ClassScheduleUpdateInput = {};
    if (input.frequency !== undefined) data.frequency = input.frequency;
    if (input.interval !== undefined) data.interval = input.interval;
    if (input.weekdays !== undefined) data.weekdays = input.weekdays;
    if (input.startsAt !== undefined) data.startsAt = input.startsAt;
    if (input.endsAt !== undefined) data.endsAt = input.endsAt;
    if (input.timezone !== undefined) data.timezone = input.timezone;
    if (input.topic !== undefined) data.topic = input.topic;
    if (input.durationMinutes !== undefined) data.durationMinutes = input.durationMinutes;
    if (Object.keys(data).length === 0) return existing;
    const schedule = await this.prisma.classSchedule.update({ where: { id }, data });
    await this.generateForSchedule(teacherId, schedule.id);
    return schedule;
  }

  async cancel(teacherId: string, id: string): Promise<ClassSchedule> {
    await this.getById(teacherId, id);
    return this.prisma.classSchedule.update({
      where: { id },
      data: { status: "CANCELLED" },
    });
  }

  async deleteById(teacherId: string, id: string): Promise<void> {
    const { count } = await this.prisma.classSchedule.deleteMany({
      where: { id, class: { teacherId } },
    });
    if (count === 0) throw new AppError(SCHEDULE_NOT_FOUND, 404);
  }

  async generateForSchedule(teacherId: string, id: string): Promise<number> {
    const schedule = await this.getById(teacherId, id);
    if (schedule.status !== "ACTIVE") return 0;

    const horizon = new Date();
    horizon.setUTCDate(horizon.getUTCDate() + HORIZON_DAYS);
    if (schedule.endsAt && schedule.endsAt < horizon) horizon.setTime(schedule.endsAt.getTime());

    const starts = schedule.startsAt > new Date() ? schedule.startsAt : new Date();
    const occurrences = this.getOccurrences(schedule, starts, horizon);
    const data = occurrences.map((occurrence) => ({
      classId: schedule.classId,
      scheduleId: schedule.id,
      occurrenceKey: this.getOccurrenceKey(occurrence),
      startsAt: occurrence,
      endsAt: schedule.durationMinutes
        ? new Date(occurrence.getTime() + schedule.durationMinutes * 60_000)
        : null,
      topic: schedule.topic,
    }));
    const result = await this.prisma.classSession.createMany({
      data,
      skipDuplicates: true,
    });
    const created = result.count;
    return created;
  }

  private getOccurrences(
    schedule: ClassSchedule,
    from: Date,
    horizon: Date,
  ): Date[] {
    const fromParts = this.getZonedParts(from, schedule.timezone);
    const startParts = this.getZonedParts(schedule.startsAt, schedule.timezone);
    const cursor = new Date(Date.UTC(
      fromParts.year,
      fromParts.month - 1,
      fromParts.day,
      startParts.hour,
      startParts.minute,
      startParts.second,
    ));
    const result: Date[] = [];
    let guard = 0;

    while (cursor <= horizon && guard++ < 1000) {
      const local = this.getZonedParts(cursor, schedule.timezone);
      const occurrence = this.zonedTimeToUtc(
        local.year,
        local.month,
        local.day,
        startParts.hour,
        startParts.minute,
        startParts.second,
        schedule.timezone,
      );
      if (occurrence >= schedule.startsAt && occurrence <= horizon) {
        if (!schedule.endsAt || occurrence <= schedule.endsAt) {
          if (this.matches(schedule, local)) result.push(occurrence);
        }
      }
      this.advanceCursor(cursor, schedule);
    }
    return result;
  }

  private matches(schedule: ClassSchedule, parts: { year: number; month: number; day: number }): boolean {
    const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
    const start = this.getZonedParts(schedule.startsAt, schedule.timezone);
    const startDate = new Date(Date.UTC(start.year, start.month - 1, start.day));
    if (schedule.frequency === "DAILY") {
      const days = Math.floor((date.getTime() - startDate.getTime()) / 86_400_000);
      return days >= 0 && days % schedule.interval === 0;
    }
    if (schedule.frequency === "MONTHLY") {
      const months = (parts.year - start.year) * 12 + parts.month - start.month;
      return months >= 0 && months % schedule.interval === 0 && parts.day === start.day;
    }
    const days = Math.floor((date.getTime() - startDate.getTime()) / 86_400_000);
    const week = Math.floor(days / 7);
    return days >= 0 && week % schedule.interval === 0 && schedule.weekdays.includes(date.getUTCDay());
  }

  private advanceCursor(cursor: Date, schedule: ClassSchedule): void {
    if (schedule.frequency === "DAILY") {
      cursor.setUTCDate(cursor.getUTCDate() + schedule.interval);
    } else if (schedule.frequency === "MONTHLY") {
      cursor.setUTCMonth(cursor.getUTCMonth() + schedule.interval);
    } else {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  private getZonedParts(date: Date, timezone: string) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    return {
      year: value("year"),
      month: value("month"),
      day: value("day"),
      hour: value("hour"),
      minute: value("minute"),
      second: value("second"),
    };
  }

  private zonedTimeToUtc(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    second: number,
    timezone: string,
  ): Date {
    const target = Date.UTC(year, month - 1, day, hour, minute, second);
    let guess = target;
    for (let i = 0; i < 3; i += 1) {
      const parts = this.getZonedParts(new Date(guess), timezone);
      const represented = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
      const adjustment = target - represented;
      guess += adjustment;
      if (adjustment === 0) break;
    }
    return new Date(guess);
  }

  private getOccurrenceKey(date: Date): string {
    return date.toISOString();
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
