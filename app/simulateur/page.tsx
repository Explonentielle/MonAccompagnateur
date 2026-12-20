import { permanentRedirect } from "next/navigation";

/** Adresse courte (flyers, QR code) vers le simulateur. */
export default function SimulateurPage() {
  permanentRedirect("/etude-consommation");
}
