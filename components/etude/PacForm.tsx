import { TAUX_ELEC_PAC, TAUX_GAZ_PAC } from "@/lib/simulateurs/pac";
import type { ResultatPac } from "@/lib/simulateurs/pac";
import {
  LIMITE_PAC,
  MENTION_AIDES,
  analyserDimensionnement,
  formatDeuxDecimales,
  formatEurosCentimes,
  formatNombre,
  formatRetour,
  resteAChargePac,
} from "@/lib/simulateurs/saisie";
import type { ErreursPac, EtatEcs, SaisiePac } from "@/lib/simulateurs/saisie";
import { formulesPac } from "@/lib/simulateurs/formules";
import { Champ, ChoixTaux, Formule, Resultat, Section, TableauProjection } from "./simulateur-ui";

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
  const dimensionnement = analyserDimensionnement(saisie);
  const champ = (cle: ChampPac, label: string, unite?: string, aide?: string) => (
    <Champ
      id={`pac-${cle}`}
      label={label}
      unite={unite}
      value={saisie[cle]}
      onChange={(value) => onChange({ [cle]: value })}
      erreur={erreurs[cle] ?? dimensionnement.erreurs[cle]}
      readOnly={readOnly}
      aide={aide}
    />
  );
  const euros = (value: number | undefined | null) => (value === undefined || value === null ? null : formatEurosCentimes(value));
  const libelle = (annee: number) => (annee === 0 ? "Aujourd'hui" : `Dans ${annee} ans`);
  const reste = resteAChargePac(saisie);
  const formules = formulesPac(saisie, resultat, dimensionnement, reste);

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

      <Section numero={2} titre="Dimensionnement de la pompe à chaleur">
        <p className="text-sm text-black/60">Renseigner les caractéristiques du logement chauffé.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {champ("surface", "Surface chauffée", "m²")}
          {champ("hauteur", "Hauteur moyenne sous plafond", "m")}
          {champ("coefficientG", "Coefficient de déperdition G", "W/m³·K")}
          {champ("deltaT", "Delta T confort / extérieur", "°C", "Ex. : 20 °C à l'intérieur, −5 °C à l'extérieur = 25 °C.")}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Resultat
            label="Volume chauffé (calculé)"
            valeur={dimensionnement.volume === null ? null : formatNombre(dimensionnement.volume)}
            unite="m³"
            formule={formules.volume}
          />
          <Resultat
            label="Puissance thermique min. estimée"
            valeur={dimensionnement.puissance === null ? null : formatDeuxDecimales(dimensionnement.puissance)}
            unite="kW"
            fort
            formule={formules.puissance}
          />
        </div>
        <p className="text-xs text-black/55">
          Résultat indicatif • Validation technique par l&apos;installateur. C&apos;est le besoin de chauffage du logement, pas la
          puissance électrique absorbée : saisissez ci-dessous la puissance de la PAC retenue, d&apos;après sa fiche technique
          (puissance délivrée à la température extérieure de base et au régime d&apos;eau prévu).
        </p>
      </Section>

      <Section numero={3} titre="Pompe à chaleur air-eau">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {champ("puissance", "Puissance thermique", "kW")}
          {champ("scop", "SCOP PAC")}
          {champ("jours", "Jours de chauffe / an", "j")}
          {champ("heures", "Heures / jour", "h", "Heures équivalentes à pleine puissance.")}
        </div>
      </Section>

      <Section numero={4} titre="Eau chaude sanitaire">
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

      <Section numero={5} titre="Dépense énergétique globale">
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
            formule={formules.consommation}
          />
          <Resultat
            label="Dépense électrique totale"
            valeur={euros(resultat?.depenseElectrique)}
            unite="€/an"
            formule={formules.depense}
          />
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

      <Section numero={6} titre="Projection des économies globales">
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
        <Formule lignes={formules.projection} />
      </Section>

      <Section numero={7} titre="Investissement et gain net global">
        <div className="grid gap-4 sm:grid-cols-3">
          {champ("prixTotal", "Prix total TTC", "€", "Chauffage et eau chaude installés.")}
          {champ("aides", "Aides et primes", "€", "Laisser vide si aucune aide.")}
          <div className="min-w-0">
            <Resultat label="Reste à charge TTC" valeur={euros(reste)} formule={formules.reste} />
            {reste !== null && reste < 0 && (
              <p className="mt-1 text-xs text-black/55">Solde théorique : les aides dépassent le prix total.</p>
            )}
          </div>
        </div>
        <p className="text-xs text-black/55">{MENTION_AIDES}</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Resultat label="Gain net à 5 ans" valeur={euros(resultat?.gainNet[5])} fort formule={formules.gain[5]} />
          <Resultat label="Gain net à 10 ans" valeur={euros(resultat?.gainNet[10])} fort formule={formules.gain[10]} />
          <Resultat label="Gain net à 20 ans" valeur={euros(resultat?.gainNet[20])} fort formule={formules.gain[20]} />
          <Resultat
            label="Retour sur investissement"
            valeur={resultat && resultat.gainNet[5] !== null ? formatRetour(resultat.retour) : null}
            fort
            formule={formules.retour}
          />
        </div>
        <p className="text-xs text-black/55">* Inclure uniquement les usages remplacés. {LIMITE_PAC}</p>
      </Section>
    </div>
  );
}
