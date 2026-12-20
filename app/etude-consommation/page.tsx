import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import EtudePublique from "@/components/etude/EtudePublique";

export const metadata: Metadata = {
  title: "Simulateur : combien vous coûtera votre énergie ?",
  description:
    "Estimez gratuitement vos dépenses d'électricité et de gaz dans 5 et 10 ans selon l'évolution des prix de l'énergie.",
};

export default function EtudeConsommationPage() {
  return (
    <>
      <PageHeader
        title="Combien vous coûtera votre énergie ?"
        subtitle="Saisissez vos factures mensuelles d'électricité et de gaz : la projection sur 10 ans s'affiche immédiatement."
      />
      <section className="relative z-10 -mt-12 pb-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <EtudePublique />
          <p className="mt-4 text-center text-xs text-black/50">
            Les montants saisis restent dans votre navigateur : ils ne sont ni enregistrés ni transmis, sauf si vous
            envoyez ensuite une demande de contact.
          </p>
        </div>
      </section>
    </>
  );
}
