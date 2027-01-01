import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import type { Lang } from "@/context/LanguageContext";
import { groupNameOf } from "@/lib/groups";
import { groupHref } from "./ficheTabs";
import { groupPages } from "./manual";
import { getEntrepriseData } from "./manual-components/data";

const T = {
    fr: {
        back: "Retour au catalogue", backHref: "/liste-applications", title: "Tous les groupes",
        lead: "Ces groupes possèdent plusieurs services de notre catalogue. Un groupe apparaît ici quand un document public montre le lien pour au moins deux services.",
    },
    en: {
        back: "Back to the catalog", backHref: "/list-app", title: "All groups",
        lead: "These groups own several services in our catalog. A group appears here when a public document shows the link for at least two services.",
    },
};

export default async function GroupsIndex({ lang }: { lang: Lang }) {
    const t = T[lang];
    const groups = await Promise.all((await groupPages()).map(async ({ group, services }) => ({
        group,
        name: groupNameOf(group) ?? group,
        services: await Promise.all(services.map(async (s) => ({ ...s, logo: (await getEntrepriseData(s.slug))?.logo }))),
    })));
    groups.sort((a, b) => a.name.localeCompare(b.name, lang));

    return (
        <div className="mx-auto w-full max-w-5xl px-4 pt-8 pb-16 sm:px-6 lg:px-8">
            <Link href={t.backHref} className="umd-btn umd-btn-ghost umd-btn-sm !pl-1.5 mb-5">
                <ArrowLeft aria-hidden="true" />{t.back}
            </Link>
            <h1 className="umd-heading-1 !text-[33px]">{t.title}</h1>
            <p className="m-0 mt-1 mb-6 text-[14.5px] text-umd-slate-600">{t.lead}</p>
            <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
                {groups.map(({ group, name, services }) => (
                    <li key={group}>
                        <Link href={groupHref(lang, group)} className="umd-card umd-card-hover flex h-full flex-col gap-3 p-4.5 text-inherit no-underline">
                            <span className="flex items-center gap-3">
                                <span className="min-w-0 flex-1">
                                    <span className="block font-display text-[15.5px] font-bold">{name}</span>
                                    <span className="text-[12.5px] text-umd-slate-600">{services.length} services</span>
                                </span>
                                <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-umd-slate-500" />
                            </span>
                            <span className="mt-auto flex flex-wrap gap-2">
                                {services.map((s) => s.logo && (
                                    <span key={s.slug} className="flex h-[38px] w-[38px] items-center justify-center overflow-hidden rounded-[9px] border border-umd-slate-200 bg-white">
                                        <Image src={s.logo} alt={s.name} width={38} height={38} className="object-contain p-1" unoptimized loading="lazy" />
                                    </span>
                                ))}
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}
