import categories from "@/public/data/categories.json";
import type { ServiceContact } from "@/lib/contacts";

// Unified localStorage key for both protect-my-data and delete-my-data features
export const PROTECT_DATA_SELECTION_KEY = "protect-data-selection";

// Legacy key for backward compatibility (used by delete-my-data)
export const RISK_SELECTION_KEY = "risk_analysis_selection";

// The published JSON is the only list: the SDK and other reusers read the same file.
export const SERVICE_CATEGORIES: Record<string, string[]> = Object.fromEntries(
  Object.entries(categories).map(([key, category]) => [key, category.slugs])
);

// Public services nobody can opt out of: rating them "high risk" would push
// people towards an exit that does not exist.
export const NO_CHOICE_SERVICES = new Set([
  ...SERVICE_CATEGORIES.public,
  "caisse-nationale-dassurance-maladie",
  "mon-espace-sante",
  "carte-vitale",
]);

export interface Service {
  slug: string;
  name: string;
  logo: string;
  country_code?: string;
  tosdr?: boolean | string;
  exodus?: boolean | string;
  contacts?: ServiceContact[];
  need_id_card?: boolean | null;
  easy_access_data?: string | number;
  alternatives?: string[];
  sanctioned_by_cnil?: boolean;
  outside_eu_storage?: boolean;
}

export interface ServiceDetails {
  tosdrRating?: string;
  trackers?: number[];
  sanctionedByCnil?: boolean;
  outsideEU?: boolean;
  breaches?: number;
  riskScore?: number;
}

export interface AnalysisResult {
  score: number;
  riskLevel: string;
  totalTrackers: number;
  uniqueTrackers: Set<number>;
  breachCount: number;
  sanctionCount: number;
  outsideEUCount: number;
  worstServices: Array<{ slug: string; name: string; score: number; reasons: string[] }>;
  actions: Array<{
    service: string;
    slug: string;
    priority: "urgent" | "recommended" | "optional";
    action: string;
    reason: string;
    type: "delete_account" | "find_alternative" | "change_password" | "check_settings";
    payload?: any;
  }>;
}

export interface SaveData {
  selectedServices: string[];
  completedServices?: string[];
  skippedServices?: string[];
  notes?: { [key: string]: string };
  timestamp: string;
  alternativesAdopted?: { [key: string]: string }; // slug -> alternative slug
  alternativesSkipped?: string[]; // slugs where alternative finding was skipped
  passwordsChanged?: string[]; // slugs where password was changed
  dataExported?: string[]; // slugs where data was exported
}
