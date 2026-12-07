// Validasi form kontak: dipakai di client (ContactForm) dan di server (app/contact/actions.ts).
export const CONTACT_LIMITS = {
  name: { min: 2, max: 100 },
  email: { max: 254 },
  message: { min: 10, max: 5000 },
} as const;

export type ContactField = "name" | "email" | "message";
export type ContactErrors = Partial<Record<ContactField, string>>;
export interface ContactInput {
  name: string;
  email: string;
  message: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Karakter kontrol (kecuali tab & baris baru di pesan) tidak diizinkan
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

/** Rapikan input mentah (trim, normalisasi baris baru). */
export function normalizeContact(input: ContactInput): ContactInput {
  return {
    name: input.name.trim().replace(/\s+/g, " "),
    email: input.email.trim(),
    message: input.message.replace(/\r\n?/g, "\n").trim(),
  };
}

/** Kosong = valid. Input harus sudah melalui normalizeContact. */
export function validateContact({ name, email, message }: ContactInput): ContactErrors {
  const errors: ContactErrors = {};
  const { name: n, email: e, message: m } = CONTACT_LIMITS;

  if (!name) errors.name = "Please enter your name.";
  else if (name.length < n.min) errors.name = `Name must be at least ${n.min} characters.`;
  else if (name.length > n.max) errors.name = `Name must be ${n.max} characters or fewer.`;
  else if (CONTROL_RE.test(name)) errors.name = "Name contains invalid characters.";

  if (!email) errors.email = "Please enter your email.";
  else if (email.length > e.max || !EMAIL_RE.test(email)) errors.email = "Please enter a valid email address.";

  if (!message) errors.message = "Please write a message.";
  else if (message.length < m.min) errors.message = `Message must be at least ${m.min} characters.`;
  else if (message.length > m.max) errors.message = `Message must be ${m.max} characters or fewer.`;
  else if (CONTROL_RE.test(message)) errors.message = "Message contains invalid characters.";

  return errors;
}
