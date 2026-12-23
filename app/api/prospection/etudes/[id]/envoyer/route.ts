import { NextResponse } from "next/server";
import { calculerEtude, formatEuros, formatHausse } from "@/lib/etude";
import { toEtudeRecord } from "@/lib/etude-record";
import type { EtudeRecord } from "@/lib/etude-record";
import { resumerDepuisDonnees } from "@/lib/simulateurs/saisie";
import type { TypeSimulateur } from "@/lib/simulateurs/saisie";
import { displayName, getProfile } from "@/lib/espace-pro";
import { escapeHtml, sendMail } from "@/lib/mail";
import { defaultConfig } from "@/lib/site-config";
import { createClient } from "@/lib/supabase/server";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function errorResponse(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

function mentionRgpd(accompagnateur: string): string {
  return `Vous recevez ce message à la suite de votre rendez-vous avec ${accompagnateur}. Vos coordonnées et les données de votre étude sont utilisées uniquement pour son suivi, conservées au plus 3 ans après notre dernier échange, et ne sont jamais revendues. Pour y accéder, les corriger ou les faire supprimer, répondez simplement à cet email ou écrivez à ${defaultConfig.email}. Plus d'informations : ${defaultConfig.siteUrl}/confidentialite`;
}

/** Étude photovoltaïque ou pompe à chaleur : même email, construit à partir du résumé de l'étude. */
async function envoyerSimulateur(
  etudeRecord: EtudeRecord,
  type: TypeSimulateur,
  accompagnateur: string,
  replyTo: string,
  supabase: Awaited<ReturnType<typeof createClient>>,
) {
  const { resume, resultat } = resumerDepuisDonnees(type, etudeRecord.donnees);
  if (!resultat) return errorResponse("Complétez l'étude avant de l'envoyer.", 400);

  const salutation = etudeRecord.clientNom ? `Bonjour ${etudeRecord.clientNom},` : "Bonjour,";
  const intro = `Voici votre ${resume.titre.charAt(0).toLowerCase()}${resume.titre.slice(1)}, réalisée avec ${accompagnateur}, de ${defaultConfig.brandName}.`;
  const rgpd = mentionRgpd(accompagnateur);
  const tableau = (lignes: [string, string][], fort = false) =>
    `<table style="border-collapse:collapse;width:100%">${lignes
      .map(
        ([label, valeur]) =>
          `<tr><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#4b5563">${escapeHtml(label)}</td><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-weight:bold;text-align:right;${fort ? "color:#1c6f10;font-size:18px" : ""}">${escapeHtml(valeur)}</td></tr>`,
      )
      .join("")}</table>`;

  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#111111;max-width:600px">
<p style="margin:0 0 14px">${escapeHtml(salutation)}</p>
<p style="margin:0 0 18px">${escapeHtml(intro)}</p>
${resume.cles.length > 0 ? tableau(resume.cles, true) : ""}
${resume.sections
  .map((section) => `<h3 style="margin:20px 0 6px;font-size:15px">${escapeHtml(section.titre)}</h3>${tableau(section.lignes)}`)
  .join("")}
<p style="margin:18px 0 0;font-size:13px;color:#4b5563">${resume.hypotheses.map(escapeHtml).join("<br>")}<br>${escapeHtml(resume.limite)}</p>
<p style="margin:18px 0 0">Pour toute question, répondez à cet email ou appelez le ${escapeHtml(defaultConfig.phone)}.</p>
<p style="margin:24px 0 0;font-size:12px;color:#6b7280">${escapeHtml(rgpd)}</p>
</div>`;
  const text = [
    salutation,
    "",
    intro,
    "",
    ...resume.cles.map(([label, valeur]) => `${label} : ${valeur}`),
    ...resume.sections.flatMap((section) => ["", section.titre, ...section.lignes.map(([label, valeur]) => `${label} : ${valeur}`)]),
    "",
    ...resume.hypotheses,
    resume.limite,
    "",
    `Pour toute question, répondez à cet email ou appelez le ${defaultConfig.phone}.`,
    "",
    rgpd,
  ].join("\n");

  const sent = await sendMail({ to: etudeRecord.clientEmail, replyTo, subject: `Votre ${resume.titre.toLowerCase()}`, html, text });
  if (!sent) return errorResponse("L'envoi a échoué. Réessayez plus tard.", 502);

  const envoyeeLe = new Date().toISOString();
  const { error: updateError } = await supabase.from("etudes").update({ envoyee_le: envoyeeLe }).eq("id", etudeRecord.id);
  if (updateError) console.error("Date d'envoi non enregistrée :", updateError);
  return NextResponse.json({ envoyeeLe });
}

/** Envoie l'étude au client par email (action manuelle de l'accompagnateur). */
export async function POST(_request: Request, ctx: RouteContext<"/api/prospection/etudes/[id]/envoyer">) {
  const profile = await getProfile();
  if (!profile) return errorResponse("Session expirée : reconnectez-vous.", 401);

  const { id } = await ctx.params;
  const supabase = await createClient();
  const { data, error } = await supabase.from("etudes").select("*").eq("id", id).maybeSingle();
  if (error || !data) return errorResponse("Étude introuvable.", 404);
  if (data.user_id !== profile.id && profile.role !== "admin") {
    return errorResponse("Seuls l'auteur de l'étude et un administrateur peuvent l'envoyer.", 403);
  }
  if (data.supprime_le) return errorResponse("Cette étude est supprimée : restaurez-la avant de l'envoyer.", 400);

  const etudeRecord = toEtudeRecord(data);
  if (!EMAIL_PATTERN.test(etudeRecord.clientEmail)) return errorResponse("L'email du client n'est pas valide.", 400);

  const accompagnateur = displayName(profile);
  if (etudeRecord.type !== "consommation") {
    return envoyerSimulateur(etudeRecord, etudeRecord.type, accompagnateur, profile.email, supabase);
  }

  const etude = calculerEtude(etudeRecord.elec, etudeRecord.gaz, etudeRecord.taux);
  const lignes: [string, string][] = [
    ["Aujourd'hui", `${formatEuros(etude.aujourdhui.mensuel)} / mois · ${formatEuros(etude.aujourdhui.annuel)} par an`],
    [`Dans 5 ans (${formatHausse(etude.hausse5)})`, `${formatEuros(etude.dans5.mensuel)} / mois · ${formatEuros(etude.dans5.annuel)} par an`],
    [`Dans 10 ans (${formatHausse(etude.hausse10)})`, `${formatEuros(etude.dans10.mensuel)} / mois · ${formatEuros(etude.dans10.annuel)} par an`],
    ["Dépenses cumulées sur 5 ans", formatEuros(etude.cumul5)],
    ["Dépenses cumulées sur 10 ans", formatEuros(etude.cumul10)],
  ];
  const salutation = etudeRecord.clientNom ? `Bonjour ${etudeRecord.clientNom},` : "Bonjour,";
  const hypothese = `Hypothèses : électricité ${formatEuros(etudeRecord.elec)} par mois, gaz ${formatEuros(etudeRecord.gaz)} par mois, hausse de ${etude.taux} % par an appliquée dès la première année, consommation constante. Simulation indicative, non contractuelle.`;
  const rgpd = `Vous recevez ce message à la suite de votre rendez-vous avec ${accompagnateur}. Vos coordonnées et vos montants sont utilisés uniquement pour le suivi de votre étude, conservés au plus 3 ans après notre dernier échange, et ne sont jamais revendus. Pour y accéder, les corriger ou les faire supprimer, répondez simplement à cet email ou écrivez à ${defaultConfig.email}. Plus d'informations : ${defaultConfig.siteUrl}/confidentialite`;

  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#111111;max-width:560px">
<p style="margin:0 0 14px">${escapeHtml(salutation)}</p>
<p style="margin:0 0 18px">Voici l'étude de consommation énergétique réalisée avec ${escapeHtml(accompagnateur)}, de ${escapeHtml(defaultConfig.brandName)}.</p>
<table style="border-collapse:collapse;width:100%">${lignes
    .map(
      ([label, valeur], index) =>
        `<tr><td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;color:#4b5563">${escapeHtml(label)}</td><td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-weight:bold;text-align:right;${index >= 3 ? "color:#1c6f10;font-size:18px" : ""}">${escapeHtml(valeur)}</td></tr>`,
    )
    .join("")}</table>
<p style="margin:18px 0 0;font-size:13px;color:#4b5563">${escapeHtml(hypothese)}</p>
<p style="margin:18px 0 0">Pour toute question, répondez à cet email ou appelez le ${escapeHtml(defaultConfig.phone)}.</p>
<p style="margin:24px 0 0;font-size:12px;color:#6b7280">${escapeHtml(rgpd)}</p>
</div>`;
  const text = [
    salutation,
    "",
    `Voici l'étude de consommation énergétique réalisée avec ${accompagnateur}, de ${defaultConfig.brandName}.`,
    "",
    ...lignes.map(([label, valeur]) => `${label} : ${valeur}`),
    "",
    hypothese,
    "",
    `Pour toute question, répondez à cet email ou appelez le ${defaultConfig.phone}.`,
    "",
    rgpd,
  ].join("\n");

  const sent = await sendMail({
    to: etudeRecord.clientEmail,
    replyTo: profile.email,
    subject: "Votre étude de consommation énergétique",
    html,
    text,
  });
  if (!sent) return errorResponse("L'envoi a échoué. Réessayez plus tard.", 502);

  const envoyeeLe = new Date().toISOString();
  const { error: updateError } = await supabase.from("etudes").update({ envoyee_le: envoyeeLe }).eq("id", id);
  if (updateError) console.error("Date d'envoi non enregistrée :", updateError);
  return NextResponse.json({ envoyeeLe });
}
