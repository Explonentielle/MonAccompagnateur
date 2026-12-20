import Link from "next/link";
import AccompagnementOffre, { VisioIcon } from "./AccompagnementOffre";

function EcranIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M1.5 19.5h21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const etapes = [
  {
    icon: <EcranIcon />,
    titre: "Simulez vos dépenses en ligne",
    texte: "En quelques clics, projetez vos factures d'électricité et de gaz sur 5 et 10 ans.",
  },
  {
    icon: <VisioIcon />,
    titre: "Réservez votre étude, en visio ou chez vous",
    texte: "Un échange de 45 minutes maximum avec un accompagnateur pour analyser votre logement et vos besoins.",
  },
];

/** Accueil : simulateur en ligne puis réservation de l'étude (visio ou domicile). */
export default function SimulateurParcours() {
  return (
    <section id="simulateur" className="scroll-mt-24 px-6 py-20 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="reveal">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Simulateur gratuit</p>
          <h2 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-secondary sm:text-4xl">
            Vous savez combien vous payez aujourd&apos;hui.{" "}
            <span className="text-primary">Mais combien paierez-vous demain ?</span>
          </h2>
          <p className="mt-4 max-w-xl text-lg text-secondary/65">
            Anticipez l&apos;évolution de vos dépenses énergétiques et découvrez les solutions adaptées à votre logement.
          </p>

          <ol className="mt-8 space-y-5">
            {etapes.map((etape, index) => (
              <li key={etape.titre} className="flex gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary-dark">
                  {etape.icon}
                </span>
                <div>
                  <p className="font-bold text-secondary">
                    {index + 1}. {etape.titre}
                  </p>
                  <p className="text-sm text-secondary/60 sm:text-base">{etape.texte}</p>
                </div>
              </li>
            ))}
          </ol>

          <Link
            href="/etude-consommation"
            className="mt-9 inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary/30 transition-all hover:-translate-y-0.5 hover:bg-primary-dark"
          >
            Lancer le simulateur
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <AccompagnementOffre className="reveal" />
      </div>
    </section>
  );
}
