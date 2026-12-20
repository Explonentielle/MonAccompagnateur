import Link from "next/link";
import type { ReactNode } from "react";

export type FormatEtude = "visio" | "domicile";

export const FORMATS: Record<FormatEtude, { titre: string; detail: string; libelle: string }> = {
  visio: {
    titre: "À distance, depuis chez vous",
    detail: "Un accompagnement en visioconférence de 45 minutes maximum.",
    libelle: "Visioconférence (45 min max)",
  },
  domicile: {
    titre: "Directement à votre domicile",
    detail: "Un accompagnement personnalisé dans votre logement.",
    libelle: "À domicile",
  },
};

export function isFormatEtude(value: unknown): value is FormatEtude {
  return value === "visio" || value === "domicile";
}

export function VisioIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2.5" y="6" width="13" height="12" rx="2.5" stroke="currentColor" strokeWidth="2" />
      <path d="m15.5 10.5 6-3.5v10l-6-3.5" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function MaisonIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-9.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M9.5 21v-6.5h5V21" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/** Lien vers le formulaire de contact, en gardant d'éventuels paramètres (résultat du simulateur). */
export function contactHref(query: Record<string, string>, format?: FormatEtude): string {
  const params = new URLSearchParams(query);
  if (format) params.set("format", format);
  const search = params.toString();
  return search ? `/contact?${search}` : "/contact";
}

/** Carte « Réserver mon accompagnement gratuit » : en visio ou à domicile. */
export default function AccompagnementOffre({
  query = {},
  className = "",
}: {
  query?: Record<string, string>;
  className?: string;
}) {
  const options: { format: FormatEtude; icon: ReactNode }[] = [
    { format: "visio", icon: <VisioIcon /> },
    { format: "domicile", icon: <MaisonIcon /> },
  ];

  return (
    <div className={`rounded-[2rem] border border-black/[0.06] bg-white p-7 text-center shadow-2xl shadow-black/10 sm:p-9 ${className}`}>
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Votre accompagnateur</p>
      <h2 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight text-secondary sm:text-3xl">
        Et si vous repreniez le contrôle de vos dépenses énergétiques ?
      </h2>
      <p className="mx-auto mt-3 max-w-md text-secondary/70">
        Bénéficiez d&apos;une étude personnalisée avec un accompagnateur énergétique, gratuitement et sans engagement.
      </p>

      <ul className="mt-6 space-y-3 border-t border-black/5 pt-6 text-left">
        {options.map(({ format, icon }) => (
          <li key={format}>
            <Link
              href={contactHref(query, format)}
              className="flex items-start gap-4 rounded-2xl p-3 transition-colors hover:bg-primary/5"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-dark">
                {icon}
              </span>
              <span>
                <span className="block font-bold text-secondary">{FORMATS[format].titre}</span>
                <span className="block text-sm text-secondary/60">{FORMATS[format].detail}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Link
        href={contactHref(query)}
        className="mt-6 block rounded-full bg-primary-dark px-6 py-4 text-base font-bold text-white shadow-lg shadow-primary/30 transition-all hover:-translate-y-0.5 hover:bg-primary"
      >
        Réserver mon accompagnement gratuit
      </Link>
      <p className="mt-3 text-sm text-secondary/55">100 % gratuit · Sans engagement</p>
    </div>
  );
}
