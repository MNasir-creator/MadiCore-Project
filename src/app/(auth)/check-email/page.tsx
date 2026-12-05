import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MailCheck } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";

export const metadata: Metadata = { title: "Check your email", robots: { index: false } };

export default function CheckEmailPage({ searchParams }: PageProps<"/check-email">) {
  return (
    <AuthCard
      title="Check your email"
      footer={
        <Link href="/login" className="font-semibold text-teal-600 hover:underline">
          Go to sign in
        </Link>
      }
    >
      <div className="grid gap-4">
        <MailCheck className="size-10 text-teal-600" aria-hidden="true" />
        <p>
          We&apos;ve sent you a link to confirm your email address. Open it on this device or any other, then sign in.
        </p>
        <Suspense>
          <NextSteps searchParams={searchParams} />
        </Suspense>
        <p className="text-sm text-ink-600">
          Nothing after a few minutes? Check your spam folder. If you already have an account with this email, use sign
          in or reset your password instead.
        </p>
      </div>
    </AuthCard>
  );
}

async function NextSteps({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  if (sp.for !== "doctor") return null;
  return (
    <p className="rounded-control bg-apricot-100 px-4 py-3 text-sm text-apricot-700">
      After you sign in, upload your licence and degree certificates on your application page. Our team reviews
      applications once documents are attached.
    </p>
  );
}
