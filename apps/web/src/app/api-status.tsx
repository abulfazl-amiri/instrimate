"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { graphqlRequest } from "@/lib/graphql-client";

type Status = "checking" | "ok" | "down";

export function ApiStatus() {
  const [status, setStatus] = useState<Status>("checking");
  const t = useTranslations("ApiStatus");

  useEffect(() => {
    graphqlRequest<{ health: string }>("query ApiHealth { health }")
      .then(({ health }) => setStatus(health ? "ok" : "down"))
      .catch(() => setStatus("down"));
  }, []);

  const label = {
    checking: t("checking"),
    ok: t("ok"),
    down: t("down"),
  }[status];

  return <p className="mt-6 text-sm">{label}</p>;
}
