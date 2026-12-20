import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import ContactForm from "@/components/ContactForm";
import { isFormatEtude } from "@/components/AccompagnementOffre";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { defaultConfig } from "@/lib/site-config";
import { calculerEtude, formatEuros, isTaux, parseMontant } from "@/lib/etude";

export const metadata: Metadata = {
  title: "Demander une étude gratuite",
  description:
    "Demandez votre étude énergétique gratuite et sans engagement à Bordeaux et alentours. Réponse rapide par téléphone ou par e-mail.",
};

const reassurances = [
  "Étude 100 % gratuite",
  "En visio ou à domicile",
  "Sans engagement",
  "Réponse rapide",
  "Un interlocuteur unique",
];

/** Message pré-rempli quand on arrive du simulateur (/etude-consommation). */
function simulationMessage(params: Record<string, string | string[] | undefined>): string | undefined {
  const value = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  const elec = parseMontant(value("elec"));
  const gaz = parseMontant(value("gaz"));
  const taux = Number(value("taux"));
  if (elec + gaz <= 0 || !isTaux(taux)) return undefined;

  const etude = calculerEtude(elec, gaz, taux);
  return [
    "Résultat de ma simulation en ligne :",
    `- électricité : ${formatEuros(elec)} par mois, gaz : ${formatEuros(gaz)} par mois ;`,
    `- hypothèse de hausse : ${taux} % par an ;`,
    `- dépenses cumulées estimées : ${formatEuros(etude.cumul5)} sur 5 ans, ${formatEuros(etude.cumul10)} sur 10 ans.`,
  ].join("\n");
}

export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const params = await searchParams;
  const defaultMessage = simulationMessage(params);
  const defaultFormat = isFormatEtude(params.format) ? params.format : undefined;

  return (
    <>
      <PageHeader
        title="Réservez votre étude gratuite"
        subtitle="En visioconférence (45 minutes maximum) ou à domicile. Sans engagement, réponse rapide par téléphone ou par email."
      />

      <section className="relative z-10 -mt-12 pb-24">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 lg:grid-cols-[1fr_1.5fr]">
          <aside className="relative overflow-hidden rounded-[2rem] bg-secondary p-8 text-white sm:p-10 lg:sticky lg:top-28 lg:self-start">
            <div aria-hidden="true" className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-primary/40 blur-3xl" />
            <p className="relative text-xs font-bold uppercase tracking-[0.2em] text-primary-light">
              Nous contacter
            </p>
            <a
              href={`tel:${defaultConfig.phoneHref}`}
              className="relative mt-4 block text-3xl font-extrabold transition-colors hover:text-primary-light"
            >
              {defaultConfig.phone}
            </a>
            <a
              href={defaultConfig.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="relative mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-white transition-all hover:-translate-y-0.5 hover:bg-primary-dark"
            >
              <WhatsAppIcon className="h-5 w-5" />
              Écrire sur WhatsApp
            </a>
            <a
              href={`mailto:${defaultConfig.email}`}
              className="relative mt-4 block break-all text-white/70 transition-colors hover:text-white"
            >
              {defaultConfig.email}
            </a>
            <p className="relative mt-2 text-sm text-white/50">{defaultConfig.zone}</p>

            <ul className="relative mt-8 space-y-3 border-t border-white/10 pt-8">
              {reassurances.map((item) => (
                <li key={item} className="flex items-center gap-3 text-sm font-medium text-white/80">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white">
                    <svg viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                      <path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </aside>

          <div className="rounded-[2rem] border border-black/[0.06] bg-white p-8 shadow-2xl shadow-black/10 sm:p-10">
            <ContactForm defaultMessage={defaultMessage} defaultFormat={defaultFormat} />
          </div>
        </div>
      </section>
    </>
  );
}
