import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { siteConfig } from "@/lib/site";

const groups = [
  {
    title: "Patients",
    links: [
      { href: "/find-doctor", label: "Find a doctor" },
      { href: "/match", label: "Get matched" },
      { href: "/register", label: "Create an account" },
      { href: "/login", label: "Sign in" },
    ],
  },
  {
    title: "Clinicians",
    links: [
      { href: "/register/doctor", label: "Apply to join" },
      { href: "/services", label: "Services" },
    ],
  },
  {
    title: "MediCore",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms and conditions" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-apricot-50">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <div className="flex items-center gap-2.5">
            <LogoMark />
            <span className="font-display text-lg font-bold">MediCore</span>
          </div>
          <p className="mt-3 text-sm text-ink-600">
            {siteConfig.tagline} A community clinic platform for {siteConfig.cities.join(" and ")}.
          </p>
          <p className="mt-4 rounded-control border border-coral-600/20 bg-coral-50 px-3 py-2 text-sm text-coral-600">
            In an emergency, call <strong>1122</strong>. MediCore is not an emergency service.
          </p>
        </div>
        {groups.map((g) => (
          <div key={g.title}>
            <h2 className="text-sm font-bold">{g.title}</h2>
            <ul className="mt-3 grid gap-2">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-ink-600 hover:text-teal-600">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <p className="container-page py-5 text-xs text-ink-600">
          MediCore is an academic ICT project. Doctor profiles marked as demonstration data are synthetic and are not
          real healthcare professionals.
        </p>
      </div>
    </footer>
  );
}
