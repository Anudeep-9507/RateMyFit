"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteAccount, saveProfile, unblock } from "@/app/actions";
import type { Me } from "@/lib/types";
import { Submit } from "./form";
import { Sheet } from "./sheet";
import { toast } from "./toast";
import { Button, Field, inputClass } from "./ui";

const VISIBILITY = [
  ["public", "Everyone", "You show up when people are rating."],
  ["link", "People with your link", "Only friends you send it to can find you."],
  ["hidden", "Nobody", "Your profile is off until you change this."],
] as const;

export function ProfileForm({ me }: { me: Me }) {
  const [state, action] = useActionState(saveProfile, null);
  useEffect(() => { if (state?.done) toast(`${state.done}.`); }, [state]);
  return (
    // The key resets the uncontrolled fields to the saved values.
    <form action={action} key={JSON.stringify([me.username, me.name, me.bio, me.visibility, me.show_score])} className="space-y-6">
      <Field label="Username" error={state?.field === "username" ? state.error : undefined}>
        <input name="username" defaultValue={me.username} required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" autoCapitalize="none" spellCheck={false} className={inputClass} />
      </Field>
      <Field label="Name (optional)"><input name="name" defaultValue={me.name} maxLength={30} className={inputClass} /></Field>
      <Field label="One line about you (optional)"><input name="bio" defaultValue={me.bio} maxLength={80} className={inputClass} /></Field>
      <fieldset>
        <legend className="mb-3 font-semibold">Who can see you</legend>
        <div className="space-y-2.5">
          {VISIBILITY.map(([value, label, hint]) => (
            <label key={value} className="flex cursor-pointer items-start gap-3.5 rounded-field bg-surface p-4 has-checked:bg-raised">
              <input type="radio" name="visibility" value={value} defaultChecked={me.visibility === value} className="mt-0.5 size-5 shrink-0 accent-ink" />
              <span><span className="block font-semibold">{label}</span><span className="text-[0.9375rem] text-soft">{hint}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex cursor-pointer items-start gap-3.5">
        <input type="checkbox" name="show_score" defaultChecked={me.show_score} className="mt-0.5 size-5 shrink-0 accent-ink" />
        <span><span className="block font-semibold">Let people see my score</span><span className="text-[0.9375rem] text-soft">They see it after they rate you. You always see it.</span></span>
      </label>
      {state?.error && !state.field && <p role="alert" className="text-alert">{state.error}</p>}
      <Submit busy="Saving…">Save</Submit>
    </form>
  );
}

export function BlockedList({ blocked }: { blocked: { id: string; username: string }[] }) {
  const [working, start] = useTransition();
  if (!blocked.length) return null;
  return (
    <details className="py-1">
      <summary className="flex min-h-13 items-center text-lg font-semibold">Blocked people ({blocked.length})</summary>
      <ul>
        {blocked.map((b) => (
          <li key={b.id} className="flex items-center justify-between py-1.5">
            <span className="text-lg">@{b.username}</span>
            <Button look="plain" disabled={working} onClick={() => start(async () => { const r = await unblock(b.id); toast(r?.error ?? r?.done ?? "Done."); })}>Unblock</Button>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function DeleteAccount({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(deleteAccount, null);
  return (
    <>
      <Button look="danger" full onClick={() => setOpen(true)}>Delete account</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Delete your account?">
        <form action={action} className="space-y-5">
          <p className="text-lg text-soft">Your profile, photos, score and every rating you’ve given are deleted right away. This can’t be undone.</p>
          <Field label={`Type ${username} to confirm`} error={state?.error}><input name="confirm" required autoComplete="off" autoCapitalize="none" className={inputClass} /></Field>
          <Submit look="danger" busy="Deleting…">Delete everything</Submit>
        </form>
      </Sheet>
    </>
  );
}
