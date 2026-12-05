/**
 * Red-flag phrases that should send someone to emergency care, not a booking flow.
 * Conservative by design: a false positive shows a warning; a false negative could harm.
 */
const RED_FLAGS = [
  "chest pain",
  "crushing chest",
  "can't breathe",
  "cannot breathe",
  "difficulty breathing",
  "trouble breathing",
  "shortness of breath at rest",
  "stroke",
  "face drooping",
  "slurred speech",
  "sudden weakness",
  "unconscious",
  "fainted",
  "seizure",
  "fits",
  "severe bleeding",
  "heavy bleeding",
  "vomiting blood",
  "coughing blood",
  "suicid",
  "kill myself",
  "overdose",
  "poison",
  "severe burn",
  "worst headache",
  "head injury",
  "accident",
] as const;

export function detectEmergency(text: string): boolean {
  const t = text.toLowerCase().replace(/[’]/g, "'");
  return RED_FLAGS.some((flag) => t.includes(flag));
}
