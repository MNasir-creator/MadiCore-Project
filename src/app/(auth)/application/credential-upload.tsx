"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { CREDENTIAL_UPLOAD } from "@/lib/validation/auth";
import { attachCredentialDocuments } from "./actions";

const safeName = (name: string) => name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-80);

export function CredentialUpload({ userId, applicationId }: { userId: string; applicationId: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();

  function upload() {
    const files = Array.from(inputRef.current?.files ?? []);
    setError(undefined);
    setMessage(undefined);
    if (files.length === 0) return setError("Choose at least one file.");
    if (files.length > 10) return setError("Upload up to 10 files at a time.");
    for (const f of files) {
      if (!(CREDENTIAL_UPLOAD.mimeTypes as readonly string[]).includes(f.type))
        return setError(`${f.name} isn't a PDF, JPG or PNG.`);
      if (f.size > CREDENTIAL_UPLOAD.maxBytes) return setError(`${f.name} is larger than 5 MB.`);
    }

    startTransition(async () => {
      const supabase = createClient();
      const paths: string[] = [];
      for (const f of files) {
        const path = `${userId}/${applicationId}/${Date.now()}-${safeName(f.name)}`;
        const { error: uploadError } = await supabase.storage
          .from("doctor-credentials")
          .upload(path, f, { contentType: f.type, upsert: false });
        if (uploadError) {
          setError(`${f.name} couldn't be uploaded. Check the file and try again.`);
          return;
        }
        paths.push(path);
      }
      const result = await attachCredentialDocuments({ applicationId, paths });
      if (!result.ok) return setError(result.error);
      setMessage(result.message);
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    });
  }

  return (
    <div className="grid gap-3">
      <Label htmlFor="credential-files">Licence and degree certificates</Label>
      <input
        ref={inputRef}
        id="credential-files"
        type="file"
        multiple
        accept={CREDENTIAL_UPLOAD.mimeTypes.join(",")}
        aria-describedby="credential-files-hint"
        className="rounded-control border border-line bg-paper px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:font-semibold file:text-teal-700"
      />
      <p id="credential-files-hint" className="text-sm text-ink-600">
        PDF, JPG or PNG, up to 5 MB each. Files are stored privately and only our verification team can open them.
      </p>
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      {message ? <FormAlert tone="success">{message}</FormAlert> : null}
      <Button type="button" onClick={upload} disabled={pending} className="w-fit">
        <Upload aria-hidden="true" /> {pending ? "Uploading…" : "Upload documents"}
      </Button>
    </div>
  );
}
