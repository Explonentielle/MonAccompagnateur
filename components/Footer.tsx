import Link from "next/link";
import Image from "next/image";
import type { SiteConfig } from "@/lib/site-config";
import WhatsAppIcon from "./WhatsAppIcon";

const links = [
  { href: "/#pourquoi-nous", label: "Pourquoi nous" },
  { href: "/#methode", label: "Notre méthode" },
  { href: "/#solutions", label: "Nos solutions" },
  { href: "/etude-consommation", label: "Simulateur de dépenses" },
  { href: "/partenaires", label: "Nos partenaires" },
  { href: "/#qui-sommes-nous", label: "Qui sommes-nous" },
  { href: "/devenir-accompagnateur", label: "Devenir accompagnateur" },
  { href: "/contact", label: "Contact" },
];

const values = ["Conseil", "Proximité", "Solutions durables", "Partenaires RGE"];

export default function Footer({ config }: { config: SiteConfig }) {
  return (
    <footer className="bg-secondary text-white">
      <div className="border-t border-white/10">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 text-center md:grid-cols-[1.3fr_1fr_1fr] md:gap-12 md:py-14 md:text-left">
          <div>
            <div className="flex items-center justify-center gap-3 md:justify-start">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white">
                <Image src="/logo.png" alt="" width={32} height={32} className="h-8 w-8 object-contain" />
              </span>
              <span className="text-sm font-extrabold uppercase tracking-wide">{config.brandName}</span>
            </div>
            <p className="mx-auto mt-5 max-w-xs text-sm text-white/60 md:mx-0">{config.tagline}</p>
            <ul className="mt-6 flex flex-wrap justify-center gap-2 md:justify-start">
              {values.map((value) => (
                <li
                  key={value}
                  className="rounded-full border border-white/15 px-3 py-1 text-xs font-medium text-white/60"
                >
                  {value}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/60">Navigation</p>
            <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-3 text-sm md:block md:space-y-3">
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-white/70 transition-colors hover:text-primary-light">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/60">Contact</p>
            <p className="mt-5 text-sm text-white/60">Prenez rendez-vous dès maintenant !</p>
            <a
              href={`tel:${config.phoneHref}`}
              className="mt-1 block text-2xl font-extrabold text-primary-light transition-colors hover:text-white"
            >
              {config.phone}
            </a>
            <a
              href={config.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-white/80 transition-colors hover:text-primary-light"
            >
              <WhatsAppIcon className="h-4 w-4" />
              Nous écrire sur WhatsApp
            </a>
            <a
              href={`mailto:${config.email}`}
              className="mt-3 block break-words text-sm text-white/70 transition-colors hover:text-white"
            >
              {/* Coupure possible seulement avant « @ », jamais au milieu d'un mot. */}
              {config.email.split("@")[0]}
              <wbr />@{config.email.split("@")[1]}
            </a>
            {config.zone && <p className="mt-2 text-sm text-white/65">{config.zone}</p>}
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        {/* Ordinateur : copyright à gauche, liens à droite. Tablette et téléphone : les liens passent sous le copyright,
            pour qu'aucun lien ne se retrouve seul à la ligne. */}
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-2.5 px-6 py-5 text-xs text-white/60 md:items-start lg:flex-row lg:items-center lg:justify-between">
          <span>
            &copy; {new Date().getFullYear()} {config.brandName}. Tous droits réservés.
          </span>
          <div className="grid grid-cols-2 gap-x-8 whitespace-nowrap text-center sm:flex sm:items-center sm:gap-x-5 md:justify-start">
            <Link href="/mentions-legales" className="inline-block py-2 transition-colors hover:text-white">
              Mentions légales
            </Link>
            <Link href="/confidentialite" className="inline-block py-2 transition-colors hover:text-white">
              Confidentialité
            </Link>
            <Link href="/smart-sales" className="inline-block py-2 transition-colors hover:text-white">
              Smart Sales
            </Link>
            <Link href="/prospection" className="inline-block py-2 transition-colors hover:text-white">
              Espace prospection
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
