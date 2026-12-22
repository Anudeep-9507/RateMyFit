"use client";
import { useState, type ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff } from "lucide-react";
import { Button, inputClass } from "./ui";

export function Submit({ children, busy, ...props }: ComponentProps<typeof Button> & { busy: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" full disabled={pending} {...props}>{pending ? busy : children}</Button>;
}

export function PasswordInput(props: ComponentProps<"input">) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block">
      <input {...props} type={show ? "text" : "password"} name="password" required className={`${inputClass} pr-14`} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-0 right-1 grid w-12 place-items-center text-soft hover:text-ink">
        {show ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </span>
  );
}
