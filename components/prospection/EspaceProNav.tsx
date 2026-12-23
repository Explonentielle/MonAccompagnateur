import Link from "next/link";
import type { Profile } from "@/lib/espace-pro";
import { displayName } from "@/lib/espace-pro";

type Section = "prospection" | "clients" | "etudes" | "equipe" | "compte";

/** Barre de navigation de l'espace pro (masquée à l'impression). */
export default function EspaceProNav({ profile, current }: { profile: Profile; current: Section }) {
  const links: { section: Section; href: string; label: string }[] = [
    { section: "prospection", href: "/prospection", label: "Prospection" },
    { section: "clients", href: "/prospection/clients", label: "Clients" },
    { section: "etudes", href: "/prospection/etudes", label: "Études" },
    ...(profile.role === "admin" ? [{ section: "equipe" as const, href: "/prospection/equipe", label: "Équipe" }] : []),
  ];
  const tabClass = (section: Section) =>
    `inline-block rounded-full px-4 py-2 text-sm font-bold transition-colors ${
      current === section ? "bg-primary-dark text-white" : "text-secondary/70 hover:bg-primary/10"
    }`;

  return (
    <nav aria-label="Espace pro" className="border-b border-black/10 bg-white print:hidden">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <ul className="flex flex-wrap gap-2">
          {links.map((link) => (
            <li key={link.section}>
              <Link
                href={link.href}
                aria-current={current === link.section ? "page" : undefined}
                className={tabClass(link.section)}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-3 text-sm text-black/55">
          <span className="hidden md:inline">{displayName(profile)}</span>
          <Link
            href="/prospection/compte"
            aria-current={current === "compte" ? "page" : undefined}
            className={tabClass("compte")}
          >
            Mon compte
          </Link>
          <form method="post" action="/api/prospection/logout">
            <button type="submit" className="font-semibold underline-offset-2 hover:underline">
              Se déconnecter
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}
