"use client";

import { useState, useTransition } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useHydrated } from "@/hooks/use-hydrated";
import { startConversation } from "@/services/messages/actions";

export function StartConversation({
  side,
  people,
}: {
  side: "patient" | "doctor";
  people: { id: string; name: string }[];
}) {
  const hydrated = useHydrated();
  const [who, setWho] = useState(people[0]?.id ?? "");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <form
      method="post"
      className="grid gap-2 rounded-panel border border-line bg-paper p-4 shadow-panel"
      onSubmit={(e) => {
        e.preventDefault();
        setError(undefined);
        startTransition(async () => {
          const r = await startConversation(who);
          if (r && !r.ok) setError(r.error);
        });
      }}
    >
      <Label htmlFor="start-with">{side === "patient" ? "Message one of your doctors" : "Message a patient"}</Label>
      <NativeSelect id="start-with" value={who} onChange={(e) => setWho(e.target.value)}>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </NativeSelect>
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      <Button type="submit" variant="secondary" size="sm" disabled={!hydrated || pending || !who}>
        {pending ? "Opening…" : "Start conversation"}
      </Button>
    </form>
  );
}
