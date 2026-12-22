"use client";

import { useState } from "react";
import { FORMATS, MaisonIcon, VisioIcon } from "@/components/AccompagnementOffre";
import type { FormatEtude } from "@/components/AccompagnementOffre";
import { TEXTE_ACCORD_CONTACT } from "@/lib/accord-contact";

type Status = "idle" | "sending" | "success" | "error";

/**
 * Vercel refuse les requêtes de plus de 4,5 Mo, et le fichier grossit d'un tiers une fois encodé :
 * 3 Mo au maximum, après réduction automatique des photos.
 */
const MAX_FACTURE = 3 * 1024 * 1024;
const COTE_MAX_PHOTO = 2200;

/** Photo JPEG ou PNG réduite (2 200 px de côté au plus, JPEG qualité 0,82) ; le fichier d'origine si rien n'est gagné. */
async function reduirePhoto(file: File): Promise<File> {
  if (!/^image\/(jpeg|png)$/.test(file.type) || typeof createImageBitmap !== "function") return file;
  try {
    const image = await createImageBitmap(file);
    const echelle = Math.min(1, COTE_MAX_PHOTO / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * echelle);
    canvas.height = Math.round(image.height * echelle);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#ffffff"; // fond blanc pour les PNG transparents
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.(png|jpe?g)$/i, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file; // image illisible par le navigateur : on garde l'original
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(new Error("Impossible de lire le fichier."));
    reader.readAsDataURL(file);
  });
}

export default function ContactForm({
  defaultMessage,
  defaultFormat,
}: {
  defaultMessage?: string;
  defaultFormat?: FormatEtude;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setErrorMessage("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    const { invoice, consent, accordContact, ...data } = Object.fromEntries(formData.entries());

    try {
      const invoiceFile = invoice instanceof File && invoice.size > 0 ? await reduirePhoto(invoice) : null;

      if (invoiceFile && invoiceFile.size > MAX_FACTURE) {
        throw new Error(
          "Le fichier est trop volumineux (3 Mo maximum). Envoyez une photo de la facture ou un PDF plus léger.",
        );
      }

      const invoicePayload = invoiceFile
        ? {
            filename: invoiceFile.name,
            base64: await fileToBase64(invoiceFile),
          }
        : null;

      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          consent: consent === "on",
          accordContact: accordContact === "on",
          invoice: invoicePayload,
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Une erreur est survenue.");
      }

      setStatus("success");
      form.reset();
    } catch (error) {
      setStatus("error");
      setErrorMessage(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    }
  }

  if (status === "success") {
    return (
      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-8 text-center">
        <p className="text-lg font-extrabold text-secondary">
          Merci, votre demande a bien été envoyée !
        </p>
        <p className="mt-1 text-sm text-secondary/70">
          Nous vous recontactons dans les meilleurs délais pour fixer
          le rendez-vous de votre étude gratuite.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Champ piège anti-spam : invisible pour les visiteurs, rempli par les robots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="siteWeb">Ne pas remplir</label>
        <input id="siteWeb" name="siteWeb" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <fieldset>
        <legend className="block text-sm font-bold text-secondary">Comment souhaitez-vous faire votre étude ?</legend>
        <div className="mt-1.5 grid gap-3 sm:grid-cols-2">
          {(["visio", "domicile"] as const).map((format) => (
            <label
              key={format}
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-black/10 bg-white p-4 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:checked]:ring-2 has-[:checked]:ring-primary/30"
            >
              <input
                type="radio"
                name="format"
                value={format}
                required
                defaultChecked={defaultFormat === format}
                className="sr-only"
              />
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-dark">
                {format === "visio" ? <VisioIcon className="h-5 w-5" /> : <MaisonIcon className="h-5 w-5" />}
              </span>
              <span>
                <span className="block text-sm font-bold text-secondary">
                  {format === "visio" ? "En visioconférence" : "À domicile"}
                </span>
                <span className="block text-xs text-secondary/60">{FORMATS[format].detail}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="block text-sm font-bold text-secondary">
            Nom
          </label>
          <input
            id="name"
            name="name"
            maxLength={100}
            type="text"
            required
            className="mt-1.5 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
          />
        </div>
        <div>
          <label htmlFor="email" className="block text-sm font-bold text-secondary">
            Email
          </label>
          <input
            id="email"
            name="email"
            maxLength={200}
            type="email"
            required
            className="mt-1.5 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="phone" className="block text-sm font-bold text-secondary">
            Téléphone
          </label>
          <input
            id="phone"
            name="phone"
            maxLength={30}
            type="tel"
            required
            className="mt-1.5 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
          />
        </div>
        <div>
          <label htmlFor="commune" className="block text-sm font-bold text-secondary">
            Commune
          </label>
          <input
            id="commune"
            name="commune"
            maxLength={100}
            type="text"
            required
            className="mt-1.5 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="projectType" className="block text-sm font-bold text-secondary">
            Type de projet
          </label>
          <select
            id="projectType"
            name="projectType"
            required
            defaultValue=""
            className="mt-1.5 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
          >
            <option value="" disabled>
              Sélectionnez une option
            </option>
            <option value="Photovoltaïque">Photovoltaïque</option>
            <option value="Pompe à chaleur air/eau">Pompe à chaleur air/eau</option>
            <option value="Climatisation / PAC air/air">Climatisation / PAC air/air</option>
            <option value="Batterie de stockage">Batterie de stockage</option>
            <option value="Je ne sais pas encore">Je ne sais pas encore</option>
          </select>
        </div>
        <div>
          <label htmlFor="timeSlot" className="block text-sm font-bold text-secondary">
            Créneau souhaité
          </label>
          <select
            id="timeSlot"
            name="timeSlot"
            required
            defaultValue=""
            className="mt-1.5 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
          >
            <option value="" disabled>
              Sélectionnez une option
            </option>
            <option value="Matin">Matin</option>
            <option value="Après-midi">Après-midi</option>
            <option value="Soir">Soir</option>
            <option value="Peu importe">Peu importe</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="message" className="block text-sm font-bold text-secondary">
          Votre projet (facultatif)
        </label>
        <textarea
          id="message"
          name="message"
          rows={4}
          maxLength={5000}
          defaultValue={defaultMessage}
          className="mt-1.5 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
        />
      </div>

      <div>
        <label htmlFor="invoice" className="block text-sm font-bold text-secondary">
          Facture énergétique (facultatif)
        </label>
        <input
          id="invoice"
          name="invoice"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          className="mt-1.5 w-full rounded-xl border border-black/10 bg-white px-4 py-2.5 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-primary/10 file:px-4 file:py-1.5 file:text-sm file:font-bold file:text-primary-dark focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
        />
        <p className="mt-1 text-xs text-secondary/60">PDF ou photo, 3 Mo maximum (les photos sont réduites automatiquement).</p>
      </div>

      <label className="flex items-start gap-2.5 text-sm text-secondary/70">
        <input
          type="checkbox"
          name="consent"
          required
          className="mt-0.5 h-4 w-4 rounded border-black/20 text-primary focus:ring-primary/50"
        />
        <span>
          J&apos;accepte que mes données soient utilisées pour traiter ma
          demande, conformément à la{" "}
          <a href="/confidentialite" className="underline hover:text-secondary">
            politique de confidentialité
          </a>
          .
        </span>
      </label>

      {/* Facultative et jamais pré-cochée : accord pour la prospection commerciale (RGPD). */}
      <label className="flex items-start gap-2.5 text-sm text-secondary/70">
        <input
          type="checkbox"
          name="accordContact"
          className="mt-0.5 h-4 w-4 rounded border-black/20 text-primary focus:ring-primary/50"
        />
        <span>
          {TEXTE_ACCORD_CONTACT} <span className="text-secondary/50">(facultatif)</span>
        </span>
      </label>

      {status === "error" && (
        <p className="text-sm text-red-600">{errorMessage}</p>
      )}

      <button
        type="submit"
        disabled={status === "sending"}
        className="w-full rounded-full bg-primary px-6 py-4 text-sm font-bold text-white shadow-lg shadow-primary/30 transition-all hover:-translate-y-0.5 hover:bg-primary-dark disabled:opacity-60"
      >
        {status === "sending" ? "Envoi en cours..." : "Réserver mon accompagnement gratuit"}
      </button>
    </form>
  );
}
