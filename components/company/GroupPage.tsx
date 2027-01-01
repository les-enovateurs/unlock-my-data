import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ChevronRight, ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import type { Lang } from "@/context/LanguageContext";
import { groupNameOf } from "@/lib/groups";
import { fmtDate, fmtEuro, fmtFineDate } from "./format";
import { ficheHref } from "./ficheTabs";
import { groupPages } from "./manual";
import { getEnforcementFines, getEntrepriseData } from "./manual-components/data";

const T = {
    fr: {
        back: "Tous les groupes", backHref: "/groupes",
        lead: (n: number) => `${n} services de notre catalogue appartiennent à ce groupe. Pour chacun, un document public le montre.`,
        services: "Ses services", checked: "consulté le",
        fines: "Amendes visant le groupe",
        finesLead: "Ces amendes RGPD visent une société du groupe, pas forcément l'un des services ci-dessus.",
        undisclosed: "Montant non communiqué", none: "Aucune amende retenue", decision: "Voir la décision",
        credit: "Données :", newWindow: "(nouvelle fenêtre)",
    },
    en: {
        back: "All groups", backHref: "/groups",
        lead: (n: number) => `${n} services in our directory belong to this group. A public document shows it for each of them.`,
        services: "Its services", checked: "checked on",
        fines: "Fines against the group",
        finesLead: "These GDPR fines target a company of the group, not necessarily one of the services above.",
        undisclosed: "Amount not disclosed", none: "No fine upheld", decision: "View the decision",
        credit: "Data:", newWindow: "(new window)",
    },
};

const linkClass = "font-semibold text-umd-indigo-800 no-underline hover:text-umd-indigo-600";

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
        <div className="mx-auto w-full max-w-5xl px-4 pt-8 pb-16 sm:px-6 lg:px-8">
            <Link href={t.backHref} className="umd-btn umd-btn-ghost umd-btn-sm !pl-1.5 mb-5">
                <ArrowLeft aria-hidden="true" />{t.back}
            </Link>
            <h1 className="umd-heading-1 !text-[33px]">{groupNameOf(group)}</h1>
            <p className="m-0 mt-1 text-[14.5px] text-umd-slate-600">{t.lead(services.length)}</p>

            <h2 className="umd-heading-3 !text-[19px] mt-9 mb-4">{t.services}</h2>
            <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2">
                {services.map(({ slug, name, logo, proofs }) => (
                    <li key={slug} className="umd-card flex flex-col gap-3 p-5">
                        <Link href={ficheHref(lang, slug)} className="group flex items-center gap-3 text-inherit no-underline">
                            {logo && (
                                <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center overflow-hidden rounded-[9px] border border-umd-slate-200 bg-white">
                                    <Image src={logo} alt="" width={38} height={38} className="object-contain p-1" unoptimized />
                                </span>
                            )}
                            <span className="min-w-0 flex-1 font-display text-[15.5px] font-bold group-hover:text-umd-indigo-700">{name}</span>
                            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-umd-slate-500" />
                        </Link>
                        {proofs.map((proof) => (
                            <blockquote key={proof.url + proof.quote} className="umd-quotebox !my-0">
                                « {proof.quote} »
                                <cite>
                                    <a href={proof.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
                                        {proof.title}<ExternalLink aria-hidden="true" className="ml-1 inline h-3 w-3 align-[-1px]" />
                                        <span className="sr-only"> {t.newWindow}</span>
                                    </a>
                                    {" "}· {t.checked} {fmtDate(proof.checked_at, lang)}
                                </cite>
                            </blockquote>
                        ))}
                    </li>
                ))}
            </ul>

            {fines.length > 0 && (
                <>
                    <h2 className="umd-heading-3 !text-[19px] mt-9">{t.fines}</h2>
                    <p className="m-0 mt-1 mb-4 text-[13.5px] text-umd-slate-600">{t.finesLead}</p>
                    <ul className="umd-card m-0 list-none divide-y divide-umd-slate-200 px-6 py-1.5">
                        {fines.map((f) => (
                            <li key={f.etid} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                                <div>
                                    <b className="text-[15px] text-umd-slate-800">
                                        {f.fine_eur === null ? t.undisclosed : f.fine_eur === 0 ? t.none : fmtEuro(f.fine_eur, lang)}
                                    </b>
                                    <p className="m-0 text-[13px] text-umd-slate-600">
                                        {[f.authority, fmtFineDate(f.date ?? undefined, lang)].filter(Boolean).join(" · ")}
                                    </p>
                                </div>
                                <a href={f.url} target="_blank" rel="noopener noreferrer" className="umd-btn umd-btn-outline umd-btn-sm">
                                    {t.decision}<ExternalLink aria-hidden="true" />
                                    <span className="sr-only"> {f.etid} {t.newWindow}</span>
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
