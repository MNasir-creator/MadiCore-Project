import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MessagesSquare, ShieldCheck } from "lucide-react";
import { ChatThread } from "./chat-thread";
import { StartConversation } from "./start-conversation";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { getAuthContext } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { getConversations, getMessageable, getThread, type Side } from "@/services/messages/queries";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const short = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short" });

export async function MessagesView({ side, selected }: { side: Side; selected?: string }) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const base = `/${side}/messages`;
  const conversations = await getConversations(side, ctx.userId);
  const activeId = selected && UUID.test(selected) ? selected : undefined;
  const [thread, messageable] = await Promise.all([
    activeId ? getThread(activeId, ctx.userId) : Promise.resolve(null),
    getMessageable(side, new Set(conversations.map((c) => c.otherId))),
  ]);
  if (activeId && !thread) notFound();
  const active = conversations.find((c) => c.id === activeId);

  return (
    <>
      <PortalHeading
        title="Messages"
        lead={
          side === "patient"
            ? "Private conversations with doctors you have an appointment with. Not for emergencies: call 1122."
            : "Private conversations with your patients."
        }
      />
      <div className="grid gap-5 lg:grid-cols-[19rem_1fr]">
        <aside className={cn("grid content-start gap-4", activeId && "hidden lg:grid")}>
          <nav aria-label="Conversations" className="rounded-panel border border-line bg-paper p-2 shadow-panel">
            {conversations.length === 0 ? (
              <p className="p-3 text-sm text-ink-600">No conversations yet.</p>
            ) : (
              <ul className="grid gap-1">
                {conversations.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`${base}?c=${c.id}`}
                      aria-current={c.id === activeId ? "page" : undefined}
                      className={cn(
                        "block rounded-control px-3 py-2.5 transition-colors",
                        c.id === activeId ? "bg-teal-50" : "hover:bg-apricot-50",
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold">{c.name}</span>
                        {c.unread && c.id !== activeId ? (
                          <span className="rounded-full bg-sun-500 px-2 py-0.5 text-xs font-bold text-white">
                            {c.unread}
                            <span className="sr-only"> unread</span>
                          </span>
                        ) : c.last ? (
                          <span className="text-xs text-ink-600">{short.format(new Date(c.last.at))}</span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-ink-600">
                        {c.last ? `${c.last.mine ? "You: " : ""}${c.last.text}` : "No messages yet"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </nav>
          {messageable.length ? <StartConversation side={side} people={messageable} /> : null}
          <p className="flex gap-2 px-1 text-xs text-ink-600">
            <ShieldCheck className="size-4 shrink-0 text-teal-600" aria-hidden="true" />
            Only you and {side === "patient" ? "your doctor" : "your patient"} can read a conversation. Email alerts
            never include the message.
          </p>
        </aside>

        <section className="rounded-panel border border-line bg-paper p-5 shadow-panel">
          {thread && active ? (
            <>
              <Link
                href={base}
                className="mb-3 inline-block text-sm font-semibold text-teal-700 hover:underline lg:hidden"
              >
                ← All conversations
              </Link>
              <ChatThread
                key={thread.conversation.id}
                conversationId={thread.conversation.id}
                me={ctx.userId}
                otherName={active.name}
                initial={thread.messages}
                open={thread.conversation.conversation_status === "open"}
              />
            </>
          ) : (
            <EmptyState
              icon={MessagesSquare}
              title={conversations.length ? "Choose a conversation" : "No messages yet"}
              description={
                side === "patient"
                  ? "You can message a doctor once you have booked with them. Demonstration doctors can't receive messages."
                  : "Patients who have booked with you can message you here, and you can start a conversation too."
              }
            />
          )}
        </section>
      </div>
    </>
  );
}
