/**
 * Reference list of specialties. Source of truth for the Phase 2 seed of the
 * `specializations` table; after that, administrators manage them in the database.
 */
export interface SpecializationRef {
  slug: string;
  name: string;
  description: string;
}

export const SPECIALIZATIONS: readonly SpecializationRef[] = [
  {
    slug: "cardiology",
    name: "Cardiology",
    description: "Heart and blood vessels: chest discomfort, palpitations, blood pressure.",
  },
  {
    slug: "neurology",
    name: "Neurology",
    description: "Brain, spinal cord and nerves: headaches, seizures, numbness.",
  },
  { slug: "dermatology", name: "Dermatology", description: "Skin, hair and nails: rashes, acne, eczema, moles." },
  {
    slug: "orthopedics",
    name: "Orthopedics",
    description: "Bones, joints and muscles: fractures, back pain, sports injuries.",
  },
  { slug: "pediatrics", name: "Pediatrics", description: "Health of infants, children and adolescents." },
  {
    slug: "gynecology",
    name: "Gynecology",
    description: "Women's reproductive health, pregnancy and menstrual concerns.",
  },
  { slug: "oncology", name: "Oncology", description: "Diagnosis support and treatment planning for cancer." },
  {
    slug: "gastroenterology",
    name: "Gastroenterology",
    description: "Stomach, intestines and liver: acidity, pain, bowel changes.",
  },
  { slug: "ophthalmology", name: "Ophthalmology", description: "Eyes and vision: blurred sight, redness, cataract." },
  { slug: "psychiatry", name: "Psychiatry", description: "Mental health: mood, anxiety, sleep and behaviour." },
  {
    slug: "general-medicine",
    name: "General Medicine",
    description: "First point of care for adults with common or unclear symptoms.",
  },
  { slug: "urology", name: "Urology", description: "Kidneys, bladder and urinary tract; male reproductive health." },
  { slug: "neurosurgery", name: "Neurosurgery", description: "Surgical care of the brain, spine and nerves." },
  { slug: "ent", name: "ENT", description: "Ear, nose and throat: sinus, hearing, tonsils." },
  { slug: "pulmonology", name: "Pulmonology", description: "Lungs and breathing: cough, asthma, shortness of breath." },
  { slug: "endocrinology", name: "Endocrinology", description: "Hormones and metabolism: diabetes, thyroid." },
  { slug: "dentistry", name: "Dentistry", description: "Teeth and gums: pain, cleaning, fillings." },
  { slug: "nephrology", name: "Nephrology", description: "Kidney function, dialysis and fluid balance." },
  { slug: "rheumatology", name: "Rheumatology", description: "Arthritis and autoimmune conditions affecting joints." },
  {
    slug: "general-surgery",
    name: "General Surgery",
    description: "Operations of the abdomen, hernia, gallbladder and soft tissue.",
  },
] as const;

export const specializationBySlug = new Map(SPECIALIZATIONS.map((s) => [s.slug, s]));
