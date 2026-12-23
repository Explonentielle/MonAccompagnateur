import Link from "next/link";
import { TYPES_ETUDE } from "@/lib/simulateurs/saisie";
import type { TypeEtude } from "@/lib/simulateurs/saisie";

/** Lien vers une nouvelle étude d'un type, éventuellement rattachée à un dossier client. */
export function lienNouvelle(type: TypeEtude, clientId: string | null = null): string {
  const search = new URLSearchParams();
  if (type !== "consommation") search.set("type", type);
  if (clientId) search.set("client", clientId);
  const query = search.toString();
  return query ? `/prospection/etudes/nouvelle?${query}` : "/prospection/etudes/nouvelle";
}

/**
 * Nouvelle étude : trois onglets pour choisir le simulateur.
 * Étude enregistrée : son type seul, en titre (le type ne change plus).
 */
export default function EtudeTypeTabs({
  actif,
  nouvelle,
  clientId = null,
}: {
  actif: TypeEtude;
  nouvelle: boolean;
  /** Nouvelle étude ouverte depuis un dossier client : le changement de type garde ce client. */
  clientId?: string | null;
}) {
  if (!nouvelle) {
    return <h1 className="text-2xl font-extrabold sm:text-3xl">{TYPES_ETUDE.find((type) => type.value === actif)?.label}</h1>;
  }
  return (
    <nav aria-label="Type d'étude" className="grid grid-cols-3 gap-2">
      {TYPES_ETUDE.map((type) => {
        const selected = type.value === actif;
        return (
          <Link
            key={type.value}
            href={lienNouvelle(type.value, clientId)}
            aria-current={selected ? "page" : undefined}
            className={`flex min-h-[3.25rem] items-center justify-center rounded-2xl border px-2 py-2 text-center text-[13px] font-bold leading-tight transition-colors sm:text-sm ${
              selected ? "border-primary-dark bg-primary-dark text-white" : "border-black/15 bg-white text-secondary/80 hover:border-primary/40"
            }`}
          >
            {type.label}
          </Link>
        );
      })}
    </nav>
  );
}
