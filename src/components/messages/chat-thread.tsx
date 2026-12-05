"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { FileText, Paperclip, SendHorizontal, X } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/hooks/use-hydrated";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { markConversationRead, sendMessage, type SentMessage } from "@/services/messages/actions";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png"];

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const dayFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi",
  weekday: "long",
  day: "numeric",
  month: "long",
});

function safeFileName(name: string) {
  const dot = name.lastIndexOf(".");
  const ext =
    dot > 0
      ? name
          .slice(dot)
          .toLowerCase()
          .replace(/[^a-z0-9.]/g, "")
      : "";
  const base = (dot > 0 ? name.slice(0, dot) : name).replace(/[^A-Za-z0-9_-]+/g, "-").slice(0, 60) || "file";
  return `${base}${ext}`;
}

export function ChatThread({
  conversationId,
  me,
  otherName,
  initial,
  open,
}: {
  conversationId: string;
  me: string;
  otherName: string;
  initial: SentMessage[];
  open: boolean;
}) {
  const hydrated = useHydrated();
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string>();
  const [live, setLive] = useState(false);
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLOListElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const add = (m: SentMessage) =>
    setMessages((prev) =>
      prev.some((p) => p.id === m.id) ? prev : [...prev, m].sort((a, b) => a.created_at.localeCompare(b.created_at)),
    );

  // Live updates: Realtime only delivers rows this user may read (RLS).
  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    const channel = supabase.channel(`chat:${conversationId}`);
    channel.on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "chat_messages", filter: `conversation_id=eq.${conversationId}` },
      (payload) => {
        const m = payload.new as SentMessage & { conversation_id: string };
        add(m);
        if (m.sender_id !== me) void markConversationRead(conversationId);
      },
    );
    channel.on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "chat_messages", filter: `conversation_id=eq.${conversationId}` },
      (payload) => {
        const m = payload.new as SentMessage;
        setMessages((prev) => prev.map((p) => (p.id === m.id ? { ...p, read_at: m.read_at } : p)));
      },
    );
    void (async () => {
      await supabase.realtime.setAuth();
      if (cancelled) return;
      channel.subscribe((status) => setLive(status === "SUBSCRIBED"));
    })();
    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [conversationId, me]);

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  function pickFile(f: File | undefined) {
    setError(undefined);
    if (!f) return setFile(null);
    if (!TYPES.includes(f.type)) return setError("Attach a PDF, JPG or PNG.");
    if (f.size > MAX_BYTES) return setError("Files can be up to 5 MB.");
    setFile(f);
  }

  function send() {
    const content = text.trim();
    if (!content && !file) return;
    setError(undefined);
    startTransition(async () => {
      const id = crypto.randomUUID();
      let attachmentPath: string | null = null;
      if (file) {
        attachmentPath = `${conversationId}/${id}/${safeFileName(file.name)}`;
        const { error: upErr } = await createClient()
          .storage.from("chat-attachments")
          .upload(attachmentPath, file, { contentType: file.type, upsert: false });
        if (upErr) {
          setError("The file couldn't be uploaded. Try again.");
          return;
        }
      }
      const result = await sendMessage({ conversationId, id, content, attachmentPath });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.data) add(result.data);
      setText("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
    });
  }

  return (
    <div className="flex min-h-[28rem] flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
        <h2 className="text-lg font-bold">{otherName}</h2>
        <span className="flex items-center gap-1.5 text-xs text-ink-600" aria-live="polite">
          <span className={cn("size-2 rounded-full", live ? "bg-pulse-500" : "bg-ink-400")} aria-hidden="true" />
          {live ? "Live" : "Connecting…"}
        </span>
      </div>

      <ol
        ref={listRef}
        aria-label={`Messages with ${otherName}`}
        className="flex max-h-[32rem] flex-1 flex-col gap-2 overflow-y-auto py-4"
      >
        {messages.length === 0 ? (
          <li className="m-auto text-center text-sm text-ink-600">No messages yet. Say hello.</li>
        ) : null}
        {messages.map((m, i) => {
          const mine = m.sender_id === me;
          const day = dayFmt.format(new Date(m.created_at));
          const showDay = i === 0 || day !== dayFmt.format(new Date(messages[i - 1]!.created_at));
          return (
            <li key={m.id} className="grid gap-2">
              {showDay ? <p className="text-center text-xs font-semibold text-ink-600">{day}</p> : null}
              <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[80%] rounded-panel px-4 py-2.5 text-[0.95rem] shadow-panel",
                    mine ? "rounded-br-md bg-teal-600 text-white" : "rounded-bl-md border border-line bg-paper",
                  )}
                >
                  <span className="sr-only">{mine ? "You" : otherName}: </span>
                  {m.message_content ? <p className="break-words whitespace-pre-wrap">{m.message_content}</p> : null}
                  {m.attachment_path ? (
                    <a
                      href={`/api/chat/attachments/${m.id}`}
                      target="_blank"
                      rel="noopener"
                      className={cn(
                        "mt-1 inline-flex items-center gap-1.5 text-sm font-semibold underline",
                        mine ? "text-white" : "text-teal-700",
                      )}
                    >
                      <FileText className="size-4" aria-hidden="true" />
                      {m.attachment_path.split("/").pop()}
                    </a>
                  ) : null}
                  <p className={cn("mt-1 text-right text-[0.7rem]", mine ? "text-teal-100" : "text-ink-600")}>
                    {timeFmt.format(new Date(m.created_at))}
                    {mine ? (m.read_at ? " · Read" : " · Sent") : ""}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {open ? (
        <form
          method="post"
          className="grid gap-2 border-t border-line pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {error ? <FormAlert tone="error">{error}</FormAlert> : null}
          {file ? (
            <p className="flex items-center gap-2 rounded-control bg-apricot-50 px-3 py-2 text-sm">
              <FileText className="size-4 text-apricot-700" aria-hidden="true" />
              <span className="flex-1 truncate">{file.name}</span>
              <button
                type="button"
                onClick={() => pickFile(undefined)}
                className="rounded p-1 hover:bg-apricot-100"
                aria-label="Remove attachment"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </p>
          ) : null}
          <div className="flex items-end gap-2">
            <label className="sr-only" htmlFor="chat-input">
              Message to {otherName}
            </label>
            <textarea
              id="chat-input"
              rows={2}
              maxLength={4000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Write a message. Don't use chat for emergencies."
              className="min-h-11 flex-1 resize-y rounded-control border border-line bg-paper px-3.5 py-2.5 text-base focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            />
            <input
              ref={fileRef}
              id="chat-file"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="sr-only"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            <Button asChild variant="outline" size="icon" aria-label="Attach a file">
              <label htmlFor="chat-file" className="cursor-pointer">
                <Paperclip aria-hidden="true" />
              </label>
            </Button>
            <Button
              type="submit"
              size="icon"
              aria-label="Send"
              disabled={!hydrated || pending || (!text.trim() && !file)}
            >
              <SendHorizontal aria-hidden="true" />
            </Button>
          </div>
          <p className="text-xs text-ink-600">
            Enter to send, Shift + Enter for a new line. PDF, JPG or PNG up to 5 MB.
          </p>
        </form>
      ) : (
        <p className="border-t border-line pt-3 text-sm text-ink-600">This conversation is closed.</p>
      )}
    </div>
  );
}
