"use client";

import { useMutation } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { useAuth } from "@/lib/auth-context";

export default function HomePage() {
  const { user, signOut } = useAuth();
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations("Auth");
  const logout = useMutation({
    mutationFn: signOut,
    onSuccess: () => router.replace(`/${locale}/signin`),
  });

  return (
    <RequireAuth>
      <main className="mx-auto max-w-xl p-8">
        <h1 className="text-2xl font-semibold">{t("welcome", { name: user?.name ?? "" })}</h1>
        <p className="mt-2 text-gray-600">{user?.email}</p>
        <FormError message={logout.error instanceof Error ? logout.error.message : null} />
        <button
          type="button"
          disabled={logout.isPending}
          className="mt-6 rounded-md bg-indigo-700 px-4 py-2 text-white disabled:opacity-60"
          onClick={() => logout.mutate()}
        >
          {logout.isPending ? "…" : t("signoutAction")}
        </button>
      </main>
    </RequireAuth>
  );
}
