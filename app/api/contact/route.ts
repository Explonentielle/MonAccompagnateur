import { NextResponse } from "next/server";
import { Resend } from "resend";
import { FORMATS, isFormatEtude } from "@/components/AccompagnementOffre";

const CONTACT_EMAIL = "willy.votreaccompagnateur@gmail.com";
// Vercel limite une requête à 4,5 Mo : 3 Mo de fichier, une fois encodé en base64, tiennent dedans.
const MAX_INVOICE_BYTES = 3 * 1024 * 1024;
const LONGUEURS_MAX: Record<string, number> = { name: 100, email: 200, phone: 30, commune: 100, projectType: 100, timeSlot: 50, message: 5000 };

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const {
    name,
    email,
    phone,
    commune,
    projectType,
    timeSlot,
    format,
    message,
    consent,
    accordContact,
    invoice,
    siteWeb,
  } = body;

  // Champ piège rempli = robot : on répond comme si tout allait bien, sans rien envoyer.
  if (typeof siteWeb === "string" && siteWeb.trim() !== "") {
    return NextResponse.json({ ok: true });
  }

  for (const [champ, max] of Object.entries(LONGUEURS_MAX)) {
    const valeur = body[champ];
    if (valeur !== undefined && valeur !== null && (typeof valeur !== "string" || valeur.length > max)) {
      return NextResponse.json({ error: "Un des champs est trop long." }, { status: 400 });
    }
  }

  if (!name || !email || !phone || !commune || !projectType || !timeSlot) {
    return NextResponse.json(
      { error: "Merci de renseigner tous les champs obligatoires." },
      { status: 400 }
    );
  }

  if (!consent) {
    return NextResponse.json(
      { error: "Merci d'accepter la politique de confidentialité." },
      { status: 400 }
    );
  }

  let attachments: { filename: string; content: string }[] | undefined;

  if (invoice?.base64 && invoice?.filename) {
    const sizeInBytes = Math.ceil((invoice.base64.length * 3) / 4);
    if (sizeInBytes > MAX_INVOICE_BYTES) {
      return NextResponse.json(
        { error: "Le fichier joint est trop volumineux (3 Mo maximum)." },
        { status: 400 }
      );
    }
    attachments = [{ filename: invoice.filename, content: invoice.base64 }];
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY manquante");
    return NextResponse.json(
      { error: "Le service d'envoi n'est pas configuré." },
      { status: 500 }
    );
  }

  const resend = new Resend(apiKey);

  const formatLabel = isFormatEtude(format) ? FORMATS[format].libelle : null;
  const fields: [string, string][] = [
    ...(formatLabel ? [["Format souhaité", formatLabel] as [string, string]] : []),
    ["Nom", String(name)],
    ["Email", String(email)],
    ["Téléphone", String(phone)],
    ["Commune", String(commune)],
    ["Type de projet", String(projectType)],
    ["Créneau souhaité", String(timeSlot)],
    // Preuve de l'accord (RGPD) : oui ou non, avec la date de la demande.
    [
      "Accord pour être recontacté",
      accordContact === true
        ? `Oui, le ${new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })} (Votre Accompagnateur uniquement)`
        : "Non",
    ],
  ];
  const details = message ? String(message) : "(pas de détail supplémentaire)";

  const rows = fields
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 20px 8px 0;color:#6b7280;vertical-align:top;white-space:nowrap">${label}</td><td style="padding:8px 0;font-weight:600;color:#111111">${escapeHtml(value)}</td></tr>`
    )
    .join("");

  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#111111;max-width:560px">
<h2 style="margin:0 0 16px;font-size:18px">Nouvelle demande d'étude gratuite</h2>
<table style="border-collapse:collapse">${rows}</table>
<p style="margin:24px 0 6px;color:#6b7280">Message</p>
<p style="margin:0;padding:12px 16px;background:#f3f4f6;border-radius:8px">${escapeHtml(details).replace(/\n/g, "<br>")}</p>
</div>`;

  const text = [
    "Nouvelle demande d'étude gratuite",
    "",
    ...fields.map(([label, value]) => `${label} : ${value}`),
    "",
    "Message :",
    details,
  ].join(" \n");

  const { error } = await resend.emails.send({
    from: "Votre Accompagnateur <contact@votreaccompagnateur.fr>",
    to: CONTACT_EMAIL,
    replyTo: email,
    subject: `Nouvelle demande d'étude${formatLabel ? ` (${formatLabel})` : ""} : ${name}`,
    html,
    text,
    attachments,
  });

  if (error) {
    console.error("Erreur Resend:", error);
    return NextResponse.json(
      { error: "L'envoi du message a échoué. Réessayez plus tard." },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}
