import { NextResponse } from "next/server";
import { createAuthLink } from "@/lib/auth-links";
import { sendMail, simpleMailHtml } from "@/lib/mail";

/**
 * Envoie un lien de réinitialisation. La réponse est toujours la même, que le compte
 * existe ou non, pour ne pas révéler quelles adresses sont inscrites.
 */
export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const done = NextResponse.redirect(new URL("/prospection/mot-de-passe-oublie?envoye=1", request.url), 303);
  if (!email.includes("@")) return done;

  try {
    const link = await createAuthLink(new URL(request.url).origin, "recovery", email);
    if ("url" in link) {
      await sendMail({
        to: email,
        subject: "Choisir un nouveau mot de passe — Espace pro Votre Accompagnateur",
        html: simpleMailHtml({
          title: "Nouveau mot de passe",
          paragraphs: ["Vous avez demandé à changer le mot de passe de votre espace pro Votre Accompagnateur."],
          button: { label: "Choisir un nouveau mot de passe", url: link.url },
          footer: "Ce lien a une durée de validité limitée. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.",
        }),
        text: `Choisir un nouveau mot de passe : ${link.url}`,
      });
    }
  } catch (error) {
    console.error("Réinitialisation du mot de passe :", error);
  }
  return done;
}
