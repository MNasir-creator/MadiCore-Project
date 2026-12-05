/**
 * Demonstration clinic locations. Areas only — no invented street addresses.
 * Seeds `clinic_locations` (is_demo = true) in Phase 2.
 */
export const DEMO_CLINICS = [
  { slug: "isb-demo", name: "MediCore Islamabad (demo location)", city: "Islamabad", area: "Blue Area" },
  { slug: "rwp-demo", name: "MediCore Rawalpindi (demo location)", city: "Rawalpindi", area: "Saddar" },
] as const;
