export const siteConfig = {
  name: "MediCore",
  tagline: "Healthcare, connected.",
  description:
    "MediCore connects patients in Islamabad and Rawalpindi with clinic doctors: find the right specialist, book in-person or online consultations, and keep records, prescriptions and invoices in one secure place.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  timezone: "Asia/Karachi",
  currency: "PKR",
  cities: ["Islamabad", "Rawalpindi"] as const,
  emergencyNumbers: [
    { label: "Rescue 1122", value: "1122" },
    { label: "Edhi ambulance", value: "115" },
  ],
} as const;

export const publicNav = [
  { href: "/find-doctor", label: "Find a doctor" },
  { href: "/match", label: "Get matched" },
  { href: "/services", label: "Services" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;
