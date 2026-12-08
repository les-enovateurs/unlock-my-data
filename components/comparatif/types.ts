import type { ServiceContact } from "@/lib/contacts";

export interface ComparatifComponentProps {
    locale: string;
}

export interface ServiceData {
    name: string;
    logo: string;
    points: ServicePoint[];
}

export interface ServicePoint {
    id: string;
    status: string;
    case: {
        id: number;
        title: string;
        localized_title?: string;
        classification: string;
        score: number;
    };
}

export interface Permission {
    id: string;
    name: string;
    label: string;
    protection_level: string;
    description: string;
}

export interface AppPermissions {
    permissions: string[];
    trackers: number[];
}

export interface Tracker {
    id: number;
    name: string;
    description: string;
    country: string;
    categories: string[];
}

export interface Service {
    name: string;
    slug: string;
    url: string;
    url_delete?: string;
    contacts?: ServiceContact[];
    exodus: string | boolean;
    logo: string;
    short_description?: string;
    easy_access_data?: string | number;
    better_alternative?: boolean;
    alternatives?: string[];
    better_alternative_explication_fr?: string;
    better_alternative_explication_en?: string;
    country_code?: string;
    last_update_breach?: string | null;
}
