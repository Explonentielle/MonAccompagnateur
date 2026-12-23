import type { ResumeEtude } from "@/lib/simulateurs/saisie";
import { defaultConfig } from "@/lib/site-config";

/** PDF A4 d'une étude photovoltaïque ou pompe à chaleur, visible uniquement à l'impression. */
export default function SimulateurImpression({
  resume,
  client,
  accompagnateur,
  date,
}: {
  resume: ResumeEtude;
  client: { nom: string; adresse: string };
  accompagnateur: string;
  date: string;
}) {
  return (
    <article className="hidden text-[10pt] text-secondary print:block">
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

      <h1 className="mt-5 text-2xl font-extrabold">{resume.titre}</h1>
      <p className="mt-1 text-sm">
        {client.nom ? <strong>{client.nom}</strong> : "Client"}
        {client.adresse ? ` · ${client.adresse}` : ""} · Étude réalisée par {accompagnateur}
      </p>

      {resume.cles.length > 0 && (
        <section
          className={`mt-4 grid gap-3 rounded-xl bg-primary-dark p-4 text-white ${resume.cles.length > 2 ? "grid-cols-4" : "grid-cols-2"}`}
        >
          {resume.cles.map(([label, valeur]) => (
            <div key={label}>
              <p className="text-sm font-bold">{label}</p>
              <p className={`font-extrabold tabular-nums ${resume.cles.length > 2 ? "text-xl" : "text-3xl"}`}>{valeur}</p>
            </div>
          ))}
        </section>
      )}

      {resume.sections.map((section) => (
        <section key={section.titre} className="mt-3 break-inside-avoid">
          <h2 className="text-base font-bold">{section.titre}</h2>
          <table className="mt-1 w-full border-collapse text-sm">
            <tbody>
              {section.lignes.map(([label, valeur]) => (
                <tr key={label} className="border-b border-black/10">
                  <td className="py-1 pr-3 text-black/70">{label}</td>
                  <td className="py-1 text-right font-bold tabular-nums">{valeur}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}

      <section className="mt-3 break-inside-avoid rounded-xl border border-black/15 p-3 text-[9.5pt]">
        <h2 className="font-bold">Hypothèses et limites</h2>
        <ul className="mt-1 list-disc pl-5">
          {resume.hypotheses.map((hypothese) => (
            <li key={hypothese}>{hypothese}</li>
          ))}
          <li>{resume.limite}</li>
        </ul>
      </section>

      <footer className="mt-4 border-t border-black/15 pt-3 text-[8.5pt] text-black/60">
        <p>Simulation indicative et non contractuelle, établie à partir des données saisies et d&apos;hypothèses d&apos;évolution des prix.</p>
        <p className="mt-1">
          {defaultConfig.brandName} · {defaultConfig.phone} · {defaultConfig.email} · {defaultConfig.siteUrl.replace("https://", "")}
        </p>
      </footer>
    </article>
  );
}
