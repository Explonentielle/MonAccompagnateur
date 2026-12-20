import { Resend } from "resend";

export const MAIL_FROM = "Votre Accompagnateur <contact@votreaccompagnateur.fr>";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface MailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

/** Envoie un email via Resend. Renvoie false (et journalise) en cas d'échec. */
export async function sendMail({ to, subject, html, text, replyTo }: MailInput): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY manquante");
    return false;
  }
  const { error } = await new Resend(apiKey).emails.send({ from: MAIL_FROM, to, subject, html, text, replyTo });
  if (error) {
    console.error("Erreur Resend:", error);
    return false;
  }
  return true;
}

/** Gabarit commun : un titre, des paragraphes, un bouton facultatif. */
export function simpleMailHtml({
  title,
  paragraphs,
  button,
  footer,
}: {
  title: string;
  paragraphs: string[];
  button?: { label: string; url: string };
  footer?: string;
}): string {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px">${escapeHtml(p)}</p>`).join("");
  const cta = button
    ? `<p style="margin:24px 0"><a href="${escapeHtml(button.url)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#269016;color:#ffffff;font-weight:bold;text-decoration:none">${escapeHtml(button.label)}</a></p>`
    : "";
  const note = footer ? `<p style="margin:24px 0 0;font-size:12px;color:#6b7280">${escapeHtml(footer)}</p>` : "";
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#111111;max-width:560px">
<h2 style="margin:0 0 16px;font-size:18px">${escapeHtml(title)}</h2>${body}${cta}${note}</div>`;
}
