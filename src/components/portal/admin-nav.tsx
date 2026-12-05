import { getAuthContext } from "@/lib/auth/session";
import { allowedAdminSlugs } from "@/lib/navigation";
import { PortalMobileMenu, PortalNavActive } from "./portal-nav";

/** Admin menu showing only the screens the user's staff roles allow. */
export async function AdminNav() {
  const ctx = await getAuthContext();
  return <PortalNavActive role="admin" allowed={allowedAdminSlugs(ctx?.roles ?? [])} />;
}

export async function AdminMobileMenu({ account }: { account?: React.ReactNode }) {
  const ctx = await getAuthContext();
  return <PortalMobileMenu role="admin" account={account} allowed={allowedAdminSlugs(ctx?.roles ?? [])} />;
}
