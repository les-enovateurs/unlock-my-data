import type { ServiceContact } from "@/lib/contacts";

export interface FormData {
    privacy_policy_url_fr: string | undefined;
    privacy_policy_url_en: string | undefined;
    name: string;
    logo: string;
    _logoFile?: File | null;
    country_code: string;
    belongs_to_group: boolean;
    group_name: string;
    contacts: ServiceContact[];
    easy_access_data: number | null;
    need_id_card: boolean;
    details_required_documents_fr: string;
    details_required_documents_en: string;
    data_access_via_postal: boolean;
    data_access_via_form: boolean;
    data_access_type_fr: string;
    data_access_type_en: string;
    data_access_via_email: boolean;
    data_access_via_other: boolean;
    response_format_fr: string;
    response_format_en: string;
    url_export_fr: string;
    url_export_en: string;
    address_export: string;
    response_delay_fr: string;
    response_delay_en: string;
    sanctioned_by_cnil: boolean;
    sanction_details_fr: string;
    sanction_details_en: string;
    data_transfer_policy: boolean;
    privacy_policy_quote_fr: string;
    privacy_policy_quote_en: string;
    transfer_destination_countries: string[];
    outside_eu_storage: boolean | null;
    comments_fr: string;
    comments_en: string;
    app_name: string;
    app_link: string;
    author: string;
    details_required_documents_autre: string;
    response_format_autre: string;
    response_delay_autre: string;
    better_alternative?: boolean;
    better_alternative_explanation_fr?: string;
    better_alternative_explanation_en?: string;
    leaks?: Leak[]; // Added for leak reporting
    vulnerabilities?: Vulnerability[]; // Added for vulnerability reporting
    example_data_export?: ExampleDataExport[];
    originalData?: any; // Ajouter ce champ pour préserver toutes les données originales
}

export interface Leak {
    date: string;
    type_fr: string;
    type_en?: string;
    proof_url: string;
    contributor?: string;
    // Optional URL to an external media article or source about the leak
    media_link?: string;
    replaces_breach_date?: string;
    /** Key of public/data/providers.json, when the breach happened at a provider. */
    provider?: string;
}

export interface ExampleDataExport {
    url: string;
    type: string;
    description_fr: string;
    description_en?: string;
    date: string;
    file?: File | null; // For local handling
}

export interface Vulnerability {
    date: string;
    severity?: "low" | "medium" | "high" | "critical";
    title_fr: string;
    title_en?: string;
    description_fr: string;
    description_en?: string;
    mitigation_fr: string;
    mitigation_en?: string;
    risk_fr: string;
    risk_en?: string;
    media_link?: string;
    reporter?: string;
}

export interface ReviewReply {
    message: string;
    author: string;
    timestamp: string;
}

export interface ReviewItem {
    field: string;
    message: string;
    reviewer?: string;
    timestamp?: string;
    reviewer_name?: string;
    resolved?: boolean;
    resolved_at?: string;
    resolved_by?: string;
    /** Why the comment was closed. Required when no reply justifies it. */
    resolved_note?: string;
    edited_value?: any;
    replies?: ReviewReply[];
}

export interface MigrationEntry {
    name: string;
    slug?: string;
    link_fr: string;
    link_en: string;
}

export interface Service {
    slug: string;
    name: string;
    logo: string;
    country_code: string;
    contacts?: ServiceContact[];
    need_id_card: boolean;
    url_export_fr: string;
    url_export_en: string;
    // Guide fields
    volume_guide_fr?: string;
    volume_guide_en?: string;
    clean_guide_fr?: string;
    clean_guide_en?: string;
    migrations?: MigrationEntry[];
    alternatives?: string[];
}
