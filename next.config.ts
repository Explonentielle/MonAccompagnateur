import type { NextConfig } from "next";

/**
 * En-têtes de sécurité sur toutes les pages. Pas de Content-Security-Policy complète (elle bloquerait le
 * widget du chatbot et les scripts de Next) : seulement l'interdiction d'afficher le site dans un cadre
 * d'un autre site (protection contre le « clickjacking », notamment pour l'espace pro).
 */
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
