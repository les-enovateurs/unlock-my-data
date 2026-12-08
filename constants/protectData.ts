import type { ServiceContact } from "@/lib/contacts";

// Unified localStorage key for both protect-my-data and delete-my-data features
export const PROTECT_DATA_SELECTION_KEY = "protect-data-selection";

// Legacy key for backward compatibility (used by delete-my-data)
export const RISK_SELECTION_KEY = "risk_analysis_selection";

export const SERVICE_CATEGORIES: Record<string, string[]> = {
  messaging: ["whatsapp", "telegram", "signal", "messenger", "discord", "skype", "slack", "mattermost", "rocketchat", "wechat"],
  social: ["facebook", "instagram", "tiktok", "snapchat", "x-twitter", "linkedin", "pinterest", "reddit", "mastodon", "bereal", "bluesky", "threads"],
  dating: ["tinder", "bumble", "badoo", "meetic", "happn", "fruitz", "okcupid", "grindr", "elite-singles", "disons-demain", "amours-bio"],
  streaming: ["netflix", "disneyplus", "amazon-prime-video", "youtube", "twitch", "spotify", "deezer", "appletv", "shazam"],
  media: ["tf1", "france-television", "bfm-tv"],
  cloud: ["google-drive", "dropbox", "onedrive", "icloud", "mega", "box", "proton-drive", "swisstransfert", "transfernow", "free-transfert", "smash", "wormhole", "blueflies"],
  email: ["gmail", "outlook", "yahoo", "protonmail", "tutanota"],
  gps: ["google-maps", "waze", "apple-maps", "citymapper", "osmand", "strava"],
  search: ["google", "bing", "duckduckgo", "qwant", "ecosia"],
  browser: ["chrome", "firefox", "edge", "safari", "brave", "opera"],
  shopping: ["amazon", "aliexpress", "ebay", "leboncoin", "vinted", "alibaba", "boulanger", "carrefour", "ikea", "rue-du-commerce", "shein", "temu", "zalando", "fnac", "mano-mano", "zara", "bershka", "hm-hennes-mauritz", "kiabi", "action", "aldi", "lidl", "auchan", "leclerc", "intermarche", "super-u", "app-store"],
  meeting: ["zoom", "teams", "google-meet", "microsoft-teams"],
  work: ["indeed", "canva", "trello", "jetbrains"],
  ai: ["chatgpt", "claude", "gemini", "mistral", "perplexity", "copilot", "clearview-ai"],
  travel: ["booking", "airbnb-inc", "opodo", "ryanair"],
  transport: ["uber", "bolt", "heetch", "blablacar", "ratp-smart-system", "chronopost", "mondial-relay", "la-poste"],
  health: ["doctolib", "caisse-nationale-dassurance-maladie", "mon-espace-sante", "carte-vitale", "maiia", "qare", "medadom", "point-vision", "biogroup", "cerballiance", "groupe-inovie-labosud", "cegedim", "flo-health-inc", "drip", "medtimer-rappel-de-pilules", "withings"],
  sport: ["basic-fit", "decathlon-coach", "trainme", "myfitnesspal", "stade-rochelais"],
  finance: ["revolut", "paypal", "lydia", "klarna", "boursorama", "macif", "generali", "direct-assurance"],
  telecom: ["orange", "bouygues-telecom", "free-mobile", "rglo-mobile"],
  public: ["service-public-fr", "impotsgouv", "franceconnect", "identite-numerique", "france-titres-ants", "france-travail", "parcoursup", "passsport", "masecurite-gouv", "commission-nationale-informatique-et-libertes"],
  victims: ["app-elles", "the-sorority", "umay", "wandersafe", "monsherif", "flag", "mmo-de-vie", "classes-sans-suite", "coabuse", "comment-on-s-aime", "weblame", "quivive-app", "la-plateforme-d-accompagnement-des-victimes-pnav"],
  kids: ["vtech-bear", "vtech-kidicom-chat", "vtech-kidiconnect", "lexibook-elo", "clementoni-airo", "curio", "miko", "loona", "kinder-usa", "famileo"],
  education: ["kahoot", "moodle", "pronote", "duolingo"],
  gaming: ["candy-crush", "playstation", "pokemon-go", "rockstar-games", "steam", "fortnite", "genshin-impact", "block-blast", "nintendo", "epic-games-store", "gogcom"],
  food: ["marmiton", "jowfr", "deliveroo", "mcdonalds"]
};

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
  url_delete?: string | null;
  contacts?: ServiceContact[];
  need_id_card?: boolean | null;
  easy_access_data?: string | number;
  alternatives?: string[];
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
