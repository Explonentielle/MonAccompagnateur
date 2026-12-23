import { TAUX_ELEC_PV } from "@/lib/simulateurs/pv";
import type { ResultatPv } from "@/lib/simulateurs/pv";
import { LIMITE_PV, formatEurosCentimes, lireNombre } from "@/lib/simulateurs/saisie";
import type { ErreursPv, SaisiePv } from "@/lib/simulateurs/saisie";
import { formulesPv } from "@/lib/simulateurs/formules";
import { Champ, ChoixTaux, Formule, Resultat, Section, TableauProjection } from "./simulateur-ui";

/** Étude photovoltaïque : saisie et résultats recalculés à chaque changement. */
export default function PvForm({
  saisie,
  onChange,
  erreurs,
  resultat,
  readOnly,
  date,
  accompagnateur,
}: {
  saisie: SaisiePv;
  onChange: (changes: Partial<SaisiePv>) => void;
  erreurs: ErreursPv;
  resultat: ResultatPv | null;
  readOnly: boolean;
  date: string;
  accompagnateur: string;
}) {
  const champ = (cle: Exclude<keyof SaisiePv, "taux">, label: string, unite?: string, inputMode?: "numeric") => (
    <Champ
      id={`pv-${cle}`}
      label={label}
      unite={unite}
      value={saisie[cle]}
      onChange={(value) => onChange({ [cle]: value })}
      erreur={erreurs[cle]}
      readOnly={readOnly}
      inputMode={inputMode}
    />
  );
  const euros = (value: number | undefined | null) => (value === undefined || value === null ? null : formatEurosCentimes(value));
  const investissement = lireNombre(saisie.investissement);
  const parAn = (value: number | undefined) => (value === undefined ? "À compléter" : `${formatEurosCentimes(value)} / an`);
  const formules = formulesPv(saisie, resultat);

  return (
    <div className="space-y-8 rounded-3xl border border-black/10 bg-white p-5 sm:p-6">
      <p className="text-xs text-black/55">Cases blanches : saisie · Cases vert pâle : résultats automatiques</p>

      <Section numero={1} titre="Votre projet">
        <div className="grid gap-4 sm:grid-cols-3">
          {champ("puissance", "Puissance installée", "kWc")}
          {champ("panneaux", "Nombre de panneaux", undefined, "numeric")}
          {champ("garantie", "Garantie", "ans", "numeric")}
        </div>
        <p className="flex flex-wrap justify-between gap-2 rounded-xl bg-black/[0.03] px-4 py-3 text-sm text-black/65">
          <span>Date : {date}</span>
          <span>Réalisé par : {accompagnateur}</span>
        </p>
      </Section>

      <Section numero={2} titre="Production">
        <div className="grid gap-4 sm:grid-cols-2">
          {champ("production", "Production annuelle estimée", "kWh/an")}
          {champ("prixKwh", "Prix actuel du kWh TTC", "€/kWh")}
        </div>
        <Resultat
          label="Production annuelle estimée en euros"
          valeur={euros(resultat?.economieInitiale)}
          unite="€/an"
          formule={formules.production}
        />
      </Section>

      <Section numero={3} titre="Projection des économies d'électricité">
        <ChoixTaux
          label="Hypothèse de hausse annuelle de l'électricité"
          options={TAUX_ELEC_PV}
          value={saisie.taux}
          onChange={(taux) => onChange({ taux })}
          readOnly={readOnly}
        />
        <TableauProjection
          colonnes={["Économie annuelle", "Montant"]}
          lignes={[
            { cle: "0", cellules: ["Aujourd'hui", parAn(resultat?.economieInitiale)] },
            { cle: "5", cellules: ["Année 5", parAn(resultat?.economieAnnee[5])] },
            { cle: "10", cellules: ["Année 10", parAn(resultat?.economieAnnee[10])] },
            { cle: "20", cellules: ["Année 20", parAn(resultat?.economieAnnee[20])] },
          ]}
        />
        <Formule lignes={formules.tableau} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Resultat label="Économies sur 5 ans" valeur={euros(resultat?.cumul[5])} formule={formules.cumul[5]} />
          <Resultat label="Économies sur 10 ans" valeur={euros(resultat?.cumul[10])} formule={formules.cumul[10]} />
          <Resultat label="Économies sur 20 ans" valeur={euros(resultat?.cumul[20])} formule={formules.cumul[20]} />
        </div>
      </Section>

      <Section numero={4} titre="Investissement">
        {champ("investissement", "Investissement TTC (aides déduites)", "€")}
      </Section>

      <Section numero={5} titre="Bilan global">
        <TableauProjection
          colonnes={["Durée", "Économies cumulées", "Invest. net TTC", "Gain net estimé"]}
          lignes={[10, 20].map((annees) => {
            const n = annees as 10 | 20;
            const gain = resultat?.gainNet[n];
            return {
              cle: String(annees),
              cellules: [
                `${annees} ans`,
                euros(resultat?.cumul[n]) ?? "À compléter",
                investissement === null || Number.isNaN(investissement) ? "À compléter" : formatEurosCentimes(investissement),
                gain === undefined || gain === null ? "À compléter" : formatEurosCentimes(gain),
              ],
            };
          })}
        />
        <Formule lignes={formules.bilan} />
        <p className="text-xs text-black/55">{LIMITE_PV}</p>
      </Section>
    </div>
  );
}
