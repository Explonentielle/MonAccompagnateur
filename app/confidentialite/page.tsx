import type { Metadata } from "next";
import type { ReactNode } from "react";
import PageHeader from "@/components/PageHeader";
import { defaultConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description:
    "Politique de confidentialité de Votre Accompagnateur : données collectées, finalités, durées de conservation, sous-traitants et vos droits.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-xl font-extrabold text-secondary">{title}</h2>
      <div className="mt-3 space-y-4 leading-relaxed">{children}</div>
    </div>
  );
}

export default function ConfidentialitePage() {
  return (
    <>
      <PageHeader title="Politique de confidentialité" />
      <section className="mx-auto max-w-3xl space-y-10 px-6 py-16 text-secondary/80">
        <Section title="Responsable du traitement">
          <p>
            Willy Duong, entrepreneur individuel exerçant sous le nom commercial {defaultConfig.brandName}, SIRET 818
            512 121 00034, établi au 9 rue Cantemerle, 33000 Bordeaux, est responsable du traitement des données
            personnelles collectées via ce site et lors des rendez-vous.
          </p>
          <p>
            Il est joignable à l&apos;adresse {defaultConfig.email} pour toute question concernant l&apos;utilisation
            de vos données personnelles ou pour exercer vos droits.
          </p>
        </Section>

        <Section title="Données collectées et utilisation">
          <p>
            <strong>Formulaire de demande d&apos;étude.</strong> Nom, email, téléphone, commune, type de projet,
            créneau souhaité, message et, si vous le souhaitez, une facture énergétique. Ces informations servent à
            traiter votre demande, vous recontacter, organiser un rendez-vous et préparer votre étude. Base légale :
            votre consentement, donné lors de l&apos;envoi du formulaire.
          </p>
          <p>
            <strong>Simulateur en ligne.</strong> Les montants saisis dans le simulateur de dépenses d&apos;énergie
            sont calculés dans votre navigateur : ils ne sont ni enregistrés ni transmis. Ils ne nous parviennent que
            si vous choisissez de les joindre à une demande de contact.
          </p>
          <p>
            <strong>Études réalisées en rendez-vous.</strong> Lors d&apos;un rendez-vous, votre accompagnateur peut
            enregistrer votre nom, votre commune, votre email, votre téléphone et le montant de vos factures
            d&apos;électricité et de gaz, afin d&apos;établir l&apos;étude, de vous la remettre (PDF ou email) et
            d&apos;en assurer le suivi. Base légale : mesures précontractuelles prises à votre demande.
          </p>
          <p>
            <strong>Accord pour être recontacté.</strong> Sur le formulaire de demande d&apos;étude, ou oralement lors
            d&apos;un rendez-vous, vous pouvez accepter que {defaultConfig.brandName}, et lui seul, vous recontacte par
            téléphone ou par email pour vous présenter ses offres en rénovation énergétique. Cet accord est facultatif :
            le refuser ne change rien au traitement de votre demande ni à votre étude. Nous enregistrons votre choix et
            sa date. Vos coordonnées ne sont transmises à aucun partenaire ni tiers à cette fin. Base légale : votre
            consentement, que vous pouvez retirer à tout moment en nous écrivant ou en le signalant lors d&apos;un
            appel.
          </p>
          <p>
            <strong>Prospection.</strong> Lors de leurs tournées, les accompagnateurs notent l&apos;adresse visitée
            (rue et numéro), le résultat de la visite et, le cas échéant, un commentaire (par exemple un rendez-vous
            convenu), afin d&apos;organiser leur activité. Base légale : intérêt légitime de {defaultConfig.brandName}{" "}
            à organiser sa prospection. Vous pouvez vous y opposer à tout moment.
          </p>
          <p>
            <strong>Assistant en ligne.</strong> La bulle de discussion en bas de l&apos;écran est un assistant automatique
            qui répond à partir des informations de ce site. Les messages que vous y écrivez sont transmis à son
            prestataire pour générer les réponses. N&apos;y indiquez pas de données sensibles ; pour une demande
            d&apos;étude, utilisez le formulaire ou appelez-nous. Les conversations sont conservées au plus 12 mois,
            pour le fonctionnement et l&apos;amélioration de l&apos;assistant. Base légale : intérêt légitime de{" "}
            {defaultConfig.brandName} à répondre aux questions des visiteurs.
          </p>
          <p>
            <strong>Recrutement.</strong> Les informations transmises dans le cadre d&apos;une candidature sont
            utilisées pour l&apos;examiner et échanger avec vous au sujet d&apos;une éventuelle collaboration.
          </p>
          <p>
            <strong>Espace pro.</strong> Pour les accompagnateurs : email, nom et mot de passe (chiffré), nécessaires à
            la connexion. Un cookie de session, strictement nécessaire au fonctionnement de l&apos;espace, est déposé
            lors de la connexion ; aucun cookie publicitaire ni de mesure d&apos;audience n&apos;est utilisé.
          </p>
        </Section>

        <Section title="Durées de conservation">
          <ul className="list-disc space-y-2 pl-5">
            <li>Demandes de contact et études : 3 ans à compter de notre dernier échange.</li>
            <li>Notes de prospection : 3 ans au plus après leur saisie.</li>
            <li>Conversations avec l&apos;assistant en ligne : 12 mois au plus.</li>
            <li>
              Accord pour être recontacté : 3 ans à compter de notre dernier échange, ou jusqu&apos;au retrait de
              votre accord.
            </li>
            <li>Comptes de l&apos;espace pro : pendant la durée de la collaboration, puis supprimés.</li>
            <li>Candidatures non retenues : 2 ans au plus, sauf demande de suppression anticipée.</li>
          </ul>
        </Section>

        <Section title="Destinataires et sous-traitants">
          <p>
            Vos données sont destinées à {defaultConfig.brandName} et à l&apos;accompagnateur qui suit votre dossier.
            Si votre projet avance et avec votre accord, les informations nécessaires peuvent être transmises au
            partenaire installateur correspondant à votre besoin ; vous êtes informé de son identité avant cette
            transmission. Elles ne sont jamais vendues à des tiers.
          </p>
          <p>Le site s&apos;appuie sur les prestataires techniques suivants, qui traitent les données pour notre compte :</p>
          <ul className="list-disc space-y-2 pl-5">
            <li>Vercel Inc. (États-Unis) : hébergement du site ;</li>
            <li>Supabase Inc. : base de données et authentification de l&apos;espace pro, données stockées en France (région de Paris) ;</li>
            <li>Resend Inc. (États-Unis) : envoi des emails (demandes de contact, études, invitations) ;</li>
            <li>Corpus.ai : assistant en ligne (bulle de discussion) et traitement des messages qui y sont écrits.</li>
          </ul>
          <p>
            Lorsque des données sont traitées hors de l&apos;Union européenne, ces transferts sont encadrés par le
            Data Privacy Framework UE–États-Unis ou par les clauses contractuelles types de la Commission européenne.
          </p>
        </Section>

        <Section title="Vos droits">
          <p>
            Conformément au RGPD, vous disposez d&apos;un droit d&apos;accès, de rectification, d&apos;effacement, de
            limitation, de portabilité et d&apos;opposition sur vos données personnelles, ainsi que du droit de retirer
            votre consentement à tout moment.
          </p>
          <p>
            Pour exercer vos droits, écrivez à {defaultConfig.email} ; une réponse vous est apportée dans un délai
            d&apos;un mois. Vous pouvez également adresser une réclamation à la CNIL sur{" "}
            <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer" className="underline">
              www.cnil.fr
            </a>
            .
          </p>
        </Section>
      </section>
    </>
  );
}
