"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { CloseIcon } from "@/components/icons";
import { WorkspaceShell } from "@/components/workspace-shell";
import {
  deleteAdminUser,
  fetchAdminUser,
  fetchUsers,
  updateAdminUser,
  updateAdminUserRole,
  type AdminUser,
} from "@/lib/admin-operations";
import { useAuth } from "@/lib/auth-context";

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
      <WorkspaceShell>
        {user?.role !== "ADMIN" ? (
          <div className="mx-auto max-w-xl px-6 py-12">
            <p
              role="alert"
              className="rounded-xl border border-error/25 bg-error-container/50 p-4 text-sm text-on-error-container"
            >
              {t("forbidden")}
            </p>
            <Link
              className="mt-4 inline-block text-sm font-medium text-secondary underline"
              href={`/${locale}/home`}
            >
              {t("back")}
            </Link>
          </div>
        ) : (
          <div className="mx-auto max-w-6xl px-6 py-8 sm:px-10 lg:py-10">
            <header className="mb-8">
              <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
                {t("title")}
              </h1>
            </header>

            {success ? (
              <p
                role="status"
                className="mb-6 rounded-lg border border-secondary/30 bg-secondary-container/40 px-4 py-3 text-sm text-on-secondary-container"
              >
                {success}
              </p>
            ) : null}

            <section className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest p-6 shadow-xs">
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_180px]">
                <label className="text-xs font-medium text-on-surface-variant">
                  {t("name")}
                  <input
                    value={nameSearch}
                    onChange={(event) => {
                      setNameSearch(event.target.value);
                      setPage(1);
                    }}
                    placeholder={t("searchNamePlaceholder")}
                    className="mt-1.5 block h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                  />
                </label>
                <label className="text-xs font-medium text-on-surface-variant">
                  {t("email")}
                  <input
                    value={emailSearch}
                    onChange={(event) => {
                      setEmailSearch(event.target.value);
                      setPage(1);
                    }}
                    placeholder={t("searchEmailPlaceholder")}
                    className="mt-1.5 block h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                  />
                </label>
                <label className="text-xs font-medium text-on-surface-variant">
                  {t("role")}
                  <select
                    value={role}
                    onChange={(event) => {
                      setRole(event.target.value as "" | "ADMIN" | "TEACHER");
                      setPage(1);
                    }}
                    className="mt-1.5 block h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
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

              {users.isLoading ? (
                <p className="mt-5 text-sm text-on-surface-variant">{t("loading")}</p>
              ) : null}

              {users.data ? (
                <>
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full min-w-[680px] text-start text-sm">
                      <thead className="border-b border-outline-variant/60 text-xs text-on-surface-variant">
                        <tr>
                          <th className="py-2.5 text-start">{t("name")}</th>
                          <th className="text-start">{t("email")}</th>
                          <th className="text-start">{t("role")}</th>
                          <th className="text-start">{t("status")}</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/50">
                        {users.data.items.map((record) => (
                          <tr
                            key={record.id}
                            className="transition-colors hover:bg-surface-container-low/40"
                          >
                            <td className="py-3.5 font-medium text-on-surface">
                              {record.name}
                            </td>
                            <td className="text-on-surface-variant">{record.email}</td>
                            <td className="text-on-surface-variant">{record.role}</td>
                            <td className="text-on-surface-variant">{record.status}</td>
                            <td className="py-3 text-end">
                              <button
                                type="button"
                                onClick={() => {
                                  setSuccess(null);
                                  setSelectedId(record.id);
                                }}
                                className="rounded-lg border border-outline-variant px-3 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container-low"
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
                    <p className="py-8 text-center text-sm text-on-surface-variant">
                      {t("noUsers")}
                    </p>
                  ) : null}

                  <div className="mt-5 flex items-center justify-between text-xs text-on-surface-variant tabular-nums">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((value) => Math.max(1, value - 1))}
                      className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-medium text-on-surface hover:bg-surface-container-low disabled:opacity-50"
                    >
                      {t("previous")}
                    </button>
                    <span>{t("page", { page, total: users.data.totalCount })}</span>
                    <button
                      type="button"
                      disabled={page * users.data.limit >= users.data.totalCount}
                      onClick={() => setPage((value) => value + 1)}
                      className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-medium text-on-surface hover:bg-surface-container-low disabled:opacity-50"
                    >
                      {t("next")}
                    </button>
                  </div>
                </>
              ) : null}
            </section>
          </div>
        )}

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
      </WorkspaceShell>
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/20 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-lg font-semibold text-on-surface">
            {t("manageUser")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="rounded-lg p-1 text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        {loading ? (
          <p className="mt-4 text-sm text-on-surface-variant">{t("loading")}</p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-4 text-sm text-error">
            {error.message}
          </p>
        ) : null}
        {user ? (
          <div className="mt-4 space-y-4">
            <label className="block text-xs font-medium text-on-surface-variant">
              {t("name")}
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-1.5 block h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
              />
            </label>
            <label className="block text-xs font-medium text-on-surface-variant">
              {t("email")}
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1.5 block h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
              />
            </label>
            <button
              type="button"
              disabled={busy || !name.trim() || !email.trim()}
              onClick={() => onUpdate({ name: name.trim(), email: email.trim() })}
              className="rounded-lg bg-secondary px-4 py-2 text-xs font-medium text-on-secondary hover:bg-on-secondary-fixed-variant disabled:opacity-60"
            >
              {t("save")}
            </button>
            <div className="grid gap-3 border-t border-outline-variant/50 pt-4 sm:grid-cols-[1fr_auto]">
              <label className="text-xs font-medium text-on-surface-variant">
                {t("role")}
                <select
                  value={role}
                  onChange={(event) =>
                    setRole(event.target.value as "ADMIN" | "TEACHER")
                  }
                  className="mt-1.5 block h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                >
                  <option value="ADMIN">{t("admin")}</option>
                  <option value="TEACHER">{t("teacher")}</option>
                </select>
              </label>
              <button
                type="button"
                disabled={busy || role === user.role}
                onClick={() => onRoleChange(role)}
                className="self-end rounded-lg border border-outline-variant px-3.5 py-2.5 text-xs font-medium text-on-surface hover:bg-surface-container-low disabled:opacity-50"
              >
                {t("changeRole")}
              </button>
            </div>
            <div className="border-t border-outline-variant/50 pt-4">
              <button
                type="button"
                disabled={busy}
                onClick={onDelete}
                className="rounded-lg border border-error/30 px-3.5 py-2 text-xs font-medium text-error hover:bg-error-container/40"
              >
                {t("delete")}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
