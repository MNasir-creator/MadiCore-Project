import Link from "next/link";
import { KeyRound } from "lucide-react";
import { getAuthContext } from "@/lib/auth/session";

/** Reminds guests that their account lives only in this browser until they add a login. */
export async function GuestBanner() {
  const ctx = await getAuthContext();
  if (!ctx?.isGuest) return null;
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-sun-100 bg-sun-50 px-5 py-4">
      <p className="flex gap-3 text-sm">
        <KeyRound className="mt-0.5 size-5 shrink-0 text-sun-700" aria-hidden="true" />
        <span>
          <span className="font-semibold">You booked without an account.</span> Your bookings are saved in this browser
          only. Add an email and password to keep them, see them on other devices, and get email reminders.
        </span>
      </p>
      <Link
        href="/patient/profile#create-login"
        className="rounded-control bg-sun-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sun-700"
      >
        Create my login
      </Link>
    </div>
  );
}
