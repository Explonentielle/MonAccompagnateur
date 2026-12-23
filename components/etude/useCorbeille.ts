"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Notice = { kind: "ok" | "error"; text: string };

/**
 * Suppression masquée d'une étude ou d'un dossier client (demande du 23/12/2026) :
 * - « Supprimer » : l'élément quitte l'espace de son auteur mais reste en base (règles d'accès de la base) ;
 * - administrateur : « Restaurer » le remet dans l'espace de son auteur, « Effacer définitivement » le retire de la base.
 */
export function useCorbeille({
  table,
  id,
  isAdmin,
  retour,
  libelle,
  setNotice,
  run,
}: {
  table: "etudes" | "clients";
  id: string | null;
  isAdmin: boolean;
  /** Page affichée après suppression. */
  retour: string;
  /** « cette étude », « ce dossier client ». */
  libelle: string;
  setNotice: (notice: Notice | null) => void;
  run: (action: () => Promise<void>) => Promise<void>;
}) {
  const router = useRouter();
  const [supabase] = useState(createClient);

  // Restauration (administrateur) : simple mise à jour, autorisée par les règles d'accès.
  const restaurerEnBase = () =>
    table === "etudes"
      ? supabase.from("etudes").update({ supprime_le: null }).eq("id", id ?? "")
      : supabase.from("clients").update({ supprime_le: null }).eq("id", id ?? "");

  const supprimer = () =>
    run(async () => {
      const question = isAdmin ? `Mettre ${libelle} à la corbeille ? Restauration possible ensuite.` : `Supprimer ${libelle} ?`;
      if (!id || !window.confirm(question)) return;
      // Fonction de la base (droits vérifiés par elle) : un simple UPDATE serait refusé à l'auteur,
      // l'élément devenant invisible pour lui.
      const { error } =
        table === "etudes"
          ? await supabase.rpc("supprimer_etude", { p_id: id })
          : await supabase.rpc("supprimer_client", { p_id: id });
      if (error) {
        console.error(error);
        setNotice({ kind: "error", text: "La suppression a échoué. Vérifiez votre connexion." });
        return;
      }
      router.push(retour);
      router.refresh();
    });

  const restaurer = () =>
    run(async () => {
      if (!id) return;
      const { error } = await restaurerEnBase();
      if (error) {
        console.error(error);
        setNotice({ kind: "error", text: "La restauration a échoué. Vérifiez votre connexion." });
        return;
      }
      setNotice({ kind: "ok", text: "Restauré : de nouveau visible dans l'espace de son auteur." });
      router.refresh();
    });

  const effacer = () =>
    run(async () => {
      if (!id || !window.confirm(`Effacer définitivement ${libelle} ? Action irréversible.`)) return;
      const { error } =
        table === "etudes" ? await supabase.from("etudes").delete().eq("id", id) : await supabase.from("clients").delete().eq("id", id);
      if (error) {
        console.error(error);
        setNotice({
          kind: "error",
          text:
            table === "clients" && error.code === "23503"
              ? "Ce dossier contient encore des études : effacez-les d'abord."
              : "L'effacement a échoué. Vérifiez votre connexion.",
        });
        return;
      }
      router.push(retour);
      router.refresh();
    });

  return { supprimer, restaurer, effacer };
}
