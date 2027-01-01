import SuggestAppForm from "@/components/SuggestAppForm";
import { localizedMetadata } from "@/lib/metadata";
import missions from "@/public/data/missions.json";

export const metadata = localizedMetadata({
  lang: "en",
  title: "Suggest an app | Unlock My Data",
  description: "Non-profit, newsroom, institution or company: tell us which app to analyse. Your request joins the volunteers' missions.",
  paths: { fr: "/contribuer/suggerer-app", en: "/contribute/suggest-app" },
});

export default function Page() {
  return <SuggestAppForm lang="en" missions={missions.map((m) => ({ id: m.id, label: m.category_en }))} />;
}
