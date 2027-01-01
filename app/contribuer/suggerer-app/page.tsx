import SuggestAppForm from "@/components/SuggestAppForm";
import { localizedMetadata } from "@/lib/metadata";
import missions from "@/public/data/missions.json";

export const metadata = localizedMetadata({
  lang: "fr",
  title: "Suggérer une application | Unlock My Data",
  description: "Association, média, institution ou entreprise : dites-nous quelle application analyser. Votre demande rejoint les missions des bénévoles.",
  paths: { fr: "/contribuer/suggerer-app", en: "/contribute/suggest-app" },
});

export default function Page() {
  return <SuggestAppForm lang="fr" missions={missions.map((m) => ({ id: m.id, label: m.category }))} />;
}
