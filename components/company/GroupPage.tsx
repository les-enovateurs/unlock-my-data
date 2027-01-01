import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Lang } from "@/context/LanguageContext";
import { groupNameOf } from "@/lib/groups";
import { fmtDate, fmtEuro, fmtFineDate } from "./format";
import { ficheHref } from "./ficheTabs";
import { groupPages } from "./manual";
import { getEnforcementFines, getEntrepriseData } from "./manual-components/data";

const T = {
    fr: {
        back: "Catalogue des applications", backHref: "/liste-applications",
        lead: (n: number) => `${n} services de notre catalogue appartiennent à ce groupe. Pour chacun, un document public le montre.`,
        services: "Ses services", checked: "consulté le",
        fines: "Amendes visant le groupe",
        finesLead: "Ces amendes RGPD visent une société du groupe, pas forcément l'un des services ci-dessus.",
        undisclosed: "Montant non communiqué", none: "Aucune amende retenue", decision: "Voir la décision",
        credit: "Données :", newWindow: "(nouvelle fenêtre)",
    },
    en: {
        back: "App directory", backHref: "/list-app",
        lead: (n: number) => `${n} services in our directory belong to this group. A public document shows it for each of them.`,
        services: "Its services", checked: "checked on",
        fines: "Fines against the group",
        finesLead: "These GDPR fines target a company of the group, not necessarily one of the services above.",
        undisclosed: "Amount not disclosed", none: "No fine upheld", decision: "View the decision",
        credit: "Data:", newWindow: "(new window)",
    },
};

const linkClass = "underline hover:text-umd-indigo-700";

export default async function GroupPage({ group, lang }: { group: string; lang: Lang }) {
    const page = (await groupPages()).find((g) => g.group === group);
    if (!page) notFound();
    const t = T[lang];
    const services = await Promise.all(page.services.map(async ({ slug, name }) => {
        const fiche = await getEntrepriseData(slug);
        // groupPages() only lists services that have a legal proof.
        const proofs = fiche!.group_proofs!.filter((p) => p.type === "legal");
        return { slug, name, logo: fiche!.logo, proofs, fines: await getEnforcementFines(slug) };
    }));
    // The same group fine is attached to each of its services.
    const fines = [...new Map(services.flatMap((s) => s.fines).filter((f) => f.matched_on === "group").map((f) => [f.etid, f])).values()]
        .sort((a, b) => (b.fine_eur ?? -1) - (a.fine_eur ?? -1));

    return (
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
            <Link href={t.backHref} className={`text-sm ${linkClass}`}>{t.back}</Link>
            <h1 className="umd-heading-1 mt-4 mb-3">{groupNameOf(group)}</h1>
            <p className="umd-lead mb-8">{t.lead(services.length)}</p>

            <h2 className="umd-heading-2 mb-4">{t.services}</h2>
            <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2">
                {services.map(({ slug, name, logo, proofs }) => (
                    <li key={slug} className="umd-card flex flex-col gap-3 p-5">
                        <Link href={ficheHref(lang, slug)} className="flex items-center gap-3 font-bold hover:underline">
                            {logo && <Image src={logo} alt="" width={40} height={40} className="h-10 w-10 rounded-(--umd-radius-sm) object-contain" />}
                            {name}
                        </Link>
                        {proofs.map((proof) => (
                            <div key={proof.url + proof.quote}>
                                <blockquote className="m-0 text-[13.5px] leading-relaxed text-umd-slate-600">« {proof.quote} »</blockquote>
                                <p className="m-0 mt-1 text-[13px] text-umd-slate-600">
                                    <a href={proof.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
                                        {proof.title}<span className="sr-only"> {t.newWindow}</span>
                                    </a>
                                    {" "}({t.checked} {fmtDate(proof.checked_at, lang)})
                                </p>
                            </div>
                        ))}
                    </li>
                ))}
            </ul>

            {fines.length > 0 && (
                <>
                    <h2 className="umd-heading-2 mt-10 mb-2">{t.fines}</h2>
                    <p className="mb-4 text-umd-slate-600">{t.finesLead}</p>
                    <ul className="umd-card m-0 flex list-none flex-col gap-3 px-6 py-5">
                        {fines.map((f) => (
                            <li key={f.etid} className="flex flex-wrap items-baseline gap-x-3 text-[13.5px] text-umd-slate-600">
                                <b className="text-base text-umd-slate-800">
                                    {f.fine_eur === null ? t.undisclosed : f.fine_eur === 0 ? t.none : fmtEuro(f.fine_eur, lang)}
                                </b>
                                <span>{f.authority}</span>
                                <span>{fmtFineDate(f.date ?? undefined, lang)}</span>
                                <a href={f.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
                                    {t.decision}<span className="sr-only"> {f.etid} {t.newWindow}</span>
                                </a>
                            </li>
                        ))}
                    </ul>
                    {/* Required by CC BY-NC-SA 4.0. */}
                    <p className="mt-3 text-[12px] text-umd-slate-600">
                        {t.credit} <a href="https://www.enforcementtracker.com" target="_blank" rel="noopener noreferrer" className={linkClass}>enforcementtracker.com</a>, provided by CMS —{" "}
                        <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener noreferrer" className={linkClass}>CC BY-NC-SA 4.0</a>
                    </p>
                </>
            )}
        </div>
    );
}
