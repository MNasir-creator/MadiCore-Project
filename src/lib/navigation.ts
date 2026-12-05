import {
  Activity,
  BarChart3,
  Boxes,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  FileText,
  LayoutDashboard,
  MessagesSquare,
  Pill,
  Receipt,
  Bell,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

export type PortalRole = "patient" | "doctor" | "admin";

export interface PortalNavItem {
  slug: string;
  label: string;
  icon: LucideIcon;
  /** what appears on this screen once live data is connected */
  description: string;
  /** build phase that brings this screen to life */
  phase: number;
  /** admin portal only: staff roles that may open this screen (all staff when omitted) */
  roles?: readonly StaffRole[];
}

export type StaffRole = "admin" | "receptionist" | "pharmacist";

export interface PortalConfig {
  role: PortalRole;
  title: string;
  base: `/${PortalRole}`;
  nav: PortalNavItem[];
}

export const portals: Record<PortalRole, PortalConfig> = {
  patient: {
    role: "patient",
    title: "Patient portal",
    base: "/patient",
    nav: [
      {
        slug: "dashboard",
        label: "Overview",
        icon: LayoutDashboard,
        description: "Your upcoming visits, recent prescriptions, unpaid invoices and messages at a glance.",
        phase: 4,
      },
      {
        slug: "appointments",
        label: "Appointments",
        icon: CalendarDays,
        description: "Book, reschedule or cancel in-person and online consultations, and see your visit history.",
        phase: 4,
      },
      {
        slug: "records",
        label: "Medical records",
        icon: FileText,
        description: "Consultation notes, diagnoses, lab reports and documents shared by your doctors.",
        phase: 4,
      },
      {
        slug: "prescriptions",
        label: "Prescriptions",
        icon: Pill,
        description: "Finalised prescriptions from your doctors, ready to download as PDF.",
        phase: 5,
      },
      {
        slug: "invoices",
        label: "Billing",
        icon: Receipt,
        description: "Invoices, payments and remaining balances in PKR.",
        phase: 4,
      },
      {
        slug: "messages",
        label: "Messages",
        icon: MessagesSquare,
        description: "Private conversations with doctors you have an appointment with.",
        phase: 7,
      },
      {
        slug: "notifications",
        label: "Notifications",
        icon: Bell,
        description: "Confirmations, reminders and updates about your care.",
        phase: 4,
      },
      {
        slug: "profile",
        label: "Profile",
        icon: UserRound,
        description: "Contact details, emergency contact, allergies and medical history you choose to share.",
        phase: 4,
      },
    ],
  },
  doctor: {
    role: "doctor",
    title: "Doctor portal",
    base: "/doctor",
    nav: [
      {
        slug: "dashboard",
        label: "Today",
        icon: LayoutDashboard,
        description: "Today's schedule, pending requests, and this month's consultation numbers.",
        phase: 5,
      },
      {
        slug: "appointments",
        label: "Calendar",
        icon: CalendarDays,
        description: "Daily, weekly and monthly views of your appointments with status filters.",
        phase: 5,
      },
      {
        slug: "patients",
        label: "Patients",
        icon: Users,
        description: "Patients you have a care relationship with: history, allergies, prior consultations.",
        phase: 5,
      },
      {
        slug: "consultations",
        label: "Consultations",
        icon: Stethoscope,
        description: "Record diagnoses, clinical notes and treatment plans for each visit.",
        phase: 5,
      },
      {
        slug: "prescriptions",
        label: "Prescriptions",
        icon: Pill,
        description: "Draft, finalise and issue prescriptions as signed PDFs.",
        phase: 5,
      },
      {
        slug: "availability",
        label: "Availability",
        icon: CalendarClock,
        description: "Weekly hours per clinic, slot length, breaks and days off.",
        phase: 5,
      },
      {
        slug: "messages",
        label: "Messages",
        icon: MessagesSquare,
        description: "Secure conversations with your patients.",
        phase: 7,
      },
      {
        slug: "profile",
        label: "Profile",
        icon: UserRound,
        description: "Public profile, fees and consultation types. Credential changes go to admin review.",
        phase: 5,
      },
    ],
  },
  admin: {
    role: "admin",
    title: "Clinic administration",
    base: "/admin",
    nav: [
      {
        slug: "dashboard",
        label: "Overview",
        icon: LayoutDashboard,
        description: "Clinic-wide numbers: patients, doctors, appointments, revenue and stock alerts.",
        phase: 8,
      },
      {
        slug: "doctors",
        label: "Doctors",
        icon: ShieldCheck,
        description: "Review applications, verify credentials, publish profiles, manage specialties.",
        phase: 5,
        roles: ["admin"],
      },
      {
        slug: "patients",
        label: "Patients",
        icon: Users,
        description: "Registered patients, account status and appointment history.",
        phase: 8,
        roles: ["admin", "receptionist"],
      },
      {
        slug: "appointments",
        label: "Appointments",
        icon: ClipboardList,
        description: "Operational schedule across all doctors and clinics.",
        phase: 8,
        roles: ["admin", "receptionist"],
      },
      {
        slug: "inventory",
        label: "Inventory",
        icon: Boxes,
        description: "Medicines, batches, suppliers, stock ledger, low-stock and expiry alerts.",
        phase: 8,
        roles: ["admin", "pharmacist"],
      },
      {
        slug: "billing",
        label: "Billing",
        icon: Receipt,
        description: "Invoices, manual payments, outstanding balances and CSV export.",
        phase: 8,
        roles: ["admin", "receptionist"],
      },
      {
        slug: "analytics",
        label: "Analytics",
        icon: BarChart3,
        description: "Trends for appointments, revenue, registrations, specialties and stock.",
        phase: 8,
        roles: ["admin"],
      },
      {
        slug: "reports",
        label: "Reports",
        icon: Activity,
        description: "Downloadable operational and financial reports.",
        phase: 8,
        roles: ["admin"],
      },
      {
        slug: "settings",
        label: "Settings",
        icon: Settings,
        description: "Matching weights, clinic policies, audit log and notification providers.",
        phase: 8,
        roles: ["admin"],
      },
    ],
  },
};

/** Admin-portal slugs a user with these roles may open. */
export function allowedAdminSlugs(userRoles: readonly string[]) {
  return portals.admin.nav.filter((n) => !n.roles || n.roles.some((r) => userRoles.includes(r))).map((n) => n.slug);
}

export function findNavItem(role: PortalRole, slug: string) {
  return portals[role].nav.find((n) => n.slug === slug);
}
