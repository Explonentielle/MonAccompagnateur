"use client";

import Link from "next/link";
import { useState } from "react";
import { FORMATS, MaisonIcon, VisioIcon, contactHref } from "@/components/AccompagnementOffre";
import EtudeResultats from "@/components/etude/EtudeResultats";
import type { EtudeSaisie } from "@/components/etude/EtudeResultats";
import { TAUX_PAR_DEFAUT, calculerEtude, parseMontant } from "@/lib/etude";

/** Simulateur sans connexion, puis réservation de l'étude (visio ou domicile), résultat pré-rempli. */
export default function EtudePublique() {
  const [saisie, setSaisie] = useState<EtudeSaisie>({ elec: "", gaz: "", taux: TAUX_PAR_DEFAUT });
  const elec = parseMontant(saisie.elec);
  const gaz = parseMontant(saisie.gaz);
  const etude = calculerEtude(elec, gaz, saisie.taux);
  const query: Record<string, string> =
    elec + gaz > 0 ? { elec: String(elec), gaz: String(gaz), taux: String(saisie.taux) } : {};

  return (
    <EtudeResultats saisie={saisie} etude={etude} onChange={setSaisie} idPrefix="simulateur">
      <div className="rounded-3xl bg-white p-5 sm:p-6">
        <p className="text-lg font-extrabold text-secondary">Et maintenant ? Réservez votre étude gratuite</p>
        <p className="mt-1 text-sm text-black/65">
          Un accompagnateur analyse vos factures et votre logement, puis vous présente les solutions adaptées. Gratuit
          et sans engagement{elec + gaz > 0 ? " : votre simulation sera jointe à votre demande" : ""}.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Link
            href={contactHref(query, "visio")}
            className="flex items-center gap-3 rounded-2xl bg-primary px-5 py-4 text-white shadow-lg shadow-primary/30 transition-all hover:-translate-y-0.5 hover:bg-primary-dark"
          >
            <VisioIcon className="h-6 w-6 shrink-0" />
            <span>
              <span className="block text-sm font-bold">En visioconférence</span>
              <span className="block text-xs text-white/80">45 minutes maximum, depuis chez vous</span>
            </span>
          </Link>
          <Link
            href={contactHref(query, "domicile")}
            className="flex items-center gap-3 rounded-2xl border border-primary/30 px-5 py-4 text-primary-dark transition-colors hover:bg-primary/5"
          >
            <MaisonIcon className="h-6 w-6 shrink-0" />
            <span>
              <span className="block text-sm font-bold">{FORMATS.domicile.libelle}</span>
              <span className="block text-xs text-secondary/60">Dans votre logement</span>
            </span>
          </Link>
        </div>
      </div>
    </EtudeResultats>
  );
}
