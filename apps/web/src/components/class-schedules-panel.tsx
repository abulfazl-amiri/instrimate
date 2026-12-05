"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { FormError } from "@/components/auth-ui";
import { useAuth } from "@/lib/auth-context";
import {
  cancelClassSchedule,
  createClassSchedule,
  deleteClassSchedule,
  fetchClassSchedules,
  generateClassScheduleOccurrences,
  updateClassSchedule,
  type ClassScheduleFrequency,
  type ClassScheduleInput,
  type ClassScheduleRecord,
} from "@/lib/roster-operations";
import { dateTimeLocalToIso, formatDateTimeLocalInTimezone } from "@/lib/date";
import { queryKeys } from "@/lib/query-keys";

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

function weekdayTranslationKey(
  day: number,
): "weekday0" | "weekday1" | "weekday2" | "weekday3" | "weekday4" | "weekday5" | "weekday6" {
  switch (day) {
    case 0:
      return "weekday0";
    case 1:
      return "weekday1";
    case 2:
      return "weekday2";
    case 3:
      return "weekday3";
    case 4:
      return "weekday4";
    case 5:
      return "weekday5";
    case 6:
      return "weekday6";
    default:
      throw new RangeError(`Invalid schedule weekday: ${day}`);
  }
}

function localTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function formatScheduleDate(value: string, locale: string, timezone: string): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(value));
}

type Props = {
  classId: string;
};

export function ClassSchedulesPanel({ classId }: Props) {
  const { token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const t = useTranslations("Roster");
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<ClassScheduleRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [frequency, setFrequency] = useState<ClassScheduleFrequency>("WEEKLY");
  const [interval, setInterval] = useState("1");
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [timezone, setTimezone] = useState(localTimezone);
  const [durationMinutes, setDurationMinutes] = useState("60");
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  const context = token
    ? { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized }
    : null;
  const schedules = useQuery({
    queryKey: queryKeys.classSchedules(token ?? "", classId),
    queryFn: () => fetchClassSchedules(context!, classId),
    enabled: Boolean(context),
  });

  const refreshScheduleData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.classSchedules(token ?? "", classId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.classSessions(token ?? "", classId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.teacherDashboard(token ?? "") }),
    ]);
  };

  const save = useMutation({
    mutationFn: () => {
      if (!context) throw new Error(t("sessionEnded"));
      if (!startsAt) throw new Error(t("scheduleStartsAtRequired"));
      const intervalValue = Number(interval);
      if (!Number.isInteger(intervalValue) || intervalValue < 1 || intervalValue > 365) {
        throw new Error(t("scheduleIntervalInvalid"));
      }
      if (frequency === "WEEKLY" && weekdays.length === 0) {
        throw new Error(t("scheduleWeekdayRequired"));
      }
      if (timezone.trim().length === 0 || timezone.trim().length > 100) {
        throw new Error(t("scheduleTimezoneInvalid"));
      }
      const timezoneName = timezone.trim();
      const start = dateTimeLocalToIso(startsAt, timezoneName);
      const end = endsAt ? dateTimeLocalToIso(endsAt, timezoneName) : null;
      if (end && new Date(end) <= new Date(start)) {
        throw new Error(t("endsAtInvalid"));
      }
      const durationValue = durationMinutes.trim() ? Number(durationMinutes) : null;
      if (
        durationValue !== null &&
        (!Number.isInteger(durationValue) || durationValue < 1 || durationValue > 1440)
      ) {
        throw new Error(t("scheduleDurationInvalid"));
      }
      const input: ClassScheduleInput = {
        frequency,
        interval: intervalValue,
        weekdays: frequency === "WEEKLY" ? weekdays : [],
        startsAt: start,
        endsAt: end,
        timezone: timezoneName,
        durationMinutes: durationValue,
      };
      return editing
        ? updateClassSchedule(context, editing.id, input)
        : createClassSchedule(context, { classId, ...input });
    },
    onSuccess: async () => {
      closeForm();
      setNotice(t("scheduleSaved"));
      setActionError("");
      await refreshScheduleData();
    },
    onError: (error) =>
      setFormError(error instanceof Error ? error.message : t("unexpectedError")),
  });

  const cancel = useMutation({
    mutationFn: (id: string) => {
      if (!context) throw new Error(t("sessionEnded"));
      return cancelClassSchedule(context, id);
    },
    onSuccess: async () => {
      setActionError("");
      setNotice(t("scheduleCancelled"));
      await refreshScheduleData();
    },
    onError: (error) =>
      setActionError(error instanceof Error ? error.message : t("unexpectedError")),
  });

  const remove = useMutation({
    mutationFn: (id: string) => {
      if (!context) throw new Error(t("sessionEnded"));
      return deleteClassSchedule(context, id);
    },
    onSuccess: async () => {
      setActionError("");
      setNotice(t("scheduleDeleted"));
      await refreshScheduleData();
    },
    onError: (error) =>
      setActionError(error instanceof Error ? error.message : t("unexpectedError")),
  });

  const generate = useMutation({
    mutationFn: (id: string) => {
      if (!context) throw new Error(t("sessionEnded"));
      return generateClassScheduleOccurrences(context, id);
    },
    onSuccess: async (count) => {
      setActionError("");
      setNotice(t("scheduleOccurrencesGenerated", { count }));
      await refreshScheduleData();
    },
    onError: (error) =>
      setActionError(error instanceof Error ? error.message : t("unexpectedError")),
  });

  function closeForm() {
    setCreating(false);
    setEditing(null);
    setFormError("");
  }

  function openCreate() {
    setEditing(null);
    setFrequency("WEEKLY");
    setInterval("1");
    setWeekdays([]);
    setStartsAt("");
    setEndsAt("");
    setTimezone(localTimezone());
    setDurationMinutes("60");
    setFormError("");
    setNotice("");
    setCreating(true);
  }

  function openEdit(schedule: ClassScheduleRecord) {
    setCreating(false);
    setEditing(schedule);
    setFrequency(schedule.frequency);
    setInterval(String(schedule.interval));
    setWeekdays(schedule.weekdays);
    setTimezone(schedule.timezone);
    setStartsAt(formatDateTimeLocalInTimezone(schedule.startsAt, schedule.timezone));
    setEndsAt(
      schedule.endsAt
        ? formatDateTimeLocalInTimezone(schedule.endsAt, schedule.timezone)
        : "",
    );
    setDurationMinutes(schedule.durationMinutes === null ? "" : String(schedule.durationMinutes));
    setFormError("");
    setNotice("");
  }

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">{t("classSchedules")}</h2>
          <p className="mt-1 text-sm text-[#64748b]">{t("classSchedulesDescription")}</p>
        </div>
        {!creating && !editing ? (
          <button
            type="button"
            onClick={openCreate}
            className="rounded-lg border border-[#cbd5e1] px-4 py-2.5 text-sm font-medium"
          >
            {t("createClassSchedule")}
          </button>
        ) : null}
      </div>

      {creating || editing ? (
        <form
          className="mt-4 rounded-xl border border-[#e2e8f0] bg-white p-5"
          onSubmit={(event) => {
            event.preventDefault();
            setFormError("");
            save.mutate();
          }}
        >
          <h3 className="font-semibold">
            {editing ? t("editClassSchedule") : t("createClassSchedule")}
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm font-medium">
              {t("frequency")}
              <select
                value={frequency}
                onChange={(event) => setFrequency(event.target.value as ClassScheduleFrequency)}
                className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2"
              >
                <option value="DAILY">{t("daily")}</option>
                <option value="WEEKLY">{t("weekly")}</option>
                <option value="MONTHLY">{t("monthly")}</option>
              </select>
            </label>
            <label className="text-sm font-medium">
              {t("scheduleInterval")}
              <input
                type="number"
                min={1}
                max={365}
                value={interval}
                onChange={(event) => setInterval(event.target.value)}
                className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2"
              />
            </label>
            <label className="text-sm font-medium">
              {t("startsAt")}
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(event) => setStartsAt(event.target.value)}
                className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2"
              />
            </label>
            <label className="text-sm font-medium">
              {t("scheduleEndsAt")}
              <input
                type="datetime-local"
                value={endsAt}
                onChange={(event) => setEndsAt(event.target.value)}
                className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2"
              />
            </label>
            <label className="text-sm font-medium">
              {t("scheduleTimezone")}
              <input
                value={timezone}
                maxLength={100}
                onChange={(event) => setTimezone(event.target.value)}
                className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2"
              />
            </label>
            <label className="text-sm font-medium">
              {t("durationMinutes")}
              <input
                type="number"
                min={1}
                max={1440}
                value={durationMinutes}
                onChange={(event) => setDurationMinutes(event.target.value)}
                className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2"
              />
            </label>
          </div>

          {frequency === "WEEKLY" ? (
            <fieldset className="mt-4">
              <legend className="text-sm font-medium">{t("weekdays")}</legend>
              <div className="mt-2 flex flex-wrap gap-3">
                {WEEKDAYS.map((day) => (
                  <label key={day} className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={weekdays.includes(day)}
                      onChange={(event) =>
                        setWeekdays((current) =>
                          event.target.checked
                            ? [...current, day].sort((a, b) => a - b)
                            : current.filter((value) => value !== day),
                        )
                      }
                    />
                    {t(weekdayTranslationKey(day))}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}

          <FormError message={formError} />
          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              disabled={save.isPending}
              className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {save.isPending ? t("saving") : t("save")}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-[#cbd5e1] px-4 py-2 text-sm font-medium"
            >
              {t("cancel")}
            </button>
          </div>
        </form>
      ) : null}

      {schedules.isLoading ? <p className="mt-4 text-sm text-[#64748b]">{t("loading")}</p> : null}
      {schedules.isError ? (
        <section role="alert" className="mt-4 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-5">
          <FormError
            message={schedules.error instanceof Error ? schedules.error.message : t("loadError")}
          />
          <button
            type="button"
            onClick={() => schedules.refetch()}
            className="mt-3 text-sm font-medium underline"
          >
            {t("retry")}
          </button>
        </section>
      ) : null}
      {schedules.data ? (
        schedules.data.length === 0 ? (
          <div className="mt-4 rounded-xl border border-[#e2e8f0] bg-white p-5">
            <p className="text-sm text-[#64748b]">{t("noClassSchedules")}</p>
          </div>
        ) : (
          <div className="mt-4 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white">
            {schedules.data.map((schedule) => (
              <article
                key={schedule.id}
                className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e2e8f0] p-4 last:border-b-0"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">
                      {t(
                        schedule.frequency === "DAILY"
                          ? "daily"
                          : schedule.frequency === "WEEKLY"
                            ? "weekly"
                            : "monthly",
                      )}
                      {schedule.interval > 1
                        ? ` · ${t("everyInterval", { interval: schedule.interval })}`
                        : ""}
                    </p>
                    <span className="rounded-full bg-[#f1f5f9] px-2.5 py-1 text-xs font-medium">
                      {schedule.status === "ACTIVE" ? t("active") : t("cancelled")}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#64748b]">
                    {schedule.frequency === "WEEKLY"
                      ? schedule.weekdays.map((day) => t(weekdayTranslationKey(day))).join(", ")
                      : null}
                    {schedule.frequency === "WEEKLY" ? " · " : ""}
                    {formatScheduleDate(schedule.startsAt, locale, schedule.timezone)}
                    {schedule.endsAt
                      ? ` – ${formatScheduleDate(schedule.endsAt, locale, schedule.timezone)}`
                      : ""}
                    {" · "}
                    {schedule.timezone}
                    {schedule.durationMinutes
                      ? ` · ${t("durationMinutesValue", { count: schedule.durationMinutes })}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {schedule.status === "ACTIVE" ? (
                    <>
                      <button
                        type="button"
                        disabled={generate.isPending}
                        onClick={() => generate.mutate(schedule.id)}
                        className="rounded-lg border border-[#cbd5e1] px-3 py-2 text-sm"
                      >
                        {t("generateOccurrences")}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(schedule)}
                        className="rounded-lg border border-[#cbd5e1] px-3 py-2 text-sm"
                      >
                        {t("edit")}
                      </button>
                      <button
                        type="button"
                        disabled={cancel.isPending}
                        onClick={() => {
                          if (window.confirm(t("cancelScheduleConfirm"))) cancel.mutate(schedule.id);
                        }}
                        className="rounded-lg border border-[#fde68a] px-3 py-2 text-sm text-[#92400e]"
                      >
                        {t("cancelSchedule")}
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    disabled={remove.isPending}
                    onClick={() => {
                      if (window.confirm(t("deleteScheduleConfirm"))) remove.mutate(schedule.id);
                    }}
                    className="rounded-lg border border-[#fecdd3] px-3 py-2 text-sm text-[#be123c]"
                  >
                    {t("delete")}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : null}
      <FormError
        message={
          actionError ||
          (cancel.error instanceof Error
            ? cancel.error.message
            : remove.error instanceof Error
              ? remove.error.message
              : generate.error instanceof Error
                ? generate.error.message
                : null)
        }
      />
      {notice ? <p className="mt-3 text-sm text-[#166534]" role="status">{notice}</p> : null}
    </section>
  );
}
