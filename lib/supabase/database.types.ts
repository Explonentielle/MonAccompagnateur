// Généré depuis le projet Supabase « votre-accompagnateur » (schéma public).
// À régénérer après chaque migration.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      etudes: {
        Row: {
          accord_contact: boolean;
          accord_contact_le: string | null;
          client_adresse: string | null;
          client_id: string | null;
          client_code_postal: string | null;
          client_commune: string | null;
          client_email: string | null;
          client_nom: string;
          client_telephone: string | null;
          created_at: string;
          elec_mensuel: number;
          envoyee_le: string | null;
          gaz_mensuel: number;
          id: string;
          taux: number;
          type: string;
          donnees: Json;
          resultats: Json;
          statut: string | null;
          supprime_le: string | null;
          produit: string;
          prix_ttc: number | null;
          suivi_maj_le: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          accord_contact?: boolean;
          accord_contact_le?: string | null;
          client_adresse?: string | null;
          client_id?: string | null;
          client_code_postal?: string | null;
          client_commune?: string | null;
          client_email?: string | null;
          client_nom?: string;
          client_telephone?: string | null;
          created_at?: string;
          elec_mensuel?: number;
          envoyee_le?: string | null;
          gaz_mensuel?: number;
          id?: string;
          taux?: number;
          type?: string;
          donnees?: Json;
          resultats?: Json;
          statut?: string | null;
          supprime_le?: string | null;
          produit?: string;
          prix_ttc?: number | null;
          suivi_maj_le?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          accord_contact?: boolean;
          accord_contact_le?: string | null;
          client_adresse?: string | null;
          client_id?: string | null;
          client_code_postal?: string | null;
          client_commune?: string | null;
          client_email?: string | null;
          client_nom?: string;
          client_telephone?: string | null;
          created_at?: string;
          elec_mensuel?: number;
          envoyee_le?: string | null;
          gaz_mensuel?: number;
          id?: string;
          taux?: number;
          type?: string;
          donnees?: Json;
          resultats?: Json;
          statut?: string | null;
          supprime_le?: string | null;
          produit?: string;
          prix_ttc?: number | null;
          suivi_maj_le?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "etudes_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "etudes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      clients: {
        Row: {
          accord_contact: boolean;
          accord_contact_le: string | null;
          adresse: string | null;
          code_postal: string | null;
          commune: string | null;
          created_at: string;
          email: string | null;
          id: string;
          nom: string;
          supprime_le: string | null;
          telephone: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          accord_contact?: boolean;
          accord_contact_le?: string | null;
          adresse?: string | null;
          code_postal?: string | null;
          commune?: string | null;
          created_at?: string;
          email?: string | null;
          id?: string;
          nom?: string;
          supprime_le?: string | null;
          telephone?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          accord_contact?: boolean;
          accord_contact_le?: string | null;
          adresse?: string | null;
          code_postal?: string | null;
          commune?: string | null;
          created_at?: string;
          email?: string | null;
          id?: string;
          nom?: string;
          supprime_le?: string | null;
          telephone?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "clients_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      portes: {
        Row: {
          commentaire: string;
          created_at: string;
          id: string;
          numero: string;
          resultat: string;
          rue: string;
          supprime_le: string | null;
          user_id: string;
        };
        Insert: {
          commentaire?: string;
          created_at?: string;
          id?: string;
          numero?: string;
          resultat: string;
          rue: string;
          supprime_le?: string | null;
          user_id?: string;
        };
        Update: {
          commentaire?: string;
          created_at?: string;
          id?: string;
          numero?: string;
          resultat?: string;
          rue?: string;
          supprime_le?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "portes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          id: string;
          nom: string | null;
          role: string;
        };
        Insert: {
          created_at?: string;
          email: string;
          id: string;
          nom?: string | null;
          role?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          id?: string;
          nom?: string | null;
          role?: string;
        };
        Relationships: [];
      };
      prospection_settings: {
        Row: {
          last_export: string | null;
          objectif: number;
          user_id: string;
        };
        Insert: {
          last_export?: string | null;
          objectif?: number;
          user_id?: string;
        };
        Update: {
          last_export?: string | null;
          objectif?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "prospection_settings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      supprimer_client: { Args: { p_id: string }; Returns: boolean };
      supprimer_etude: { Args: { p_id: string }; Returns: boolean };
      supprimer_portes: { Args: { p_ids: string[] }; Returns: number };
      supprimer_portes_du_compte: { Args: { p_user: string }; Returns: number };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
