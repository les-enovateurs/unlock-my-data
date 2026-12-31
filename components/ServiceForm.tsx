"use client";
import { useState, useEffect, useCallback, useMemo, useId } from "react";
import { useSearchParams } from "next/navigation";
import Select from "react-select";
import { FormData, ReviewItem, Service } from "@/types/form";
import { FORM_OPTIONS, toEasyAccess } from "@/constants/formOptions";
import { appFormValue, PLAYSTORE_LINK_PATTERN, withPlaystore } from "@/lib/playstore";
import { toTransferCode } from "@/lib/map/country-coordinates";
import { localizedCountry } from "@/lib/geo/serviceGeo";
import type { ContactPurpose, ServiceContact } from "@/lib/contacts";
import { createGitHubPR, generateSlug } from "@/tools/github";
import ContributorReviewThreads from "./review/ContributorReviewThreads";
import {
    isExplanationRequired,
    mergeReviewHistory,
    unansweredComments,
} from "./review/reviewInvariant";
import services from "../public/data/services.json";
import Image from "next/image";
import Link from "next/link";
import { AlternativeAccordion } from "./ServiceFormAccordions/AlternativeAccordion";
import {
    Database,
    ShieldAlert,
    Smartphone,
    MessageSquare,
    CheckCircle,
    AlertCircle,
    Send,
    Building2,
    Globe,
    User,
    FileText,
    MapPin,
    Search,
    ExternalLink,
    Info,
    Upload,
    Trash2,
    Download,
    Plus,
    Star,
    ChevronUp,
    ChevronDown,
    ArrowLeft,
    GitPullRequest,
    BookOpen,
} from "lucide-react";
import dynamic from "next/dynamic";
import dict from "@/i18n/ServiceForm.json";
import { ucfirst } from "@/lib/text";
import { renameLegacyFields } from "@/lib/legacyFields";

const MarkdownEditor = dynamic(() => import("@/components/MarkdownEditor"), {
    ssr: false,
});

interface ServiceFormProps {
    lang: "fr" | "en";
    mode: "new" | "update";
    slug?: string;
}

// The fiche shows these fields as plain text, so a Markdown editor would only leak syntax.
function PlainTextArea({ label, hint, value, onChange, placeholder, maxLength }: {
    label: string;
    hint?: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    maxLength: number;
}) {
    const id = useId();
    return (
        <>
            <label htmlFor={id} className="umd-label">{label}</label>
            {hint && <p className="umd-form-hint" style={{ marginBottom: 8 }}>{hint}</p>}
            <textarea
                id={id}
                rows={6}
                className="umd-input"
                style={{ resize: "vertical" }}
                value={value}
                onChange={e => onChange(e.target.value)}
                placeholder={placeholder}
                maxLength={maxLength}
            />
            <div className="text-xs text-right text-base-content/50">{value.length}/{maxLength}</div>
        </>
    );
}

const initialFormData: FormData = {
    name: "",
    logo: "",
    country_code: "",
    belongs_to_group: false,
    group_name: "",
    contacts: [],
    easy_access_data: null,
    need_id_card: false,
    details_required_documents_fr: "",
    details_required_documents_en: "",
    data_access_via_postal: false,
    data_access_via_form: false,
    data_access_type_fr: "",
    data_access_type_en: "",
    data_access_via_email: false,
    data_access_via_other: false,
    response_format_fr: "",
    response_format_en: "",
    url_export_fr: "",
    url_export_en: "",
    address_export: "",
    response_delay_fr: "",
    response_delay_en: "",
    sanctioned_by_cnil: false,
    sanction_details_fr: "",
    sanction_details_en: "",
    data_transfer_policy: false,
    privacy_policy_quote_fr: "",
    privacy_policy_quote_en: "",
    transfer_destination_countries: [],
    outside_eu_storage: null,
    comments_fr: "",
    comments_en: "",
    app_name: "",
    app_link: "",
    author: "",
    details_required_documents_autre: "",
    response_format_autre: "",
    response_delay_autre: "",
    privacy_policy_url_fr: "",
    privacy_policy_url_en: "",
    example_data_export: [],
    leaks: [],
    better_alternative: false,
    better_alternative_explanation_fr: "",
    better_alternative_explanation_en: "",
};

// Shared react-select look matching the UMD .umd-input field.
const umdSelectStyles = {
    menuPortal: (base: any) => ({ ...base, zIndex: 9999 }),
    control: (base: any) => ({
        ...base,
        minHeight: "48px",
        borderColor: "var(--slate-300)",
        borderWidth: "1.5px",
        borderRadius: "var(--umd-radius-md)",
        boxShadow: "none",
        fontSize: "15px",
        ":hover": { borderColor: "var(--slate-300)" },
    }),
    placeholder: (base: any) => ({ ...base, color: "var(--slate-400)" }),
};

// Accordion section — module-level so controlled inputs inside keep focus across re-renders.
export function findServiceByContact(email: string | undefined): Service | undefined {
    const wanted = (email || "").trim().toLowerCase();
    if (!wanted) return undefined;
    return (services as unknown as Service[]).find(
        (s) => (s.contacts || []).some(
            (c) => c.type === "email" && c.value.trim().toLowerCase() === wanted,
        ),
    );
}

function UmdSection({
    id,
    icon,
    title,
    sub,
    open,
    onToggle,
    children,
}: {
    id: string;
    icon: React.ReactNode;
    title: React.ReactNode;
    sub?: React.ReactNode;
    open: boolean;
    onToggle: (id: string) => void;
    children: React.ReactNode;
}) {
    return (
        <div className="umd-acc">
            <button
                type="button"
                className="umd-acc-head"
                onClick={() => onToggle(id)}
                aria-expanded={open}
            >
                <span className="umd-acc-ic">{icon}</span>
                <span style={{ flex: 1 }}>
                    <span className="umd-acc-title">{title}</span>
                    {sub && <span className="umd-acc-sub">{sub}</span>}
                </span>
                {open ? (
                    <ChevronUp className="w-[18px] h-[18px]" style={{ color: "var(--fg3)" }} />
                ) : (
                    <ChevronDown className="w-[18px] h-[18px]" style={{ color: "var(--fg3)" }} />
                )}
            </button>
            {open && <div className="umd-acc-body">{children}</div>}
        </div>
    );
}

export default function ServiceForm({
    lang,
    mode,
    slug: propSlug,
}: ServiceFormProps) {
    const searchParams = useSearchParams();
    const slugParam = propSlug || searchParams.get("slug");
    const t = useMemo(() => {
        const rawTranslations = (dict as any)[lang] || (dict as any).fr;
        return new Proxy(rawTranslations, {
            get: (target, prop: string) => {
                const value = target[prop];
                return typeof value === "string" ? ucfirst(value) : value;
            },
        }) as typeof rawTranslations;
    }, [lang]);

    const [selectedService, setSelectedService] = useState<Service | null>(null);
    const [formData, setFormData] = useState<FormData>(
        mode === "new" ? initialFormData : (null as unknown as FormData),
    );
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [openAccordions, setOpenAccordions] = useState<string[]>(
        mode === "new" ? ["form-accordion-1"] : [],
    );
    const [existingService, setExistingService] = useState<Service | null>(null);
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [pendingJsonData, setPendingJsonData] = useState<any>(null);
    const [pendingAdditionalFiles, setPendingAdditionalFiles] = useState<any[]>(
        [],
    );
    /**
     * Review thread carried by the card being edited. Loaded from the stored
     * card, enriched with the contributor's replies, merged back on submit:
     * a contributor edit must never erase a reviewer's question.
     */
    const [reviewThread, setReviewThread] = useState<ReviewItem[]>([]);

    const responseFormatOptions = FORM_OPTIONS.responseFormats;
    const requiredDocumentsOptions = FORM_OPTIONS.requiredDocuments;
    const easyAccessOptions = FORM_OPTIONS.easyAccessLevels;
    const responseDelayOptions = FORM_OPTIONS.responseDelays;
    const MARKDOWN_MAX_LENGTH = 4000;
    const PRIVACY_QUOTE_MAX_NON_EMPTY_LINES = 5;

    const limitPrivacyQuoteExcerpt = (value: string) => {
        const normalized = (value || "").replaceAll("\r\n", "\n").replaceAll("\r", "\n");
        const lines = normalized.split("\n");
        const kept: string[] = [];
        let nonEmptyCount = 0;

        for (const line of lines) {
            const isNonEmpty = line.trim().length > 0;
            if (isNonEmpty) {
                nonEmptyCount += 1;
                if (nonEmptyCount > PRIVACY_QUOTE_MAX_NON_EMPTY_LINES) break;
            }
            kept.push(line);
        }

        return kept.join("\n").trim();
    };

    const checkServiceExists = useCallback(
        async (name: string) => {
            if (mode !== "new" || !name) {
                setExistingService(null);
                return;
            }

            const normalizedName = name.toLowerCase().trim();

            // 1. Check existing published services
            const foundInPublished = (services as unknown as Service[]).find(
                (s) => s.name.toLowerCase().trim() === normalizedName,
            );

            if (foundInPublished) {
                setExistingService(foundInPublished);
                return;
            }

            // 2. Check internal draft reviews
            try {
                const reviewsRes = await fetch("/data/reviews.json");
                if (reviewsRes.ok) {
                    const reviews = await reviewsRes.json();
                    const foundInReviews = reviews.find(
                        (s: any) => s.name.toLowerCase().trim() === normalizedName,
                    );
                    if (foundInReviews) {
                        setExistingService({
                            ...foundInReviews,
                            isDraft: true, // Visual flag for the UI (optional but helpful)
                        } as unknown as Service);
                        return;
                    }
                }
            } catch (e) {
                console.error("Failed to fetch reviews.json", e);
            }

            // 3. Check GitHub PR pending reviews
            try {
                const pendingRes = await fetch("/data/pending-reviews.json");
                if (pendingRes.ok) {
                    const pendingData = await pendingRes.json();
                    const foundInPending = (pendingData.pending_apps || []).find(
                        (p: any) => p.name.toLowerCase().trim() === normalizedName,
                    );
                    if (foundInPending) {
                        setExistingService({
                            ...foundInPending,
                            slug: "", // PRs don't have slugs directly yet
                            isPendingPR: true,
                        } as unknown as Service);
                        return;
                    }
                }
            } catch (e) {
                console.error("Failed to fetch pending-reviews.json", e);
            }

            setExistingService(null);
        },
        [mode],
    );

    const handleAccordionClick = (name: string) => {
        const isOpening = !openAccordions.includes(name);
        const newOpenAccordions = isOpening
            ? [...openAccordions, name]
            : openAccordions.filter((item) => item !== name);
        setOpenAccordions(newOpenAccordions);

        // Auto-init a first empty row when opening the leaks panel.
        if (isOpening && name === "form-accordion-7") {
            setFormData((prev) =>
                prev && (!prev.leaks || prev.leaks.length === 0)
                    ? {
                        ...prev,
                        leaks: [
                            {
                                date: "",
                                type_fr: "",
                                type_en: "",
                                proof_url: "",
                                media_link: "",
                                contributor: prev.author || "",
                            },
                        ],
                    }
                    : prev,
            );
        }
    };

    const loadServiceData = useCallback(
        async (serviceSlug: string) => {
            setLoading(true);
            try {
                const response = await fetch(`/data/manual/${serviceSlug}.json`);
                if (!response.ok) throw new Error(t.serviceNotFound);

                const data = renameLegacyFields(await response.json());
                const originalData = { ...data };

                setReviewThread(Array.isArray(data.review) ? data.review : []);

                setFormData({
                    name: data.name || "",
                    logo: data.logo || "",
                    country_code: (data.country_code || "").toLowerCase(),
                    belongs_to_group: data.belongs_to_group || false,
                    group_name: data.group_name || "",
                    contacts: Array.isArray(data.contacts) ? data.contacts : [],
                    easy_access_data: toEasyAccess(data.easy_access_data),
                    need_id_card: data.need_id_card || false,
                    data_access_via_postal: data.data_access_via_postal || false,
                    data_access_via_form: data.data_access_via_form || false,
                    data_access_type_fr: data.data_access_type_fr || "",
                    data_access_type_en: data.data_access_type_en || "",
                    data_access_via_email: data.data_access_via_email || false,
                    data_access_via_other: data.data_access_via_other || false,
                    response_format_fr: data.response_format_fr || "",
                    response_format_en: data.response_format_en || "",
                    url_export_fr: data.url_export_fr || "",
                    url_export_en: data.url_export_en || "",
                    address_export: data.address_export || "",
                    response_delay_fr: data.response_delay_fr || "",
                    response_delay_en: data.response_delay_en || "",
                    sanctioned_by_cnil: data.sanctioned_by_cnil || false,
                    sanction_details_fr: data.sanction_details_fr || "",
                    sanction_details_en: data.sanction_details_en || "",
                    data_transfer_policy: data.data_transfer_policy || false,
                    privacy_policy_quote_fr: data.privacy_policy_quote_fr || "",
                    privacy_policy_quote_en: data.privacy_policy_quote_en || "",
                    transfer_destination_countries:
                        data.transfer_destination_countries || [],
                    outside_eu_storage: data.outside_eu_storage ?? null,
                    comments_fr: data.comments_fr || "",
                    comments_en: data.comments_en || "",
                    app_name: appFormValue(data).name || "",
                    app_link: appFormValue(data).link || "",
                    author: "",
                    example_data_export: data.example_data_export || [],
                    leaks: Array.isArray(data.leaks) ? data.leaks : [],
                    details_required_documents_fr: (() => {
                        const raw = data.details_required_documents_fr || "";
                        const exists = FORM_OPTIONS.requiredDocuments.find(
                            (opt) => opt.value === raw,
                        );
                        if (raw && !exists) {
                            return "Autre";
                        }
                        return raw;
                    })(),
                    details_required_documents_en:
                        data.details_required_documents_en || "",
                    details_required_documents_autre: (() => {
                        const raw = data.details_required_documents_fr || "";
                        const exists = FORM_OPTIONS.requiredDocuments.find(
                            (opt) => opt.value === raw,
                        );
                        if (raw && !exists) {
                            return raw;
                        }
                        return "";
                    })(),
                    response_format_autre: "",
                    response_delay_autre: "",
                    privacy_policy_url_fr:
                        data.privacy_policy_url_fr || "",
                    privacy_policy_url_en:
                        data.privacy_policy_url_en || "",
                    better_alternative: data.better_alternative || false,
                    better_alternative_explanation_fr:
                        data.better_alternative_explanation_fr || "",
                    better_alternative_explanation_en:
                        data.better_alternative_explanation_en || "",
                    originalData,
                });
                setOpenAccordions(["form-accordion-1"]);
            } catch (err) {
                setError(t.errorLoadingService);
            } finally {
                setLoading(false);
            }
        },
        [t],
    );

    const handleServiceSelect = (service: Service | null) => {
        setSelectedService(service);
        if (service) {
            loadServiceData(service.slug);
        } else {
            setFormData(null as unknown as FormData);
        }
    };

    useEffect(() => {
        if (mode === "update" && slugParam && !selectedService) {
            const serviceToSelect = (services as unknown as Service[]).find(
                (s) => s.slug === slugParam,
            );
            if (serviceToSelect) {
                handleServiceSelect(serviceToSelect);
            } else {
                // A fiche without a logo is not in services.json (#867).
                fetch("/data/incomplete.json")
                    .then((r) => (r.ok ? r.json() : []))
                    .then((incomplete: Service[]) => {
                        const found = incomplete.find((s) => s.slug === slugParam);
                        if (found) handleServiceSelect(found);
                    })
                    .catch((e) => console.error("Failed to fetch incomplete.json", e));
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slugParam, mode]);

    useEffect(() => {
        const nameParam = searchParams.get("name");
        if (mode === "new" && nameParam) {
            setFormData((prev) => ({ ...prev, name: nameParam }));
            checkServiceExists(nameParam);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode]);

    const handleInputChange = (
        e: React.ChangeEvent<
            HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
        >,
    ) => {
        if (!formData) return;

        const { name, value, type } = e.target;
        const newValue =
            type === "checkbox" ? (e.target as HTMLInputElement).checked : value;

        setFormData((prev) =>
            prev
                ? {
                    ...prev,
                    [name]: newValue,
                }
                : prev,
        );

        // Check for existing service when name changes (new mode only)
        if (name === "name" && mode === "new") {
            checkServiceExists(value);
        }
    };

    const addExample = () => {
        setFormData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                example_data_export: [
                    ...(prev.example_data_export || []),
                    {
                        url: "",
                        type: "customer_data",
                        description_fr: "",
                        description_en: "",
                        date: new Date().toISOString().split("T")[0],
                        file: null,
                    },
                ],
            };
        });
    };

    const removeExample = (index: number) => {
        setFormData((prev) => {
            if (!prev) return prev;
            const newExamples = [...(prev.example_data_export || [])];
            newExamples.splice(index, 1);
            return {
                ...prev,
                example_data_export: newExamples,
            };
        });
    };

    const updateExample = (index: number, field: string, value: any) => {
        setFormData((prev) => {
            if (!prev) return prev;
            const newExamples = [...(prev.example_data_export || [])];
            newExamples[index] = { ...newExamples[index], [field]: value };
            return {
                ...prev,
                example_data_export: newExamples,
            };
        });
    };

    const addContact = () => {
        setFormData((prev) =>
            prev
                ? { ...prev, contacts: [...prev.contacts, { type: "email", value: "", purposes: ["export", "delete"] }] }
                : prev,
        );
    };

    const removeContact = (index: number) => {
        setFormData((prev) =>
            prev ? { ...prev, contacts: prev.contacts.filter((_, i) => i !== index) } : prev,
        );
    };

    const updateContact = (index: number, patch: Partial<ServiceContact>) => {
        setFormData((prev) =>
            prev
                ? { ...prev, contacts: prev.contacts.map((c, i) => (i === index ? { ...c, ...patch } : c)) }
                : prev,
        );
    };

    const toggleContactPurpose = (index: number, purpose: ContactPurpose) => {
        const { purposes } = formData.contacts[index];
        updateContact(index, {
            purposes: purposes.includes(purpose)
                ? purposes.filter((p) => p !== purpose)
                : [...purposes, purpose],
        });
    };

    const addLeak = () => {
        setFormData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                leaks: [
                    ...(prev.leaks || []),
                    {
                        date: "",
                        type_fr: "",
                        type_en: "",
                        proof_url: "",
                        media_link: "",
                        contributor: prev.author || "",
                    },
                ],
            };
        });
    };

    const removeLeak = (index: number) => {
        setFormData((prev) => {
            if (!prev) return prev;
            const newLeaks = [...(prev.leaks || [])];
            newLeaks.splice(index, 1);
            return { ...prev, leaks: newLeaks };
        });
    };

    const updateLeak = (index: number, field: string, value: any) => {
        setFormData((prev) => {
            if (!prev) return prev;
            const newLeaks = [...(prev.leaks || [])];
            newLeaks[index] = { ...newLeaks[index], [field]: value };
            return { ...prev, leaks: newLeaks };
        });
    };

    /**
     * Append the contributor's answer to a reviewer question. Attribution comes
     * from the name typed in the form, so a reply is never credited to whoever
     * happened to create the card.
     */
    const handleAddContributorReply = (reviewIndex: number, text: string) => {
        const author = (formData?.author || "").trim();
        if (!author || !text.trim()) return;

        setReviewThread((prev) =>
            prev.map((comment, idx) =>
                idx === reviewIndex
                    ? {
                        ...comment,
                        replies: [
                            ...(comment.replies || []),
                            {
                                message: text.trim(),
                                author,
                                timestamp: new Date().toISOString(),
                            },
                        ],
                    }
                    : comment,
            ),
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData) return;
        if (mode === "update" && !selectedService) return;
        if (mode === "new" && existingService) {
            setError(t.serviceAlreadyExists);
            return;
        }
        // Names drift (DGFiP vs impots.gouv) but the GDPR address does not.
        const sameEmail = mode === "new"
            ? formData.contacts.find((c) => c.type === "email" && findServiceByContact(c.value))?.value
            : undefined;
        const sameContact = findServiceByContact(sameEmail);
        if (sameContact) {
            setError(`${t.serviceAlreadyExists} ${sameContact.name} (${sameEmail})`);
            return;
        }
        if (formData.contacts.some((c) => c.purposes.length === 0)) {
            setError(t.contactPurposeRequired);
            return;
        }

        const markdownFields: Array<keyof FormData> = [
            "sanction_details_fr",
            "sanction_details_en",
            "privacy_policy_quote_fr",
            "privacy_policy_quote_en",
            "comments_fr",
            "comments_en",
            "better_alternative_explanation_fr",
            "better_alternative_explanation_en",
        ];
        const isOverLimit = markdownFields.some(
            (field) => (formData[field] || "").length > MARKDOWN_MAX_LENGTH,
        );
        if (isOverLimit) {
            setError(t.textTooLong.replace("{max}", String(MARKDOWN_MAX_LENGTH)));
            return;
        }

        // A reviewer question left unanswered is how review threads used to die:
        // the contributor has to write something before the card moves on.
        const pendingQuestions = unansweredComments(reviewThread);
        if (isExplanationRequired() && pendingQuestions.length > 0) {
            setError(
                t.reviewRepliesRequired.replace(
                    "{count}",
                    String(pendingQuestions.length),
                ),
            );
            return;
        }

        setLoading(true);
        setError("");
        setSuccess("");

        const form = e.currentTarget as HTMLFormElement;
        if (!form.checkValidity()) {
            setOpenAccordions([
                "form-accordion-1",
                "form-accordion-2",
                "form-accordion-3",
                "form-accordion-4",
                "form-accordion-5",
                "form-accordion-6",
                "form-accordion-7",
            ]);
            form.reportValidity();
            setLoading(false);
            return;
        }

        try {
            const slug =
                mode === "new" ? generateSlug(formData.name) : selectedService!.slug;
            const filename = `${slug}.json`;

            // Process example exports
            const additionalFiles: Array<{
                path: string;
                content: string;
                isBinary?: boolean;
            }> = [];

            // Process Logo file if uploaded
            let logo = formData.logo;
            if ((formData as any)._logoFile) {
                const file = (formData as any)._logoFile as File;
                const readFileAsBase64 = (file: File): Promise<string> => {
                    return new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () => {
                            const result = reader.result as string;
                            const base64Content = result.split(",")[1];
                            resolve(base64Content);
                        };
                        reader.onerror = reject;
                        reader.readAsDataURL(file);
                    });
                };

                const content = await readFileAsBase64(file);
                const ext = file.name.split('.').pop();
                const filePath = `public/img/logos/${slug}.${ext}`;
                // The field was filled when the file was picked, before the name was final.
                logo = `/img/logos/${slug}.${ext}`;

                additionalFiles.push({
                    path: filePath,
                    content: content,
                    isBinary: true,
                });
            }

            const processedExamples = await Promise.all(
                (formData.example_data_export || []).map(async (example) => {
                    if (example.file) {
                        const file = example.file as File;
                        const readFileAsBase64 = (file: File): Promise<string> => {
                            return new Promise((resolve, reject) => {
                                const reader = new FileReader();
                                reader.onload = () => {
                                    const result = reader.result as string;
                                    const base64Content = result.split(",")[1];
                                    resolve(base64Content);
                                };
                                reader.onerror = reject;
                                reader.readAsDataURL(file);
                            });
                        };

                        const content = await readFileAsBase64(file);
                        const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
                        const filePath = `public/export/${slug}/${safeFileName}`;

                        additionalFiles.push({
                            path: filePath,
                            content: content,
                            isBinary: true,
                        });

                        return {
                            url: `/export/${slug}/${safeFileName}`,
                            type: example.type || "customer_data",
                            description_fr: example.description_fr,
                            description_en: example.description_en,
                            date: example.date || new Date().toISOString().split("T")[0],
                        };
                    }

                    // Existing example without new file upload
                    return {
                        url: example.url,
                        type: example.type || "customer_data",
                        description_fr: example.description_fr,
                        description_en: example.description_en,
                        date: example.date,
                    };
                }),
            );

            const responseFormat =
                formData.response_format_fr === "Autre" && formData.response_format_autre !== ""
                    ? formData.response_format_autre
                    : formData.response_format_fr;
            const responseDelay =
                formData.response_delay_fr === "Autre" && formData.response_delay_autre !== ""
                    ? formData.response_delay_autre
                    : formData.response_delay_fr;
            // The form only edits the French value: once it changes, the stored English
            // one is stale. Take the option's English label, or drop it so the page
            // falls back to French (#456).
            const stored = (formData.originalData || {}) as Record<string, string | undefined>;
            const englishFor = (
                field: string,
                options: ReadonlyArray<{ value: string; label_en?: string }>,
                french: string,
            ) =>
                french === (stored[`${field}_fr`] ?? "")
                    ? stored[`${field}_en`]
                    : options.find((opt) => opt.value !== "" && opt.value === french)?.label_en;

            const jsonData = {
                ...(mode === "update" && formData.originalData
                    ? formData.originalData
                    : {}),
                name: formData.name,
                logo,
                country_code: formData.country_code,
                belongs_to_group: formData.belongs_to_group,
                group_name: formData.group_name,
                contacts: formData.contacts.map((c) => ({ ...c, value: c.value.trim() })),
                easy_access_data: formData.easy_access_data,
                need_id_card: formData.need_id_card,
                details_required_documents_fr:
                    formData.details_required_documents_fr === "Autre" &&
                        formData.details_required_documents_autre !== ""
                        ? formData.details_required_documents_autre
                        : formData.details_required_documents_fr,
                privacy_policy_url_fr: formData.privacy_policy_url_fr,
                privacy_policy_url_en: formData.privacy_policy_url_en,
                data_access_via_postal: formData.data_access_via_postal,
                data_access_via_form: formData.data_access_via_form,
                data_access_type_fr: formData.data_access_type_fr,
                data_access_type_en: formData.data_access_type_en,
                data_access_via_email: formData.data_access_via_email,
                data_access_via_other: formData.data_access_via_other,
                response_format_fr: responseFormat,
                response_format_en: englishFor("response_format", responseFormatOptions, responseFormat),
                example_data_export: processedExamples,
                leaks: (formData.leaks || [])
                    .filter((l) => (l.date || "").trim() || (l.type_fr || "").trim() || (l.proof_url || "").trim())
                    .map((l) => ({
                        ...l,
                        contributor: l.contributor || formData.author,
                    })),
                url_export_fr: formData.url_export_fr,
                url_export_en: formData.url_export_en,
                address_export: formData.address_export,
                response_delay_fr: responseDelay,
                response_delay_en: englishFor("response_delay", responseDelayOptions, responseDelay),
                sanctioned_by_cnil: formData.sanctioned_by_cnil,
                sanction_details_fr: formData.sanction_details_fr,
                sanction_details_en: formData.sanction_details_en,
                data_transfer_policy: formData.data_transfer_policy,
                privacy_policy_quote_fr: formData.privacy_policy_quote_fr,
                privacy_policy_quote_en: formData.privacy_policy_quote_en,
                transfer_destination_countries:
                    formData.transfer_destination_countries.map(toTransferCode),
                outside_eu_storage: formData.outside_eu_storage,
                comments_fr: formData.comments_fr,
                comments_en: formData.comments_en,
                better_alternative: formData.better_alternative || false,
                better_alternative_explanation_fr: formData.better_alternative_explanation_fr,
                better_alternative_explanation_en: formData.better_alternative_explanation_en,
                ...(mode === "new"
                    ? {
                        created_at: new Date().toISOString().split("T")[0],
                        created_by: formData.author,
                    }
                    : {
                        updated_at: new Date().toISOString().split("T")[0],
                        updated_by: formData.author,
                    }),
            };

            // Remove originalData from final JSON
            if ("originalData" in jsonData) {
                delete (jsonData as any).originalData;
            }
            // Spread in from originalData; the code alone carries the country (#367, #480).
            delete (jsonData as any).transfer_destination_countries_en;
            delete (jsonData as any).country_name;
            delete (jsonData as any).nationality;
            // Replaced by `contacts` (#501).
            delete (jsonData as any).contact_mail_export;
            delete (jsonData as any).contact_mail_delete;

            // A draft is dropped from the public site (update-services.js), so an
            // edit keeps the fiche's status: the PR is the moderation. The review
            // thread is volunteer work: merge the contributor's replies into the
            // stored history instead of resetting it.
            const original = formData.originalData as any;
            if (mode === "new") (jsonData as any).status = "draft";
            else if (original?.status) (jsonData as any).status = original.status;
            if (mode !== "new") {
                (jsonData as any).review = mergeReviewHistory(
                    (original?.review || []) as ReviewItem[],
                    reviewThread,
                );
            }

            setPendingJsonData(
                withPlaystore(jsonData as any, { name: formData.app_name, link: formData.app_link }),
            );
            setPendingAdditionalFiles(additionalFiles);
            setShowConfirmModal(true);
            setLoading(false);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : mode === "new"
                        ? t.errorCreating
                        : t.errorUpdating,
            );
            setLoading(false);
        }
    };

    const handleConfirmSubmit = async () => {
        if (!pendingJsonData || !formData) return;

        setLoading(true);
        setShowConfirmModal(false);

        try {
            const slug =
                mode === "new" ? generateSlug(formData.name) : selectedService!.slug;
            const filename = `${slug}.json`;

            const prTitle =
                mode === "new"
                    ? `New service: ${formData.name}`
                    : `Update service: ${formData.name}`;
            const prMessage =
                mode === "new"
                    ? `Add new service: ${formData.name}`
                    : `Update service: ${formData.name}`;
            const prType = mode === "new" ? "Addition" : "Update";

            const prUrl = await createGitHubPR(
                formData,
                filename,
                pendingJsonData,
                prTitle,
                prMessage,
                prType,
                mode === "update",
                slug,
                pendingAdditionalFiles,
            );

            const successHtml = `
                <div class="flex flex-col gap-1">
                    <p class="font-semibold">${mode === "new" ? t.successCreated : t.successUpdated}</p>
                    <a href="${prUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-green-800 hover:text-green-900 font-bold underline transition-colors">
                        ${t.viewPR}
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                    </a>
                </div>
            `;

            if (mode === "new") {
                setSuccess(successHtml);
                setFormData(initialFormData);
                setExistingService(null);
            } else {
                setSuccess(successHtml);
            }
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : mode === "new"
                        ? t.errorCreating
                        : t.errorUpdating,
            );
        } finally {
            setLoading(false);
            setPendingJsonData(null);
            setPendingAdditionalFiles([]);
        }
    };

    const getUpdateUrl = () => {
        if (!existingService) return "#";
        return lang === "fr"
            ? `/contribuer/modifier-fiche?slug=${existingService.slug}`
            : `/contribute/update-form?slug=${existingService.slug}`;
    };

    // Get label based on language
    const getOptionLabel = (opt: { label: string; label_en?: string }) => {
        const label = lang === "en" && opt.label_en ? opt.label_en : opt.label;
        return ucfirst(label);
    };

    const getExplanationLabel = (opt: {
        explanation: string;
        explanation_en?: string;
    }) => {
        const explanation =
            lang === "en" && opt.explanation_en
                ? opt.explanation_en
                : opt.explanation;
        return ucfirst(explanation);
    };

    return (
        <div
            className="min-h-screen"
            style={{ background: "var(--slate-50)", fontFamily: "var(--font-text)" }}
        >
            <section
                style={{
                    background: "linear-gradient(180deg, var(--indigo-50), #fff)",
                    borderBottom: "1px solid var(--slate-200)",
                }}
            >
                <div className="mx-auto" style={{ maxWidth: 880, padding: "36px 24px 32px" }}>
                    <Link
                        href={lang === "fr" ? "/contribuer" : "/contribute"}
                        className="inline-flex items-center gap-1.5"
                        style={{
                            fontSize: 13.5,
                            color: "var(--indigo-700)",
                            textDecoration: "none",
                            marginBottom: 14,
                        }}
                    >
                        <ArrowLeft className="w-[15px] h-[15px]" />
                        {lang === "fr"
                            ? "Toutes les façons de contribuer"
                            : "All the ways to contribute"}
                    </Link>
                    <div className="flex items-center gap-3" style={{ marginBottom: 10 }}>
                        <span className="umd-acc-ic">
                            <FileText className="w-[18px] h-[18px]" />
                        </span>
                        <h1 className="umd-heading-2" style={{ margin: 0 }}>
                            {mode === "new" ? t.newFormTitle : t.updateFormTitle}
                        </h1>
                    </div>
                    <p style={{ margin: 0, fontSize: 15, color: "var(--fg2)", lineHeight: 1.6 }}>
                        {mode === "new" ? t.newFormDescription : t.updateFormDescription}
                    </p>
                    <Link
                        href={lang === "fr" ? "/contribuer/guide" : "/contribute/guide"}
                        className="umd-btn umd-btn-outline umd-btn-sm"
                        style={{ marginTop: 16 }}
                    >
                        <BookOpen className="w-4 h-4" />
                        {lang === "fr" ? "Consulter le guide du contributeur" : "Read the contributor guide"}
                    </Link>
                </div>
            </section>

            <div className="mx-auto" style={{ maxWidth: 880, padding: "28px 24px 80px" }}>
                <div>
                    <div>
                        {error && (
                            <div role="alert" className="umd-alert umd-alert-danger" style={{ marginBottom: 16 }}>
                                <span className="umd-alert-ic">
                                    <AlertCircle />
                                </span>
                                <div>
                                    <p className="umd-alert-desc">{error}</p>
                                </div>
                            </div>
                        )}
                        {success && (
                            <div role="alert" className="umd-alert umd-alert-safe" style={{ marginBottom: 16 }}>
                                <span className="umd-alert-ic">
                                    <CheckCircle />
                                </span>
                                <div
                                    className="umd-alert-desc"
                                    dangerouslySetInnerHTML={{ __html: success }}
                                />
                            </div>
                        )}

                        {/* Service exists warning (new mode only) */}
                        {mode === "new" && existingService && (
                            <div
                                className="umd-alert umd-alert-info"
                                style={{
                                    marginBottom: 16,
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    flexWrap: "wrap",
                                    gap: 14,
                                }}
                            >
                                <div className="flex items-center" style={{ gap: 14, flex: 1, minWidth: 240 }}>
                                    <span className="umd-alert-ic">
                                        <Info />
                                    </span>
                                    <div>
                                        <p className="umd-alert-title">
                                            {t.serviceAlreadyExists}{" "}
                                            <strong>{existingService.name}</strong>
                                        </p>
                                        <p className="umd-alert-desc">
                                            {(existingService as any).isDraft
                                                ? lang === "fr"
                                                    ? "Ce service est déjà en cours de relecture."
                                                    : "This service is already under review."
                                                : (existingService as any).isPendingPR
                                                    ? lang === "fr"
                                                        ? "Ce service est actuellement en cours de validation (PR GitHub)."
                                                        : "This service is currently being validated (GitHub PR)."
                                                    : t.suggestUpdate}
                                        </p>
                                    </div>
                                </div>
                                {!(
                                    (existingService as any).isDraft ||
                                    (existingService as any).isPendingPR
                                ) && (
                                        <Link
                                            href={getUpdateUrl()}
                                            className="umd-btn umd-btn-primary umd-btn-sm"
                                        >
                                            <ExternalLink className="w-4 h-4" />
                                            {t.goToUpdate}
                                        </Link>
                                    )}
                                {(existingService as any).isDraft && (
                                    <Link
                                        href={`/contribuer/fiches-a-revoir#review-${existingService.slug}`}
                                        className="umd-btn umd-btn-primary umd-btn-sm"
                                    >
                                        <ExternalLink className="w-4 h-4" />
                                        {lang === "fr" ? "Voir la relecture" : "View review"}
                                    </Link>
                                )}
                                {(existingService as any).isPendingPR && (
                                    <a
                                        href={(existingService as any).pr_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="umd-btn umd-btn-primary umd-btn-sm"
                                    >
                                        <ExternalLink className="w-4 h-4" />
                                        {lang === "fr" ? "Voir la PR" : "View the PR"}
                                    </a>
                                )}
                            </div>
                        )}

                        {/* Service selector (update mode only) */}
                        {mode === "update" && (
                            <div
                                className="umd-card"
                                style={{ padding: 20, marginBottom: 24 }}
                            >
                                <div>
                                    <h2
                                        className="flex items-center gap-2"
                                        style={{
                                            fontWeight: 700,
                                            fontSize: 16,
                                            marginBottom: 14,
                                            color: "var(--fg1)",
                                        }}
                                    >
                                        <Search className="w-5 h-5" style={{ color: "var(--indigo-700)" }} />
                                        {t.selectServiceTitle}
                                    </h2>
                                    <Select
                                        instanceId="service-select"
                                        options={services as unknown as Service[]}
                                        value={selectedService}
                                        onChange={handleServiceSelect}
                                        placeholder={t.selectServicePlaceholder}
                                        isClearable
                                        getOptionLabel={(option) => option.name}
                                        getOptionValue={(option) => option.slug}
                                        formatOptionLabel={(option) => (
                                            <div className="flex items-center gap-3">
                                                {option.logo && (
                                                    <Image
                                                        src={option.logo}
                                                        alt={option.name}
                                                        width={32}
                                                        height={32}
                                                        className="w-8 h-8 object-contain"
                                                    />
                                                )}
                                                <div>
                                                    <div className="font-medium">{option.name}</div>
                                                    <div className="text-sm text-gray-500">
                                                        {localizedCountry(lang, option.country_code)}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                        menuPortalTarget={
                                            typeof window !== "undefined" ? document.body : null
                                        }
                                        styles={umdSelectStyles}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Reviewer questions carried by the card being edited */}
                        {mode === "update" && formData && (
                            <ContributorReviewThreads
                                review={reviewThread}
                                contributorName={formData.author || ""}
                                lang={lang}
                                replyMaxLength={MARKDOWN_MAX_LENGTH}
                                onAddReply={handleAddContributorReply}
                            />
                        )}

                        {/* Form */}
                        {(mode === "new" || formData) && (
                            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                                {/* General Information */}
                                <UmdSection
                                    id="form-accordion-1"
                                    open={openAccordions.includes("form-accordion-1")}
                                    onToggle={handleAccordionClick}
                                    icon={<Building2 />}
                                    title={t.generalInfo}
                                >
                                        <div className="umd-form-grid">
                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.companyName}{" "}
                                                        <span style={{ color: "var(--red-600)" }}>*</span>
                                                    </span>
                                                </label>
                                                <input
                                                    type="text"
                                                    name="name"
                                                    value={formData?.name || ""}
                                                    onChange={handleInputChange}
                                                    className={`umd-input ${existingService ? "umd-input-warning" : ""}`}
                                                    placeholder={t.placeholderCompanyName}
                                                    required
                                                />
                                            </div>

                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.logoUrl}{" "}
                                                        <span style={{ color: "var(--red-600)" }}>*</span>
                                                    </span>
                                                </label>
                                                <div className="flex flex-col gap-2">
                                                    <div className="w-full" title={t.logoTooltip}>
                                                        <div className="umd-field">
                                                            <input
                                                                type="text"
                                                                name="logo"
                                                                value={formData?.logo || ""}
                                                                onChange={handleInputChange}
                                                                className="umd-input umd-has-ic"
                                                                placeholder={t.placeholderLogoUrl}
                                                                required
                                                            />
                                                            <Globe className="" />
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs opacity-60">{lang === 'fr' ? 'OU' : 'OR'}</span>
                                                        <input
                                                            type="file"
                                                            accept="image/*"
                                                            aria-label={t.uploadFile}
                                                            onChange={async (e) => {
                                                                if (e.target.files && e.target.files[0]) {
                                                                    const file = e.target.files[0];
                                                                    const slug = mode === "new" ? generateSlug(formData.name) : selectedService?.slug;
                                                                    const ext = file.name.split('.').pop();
                                                                    const fileName = `${slug}.${ext}`;
                                                                    
                                                                    setFormData(prev => ({
                                                                        ...prev,
                                                                        logo: `/img/logos/${fileName}`,
                                                                        _logoFile: file // Temporary store the file object
                                                                    }));
                                                                }
                                                            }}
                                                            className="umd-input"
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            <div>
                                                <label htmlFor="country_code">
                                                    <span className="umd-label">
                                                        {t.country}{" "}
                                                        <span style={{ color: "var(--red-600)" }}>*</span>
                                                    </span>
                                                </label>
                                                <Select
                                                    instanceId="country-select"
                                                    inputId="country_code"
                                                    options={FORM_OPTIONS.countries}
                                                    value={
                                                        FORM_OPTIONS.countries.find(
                                                            (n) => n.value === formData?.country_code,
                                                        ) || null
                                                    }
                                                    onChange={(selected) => {
                                                        setFormData((prev) =>
                                                            prev
                                                                ? {
                                                                    ...prev,
                                                                    country_code: selected?.value || "",
                                                                }
                                                                : prev,
                                                        );
                                                    }}
                                                    placeholder={t.searchCountry}
                                                    isClearable
                                                    getOptionLabel={(option) =>
                                                        lang === "en" ? option.label_en : option.label
                                                    }
                                                    getOptionValue={(option) => option.value}
                                                    required
                                                    menuPortalTarget={
                                                        typeof window !== "undefined" ? document.body : null
                                                    }
                                                    styles={umdSelectStyles}
                                                />
                                            </div>

                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {mode === "new" ? t.formAuthor : t.modifiedBy}{" "}
                                                        <span style={{ color: "var(--red-600)" }}>*</span>
                                                    </span>
                                                </label>
                                                <div className="umd-field">
                                                    <input
                                                        type="text"
                                                        name="author"
                                                        value={formData?.author || ""}
                                                        onChange={handleInputChange}
                                                        className="umd-input umd-has-ic"
                                                        placeholder={
                                                            mode === "new"
                                                                ? t.authorPlaceholder
                                                                : t.editorPlaceholder
                                                        }
                                                        required
                                                    />
                                                    <User className="" />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="umd-divider"></div>

                                        <label className="umd-switch-line">
                                            <input
                                                type="checkbox"
                                                name="belongs_to_group"
                                                checked={formData?.belongs_to_group || false}
                                                onChange={handleInputChange}
                                            />
                                            {t.belongsToGroup}
                                        </label>

                                        {formData?.belongs_to_group && (
                                            <div className="mt-4">
                                                <label>
                                                    <span className="umd-label">
                                                        {t.groupName}
                                                    </span>
                                                </label>
                                                <input
                                                    type="text"
                                                    name="group_name"
                                                    value={formData?.group_name || ""}
                                                    onChange={handleInputChange}
                                                    className="umd-input"
                                                    placeholder={t.placeholderGroupName}
                                                />
                                            </div>
                                        )}
                                </UmdSection>

                                {/* Data Access */}
                                <UmdSection
                                    id="form-accordion-2"
                                    open={openAccordions.includes("form-accordion-2")}
                                    onToggle={handleAccordionClick}
                                    icon={<Database />}
                                    title={t.dataAccess}
                                >
                                        <div className="umd-divider-label">
                                            {t.accessMethods}
                                        </div>

                                        <div className="flex flex-wrap gap-2.5">
                                            <label className={`umd-check-line${formData?.data_access_via_postal ? " umd-on" : ""}`}>
                                                <input
                                                    type="checkbox"
                                                    style={{ display: "none" }}
                                                    name="data_access_via_postal"
                                                    checked={formData?.data_access_via_postal || false}
                                                    onChange={handleInputChange}
                                                />
                                                {t.postalMail}
                                            </label>

                                            <label className={`umd-check-line${formData?.data_access_via_form ? " umd-on" : ""}`}>
                                                <input
                                                    type="checkbox"
                                                    style={{ display: "none" }}
                                                    name="data_access_via_form"
                                                    checked={formData?.data_access_via_form || false}
                                                    onChange={handleInputChange}
                                                />
                                                {t.webForm}
                                            </label>

                                            <label className={`umd-check-line${formData?.data_access_via_email ? " umd-on" : ""}`}>
                                                <input
                                                    type="checkbox"
                                                    style={{ display: "none" }}
                                                    name="data_access_via_email"
                                                    checked={formData?.data_access_via_email || false}
                                                    onChange={handleInputChange}
                                                />
                                                {t.email}
                                            </label>

                                            <label className={`umd-check-line${formData?.data_access_via_other ? " umd-on" : ""}`}>
                                                <input
                                                    type="checkbox"
                                                    style={{ display: "none" }}
                                                    name="data_access_via_other"
                                                    checked={formData?.data_access_via_other || false}
                                                    onChange={handleInputChange}
                                                />
                                                {t.otherAccessMethod}
                                            </label>
                                        </div>

                                        {formData?.data_access_via_other && (
                                            <p className="umd-form-hint" style={{ marginTop: 10 }}>
                                                {t.otherAccessMethodHint}
                                            </p>
                                        )}

                                        <div className="umd-divider"></div>

                                        <span className="umd-label">{t.contacts}</span>
                                        <p className="umd-form-hint" style={{ marginBottom: 8 }}>{t.contactsHint}</p>
                                        {formData?.contacts.map((contact, index) => (
                                            <div
                                                key={index}
                                                className="umd-card"
                                                style={{ position: "relative", padding: 20, marginBottom: 8 }}
                                            >
                                                <div className="absolute right-4 top-4">
                                                    <button
                                                        type="button"
                                                        onClick={() => removeContact(index)}
                                                        className="umd-btn umd-btn-danger umd-btn-sm"
                                                        style={{ padding: 8 }}
                                                        aria-label={t.removeContact}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                                <div className="umd-form-grid">
                                                    <label>
                                                        <span className="umd-label">{t.contactType}</span>
                                                        <select
                                                            value={contact.type}
                                                            onChange={(e) => updateContact(index, { type: e.target.value as ServiceContact["type"] })}
                                                            className="umd-input"
                                                        >
                                                            <option value="email">{t.contactTypeEmail}</option>
                                                            <option value="postal">{t.contactTypePostal}</option>
                                                        </select>
                                                    </label>
                                                    <label>
                                                        <span className="umd-label">
                                                            {contact.type === "email" ? t.contactTypeEmail : t.contactTypePostal}{" "}
                                                            <span style={{ color: "var(--red-600)" }}>*</span>
                                                        </span>
                                                        <input
                                                            type={contact.type === "email" ? "email" : "text"}
                                                            value={contact.value}
                                                            onChange={(e) => updateContact(index, { value: e.target.value })}
                                                            className="umd-input"
                                                            placeholder={contact.type === "email" ? t.placeholderContactEmail : t.placeholderContactPostal}
                                                            required
                                                        />
                                                    </label>
                                                    <fieldset className="md:col-span-2">
                                                        <legend className="umd-label">{t.contactPurposes}</legend>
                                                        <div style={{ display: "flex", gap: 16 }}>
                                                            {(["export", "delete"] as const).map((purpose) => (
                                                                <label key={purpose} className="umd-switch-line">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={contact.purposes.includes(purpose)}
                                                                        onChange={() => toggleContactPurpose(index, purpose)}
                                                                    />
                                                                    <span>{purpose === "export" ? t.purposeExport : t.purposeDelete}</span>
                                                                </label>
                                                            ))}
                                                        </div>
                                                    </fieldset>
                                                    <label>
                                                        <span className="umd-label">{t.contactCommentFr}</span>
                                                        <input
                                                            type="text"
                                                            value={contact.comment_fr || ""}
                                                            onChange={(e) => updateContact(index, { comment_fr: e.target.value })}
                                                            className="umd-input"
                                                        />
                                                    </label>
                                                    <label>
                                                        <span className="umd-label">{t.contactCommentEn}</span>
                                                        <input
                                                            type="text"
                                                            value={contact.comment_en || ""}
                                                            onChange={(e) => updateContact(index, { comment_en: e.target.value })}
                                                            className="umd-input"
                                                        />
                                                    </label>
                                                </div>
                                            </div>
                                        ))}
                                        <button
                                            type="button"
                                            onClick={addContact}
                                            className="umd-btn umd-btn-outline"
                                            style={{ width: "100%", borderStyle: "dashed", marginBottom: 16 }}
                                        >
                                            <Plus className="w-4 h-4" /> {t.addContact}
                                        </button>

                                        <div className="umd-form-grid">
                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.easyAccessData}{" "}
                                                        <span style={{ color: "var(--red-600)" }}>*</span>
                                                    </span>
                                                </label>
                                                <Select
                                                    instanceId="easy-access-select"
                                                    name="easy_access_data"
                                                    options={easyAccessOptions}
                                                    value={
                                                        easyAccessOptions.find(
                                                            (opt) => opt.value === formData?.easy_access_data,
                                                        ) || null
                                                    }
                                                    onChange={(selected) =>
                                                        setFormData((prev) =>
                                                            prev
                                                                ? {
                                                                    ...prev,
                                                                    easy_access_data: selected?.value ?? null,
                                                                }
                                                                : prev,
                                                        )
                                                    }
                                                    placeholder={t.selectLevel}
                                                    isClearable
                                                    formatOptionLabel={(option) => (
                                                        <div className="flex items-center justify-between">
                                                            <span className="umd-chip umd-chip-neutral">
                                                                {option.note}/5
                                                            </span>
                                                            <span className="text-sm text-base-content/70 ml-2">
                                                                {getExplanationLabel(option)}
                                                            </span>
                                                        </div>
                                                    )}
                                                    getOptionLabel={(option) => option.note}
                                                    getOptionValue={(option) => String(option.value)}
                                                    required
                                                    menuPortalTarget={
                                                        typeof window !== "undefined" ? document.body : null
                                                    }
                                                    styles={umdSelectStyles}
                                                />
                                            </div>
                                        </div>

                                        <div className="umd-divider-label">
                                            {t.procedureDetails}
                                        </div>

                                        <div className="umd-form-grid">
                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.requiredDocuments}{" "}
                                                        <span style={{ color: "var(--red-600)" }}>*</span>
                                                    </span>
                                                </label>
                                                <select
                                                    name="details_required_documents_fr"
                                                    value={formData?.details_required_documents_fr || ""}
                                                    onChange={(e) => {
                                                        const value = e.target.value;
                                                        setFormData((prev) =>
                                                            prev
                                                                ? {
                                                                    ...prev,
                                                                    details_required_documents_fr: value,
                                                                    need_id_card: value === "Carte d'identité",
                                                                }
                                                                : prev,
                                                        );
                                                    }}
                                                    className="umd-input"
                                                    required
                                                >
                                                    {requiredDocumentsOptions.map((opt) => (
                                                        <option key={opt.value} value={opt.value}>
                                                            {getOptionLabel(opt)}
                                                        </option>
                                                    ))}
                                                </select>
                                                {formData?.details_required_documents_fr === "Autre" && (
                                                    <input
                                                        type="text"
                                                        name="details_required_documents_autre"
                                                        value={
                                                            formData?.details_required_documents_autre || ""
                                                        }
                                                        onChange={handleInputChange}
                                                        className="umd-input mt-2"
                                                        placeholder={t.specifyDocument}
                                                        required
                                                    />
                                                )}
                                            </div>

                                            {formData?.details_required_documents_fr === "Autre" && (
                                                <div className="mt-12">
                                                    <label>
                                                        <span className="umd-label">
                                                            {t.requiredDocumentsEn}
                                                        </span>
                                                    </label>
                                                    <input
                                                        type="text"
                                                        name="details_required_documents_en"
                                                        value={
                                                            formData?.details_required_documents_en || ""
                                                        }
                                                        onChange={handleInputChange}
                                                        className="umd-input"
                                                        placeholder={t.requiredDocumentsEnPlaceholder}
                                                    />
                                                </div>
                                            )}

                                            {formData?.details_required_documents_fr !== "Autre" && (
                                                <br />
                                            )}

                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.howToRequest}
                                                    </span>
                                                </label>
                                                <input
                                                    type="text"
                                                    name="data_access_type_fr"
                                                    value={formData?.data_access_type_fr || ""}
                                                    onChange={handleInputChange}
                                                    className="umd-input"
                                                    placeholder={t.placeholderHowToRequest}
                                                />
                                            </div>

                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.howToRequestEn}
                                                    </span>
                                                </label>
                                                <input
                                                    type="text"
                                                    name="data_access_type_en"
                                                    value={formData?.data_access_type_en || ""}
                                                    onChange={handleInputChange}
                                                    className="umd-input"
                                                    placeholder={t.placeholderHowToRequestEn}
                                                />
                                            </div>

                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.responseFormat}
                                                    </span>
                                                </label>
                                                <select
                                                    name="response_format_fr"
                                                    value={formData?.response_format_fr || ""}
                                                    onChange={(e) => {
                                                        const value = e.target.value;
                                                        setFormData((prev) =>
                                                            prev
                                                                ? {
                                                                    ...prev,
                                                                    response_format_fr: value,
                                                                }
                                                                : prev,
                                                        );
                                                    }}
                                                    className="umd-input"
                                                >
                                                    {responseFormatOptions.map((opt) => (
                                                        <option key={opt.value} value={opt.value}>
                                                            {getOptionLabel(opt)}
                                                        </option>
                                                    ))}
                                                </select>
                                                {formData?.response_format_fr === "Autre" && (
                                                    <input
                                                        type="text"
                                                        name="response_format_autre"
                                                        value={formData?.response_format_autre || ""}
                                                        onChange={handleInputChange}
                                                        className="umd-input mt-2"
                                                        placeholder={t.specifyFormat}
                                                        required
                                                    />
                                                )}
                                            </div>

                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.responseDelay}
                                                    </span>
                                                </label>
                                                <select
                                                    name="response_delay_fr"
                                                    value={formData?.response_delay_fr || ""}
                                                    onChange={(e) => {
                                                        const value = e.target.value;
                                                        setFormData((prev) =>
                                                            prev
                                                                ? {
                                                                    ...prev,
                                                                    response_delay_fr: value,
                                                                }
                                                                : prev,
                                                        );
                                                    }}
                                                    className="umd-input"
                                                >
                                                    {responseDelayOptions.map((opt) => (
                                                        <option key={opt.value} value={opt.value}>
                                                            {getOptionLabel(opt)}
                                                        </option>
                                                    ))}
                                                </select>
                                                {formData?.response_delay_fr === "Autre" && (
                                                    <input
                                                        type="text"
                                                        name="response_delay_autre"
                                                        value={formData?.response_delay_autre || ""}
                                                        onChange={handleInputChange}
                                                        className="umd-input mt-2"
                                                        placeholder={t.specifyDelay}
                                                        required
                                                    />
                                                )}
                                            </div>
                                        </div>

                                        <div className="umd-divider-label">
                                            {t.exportContactDetails}
                                        </div>

                                        <div className="umd-form-grid">
                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.websiteUrl}
                                                    </span>
                                                </label>
                                                <div className="umd-field">
                                                    <input
                                                        type="url"
                                                        name="url_export_fr"
                                                        value={formData?.url_export_fr || ""}
                                                        onChange={handleInputChange}
                                                        className="umd-input umd-has-ic"
                                                        placeholder={t.placeholderWebsiteUrl}
                                                    />
                                                    <Globe className="" />
                                                </div>
                                            </div>

                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.websiteUrlEn}
                                                    </span>
                                                </label>
                                                <div className="umd-field">
                                                    <input
                                                        type="url"
                                                        name="url_export_en"
                                                        value={formData?.url_export_en || ""}
                                                        onChange={handleInputChange}
                                                        className="umd-input umd-has-ic"
                                                        placeholder={t.placeholderWebsiteUrl}
                                                    />
                                                    <Globe className="" />
                                                </div>
                                            </div>

                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.postalAddress}
                                                    </span>
                                                </label>
                                                <div className="umd-field">
                                                    <input
                                                        type="text"
                                                        name="address_export"
                                                        value={formData?.address_export || ""}
                                                        onChange={handleInputChange}
                                                        className="umd-input umd-has-ic"
                                                        placeholder={t.placeholderPostalAddress}
                                                    />
                                                    <MapPin className="" />
                                                </div>
                                            </div>
                                        </div>
                                </UmdSection>

                                {/* Sanctions and Transfers */}
                                <UmdSection
                                    id="form-accordion-3"
                                    open={openAccordions.includes("form-accordion-3")}
                                    onToggle={handleAccordionClick}
                                    icon={<ShieldAlert />}
                                    title={t.sanctionsTransfers}
                                >
                                        <div className="umd-form-grid">
                                            <label className="umd-switch-line">
                                                <input
                                                    type="checkbox"
                                                    name="sanctioned_by_cnil"
                                                    checked={formData?.sanctioned_by_cnil || false}
                                                    onChange={handleInputChange}
                                                />
                                                {t.sanctionedByCnil}
                                            </label>

                                            <label className="umd-switch-line">
                                                <input
                                                    type="checkbox"
                                                    name="data_transfer_policy"
                                                    checked={formData?.data_transfer_policy || false}
                                                    onChange={handleInputChange}
                                                />
                                                {t.dataTransferPolicy}
                                            </label>

                                            {/* Three states: a checkbox would write false over "not stated". */}
                                            <label>
                                                <span className="umd-label">{t.storageOutsideEu}</span>
                                                <select
                                                    name="outside_eu_storage"
                                                    value={formData?.outside_eu_storage == null ? "" : String(formData.outside_eu_storage)}
                                                    onChange={(e) => {
                                                        const value = e.target.value;
                                                        setFormData((prev) =>
                                                            prev ? { ...prev, outside_eu_storage: value === "" ? null : value === "true" } : prev,
                                                        );
                                                    }}
                                                    className="umd-input"
                                                >
                                                    <option value="">{t.notStated}</option>
                                                    <option value="true">{t.yes}</option>
                                                    <option value="false">{t.no}</option>
                                                </select>
                                            </label>
                                        </div>

                                        {formData?.sanctioned_by_cnil && (
                                            <div className="mb-6">
                                                <label>
                                                    <span className="umd-label">
                                                        {t.sanctionDetails}
                                                    </span>
                                                </label>
                                                <MarkdownEditor
                                                    value={formData?.sanction_details_fr || ""}
                                                    onChange={(val: string) =>
                                                        setFormData((prev) =>
                                                            prev ? { ...prev, sanction_details_fr: val } : prev,
                                                        )
                                                    }
                                                    placeholder={t.describeSanctions}
                                                    maxLength={MARKDOWN_MAX_LENGTH}
                                                    showCounter
                                                />
                                            </div>
                                        )}

                                        {formData?.sanctioned_by_cnil && (
                                            <div className="mb-6">
                                                <label>
                                                    <span className="umd-label">
                                                        {t.sanctionDetailsEn}
                                                    </span>
                                                </label>
                                                <MarkdownEditor
                                                    value={formData?.sanction_details_en || ""}
                                                    onChange={(val: string) =>
                                                        setFormData((prev) =>
                                                            prev ? { ...prev, sanction_details_en: val } : prev,
                                                        )
                                                    }
                                                    placeholder={t.describeSanctions}
                                                    maxLength={MARKDOWN_MAX_LENGTH}
                                                    showCounter
                                                />
                                            </div>
                                        )}

                                        <div className="umd-form-grid">
                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.transferDestinationCountries}
                                                    </span>
                                                </label>
                                                <Select
                                                    instanceId="transfer-countries-select"
                                                    isMulti
                                                    options={FORM_OPTIONS.transferDestinations}
                                                    value={FORM_OPTIONS.transferDestinations.filter((n) =>
                                                        formData?.transfer_destination_countries
                                                            ?.map(toTransferCode)
                                                            .includes(n.value),
                                                    )}
                                                    onChange={(selected) =>
                                                        setFormData((prev) =>
                                                            prev
                                                                ? {
                                                                    ...prev,
                                                                    transfer_destination_countries: selected
                                                                        ? selected.map((s) => s.value)
                                                                        : [],
                                                                }
                                                                : prev,
                                                        )
                                                    }
                                                    placeholder={t.selectCountries}
                                                    isClearable
                                                    getOptionLabel={(option) =>
                                                        lang === "en" ? option.label_en : option.label
                                                    }
                                                    getOptionValue={(option) => option.value}
                                                    menuPortalTarget={
                                                        typeof window !== "undefined" ? document.body : null
                                                    }
                                                    styles={umdSelectStyles}
                                                />
                                            </div>
                                        </div>

                                        <div className="umd-divider"></div>

                                        <div className="umd-form-grid">
                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.privacyPolicyUrl}
                                                    </span>
                                                </label>
                                                <input
                                                    type="text"
                                                    name="privacy_policy_url_fr"
                                                    value={formData?.privacy_policy_url_fr || ""}
                                                    onChange={handleInputChange}
                                                    className="umd-input"
                                                    placeholder={t.placeholderPrivacyPolicyUrl}
                                                />
                                            </div>
                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.privacyPolicyUrlEn}
                                                    </span>
                                                </label>
                                                <input
                                                    type="text"
                                                    name="privacy_policy_url_en"
                                                    value={formData?.privacy_policy_url_en || ""}
                                                    onChange={handleInputChange}
                                                    className="umd-input"
                                                    placeholder={t.placeholderPrivacyPolicyUrl}
                                                />
                                            </div>
                                        </div>
                                        <div className="mt-5">
                                            <PlainTextArea
                                                label={t.privacyPolicyQuote}
                                                hint={lang === "fr"
                                                    ? "Collez uniquement l'extrait sur le transfert de données (5 lignes max)."
                                                    : "Paste only the excerpt about data transfers (max 5 non-empty lines)."}
                                                value={formData?.privacy_policy_quote_fr
                                                        .replaceAll("<br> ", "\n")
                                                        .replaceAll("<br>/n", "\n") || ""}
                                                onChange={(val) =>
                                                    setFormData((prev) =>
                                                        prev ? { ...prev, privacy_policy_quote_fr: limitPrivacyQuoteExcerpt(val) } : prev,
                                                    )
                                                }
                                                placeholder={lang === "fr"
                                                        ? "Extrait transfert de donnees uniquement (2-5 lignes max)."
                                                        : "Data transfer excerpt only (2-5 lines max)."}
                                                maxLength={MARKDOWN_MAX_LENGTH}
                                            />
                                        </div>

                                        <div>
                                            <PlainTextArea
                                                label={t.privacyPolicyQuoteEn}
                                                hint={lang === "fr"
                                                    ? "Version EN: gardez seulement la partie transfert de donnees (5 lignes non vides max)."
                                                    : "EN version: keep only the data transfer section (max 5 non-empty lines)."}
                                                value={formData?.privacy_policy_quote_en
                                                        ?.replaceAll("<br> ", "\n")
                                                        .replaceAll("<br>/n", "\n") || ""}
                                                onChange={(val) =>
                                                    setFormData((prev) =>
                                                        prev ? { ...prev, privacy_policy_quote_en: limitPrivacyQuoteExcerpt(val) } : prev,
                                                    )
                                                }
                                                placeholder={lang === "fr"
                                                        ? "Extrait EN sur le transfert de donnees (2-5 lignes max)."
                                                        : "EN data transfer excerpt only (2-5 lines max)."}
                                                maxLength={MARKDOWN_MAX_LENGTH}
                                            />
                                        </div>
                                </UmdSection>

                                {/* Alternative Recommandée */}
                                <AlternativeAccordion
                                    openAccordions={openAccordions}
                                    handleAccordionClick={handleAccordionClick}
                                    formData={formData}
                                    setFormData={setFormData}
                                    t={t}
                                    MARKDOWN_MAX_LENGTH={MARKDOWN_MAX_LENGTH}
                                />

                                {/* Mobile Application */}
                                <UmdSection
                                    id="form-accordion-4"
                                    open={openAccordions.includes("form-accordion-4")}
                                    onToggle={handleAccordionClick}
                                    icon={<Smartphone />}
                                    title={t.mobileApp}
                                    sub={t.mobileAppOptional}
                                >
                                        <div className="umd-form-grid">
                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.appName}
                                                    </span>
                                                </label>
                                                <input
                                                    type="text"
                                                    name="app_name"
                                                    value={formData?.app_name || ""}
                                                    onChange={handleInputChange}
                                                    className="umd-input"
                                                    placeholder={t.placeholderAppName}
                                                    required={Boolean(formData?.app_link)}
                                                />
                                            </div>

                                            <div>
                                                <label>
                                                    <span className="umd-label">
                                                        {t.appLink}
                                                    </span>
                                                </label>
                                                <input
                                                    type="url"
                                                    name="app_link"
                                                    value={formData?.app_link || ""}
                                                    onChange={handleInputChange}
                                                    placeholder={t.placeholderAppLink}
                                                    pattern={PLAYSTORE_LINK_PATTERN}
                                                    title={t.appLinkHint}
                                                    className="umd-input"
                                                />
                                            </div>
                                        </div>
                                </UmdSection>

                                {/* Example Data Export */}
                                <UmdSection
                                    id="form-accordion-6"
                                    open={openAccordions.includes("form-accordion-6")}
                                    onToggle={handleAccordionClick}
                                    icon={<Upload />}
                                    title={t.exampleExports}
                                >
                                        <div className="umd-alert umd-alert-warn" style={{ marginBottom: 8 }}>
                                            <span className="umd-alert-ic">
                                                <ShieldAlert />
                                            </span>
                                            <p className="umd-alert-desc">
                                                {t.anonymizationWarning}
                                            </p>
                                        </div>

                                        {formData?.example_data_export?.map((example, index) => (
                                            <div
                                                key={index}
                                                className="umd-card" style={{ position: "relative", padding: 20, marginBottom: 8 }}
                                            >
                                                <div className="absolute right-4 top-4">
                                                    <button
                                                        type="button"
                                                        onClick={() => removeExample(index)}
                                                        className="umd-btn umd-btn-danger umd-btn-sm" style={{ padding: 8 }}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>

                                                <div className="umd-form-grid">
                                                    <div>
                                                        <label>
                                                            <span className="umd-label">
                                                                {t.exampleTitle}
                                                            </span>
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={example.description_fr}
                                                            onChange={(e) =>
                                                                updateExample(
                                                                    index,
                                                                    "description_fr",
                                                                    e.target.value,
                                                                )
                                                            }
                                                            className="umd-input"
                                                            placeholder={t.placeholderExampleTitle}
                                                            required
                                                        />
                                                    </div>
                                                    <div>
                                                        <label>
                                                            <span className="umd-label">
                                                                {t.exampleTitleEn}
                                                            </span>
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={example.description_en}
                                                            onChange={(e) =>
                                                                updateExample(
                                                                    index,
                                                                    "description_en",
                                                                    e.target.value,
                                                                )
                                                            }
                                                            className="umd-input"
                                                            placeholder={t.placeholderExampleTitleEn}
                                                        />
                                                    </div>

                                                    <div className="md:col-span-2">
                                                        <label>
                                                            <span className="umd-label">
                                                                {t.exampleFile}
                                                            </span>
                                                        </label>
                                                        {example.url && !example.file ? (
                                                            <div className="flex items-center gap-4 p-3 bg-base-200 rounded-lg border border-base-300">
                                                                <FileText className="w-5 h-5 text-primary" />
                                                                <span className="flex-1 truncate text-sm">
                                                                    {example.url.split("/").pop()}
                                                                </span>
                                                                <a
                                                                    href={example.url}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="umd-btn umd-btn-ghost umd-btn-sm"
                                                                >
                                                                    <Download className="w-3 h-3" />
                                                                    {t.download}
                                                                </a>
                                                            </div>
                                                        ) : (
                                                            <input
                                                                type="file"
                                                                accept=".zip,.pdf,.png,.jpg,.jpeg"
                                                                onChange={(e) => {
                                                                    if (e.target.files && e.target.files[0]) {
                                                                        updateExample(
                                                                            index,
                                                                            "file",
                                                                            e.target.files[0],
                                                                        );
                                                                    }
                                                                }}
                                                                className="umd-input"
                                                            />
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}

                                        <button
                                            type="button"
                                            onClick={addExample}
                                            className="umd-btn umd-btn-outline"
                                            style={{ width: "100%", borderStyle: "dashed" }}
                                        >
                                            <Plus className="w-4 h-4" /> {t.addExample}
                                        </button>
                                </UmdSection>

                                {/* Data Leaks / Breaches */}
                                <UmdSection
                                    id="form-accordion-7"
                                    open={openAccordions.includes("form-accordion-7")}
                                    onToggle={handleAccordionClick}
                                    icon={<ShieldAlert />}
                                    title={t.dataLeaks}
                                    sub={t.dataLeaksOptional}
                                >
                                        <div className="umd-alert umd-alert-info" style={{ marginBottom: 8 }}>
                                            <span className="umd-alert-ic">
                                                <Info />
                                            </span>
                                            <p className="umd-alert-desc">
                                                {t.dataLeaksHint}
                                            </p>
                                        </div>

                                        {formData?.leaks?.map((leak, index) => (
                                            <div
                                                key={index}
                                                className="umd-card"
                                                style={{ position: "relative", padding: 20, marginBottom: 8 }}
                                            >
                                                <div className="absolute right-4 top-4">
                                                    <button
                                                        type="button"
                                                        onClick={() => removeLeak(index)}
                                                        className="umd-btn umd-btn-danger umd-btn-sm"
                                                        style={{ padding: 8 }}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>

                                                <div className="umd-form-grid">
                                                    <div>
                                                        <label>
                                                            <span className="umd-label">
                                                                {t.leakDate}{" "}
                                                                <span style={{ color: "var(--red-600)" }}>*</span>
                                                            </span>
                                                        </label>
                                                        <input
                                                            type="date"
                                                            value={leak.date || ""}
                                                            onChange={(e) => updateLeak(index, "date", e.target.value)}
                                                            className="umd-input"
                                                            required
                                                        />
                                                    </div>

                                                    <div>
                                                        <label>
                                                            <span className="umd-label">
                                                                {t.leakProofUrl}{" "}
                                                                <span style={{ color: "var(--red-600)" }}>*</span>
                                                            </span>
                                                        </label>
                                                        <input
                                                            type="url"
                                                            value={leak.proof_url || ""}
                                                            onChange={(e) => updateLeak(index, "proof_url", e.target.value)}
                                                            className="umd-input"
                                                            placeholder={t.placeholderLeakProofUrl}
                                                            required
                                                        />
                                                    </div>

                                                    <div>
                                                        <label>
                                                            <span className="umd-label">
                                                                {t.leakType}{" "}
                                                                <span style={{ color: "var(--red-600)" }}>*</span>
                                                            </span>
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={leak.type_fr || ""}
                                                            onChange={(e) => updateLeak(index, "type_fr", e.target.value)}
                                                            className="umd-input"
                                                            placeholder={t.placeholderLeakType}
                                                            required
                                                        />
                                                    </div>

                                                    <div>
                                                        <label>
                                                            <span className="umd-label">
                                                                {t.leakTypeEn}
                                                            </span>
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={leak.type_en || ""}
                                                            onChange={(e) => updateLeak(index, "type_en", e.target.value)}
                                                            className="umd-input"
                                                            placeholder={t.placeholderLeakTypeEn}
                                                        />
                                                    </div>

                                                    <div className="md:col-span-2">
                                                        <label>
                                                            <span className="umd-label">
                                                                {t.leakMediaLink}
                                                            </span>
                                                        </label>
                                                        <input
                                                            type="url"
                                                            value={leak.media_link || ""}
                                                            onChange={(e) => updateLeak(index, "media_link", e.target.value)}
                                                            className="umd-input"
                                                            placeholder={t.placeholderLeakMediaLink}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}

                                        <button
                                            type="button"
                                            onClick={addLeak}
                                            className="umd-btn umd-btn-outline"
                                            style={{ width: "100%", borderStyle: "dashed" }}
                                        >
                                            <Plus className="w-4 h-4" /> {t.addLeak}
                                        </button>
                                </UmdSection>

                                {/* Comments */}
                                <UmdSection
                                    id="form-accordion-5"
                                    open={openAccordions.includes("form-accordion-5")}
                                    onToggle={handleAccordionClick}
                                    icon={<MessageSquare />}
                                    title={t.additionalComments}
                                >
                                        <div className="flex flex-col gap-4">
                                            <div>
                                                <PlainTextArea
                                                    label={t.comments}
                                                    value={formData?.comments_fr || ""}
                                                    onChange={(val) =>
                                                        setFormData((prev) =>
                                                            prev ? { ...prev, comments_fr: val } : prev,
                                                        )
                                                    }
                                                    placeholder={t.anyUsefulInfo}
                                                    maxLength={MARKDOWN_MAX_LENGTH}
                                                />
                                            </div>
                                            <div>
                                                <PlainTextArea
                                                    label={t.commentsEn}
                                                    value={formData?.comments_en || ""}
                                                    onChange={(val) =>
                                                        setFormData((prev) =>
                                                            prev ? { ...prev, comments_en: val } : prev,
                                                        )
                                                    }
                                                    placeholder={t.commentsEnPlaceholder}
                                                    maxLength={MARKDOWN_MAX_LENGTH}
                                                />
                                            </div>
                                        </div>
                                </UmdSection>

                                <div
                                    className="umd-card"
                                    style={{
                                        marginTop: 20,
                                        padding: "18px 22px",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 16,
                                        flexWrap: "wrap",
                                    }}
                                >
                                    <GitPullRequest
                                        className="w-5 h-5"
                                        style={{ color: "var(--indigo-700)", flexShrink: 0 }}
                                    />
                                    <p
                                        style={{
                                            flex: 1,
                                            fontSize: 13.5,
                                            lineHeight: 1.55,
                                            margin: 0,
                                            minWidth: 260,
                                            color: "var(--fg2)",
                                        }}
                                    >
                                        {lang === "fr" ? (
                                            <>
                                                Votre proposition sera ouverte comme{" "}
                                                <strong>Pull Request</strong>&nbsp;sur le dépôt GitHub —
                                                aucun compte requis, la plateforme s&apos;en charge
                                                pour vous.
                                            </>
                                        ) : (
                                            <>
                                                Your contribution will be opened as a{" "}
                                                <strong>Pull Request</strong>&nbsp;on the GitHub
                                                repository — no account required, the platform
                                                handles it for you.
                                            </>
                                        )}
                                    </p>
                                    <button
                                        type="submit"
                                        className="umd-btn umd-btn-primary umd-btn-lg"
                                        disabled={loading || (mode === "new" && !!existingService)}
                                        style={{
                                            opacity:
                                                loading || (mode === "new" && !!existingService)
                                                    ? 0.6
                                                    : 1,
                                        }}
                                    >
                                        {!loading && <Send className="w-5 h-5" />}
                                        {loading
                                            ? mode === "new"
                                                ? t.submitting
                                                : t.updating
                                            : mode === "new"
                                                ? t.submitNew
                                                : t.submitUpdate}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            </div>

            {/* Confirmation Modal */}
            {showConfirmModal && (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 1000,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 20,
                        background: "rgba(15, 18, 30, 0.55)",
                    }}
                >
                    <div
                        className="modal-backdrop"
                        style={{ position: "absolute", inset: 0 }}
                        onClick={() => setShowConfirmModal(false)}
                    ></div>
                    <div
                        className="umd-card"
                        style={{
                            position: "relative",
                            maxWidth: 480,
                            width: "100%",
                            padding: 24,
                        }}
                    >
                        <h3
                            className="flex items-center gap-2"
                            style={{ fontWeight: 700, fontSize: 18, color: "var(--fg1)" }}
                        >
                            <ShieldAlert
                                className="w-5 h-5"
                                style={{ color: "var(--amber-400)" }}
                            />
                            {t.modalTitle}
                        </h3>
                        <p style={{ padding: "16px 0", color: "var(--fg2)", lineHeight: 1.6 }}>
                            {t.modalDescription}
                        </p>
                        <div
                            style={{
                                display: "flex",
                                gap: 10,
                                justifyContent: "flex-end",
                                flexWrap: "wrap",
                            }}
                        >
                            <button
                                className="umd-btn umd-btn-outline"
                                onClick={() => {
                                    setShowConfirmModal(false);
                                    setPendingJsonData(null);
                                    setPendingAdditionalFiles([]);
                                }}
                            >
                                {t.modalCancel}
                            </button>
                            <button
                                className="umd-btn umd-btn-primary"
                                onClick={handleConfirmSubmit}
                                disabled={loading}
                            >
                                {t.modalConfirm}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
