import "server-only";
import { connection } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import type { Database } from "@/types/database";

export type Slot = Database["public"]["Functions"]["get_available_slots"]["Returns"][number];
export type ConsultationType = Database["public"]["Enums"]["consultation_type"];

/** Live free slots for a published doctor (never cached: they change with every booking). */
export async function getAvailableSlots(doctorId: string, days = 14, type?: ConsultationType): Promise<Slot[]> {
  await connection();
  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc("get_available_slots", {
    p_doctor_id: doctorId,
    p_days: days,
    p_type: type,
  });
  if (error) throw new Error(`Could not load available times: ${error.message}`);
  return data ?? [];
}
