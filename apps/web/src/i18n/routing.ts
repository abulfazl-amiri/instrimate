import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["fa", "en"],
  defaultLocale: "en",
  localePrefix: "always",
  localeDetection: false,
});
