"use client";
import Link from "next/link";
import { useActionState } from "react";
import { createProfile, forgot, join, login, reset } from "@/app/actions";
import { PasswordInput, Submit } from "./form";
import { Field, inputClass } from "./ui";

const link = "font-semibold text-ink underline underline-offset-4";
function FormError({ children }: { children?: string }) {
  return children ? <p role="alert" className="text-alert">{children}</p> : null;
}
function Sent({ email, children }: { email: string; children: string }) {
  return (
    <div role="status" className="rounded-panel bg-surface p-6">
      <h2 className="text-2xl">Check your email</h2>
      <p className="mt-3 text-lg text-soft">We sent a link to <span className="font-semibold text-ink">{email}</span>. {children}</p>
    </div>
  );
}

export function JoinForm({ next }: { next: string }) {
  const [state, action] = useActionState(join, null);
  if (state?.done) return <Sent email={state.done}>Open it on this device and you’re in.</Sent>;
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <Field label="Email" error={state?.field === "email" ? state.error : undefined}><input name="email" type="email" autoComplete="email" required className={inputClass} /></Field>
      <Field label="Password" hint="At least 8 characters." error={state?.field === "password" ? state.error : undefined}><PasswordInput autoComplete="new-password" minLength={8} /></Field>
      <FormError>{state?.field ? undefined : state?.error}</FormError>
      <Submit busy="Joining…">Join</Submit>
      <p className="text-center text-soft">Already have an account? <Link className={link} href={`/login?next=${encodeURIComponent(next)}`}>Log in</Link></p>
    </form>
  );
}

export function LoginForm({ next, expired }: { next: string; expired: boolean }) {
  const [state, action] = useActionState(login, null);
  return (
    <form action={action} className="space-y-5">
      {expired && !state && <p role="alert" className="text-alert">That link has expired or was already used. Log in, or reset your password for a new one.</p>}
      <input type="hidden" name="next" value={next} />
      <Field label="Email"><input name="email" type="email" autoComplete="email" required className={inputClass} /></Field>
      <Field label="Password"><PasswordInput autoComplete="current-password" /></Field>
      <FormError>{state?.error}</FormError>
      <Submit busy="Logging in…">Log in</Submit>
      <p className="flex justify-between text-soft"><Link className={link} href={`/join?next=${encodeURIComponent(next)}`}>Join instead</Link><Link className={link} href="/forgot">Reset password</Link></p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(forgot, null);
  if (state?.done) return <Sent email={state.done}>If there’s an account for it, the link lets you choose a new password.</Sent>;
  return (
    <form action={action} className="space-y-5">
      <Field label="Email"><input name="email" type="email" autoComplete="email" required className={inputClass} /></Field>
      <FormError>{state?.error}</FormError>
      <Submit busy="Sending…">Send reset link</Submit>
    </form>
  );
}

export function ResetForm() {
  const [state, action] = useActionState(reset, null);
  return (
    <form action={action} className="space-y-5">
      <Field label="New password" hint="At least 8 characters." error={state?.error}><PasswordInput autoComplete="new-password" minLength={8} /></Field>
      <Submit busy="Saving…">Save password</Submit>
    </form>
  );
}

export function WelcomeForm({ next }: { next: string }) {
  const [state, action] = useActionState(createProfile, null);
  const part = (name: string, label: string, len: number, auto: string) => (
    <input name={name} aria-label={label} placeholder={label} inputMode="numeric" pattern="[0-9]*" maxLength={len} autoComplete={auto} required className={`${inputClass} min-w-0 ${len === 4 ? "flex-[1.4]" : "flex-1"}`} />
  );
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="next" value={next} />
      <Field label="Username" hint="This is what people see. Letters, numbers and underscores." error={state?.field === "username" ? state.error : undefined}>
        <input name="username" required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" autoComplete="username" autoCapitalize="none" spellCheck={false} className={inputClass} />
      </Field>
      <fieldset>
        <legend className="mb-2 font-semibold">Date of birth</legend>
        <div className="flex gap-2.5">{part("day", "Day", 2, "bday-day")}{part("month", "Month", 2, "bday-month")}{part("year", "Year", 4, "bday-year")}</div>
        {state?.field === "birthdate" ? <p role="alert" className="mt-2 text-alert">{state.error}</p> : <p className="mt-2 text-[0.9375rem] text-soft">You must be 18 or over. This is never shown to anyone.</p>}
      </fieldset>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="terms" required className="mt-1 size-5 shrink-0 accent-ink" />
        <span>I agree to the <Link target="_blank" className={link} href="/terms">terms</Link> and <Link target="_blank" className={link} href="/privacy">privacy policy</Link>.</span>
      </label>
      <FormError>{state?.field ? undefined : state?.error}</FormError>
      <Submit busy="Setting up…">Start rating</Submit>
    </form>
  );
}
