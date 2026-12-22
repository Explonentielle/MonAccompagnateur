import { TAUX_ELEC_PAC, TAUX_GAZ_PAC } from "@/lib/simulateurs/pac";
import type { ResultatPac } from "@/lib/simulateurs/pac";
import { LIMITE_PAC, formatEurosCentimes, formatNombre } from "@/lib/simulateurs/saisie";
import type { ErreursPac, EtatEcs, SaisiePac } from "@/lib/simulateurs/saisie";
import { Champ, ChoixTaux, Resultat, Section, TableauProjection } from "./simulateur-ui";

type ChampPac = Exclude<keyof SaisiePac, "tauxElec" | "tauxGaz">;

/** Rentabilité pompe à chaleur air-eau, eau chaude sanitaire intégrée : une seule étude. */
export default function PacForm({
  saisie,
  onChange,
  erreurs,
  ecs,
  resultat,
  readOnly,
  date,
  accompagnateur,
  client,
}: {
  saisie: SaisiePac;
  onChange: (changes: Partial<SaisiePac>) => void;
  erreurs: ErreursPac;
  ecs: EtatEcs;
  resultat: ResultatPac | null;
  readOnly: boolean;
  date: string;
  accompagnateur: string;
  client: string;
}) {
  const champ = (cle: ChampPac, label: string, unite?: string, aide?: string) => (
    <Champ
      id={`pac-${cle}`}
      label={label}
      unite={unite}
      value={saisie[cle]}
      onChange={(value) => onChange({ [cle]: value })}
      erreur={erreurs[cle]}
      readOnly={readOnly}
      aide={aide}
    />
  );
  const euros = (value: number | undefined | null) => (value === undefined || value === null ? null : formatEurosCentimes(value));
  const libelle = (annee: number) => (annee === 0 ? "Aujourd'hui" : `Dans ${annee} ans`);

  return (
    <div className="space-y-8 rounded-3xl border border-black/10 bg-white p-5 sm:p-6">
      <p className="text-xs text-black/55">Cases blanches : saisie · Cases vert pâle : résultats automatiques</p>

      <Section numero={1} titre="Votre projet">
        <p className="grid gap-2 rounded-xl bg-black/[0.03] px-4 py-3 text-sm text-black/65 sm:grid-cols-3">
          <span>Client : {client || "renseigné dans la fiche client"}</span>
          <span>Date : {date}</span>
          <span>Réalisé par : {accompagnateur}</span>
        </p>
      </Section>

      <Section numero={2} titre="Pompe à chaleur air-eau">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {champ("puissance", "Puissance thermique", "kW")}
          {champ("scop", "SCOP PAC")}
          {champ("jours", "Jours de chauffe / an", "j")}
          {champ("heures", "Heures / jour", "h", "Heures équivalentes à pleine puissance.")}
        </div>
      </Section>

      <Section numero={3} titre="Eau chaude sanitaire">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {champ("ecsPuissance", "Puissance", "kW")}
          {champ("ecsJours", "Jours / an", "j")}
          {champ("ecsHeures", "Heures / jour", "h")}
          {champ("ecsCoefficient", "SCOP / COP ECS")}
        </div>
        <p className="text-xs text-black/55">
          Exemple : 1 pour un ballon électrique ; 3,15 pour un thermodynamique selon sa performance ECS.
        </p>
        {ecs === "vide" && (
          <p className="rounded-xl bg-black/[0.03] px-4 py-3 text-sm text-black/65">
            Les 4 champs sont vides : calcul chauffage seul, sans eau chaude sanitaire.
          </p>
        )}
        {ecs === "partiel" && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            Complétez les 4 champs de l&apos;eau chaude sanitaire, ou laissez-les tous vides pour un calcul chauffage seul.
          </p>
        )}
      </Section>

      <Section numero={4} titre="Dépense énergétique globale">
        <div className="grid gap-4 sm:grid-cols-3">
          {champ("prixKwh", "Prix du kWh élec. TTC", "€/kWh")}
          {champ("gazActuel", "Gaz actuel (chauffage + ECS*)", "€/an")}
          {ecs === "complet"
            ? champ("elecEcsActuelle", "Élec. actuelle ECS si applicable", "€/an")
            : champ("elecEcsActuelle", "Élec. actuelle ECS si applicable", "€/an", "Prise en compte seulement avec l'eau chaude sanitaire.")}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Resultat
            label="Consommation totale PAC + ECS"
            valeur={resultat ? formatNombre(resultat.consommationTotale) : null}
            unite="kWh/an"
          />
          <Resultat label="Dépense électrique totale" valeur={euros(resultat?.depenseElectrique)} unite="€/an" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <ChoixTaux
            label="Hausse électricité"
            options={TAUX_ELEC_PAC}
            value={saisie.tauxElec}
            onChange={(tauxElec) => onChange({ tauxElec })}
            readOnly={readOnly}
          />
          <ChoixTaux
            label="Hausse gaz annuelle"
            options={TAUX_GAZ_PAC}
            value={saisie.tauxGaz}
            onChange={(tauxGaz) => onChange({ tauxGaz })}
            readOnly={readOnly}
          />
        </div>
      </Section>

      <Section numero={5} titre="Projection des économies globales">
        <TableauProjection
          colonnes={["Période", "Avant / an", "Après / an", "Économie / an", "Cumul économies"]}
          lignes={(resultat?.lignes ?? [0, 5, 10, 20].map((annee) => ({ annee, avant: null, apres: null, economie: null, cumul: null }))).map(
            (ligne) => ({
              cle: String(ligne.annee),
              cellules: [
                libelle(ligne.annee),
                euros(ligne.avant) ?? "À compléter",
                euros(ligne.apres) ?? "À compléter",
                euros(ligne.economie) ?? "À compléter",
                ligne.annee === 0 ? "-" : (euros(ligne.cumul) ?? "À compléter"),
              ],
            }),
          )}
        />
      </Section>

      <Section numero={6} titre="Investissement et gain net global">
        <div className="grid gap-4 sm:grid-cols-3">
          {champ("investissement", "Investissement net global TTC", "€", "Chauffage et eau chaude installés, aides déduites.")}
          <Resultat label="Gain net à 10 ans" valeur={euros(resultat?.gainNet[10])} fort />
          <Resultat label="Gain net à 20 ans" valeur={euros(resultat?.gainNet[20])} fort />
        </div>
        <p className="text-xs text-black/55">* Inclure uniquement les usages remplacés. {LIMITE_PAC}</p>
      </Section>
    </div>
  );
}
