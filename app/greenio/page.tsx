import type { Metadata } from "next";
import GreenioPage from "@/components/greenio/GreenioPage";

export const metadata: Metadata = {
    title: "Green IO 2026 · Une IA sobre qui doit tout prouver | Unlock My Data",
    description: "Les slides du talk Green IO Paris 2026 et la newsletter des e-novateurs.",
    robots: { index: false, follow: true },
    alternates: { canonical: "/greenio/" },
};

export default function Page() {
    return <GreenioPage />;
}
