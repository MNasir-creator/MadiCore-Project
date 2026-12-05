import type { Metadata } from "next";
import { MessagesView } from "@/components/messages/messages-view";

export const metadata: Metadata = { title: "Messages" };

export default async function PatientMessagesPage({ searchParams }: PageProps<"/patient/messages">) {
  const sp = await searchParams;
  const c = Array.isArray(sp.c) ? sp.c[0] : sp.c;
  return <MessagesView side="patient" selected={c} />;
}
