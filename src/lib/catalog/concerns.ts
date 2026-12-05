/**
 * Health concern → specialty mapping. Helps people choose which kind of doctor to see.
 * It is NOT a diagnosis. Seeds `medical_concerns` + `concern_specializations` in Phase 2.
 */
export interface ConcernRef {
  slug: string;
  label: string;
  /** words and phrases a person might type for this concern */
  keywords: readonly string[];
  /** specialty slug → relevance weight (0–1) */
  specialties: Readonly<Record<string, number>>;
}

export const CONCERNS: readonly ConcernRef[] = [
  {
    slug: "heart",
    label: "Heart-related concerns",
    keywords: ["heart", "palpitation", "blood pressure", "bp", "hypertension", "cholesterol", "chest tightness"],
    specialties: { cardiology: 1, "general-medicine": 0.5 },
  },
  {
    slug: "headaches",
    label: "Headaches",
    keywords: ["headache", "migraine", "head pain", "dizzy", "dizziness", "vertigo"],
    specialties: { neurology: 1, "general-medicine": 0.6, ent: 0.3, ophthalmology: 0.2 },
  },
  {
    slug: "skin",
    label: "Skin problems",
    keywords: ["skin", "rash", "acne", "itch", "eczema", "mole", "hair loss", "pimple"],
    specialties: { dermatology: 1, "general-medicine": 0.3 },
  },
  {
    slug: "joints",
    label: "Joint pain",
    keywords: ["joint", "knee", "back pain", "shoulder", "arthritis", "sprain", "bone", "neck pain"],
    specialties: { orthopedics: 1, rheumatology: 0.8, "general-medicine": 0.3 },
  },
  {
    slug: "digestive",
    label: "Digestive problems",
    keywords: [
      "stomach",
      "acidity",
      "heartburn",
      "diarrhea",
      "diarrhoea",
      "constipation",
      "liver",
      "bloating",
      "ulcer",
    ],
    specialties: { gastroenterology: 1, "general-medicine": 0.5, "general-surgery": 0.2 },
  },
  {
    slug: "eyes",
    label: "Eye problems",
    keywords: ["eye", "vision", "blurred", "cataract", "red eye", "glasses"],
    specialties: { ophthalmology: 1 },
  },
  {
    slug: "child",
    label: "Child health",
    keywords: ["child", "baby", "infant", "vaccination", "kid", "toddler", "newborn"],
    specialties: { pediatrics: 1 },
  },
  {
    slug: "womens-health",
    label: "Women's health",
    keywords: ["pregnancy", "pregnant", "period", "menstrual", "pcos", "fertility", "gynae"],
    specialties: { gynecology: 1, endocrinology: 0.3 },
  },
  {
    slug: "breathing",
    label: "Cough and breathing",
    keywords: ["cough", "asthma", "wheeze", "breath", "chest infection", "tb"],
    specialties: { pulmonology: 1, "general-medicine": 0.5, ent: 0.3 },
  },
  {
    slug: "mental-health",
    label: "Mood, stress and sleep",
    keywords: ["anxiety", "depression", "stress", "sleep", "insomnia", "panic", "mood"],
    specialties: { psychiatry: 1, "general-medicine": 0.3 },
  },
  {
    slug: "diabetes-thyroid",
    label: "Diabetes and thyroid",
    keywords: ["diabetes", "sugar", "thyroid", "hormone", "weight gain"],
    specialties: { endocrinology: 1, "general-medicine": 0.5 },
  },
  {
    slug: "urinary-kidney",
    label: "Urinary and kidney",
    keywords: ["urine", "urinary", "kidney", "stone", "prostate", "bladder"],
    specialties: { urology: 1, nephrology: 0.8 },
  },
  {
    slug: "ear-nose-throat",
    label: "Ear, nose and throat",
    keywords: ["ear", "sinus", "throat", "tonsil", "hearing", "nose"],
    specialties: { ent: 1 },
  },
  {
    slug: "teeth",
    label: "Teeth and gums",
    keywords: ["tooth", "teeth", "gum", "dental", "toothache"],
    specialties: { dentistry: 1 },
  },
] as const;

export const concernBySlug = new Map(CONCERNS.map((c) => [c.slug, c]));
