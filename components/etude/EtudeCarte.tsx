import Link from "next/link";
import type { ReactNode } from "react";
import { calculerEtude, formatEuros } from "@/lib/etude";
import { formatAdresse, formatDateFr } from "@/lib/etude-record";
import type { EtudeRecord } from "@/lib/etude-record";
import { TYPES_ETUDE, formatEurosCentimes, resumerDepuisDonnees } from "@/lib/simulateurs/saisie";
import { statutInfo } from "@/lib/suivi-commercial";

/** Ligne de chiffres clés d'une étude, selon son type. */
function resumeCarte(etude: EtudeRecord): ReactNode {
  if (etude.type === "consommation") {
    const resultat = calculerEtude(etude.elec, etude.gaz, etude.taux);
    return (
      <>
        {formatEuros(resultat.aujourdhui.mensuel)} / mois aujourd&apos;hui · <strong>{formatEuros(resultat.cumul10)}</strong> sur
        10 ans ({etude.taux} %)
      </>
    );
  }
  const { resultat } = resumerDepuisDonnees(etude.type, etude.donnees);
  if (!resultat) return <span className="text-black/55">Étude à compléter</span>;
  const economie = "economieInitiale" in resultat ? resultat.economieInitiale : resultat.lignes[0].economie;
  const gain = resultat.gainNet[20];
  return (
    <>
      Économie {formatEuros(economie)} / an aujourd&apos;hui
      {gain !== null && (
        <>
          {" "}
          · gain net sur 20 ans <strong>{formatEuros(gain)}</strong>
        </>
      )}
    </>
  );
}

/** Suivi commercial sur la carte : statut, produit, prix TTC. */
function SuiviCarte({ suivi }: { suivi: EtudeRecord["suivi"] }) {
  const info = statutInfo(suivi.statut);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-black/[0.03] px-3 py-2 text-sm">
      <span className="inline-flex items-center gap-1.5 font-bold">
        <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${info ? info.pastille : "border border-black/30"}`} />
        {info ? info.label : <span className="font-semibold text-black/50">Sans statut</span>}
      </span>
      {suivi.produit && <span className="min-w-0 break-words text-black/70">{suivi.produit}</span>}
      {suivi.prixTtc !== null && <span className="font-bold tabular-nums">{formatEurosCentimes(suivi.prixTtc)} TTC</span>}
    </div>
  );
}

/**
 * Carte d'une étude (liste des études, dossier client).
 * `auteur` : affiché pour un administrateur ; `titre` : « client » (liste) ou « type » (dossier, client déjà connu).
 */
export default function EtudeCarte({
  etude,
  auteur,
  titre = "client",
}: {
  etude: EtudeRecord;
  auteur: { nom: string; vous: boolean } | null;
  titre?: "client" | "type";
}) {
  const adresse = formatAdresse({ adresse: etude.clientAdresse, codePostal: etude.clientCodePostal, commune: etude.clientCommune });
  const type = TYPES_ETUDE.find((option) => option.value === etude.type);
  return (
    <Link
      href={`/prospection/etudes/${etude.id}`}
      className="flex h-full flex-col gap-3 rounded-2xl border border-black/10 bg-white px-5 py-4 transition-colors hover:border-primary/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {titre === "client" ? (
            <>
              <p className="break-words text-lg font-bold">{etude.clientNom || "Client sans nom"}</p>
              {adresse && <p className="break-words text-sm text-black/60">{adresse}</p>}
            </>
          ) : (
            <p className="break-words text-lg font-bold">{type?.label}</p>
          )}
        </div>
        {etude.supprimeLe ? (
          <span className="shrink-0 rounded-full bg-black/10 px-3 py-1 text-xs font-bold text-black/60">
            Supprimée le {formatDateFr(etude.supprimeLe)}
          </span>
        ) : etude.envoyeeLe ? (
          <span className="shrink-0 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary-dark">Envoyée</span>
        ) : (
          <span className="shrink-0 rounded-full bg-black/5 px-3 py-1 text-xs font-bold text-black/55">Non envoyée</span>
        )}
      </div>
      <p className="text-sm">{resumeCarte(etude)}</p>
      <SuiviCarte suivi={etude.suivi} />
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-black/5 pt-3 text-xs">
        {titre === "client" && (
          <span className="rounded-full bg-secondary/5 px-2.5 py-1 font-bold text-secondary/75">{type?.court}</span>
        )}
        {auteur && (
          <span
            className={`rounded-full px-2.5 py-1 font-bold ${auteur.vous ? "bg-secondary/5 text-secondary/70" : "bg-accent/10 text-[#b34a06]"}`}
          >
            {auteur.vous ? "Vous" : `Par ${auteur.nom}`}
          </span>
        )}
        {etude.accordContact && (
          <span
            title="Le client accepte d'être recontacté par Votre Accompagnateur"
            className="rounded-full bg-primary/10 px-2.5 py-1 font-bold text-primary-dark"
          >
            ✓ Accord pour être recontacté
          </span>
        )}
        <span className="text-black/50">Créée le {formatDateFr(etude.createdAt)}</span>
      </div>
    </Link>
  );
}
