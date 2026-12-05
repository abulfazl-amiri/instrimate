"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { useAuth } from "@/lib/auth-context";
import {
  deleteAdminUser,
  fetchAdminUser,
  fetchUsers,
  updateAdminUser,
  updateAdminUserRole,
  type AdminUser,
} from "@/lib/admin-operations";

export default function AdminUsersPage() {
  const locale = useLocale();
  const t = useTranslations("Admin");
  const { user, token, refreshAccessToken, handleUnauthorized } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [nameSearch, setNameSearch] = useState("");
  const [emailSearch, setEmailSearch] = useState("");
  const [role, setRole] = useState<"" | "ADMIN" | "TEACHER">("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const context = useMemo(
    () => ({
      accessToken: token!,
      refreshAccessToken,
      onUnauthorized: handleUnauthorized,
    }),
    [handleUnauthorized, refreshAccessToken, token],
  );

  const users = useQuery({
    queryKey: ["admin-users", token, page, nameSearch, emailSearch, role],
    queryFn: () =>
      fetchUsers(context, {
        page,
        limit: 10,
        name: nameSearch || undefined,
        email: emailSearch || undefined,
        role: role || undefined,
      }),
    enabled: Boolean(token) && user?.role === "ADMIN",
  });

  const selected = useQuery({
    queryKey: ["admin-user", token, selectedId],
    queryFn: () => fetchAdminUser(context, selectedId!),
    enabled: Boolean(token) && user?.role === "ADMIN" && Boolean(selectedId),
  });

  const updateUser = useMutation({
    mutationFn: (input: { id: string; name: string; email: string }) =>
      updateAdminUser(context, input.id, { name: input.name, email: input.email }),
    onSuccess: async () => {
      setSuccess(t("updated"));
      setSelectedId(null);
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
  });

  const updateRole = useMutation({
    mutationFn: (input: { id: string; role: "ADMIN" | "TEACHER" }) =>
      updateAdminUserRole(context, input.id, input.role),
    onSuccess: async () => {
      setSuccess(t("roleUpdated"));
      setSelectedId(null);
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
  });

  const deleteUser = useMutation({
    mutationFn: (id: string) => deleteAdminUser(context, id),
    onSuccess: async () => {
      setSuccess(t("deleted"));
      setSelectedId(null);
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
  });

  return (
    <RequireAuth>
      {user?.role !== "ADMIN" ? (
        <main className="mx-auto max-w-xl p-8">
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
            {t("forbidden")}
          </p>
          <Link className="mt-4 inline-block text-sm font-medium text-indigo-700 underline" href={`/${locale}/home`}>
            {t("back")}
          </Link>
        </main>
      ) : (
        <main className="min-h-screen bg-[#f8fafc] px-4 py-8 text-[#0f172a] sm:px-6 lg:px-10">
          <div className="mx-auto max-w-6xl">
            <Link href={`/${locale}/home`} className="text-sm font-medium text-indigo-700 underline">
              {t("back")}
            </Link>
            <h1 className="mt-4 text-3xl font-semibold">{t("title")}</h1>

            {success ? (
              <p role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                {success}
              </p>
            ) : null}

            <section className="mt-6 rounded-xl border border-[#e2e8f0] bg-white p-5">
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_180px]">
                <label className="text-sm font-medium">
                  {t("name")}
                  <input
                    value={nameSearch}
                    onChange={(event) => {
                      setNameSearch(event.target.value);
                      setPage(1);
                    }}
                    placeholder={t("searchNamePlaceholder")}
                    className="mt-1.5 block w-full rounded-md border border-gray-300 px-3 py-2"
                  />
                </label>
                <label className="text-sm font-medium">
                  {t("email")}
                  <input
                    value={emailSearch}
                    onChange={(event) => {
                      setEmailSearch(event.target.value);
                      setPage(1);
                    }}
                    placeholder={t("searchEmailPlaceholder")}
                    className="mt-1.5 block w-full rounded-md border border-gray-300 px-3 py-2"
                  />
                </label>
                <label className="text-sm font-medium">
                  {t("role")}
                  <select
                    value={role}
                    onChange={(event) => {
                      setRole(event.target.value as "" | "ADMIN" | "TEACHER");
                      setPage(1);
                    }}
                    className="mt-1.5 block w-full rounded-md border border-gray-300 px-3 py-2"
                  >
                    <option value="">{"—"}</option>
                    <option value="ADMIN">{t("admin")}</option>
                    <option value="TEACHER">{t("teacher")}</option>
                  </select>
                </label>
              </div>

              <FormError
                message={
                  users.isError
                    ? users.error instanceof Error
                      ? users.error.message
                      : t("loadError")
                    : updateUser.error instanceof Error
                      ? updateUser.error.message
                      : updateRole.error instanceof Error
                        ? updateRole.error.message
                        : deleteUser.error instanceof Error
                          ? deleteUser.error.message
                          : null
                }
              />

              {users.isLoading ? <p className="mt-5 text-sm text-[#64748b]">{t("loading")}</p> : null}
              {users.data ? (
                <>
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left text-sm">
                      <thead className="border-b text-[#64748b]">
                        <tr>
                          <th className="py-2">{t("name")}</th>
                          <th>{t("email")}</th>
                          <th>{t("role")}</th>
                          <th>{t("status")}</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.data.items.map((record) => (
                          <tr key={record.id} className="border-b last:border-0">
                            <td className="py-3 font-medium">{record.name}</td>
                            <td>{record.email}</td>
                            <td>{record.role}</td>
                            <td>{record.status}</td>
                            <td className="py-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setSuccess(null);
                                  setSelectedId(record.id);
                                }}
                                className="rounded-md border border-[#e2e8f0] px-3 py-1.5"
                              >
                                {t("manage")}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {users.data.items.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[#64748b]">{t("noUsers")}</p>
                  ) : null}

                  <div className="mt-5 flex items-center justify-between text-sm">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((value) => Math.max(1, value - 1))}
                      className="rounded-md border border-[#e2e8f0] px-3 py-2 disabled:opacity-50"
                    >
                      {t("previous")}
                    </button>
                    <span>{t("page", { page, total: users.data.totalCount })}</span>
                    <button
                      type="button"
                      disabled={page * users.data.limit >= users.data.totalCount}
                      onClick={() => setPage((value) => value + 1)}
                      className="rounded-md border border-[#e2e8f0] px-3 py-2 disabled:opacity-50"
                    >
                      {t("next")}
                    </button>
                  </div>
                </>
              ) : null}
            </section>
          </div>

          {selectedId ? (
            <ManageUserDialog
              key={`${selectedId}:${selected.data?.id ?? "loading"}`}
              user={selected.data ?? null}
              loading={selected.isLoading}
              error={selected.isError ? selected.error : null}
              onClose={() => setSelectedId(null)}
              onUpdate={(input) => updateUser.mutate({ id: selectedId, ...input })}
              onRoleChange={(roleValue) => {
                if (window.confirm(t("roleConfirm"))) {
                  updateRole.mutate({ id: selectedId, role: roleValue });
                }
              }}
              onDelete={() => {
                if (window.confirm(t("deleteConfirm"))) {
                  deleteUser.mutate(selectedId);
                }
              }}
              busy={updateUser.isPending || updateRole.isPending || deleteUser.isPending}
              t={t}
            />
          ) : null}
        </main>
      )}
    </RequireAuth>
  );
}

function ManageUserDialog({
  user,
  loading,
  error,
  onClose,
  onUpdate,
  onRoleChange,
  onDelete,
  busy,
  t,
}: {
  user: AdminUser | null;
  loading: boolean;
  error: Error | null;
  onClose: () => void;
  onUpdate: (input: { name: string; email: string }) => void;
  onRoleChange: (role: "ADMIN" | "TEACHER") => void;
  onDelete: () => void;
  busy: boolean;
  t: (key: string) => string;
}) {
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [role, setRole] = useState<"ADMIN" | "TEACHER">(user?.role ?? "TEACHER");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t("manageUser")}</h2>
          <button type="button" onClick={onClose} className="text-sm text-[#64748b]">{t("close")}</button>
        </div>
        {loading ? <p className="mt-4 text-sm text-[#64748b]">{t("loading")}</p> : null}
        {error ? <p role="alert" className="mt-4 text-sm text-red-700">{error.message}</p> : null}
        {user ? (
          <div className="mt-4 space-y-4">
            <label className="block text-sm font-medium">
              {t("name")}
              <input value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 block w-full rounded-md border border-gray-300 px-3 py-2" />
            </label>
            <label className="block text-sm font-medium">
              {t("email")}
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 block w-full rounded-md border border-gray-300 px-3 py-2" />
            </label>
            <button
              type="button"
              disabled={busy || !name.trim() || !email.trim()}
              onClick={() => onUpdate({ name: name.trim(), email: email.trim() })}
              className="rounded-md bg-indigo-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {t("save")}
            </button>
            <div className="grid gap-3 border-t pt-4 sm:grid-cols-[1fr_auto]">
              <label className="text-sm font-medium">
                {t("role")}
                <select value={role} onChange={(event) => setRole(event.target.value as "ADMIN" | "TEACHER")} className="mt-1.5 block w-full rounded-md border border-gray-300 px-3 py-2">
                  <option value="ADMIN">{t("admin")}</option>
                  <option value="TEACHER">{t("teacher")}</option>
                </select>
              </label>
              <button type="button" disabled={busy || role === user.role} onClick={() => onRoleChange(role)} className="self-end rounded-md border border-[#e2e8f0] px-3 py-2 text-sm font-medium disabled:opacity-50">
                {t("changeRole")}
              </button>
            </div>
            <div className="border-t pt-4">
              <button type="button" disabled={busy} onClick={onDelete} className="rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-700">
                {t("delete")}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
