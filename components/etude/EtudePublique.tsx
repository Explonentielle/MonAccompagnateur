"use client";

import Link from "next/link";
import { useState } from "react";
import EtudeResultats from "@/components/etude/EtudeResultats";
import type { EtudeSaisie } from "@/components/etude/EtudeResultats";
import { TAUX_PAR_DEFAUT, calculerEtude, parseMontant } from "@/lib/etude";

/** Simulateur sans connexion, avec renvoi vers le formulaire de contact pré-rempli. */
export default function EtudePublique() {
  const [saisie, setSaisie] = useState<EtudeSaisie>({ elec: "", gaz: "", taux: TAUX_PAR_DEFAUT });
  const elec = parseMontant(saisie.elec);
  const gaz = parseMontant(saisie.gaz);
  const etude = calculerEtude(elec, gaz, saisie.taux);
  const contactHref = `/contact?${new URLSearchParams({
    elec: String(elec),
    gaz: String(gaz),
    taux: String(saisie.taux),
  }).toString()}`;

  return (
    <EtudeResultats saisie={saisie} etude={etude} onChange={setSaisie} idPrefix="simulateur">
      <div className="flex flex-col gap-3 rounded-3xl bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-black/65">
          Un accompagnateur peut analyser vos factures et vous présenter les solutions adaptées à votre logement,
          gratuitement et sans engagement.
        </p>
        <Link
          href={elec + gaz > 0 ? contactHref : "/contact"}
          className="shrink-0 rounded-full bg-primary px-6 py-3.5 text-center text-sm font-bold text-white shadow-lg shadow-primary/30 transition-all hover:-translate-y-0.5 hover:bg-primary-dark"
        >
          Demander mon étude gratuite
        </Link>
      </div>
    </EtudeResultats>
  );
}
