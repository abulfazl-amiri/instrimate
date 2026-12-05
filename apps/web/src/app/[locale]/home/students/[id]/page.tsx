"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useParams, useRouter } from "next/navigation";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { useAuth } from "@/lib/auth-context";
import {
  deleteStudent,
  enrollStudent,
  fetchClasses,
  fetchStudent,
  unenrollStudent,
} from "@/lib/roster-operations";
import { queryKeys } from "@/lib/query-keys";

export default function StudentDetailPage() {
  const { token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const t = useTranslations("Roster");
  const queryClient = useQueryClient();
  const context = token
    ? { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized }
    : null;

  const detail = useQuery({
    queryKey: queryKeys.studentDetail(token ?? "", params.id),
    queryFn: () => fetchStudent(context!, params.id),
    enabled: Boolean(context),
  });
  const classes = useQuery({
    queryKey: [...queryKeys.classes(token ?? ""), "all"],
    queryFn: () => fetchClasses(context!, { page: 1, limit: 100, sort: "name" }),
    enabled: Boolean(context),
  });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.studentDetail(token ?? "", params.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.students(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: queryKeys.classes(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: queryKeys.teacherDashboard(token ?? "") }),
    ]);
  };
  const enrollmentMutation = useMutation({
    mutationFn: ({ classId, enrolled }: { classId: string; enrolled: boolean }) => {
      if (!context) throw new Error(t("sessionEnded"));
      return enrolled
        ? unenrollStudent(context, classId, params.id)
        : enrollStudent(context, classId, params.id);
    },
    onSuccess: invalidate,
  });
  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!context) throw new Error(t("sessionEnded"));
      return deleteStudent(context, params.id);
    },
    onSuccess: async () => {
      await invalidate();
      router.replace(`/${locale}/home/students`);
    },
  });

  return (
    <RequireAuth>
      <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6 lg:px-10">
        <Link href={`/${locale}/home/students`} className="text-sm font-medium text-indigo-700">{t("backToStudents")}</Link>
        {detail.isLoading ? <p className="mt-6 text-sm text-[#64748b]">{t("loading")}</p> : null}
        {detail.isError ? (
          <section role="alert" className="mt-6 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-5">
            <p>{detail.error instanceof Error ? detail.error.message : t("loadError")}</p>
            <button type="button" onClick={() => detail.refetch()} className="mt-3 underline">{t("retry")}</button>
          </section>
        ) : null}
        {detail.data ? (
          <>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl font-semibold">{detail.data.name}</h1>
                {detail.data.phone ? <p dir="ltr" className="mt-2 text-sm text-[#64748b]">{detail.data.phone}</p> : null}
                {detail.data.guardianName ? <p className="mt-1 text-sm text-[#64748b]">{t("guardian")}: {detail.data.guardianName}</p> : null}
                {detail.data.guardianPhone ? <p dir="ltr" className="mt-1 text-sm text-[#64748b]">{detail.data.guardianPhone}</p> : null}
              </div>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => {
                  if (window.confirm(t("deleteStudentConfirm"))) deleteMutation.mutate();
                }}
                className="rounded-lg border border-[#fecdd3] px-3 py-2 text-sm text-[#be123c]"
              >
                {t("delete")}
              </button>
            </div>

            <section className="mt-8">
              <h2 className="text-xl font-semibold">{t("enrolledClasses")}</h2>
              {classes.isLoading ? <p className="mt-4 text-sm text-[#64748b]">{t("loading")}</p> : null}
              {classes.isError ? <FormError message={classes.error instanceof Error ? classes.error.message : t("loadError")} /> : null}
              {classes.data ? (
                <div className="mt-4 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white">
                  {classes.data.items.length === 0 ? (
                    <p className="p-5 text-sm text-[#64748b]">{t("noClassesAvailable")}</p>
                  ) : classes.data.items.map((classRecord) => {
                    const enrolled = detail.data.classes.some(({ id }) => id === classRecord.id);
                    return (
                      <article key={classRecord.id} className="flex items-center justify-between gap-4 border-b border-[#e2e8f0] p-4 last:border-b-0">
                        <Link href={`/${locale}/home/classes/${classRecord.id}`} className="font-medium text-indigo-700">{classRecord.name}</Link>
                        <button
                          type="button"
                          disabled={enrollmentMutation.isPending}
                          onClick={() => enrollmentMutation.mutate({ classId: classRecord.id, enrolled })}
                          className={enrolled ? "rounded-lg border border-[#fecdd3] px-3 py-2 text-sm text-[#be123c]" : "rounded-lg bg-indigo-700 px-3 py-2 text-sm text-white"}
                        >
                          {enrolled ? t("unenroll") : t("enroll")}
                        </button>
                      </article>
                    );
                  })}
                </div>
              ) : null}
            </section>
            <FormError message={enrollmentMutation.error instanceof Error ? enrollmentMutation.error.message : null} />
            <FormError message={deleteMutation.error instanceof Error ? deleteMutation.error.message : null} />
          </>
        ) : null}
      </main>
    </RequireAuth>
  );
}
