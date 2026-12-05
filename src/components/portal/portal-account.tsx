import { LogOut } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { getAuthContext } from "@/lib/auth/session";

export async function PortalAccount() {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const initials = ctx.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <div className="flex items-center gap-3 rounded-control border border-line bg-paper p-2.5">
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-full bg-teal-50 font-display text-sm font-bold text-teal-700"
      >
        {initials || "?"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{ctx.fullName}</p>
        <p className="truncate text-xs text-ink-600">{ctx.roles.join(", ")}</p>
      </div>
      <form action={signOut}>
        <button
          type="submit"
          aria-label="Sign out"
          title="Sign out"
          className="grid size-9 place-items-center rounded-control text-ink-600 hover:bg-apricot-100 hover:text-ink-900"
        >
          <LogOut className="size-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
