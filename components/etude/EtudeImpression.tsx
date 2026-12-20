import { formatEuros, formatHausse } from "@/lib/etude";
import type { Etude } from "@/lib/etude";
import { defaultConfig } from "@/lib/site-config";

/** Version A4 de l'étude, visible uniquement à l'impression (« Enregistrer en PDF »). */
export default function EtudeImpression({
  etude,
  elec,
  gaz,
  client,
  accompagnateur,
  date,
}: {
  etude: Etude;
  elec: number;
  gaz: number;
  client: { nom: string; commune: string };
  accompagnateur: string;
  date: string;
}) {
  const max = etude.dans10.annuel || 1;
  const periodes = [
    { label: "Aujourd’hui", annee: etude.aujourdhui, hausse: null },
    { label: "Dans 5 ans", annee: etude.dans5, hausse: etude.hausse5 },
    { label: "Dans 10 ans", annee: etude.dans10, hausse: etude.hausse10 },
  ];

  return (
    <article className="hidden text-[11pt] text-secondary print:block">
      <header className="flex items-center justify-between border-b-2 border-primary pb-3">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="" width={44} height={44} className="h-11 w-11 object-contain" />
          <div>
            <p className="text-sm font-extrabold uppercase tracking-wide">{defaultConfig.brandName}</p>
            <p className="text-xs text-primary-dark">{defaultConfig.tagline}</p>
          </div>
        </div>
        <p className="text-right text-xs text-black/60">{date}</p>
      </header>

      <h1 className="mt-5 text-2xl font-extrabold">Étude de consommation énergétique</h1>
      <p className="mt-1 text-sm">
        {client.nom ? <strong>{client.nom}</strong> : "Client"}
        {client.commune ? ` · ${client.commune}` : ""} · Étude réalisée par {accompagnateur}
      </p>

      <section className="mt-5 grid grid-cols-3 gap-3">
        {periodes.map((periode) => (
          <div key={periode.label} className="rounded-xl border border-black/15 p-3">
            <p className="text-sm font-bold">
              {periode.label}
              {periode.hausse !== null && <span className="ml-1 text-primary-dark">{formatHausse(periode.hausse)}</span>}
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">{formatEuros(periode.annee.mensuel)} / mois</p>
            <p className="text-sm font-bold text-primary-dark tabular-nums">{formatEuros(periode.annee.annuel)} par an</p>
          </div>
        ))}
      </section>

      <section className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-primary-dark p-4 text-white">
        <div>
          <p className="text-sm font-bold">Dépenses cumulées sur 5 ans</p>
          <p className="text-4xl font-extrabold tabular-nums">{formatEuros(etude.cumul5)}</p>
        </div>
        <div>
          <p className="text-sm font-bold">Dépenses cumulées sur 10 ans</p>
          <p className="text-4xl font-extrabold tabular-nums">{formatEuros(etude.cumul10)}</p>
        </div>
      </section>

      <section className="mt-5 break-inside-avoid">
        <h2 className="text-base font-bold">Dépense annuelle d&apos;énergie sur 10 ans</h2>
        <div className="mt-3 flex h-48 items-end gap-2 border-b border-black/30">
          {etude.annees.map((annee) => (
            <div key={annee.annee} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              {annee.annee % 5 === 0 && (
                <span className="whitespace-nowrap text-[8pt] font-bold tabular-nums">{formatEuros(annee.annuel)}</span>
              )}
              <span
                className={`block w-full rounded-t ${annee.annee % 5 === 0 ? "bg-primary" : "bg-primary/40"}`}
                style={{ height: `${(annee.annuel / max) * 80}%` }}
              />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-2">
          {etude.annees.map((annee) => (
            <span key={annee.annee} className="flex-1 text-center text-[8pt] text-black/60">
              {annee.annee === 0 ? "Auj." : `${annee.annee} an${annee.annee > 1 ? "s" : ""}`}
            </span>
          ))}
        </div>
      </section>

      <section className="mt-5 break-inside-avoid rounded-xl border border-black/15 p-3 text-sm">
        <h2 className="font-bold">Hypothèses</h2>
        <ul className="mt-1 list-disc pl-5">
          <li>Facture d&apos;électricité actuelle : {formatEuros(elec)} par mois</li>
          <li>Facture de gaz actuelle : {formatEuros(gaz)} par mois</li>
          <li>Hausse annuelle du prix de l&apos;énergie : {etude.taux} % par an, appliquée dès la première année</li>
          <li>Consommation constante sur la période</li>
        </ul>
      </section>

      <footer className="mt-5 border-t border-black/15 pt-3 text-[8.5pt] text-black/60">
        <p>
          Simulation indicative et non contractuelle, établie à partir des montants déclarés et d&apos;une hypothèse
          d&apos;évolution des prix. Les dépenses réelles dépendent de votre consommation et des tarifs en vigueur.
        </p>
        <p className="mt-1">
          {defaultConfig.brandName} · {defaultConfig.phone} · {defaultConfig.email} · {defaultConfig.siteUrl.replace("https://", "")}
        </p>
      </footer>
    </article>
  );
}
