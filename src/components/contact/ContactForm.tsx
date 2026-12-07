"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { sendContactMessage, type ContactState } from "@/app/contact/actions";
import { Icon } from "@/components/ui/Icons";
import { buttonClass } from "@/components/ui/button";
import { contact, contactForm, site } from "@/data/site";
import { CONTACT_LIMITS, normalizeContact, validateContact, type ContactErrors, type ContactField } from "@/lib/contact";
import { cn } from "@/lib/cn";

const initialState: ContactState = { status: "idle", message: "" };

// Gaya input selaras dengan kartu & tombol lain: border ink 1.5px, bayangan keras, font mono.
// text-base di mobile mencegah iOS zoom otomatis saat input difokus.
const inputClass =
  "block w-full rounded-sm border-[1.5px] border-ink bg-paper-light px-3.5 py-3 font-mono text-base text-ink shadow-hard-sm transition-[background-color,box-shadow] duration-150 placeholder:text-ink/50 hover:shadow-hard focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dashed focus-visible:outline-focus disabled:opacity-60 aria-[invalid=true]:bg-yellow/40 sm:text-[13px]";
const labelClass = "mb-2 block font-mono text-[11px] font-bold uppercase tracking-wider";

function FieldError({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className="mt-2 font-mono text-[11px] leading-relaxed text-ink">
      <span className="bg-yellow px-1.5 py-0.5">{text}</span>
    </p>
  );
}

/** Form "Send me a message": validasi di client, lalu dikirim lewat Server Action (Resend). */
export default function ContactForm() {
  const [state, formAction, pending] = useActionState(sendContactMessage, initialState);
  const [clientErrors, setClientErrors] = useState<ContactErrors>({});
  const [messageText, setMessageText] = useState("");
  const messageLength = messageText.length;

  // Link "Open in Gmail": buka Gmail dengan isi pesan yang sudah diketik (kalau ada)
  const subject = encodeURIComponent(contact.emailSubject);
  const body = encodeURIComponent(messageText.trim());
  const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(site.email)}&su=${subject}${body ? `&body=${body}` : ""}`;
  const formRef = useRef<HTMLFormElement>(null);
  const t = contactForm.fields;

  // Kosongkan form setelah pesan terkirim
  useEffect(() => {
    if (state.status === "success") formRef.current?.reset();
  }, [state]);

  const errors: ContactErrors = { ...state.errors, ...clientErrors };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    // Dengan JS aktif, form dikirim manual (tanpa reset otomatis React) supaya isian tetap ada saat error
    e.preventDefault();
    if (pending) return;
    const formData = new FormData(e.currentTarget);
    const input = normalizeContact({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      message: String(formData.get("message") ?? ""),
    });
    const found = validateContact(input);
    setClientErrors(found);
    if (Object.keys(found).length > 0) {
      const first = (["name", "email", "message"] as const).find((f) => found[f]);
      if (first) e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    startTransition(() => formAction(formData));
  };

  // Hapus pesan error field begitu pengguna mengetik ulang
  const clearError = (name: ContactField) => {
    if (!clientErrors[name]) return;
    setClientErrors((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const fieldProps = (name: ContactField) => ({
    id: `contact-${name}`,
    name,
    disabled: pending,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `contact-${name}-error` : undefined,
    onInput: () => clearError(name),
  });

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={onSubmit}
      onReset={() => setMessageText("")}
      noValidate
      aria-busy={pending}
      className="relative mt-8 rounded-md border-[1.5px] border-ink bg-white p-5 text-left shadow-hard sm:p-8"
    >
      {/* Form fields: bertumpuk di mobile, nama & email berdampingan mulai sm */}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className={labelClass}>
            {t.name.label}
          </label>
          <input
            {...fieldProps("name")}
            type="text"
            autoComplete="name"
            required
            minLength={CONTACT_LIMITS.name.min}
            maxLength={CONTACT_LIMITS.name.max}
            placeholder={t.name.placeholder}
            className={inputClass}
          />
          <FieldError id="contact-name-error" text={errors.name} />
        </div>

        <div>
          <label htmlFor="contact-email" className={labelClass}>
            {t.email.label}
          </label>
          <input
            {...fieldProps("email")}
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            maxLength={CONTACT_LIMITS.email.max}
            placeholder={t.email.placeholder}
            className={inputClass}
          />
          <FieldError id="contact-email-error" text={errors.email} />
        </div>

        <div className="sm:col-span-2">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="contact-message" className={labelClass}>
              {t.message.label}
            </label>
            <span aria-hidden="true" className="font-mono text-[10px] tracking-wider text-ink/80">
              {messageLength}/{CONTACT_LIMITS.message.max}
            </span>
          </div>
          <textarea
            {...fieldProps("message")}
            rows={6}
            required
            minLength={CONTACT_LIMITS.message.min}
            maxLength={CONTACT_LIMITS.message.max}
            placeholder={t.message.placeholder}
            onChange={(e) => setMessageText(e.currentTarget.value)}
            className={cn(inputClass, "min-h-[150px] resize-y")}
          />
          <FieldError id="contact-message-error" text={errors.message} />
        </div>
      </div>

      {/* Honeypot: tersembunyi dari pengguna & screen reader; bot yang mengisinya diabaikan di server */}
      <div aria-hidden="true" className="absolute h-px w-px overflow-hidden opacity-0 [clip:rect(0,0,0,0)]">
        <label htmlFor="contact-website">Leave this field empty</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <div aria-live="polite" role="status">
        {state.status !== "idle" && state.message && (
          <p
            className={cn(
              "mt-6 flex items-start gap-2 rounded-sm border-[1.5px] border-ink px-4 py-3 font-mono text-[12px] leading-relaxed shadow-hard-sm",
              state.status === "success" ? "bg-sky" : "bg-yellow"
            )}
          >
            <Icon name={state.status === "success" ? "heart" : "asterisk"} size={13} className="mt-0.5 shrink-0" />
            <span>{state.message}</span>
          </p>
        )}
      </div>

      {/* Tombol kirim: full-width di mobile, lebar otomatis mulai sm */}
      <div className="mt-6">
        <button type="submit" disabled={pending} className={buttonClass("solid", "w-full sm:w-auto")}>
          {pending ? (
            <span aria-hidden="true" className="size-3 animate-spin border-[1.5px] border-ink border-t-transparent" />
          ) : (
            <Icon name="mail" size={13} />
          )}
          {pending ? contactForm.sending : contactForm.submit}
        </button>
      </div>
      <a
        href={gmailHref}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-block font-mono text-[11px] uppercase tracking-wider text-link underline underline-offset-4 hover:text-link-hover"
      >
        {contactForm.gmail}
      </a>
    </form>
  );
}
