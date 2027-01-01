"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, ArrowUpRight, CheckCircle, Lightbulb } from "lucide-react";
import Translator from "@/components/tools/t";
import dict from "@/i18n/SuggestApp.json";
import { createSuggestionPR, generateSlug } from "@/tools/github";

interface SuggestAppFormProps {
    lang: "fr" | "en";
    missions: { id: string; label: string }[];
}

export default function SuggestAppForm({ lang, missions }: SuggestAppFormProps) {
    const t = new Translator(dict, lang);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [requestUrl, setRequestUrl] = useState("");

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const field = (key: string) => String(data.get(key) ?? "").replace(/\s+/g, " ").trim();
        setError("");
        setRequestUrl("");
        if (!generateSlug(field("name"))) {
            setError(t.t("nameError"));
            return;
        }
        setLoading(true);
        try {
            setRequestUrl(await createSuggestionPR({
                name: field("name"),
                url: field("url") || undefined,
                mission: field("mission"),
                requested_by: field("requested_by"),
                reason: field("reason") || undefined,
            }));
            form.reset();
        } catch (err) {
            console.error(err);
            setError(t.t("error"));
        } finally {
            setLoading(false);
        }
    };

    const req = <span className="text-umd-red-600" aria-hidden="true">*</span>;

    return (
        <div className="bg-white text-umd-slate-900">
            <section className="border-b border-umd-slate-200 bg-gradient-to-b from-umd-indigo-50 to-white">
                <div className="mx-auto max-w-[860px] px-6 py-9">
                    <Link href={lang === "fr" ? "/contribuer" : "/contribute"} className="umd-btn umd-btn-ghost umd-btn-sm mb-4">
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t.t("back")}
                    </Link>
                    <div className="flex items-center gap-[14px]">
                        <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl bg-umd-indigo-800 text-white">
                            <Lightbulb className="h-[22px] w-[22px]" aria-hidden="true" />
                        </span>
                        <div>
                            <h1 className="umd-heading-2 mb-1">{t.t("title")}</h1>
                            <p className="m-0 text-[14.5px] text-umd-slate-600">{t.t("subtitle")}</p>
                        </div>
                    </div>
                </div>
            </section>

            <div className="mx-auto max-w-[860px] px-6 pb-20 pt-7">
                <form onSubmit={handleSubmit} className="umd-card flex flex-col gap-[18px] p-6">
                    <div>
                        <label htmlFor="suggest-name" className="umd-label">{t.t("name")} {req}</label>
                        <input id="suggest-name" name="name" type="text" required maxLength={80} pattern=".*\S.*" className="umd-input" />
                    </div>
                    <div>
                        <label htmlFor="suggest-url" className="umd-label">{t.t("url")}</label>
                        <input id="suggest-url" name="url" type="url" maxLength={300} pattern="https?://.+" placeholder="https://" className="umd-input" />
                    </div>
                    <div>
                        <label htmlFor="suggest-mission" className="umd-label">{t.t("mission")} {req}</label>
                        <select id="suggest-mission" name="mission" required defaultValue="" className="umd-input">
                            <option value="" disabled>{t.t("missionPlaceholder")}</option>
                            {missions.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="suggest-org" className="umd-label">{t.t("organisation")} {req}</label>
                        <input id="suggest-org" name="requested_by" type="text" required maxLength={100} pattern=".*\S.*" aria-describedby="suggest-org-hint" className="umd-input" />
                        <p id="suggest-org-hint" className="umd-form-hint">{t.t("organisationHint")}</p>
                    </div>
                    <div>
                        <label htmlFor="suggest-reason" className="umd-label">{t.t("reason")}</label>
                        <textarea id="suggest-reason" name="reason" rows={3} maxLength={300} aria-describedby="suggest-reason-hint" className="umd-input" />
                        <p id="suggest-reason-hint" className="umd-form-hint">{t.t("reasonHint")}</p>
                    </div>

                    <button type="submit" disabled={loading} className="umd-btn umd-btn-primary umd-btn-lg w-full disabled:opacity-60">
                        {loading ? t.t("submitting") : t.t("submit")}
                    </button>

                    {error && (
                        <div role="alert" className="umd-alert umd-alert-danger">
                            <span className="umd-alert-ic"><AlertTriangle aria-hidden="true" /></span>
                            <p className="umd-alert-desc">{error}</p>
                        </div>
                    )}
                    {requestUrl && (
                        <div role="status" className="umd-alert umd-alert-safe flex-wrap">
                            <span className="umd-alert-ic"><CheckCircle aria-hidden="true" /></span>
                            <p className="umd-alert-desc flex-1">{t.t("success")}</p>
                            <a href={requestUrl} target="_blank" rel="noopener noreferrer" className="umd-btn umd-btn-outline umd-btn-sm">
                                {t.t("view")}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </a>
                        </div>
                    )}
                </form>
            </div>
        </div>
    );
}
