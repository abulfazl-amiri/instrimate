import { VerifyEmailForm } from "@/components/verify-email-form";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; resend?: string }>;
}) {
  const { email, resend } = await searchParams;
  return <VerifyEmailForm initialEmail={email ?? ""} allowImmediateResend={resend === "1"} />;
}
