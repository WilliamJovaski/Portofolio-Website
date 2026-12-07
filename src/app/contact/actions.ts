"use server";

import { headers } from "next/headers";
import { Resend } from "resend";
import { CONTACT_LIMITS, normalizeContact, validateContact, type ContactErrors } from "@/lib/contact";

export interface ContactState {
  status: "idle" | "success" | "error";
  message: string;
  errors?: ContactErrors;
}

// Rate limit sederhana di memori: maks. 5 pesan per IP per 10 menit.
// Catatan: di Vercel tiap instance serverless punya memori sendiri, jadi ini hanya rem dasar terhadap spam.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  const limited = recent.length >= MAX_PER_WINDOW;
  if (!limited) recent.push(now);
  hits.set(key, recent);

  // Jaga ukuran Map tetap kecil
  if (hits.size > 1000) {
    for (const [k, times] of hits) {
      if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
    }
  }
  return limited;
}

const field = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

const GENERIC_ERROR = "Sorry, your message could not be sent. Please try again later.";

export async function sendContactMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  // Honeypot terisi = bot. Pura-pura sukses supaya bot tidak mencoba lagi.
  if (field(formData, "website")) {
    return { status: "success", message: "Thanks! Your message has been sent." };
  }

  const raw = { name: field(formData, "name"), email: field(formData, "email"), message: field(formData, "message") };
  // Tolak payload yang jauh melebihi batas sebelum diproses lebih lanjut
  if (raw.name.length > CONTACT_LIMITS.name.max * 2 || raw.message.length > CONTACT_LIMITS.message.max * 2) {
    return { status: "error", message: "Your message is too long." };
  }

  const input = normalizeContact(raw);
  const errors = validateContact(input);
  if (Object.keys(errors).length > 0) {
    return { status: "error", message: "Please fix the highlighted fields.", errors };
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  if (isRateLimited(ip)) {
    return { status: "error", message: "Too many messages. Please wait a few minutes and try again." };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !to) {
    console.error("Contact form: RESEND_API_KEY or CONTACT_TO_EMAIL is not configured.");
    return { status: "error", message: GENERIC_ERROR };
  }
  // Opsional: alamat pengirim dari domain yang sudah diverifikasi di Resend
  const from = process.env.CONTACT_FROM_EMAIL || "Portfolio Contact <onboarding@resend.dev>";

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to: [to],
      replyTo: input.email,
      subject: `New portfolio message from ${input.name}`,
      text: `Name: ${input.name}\nEmail: ${input.email}\n\n${input.message}`,
    });
    if (error) {
      console.error(`Contact form: Resend error (${error.name}): ${error.message}`);
      return { status: "error", message: GENERIC_ERROR };
    }
  } catch (err) {
    console.error("Contact form: failed to reach Resend.", err instanceof Error ? err.message : "");
    return { status: "error", message: GENERIC_ERROR };
  }

  return { status: "success", message: "Thanks! Your message has been sent. I'll get back to you soon." };
}
