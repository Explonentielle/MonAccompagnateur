import { NextResponse } from "next/server";
import { createAuthLink } from "@/lib/auth-links";
import { displayName, getProfile } from "@/lib/espace-pro";
import { sendMail, simpleMailHtml } from "@/lib/mail";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function back(request: Request, query: string) {
  return NextResponse.redirect(new URL(`/prospection/equipe?${query}`, request.url), 303);
}

/** Invitation d'un accompagnateur, réservée aux administrateurs. */
export async function POST(request: Request) {
  const profile = await getProfile();
  if (!profile) return NextResponse.redirect(new URL("/prospection/login", request.url), 303);
  if (profile.role !== "admin") return NextResponse.json({ error: "Réservé aux administrateurs." }, { status: 403 });

  const form = await request.formData();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const nom = String(form.get("nom") ?? "").trim().slice(0, 120);
  if (!EMAIL_PATTERN.test(email)) return back(request, "erreur=email");

  const origin = new URL(request.url).origin;
  let link: Awaited<ReturnType<typeof createAuthLink>>;
  try {
    link = await createAuthLink(origin, "invite", email, nom || undefined);
    // Compte déjà créé : si l'invitation n'a jamais servi, on la renvoie (lien de type « recovery »).
    if ("error" in link && /already|registered|exists/i.test(link.error)) {
      const resend = await createAuthLink(origin, "recovery", email);
      if ("error" in resend) return back(request, "erreur=serveur");
      if (resend.hasSignedIn) return back(request, "erreur=existe");
      link = resend;
    }
  } catch (error) {
    console.error("Invitation :", error);
    return back(request, "erreur=serveur");
  }
  if ("error" in link) return back(request, "erreur=serveur");

  const inviter = displayName(profile);
  const sent = await sendMail({
    to: email,
    replyTo: profile.email,
    subject: `${inviter} vous invite sur l'espace pro Votre Accompagnateur`,
    html: simpleMailHtml({
      title: "Bienvenue dans l'équipe",
      paragraphs: [
        nom ? `Bonjour ${nom},` : "Bonjour,",
        `${inviter} vous invite à rejoindre l'espace pro Votre Accompagnateur : prospection terrain et études de consommation.`,
        "Cliquez sur le bouton ci-dessous pour choisir votre mot de passe.",
      ],
      button: { label: "Choisir mon mot de passe", url: link.url },
      footer: "Ce lien a une durée de validité limitée : utilisez-le dès réception. S'il a expiré, demandez une nouvelle invitation.",
    }),
    text: `${inviter} vous invite sur l'espace pro Votre Accompagnateur.\nChoisir votre mot de passe : ${link.url}`,
  });

  return back(request, sent ? `invite=${encodeURIComponent(email)}` : "erreur=envoi");
}
