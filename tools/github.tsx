import {FormData} from "../types/form"
import { omitEmpty } from "@/lib/omitEmpty";
import { renameLegacyFields } from "@/lib/legacyFields";

/** Served by workers/contributions, which holds the GitHub token. Never read a
 *  token here: this file is shipped to the browser. */
const ENDPOINT = "/api/contributions";

type ContributionType = 'create' | 'update' | 'leak' | 'vulnerability';

// A report earns its own points, whether or not it also created the fiche.
const REPORT_TYPES: Record<string, ContributionType> = {
    'leak-report': 'leak',
    'vulnerability-report': 'vulnerability',
};

/** Submissions of the review page, announced to the team on Mattermost. */
const ANNOUNCED_TYPES = ['Approval', 'Request changes', 'Review update'];

/** One file of a pull request, `content` in base64. */
interface EncodedFile { path: string; content: string }

interface Contribution {
    kind: 'fiche' | 'guide' | 'review' | 'policy-text' | 'suggestion';
    slug: string;
    files: EncodedFile[];
    title: string;
    message: string;
    body: string;
    create?: boolean;
    history?: { author: string; type: ContributionType };
    announce?: boolean;
}

export const generateSlug = (name: string) =>
    name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') // é → e, not dropped
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

const toBase64 = (text: string) => btoa(unescape(encodeURIComponent(text)));

/** Returns the URL of the pull request. */
async function submitContribution(contribution: Contribution): Promise<string> {
    const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contribution),
    });
    // A static host answers HTML when the worker is not deployed.
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.url) {
        throw new Error(result?.error || `Envoi impossible (erreur ${response.status})`);
    }
    return result.url;
}

export const createGuidePR = async (
    author: string,
    originSlug: string,
    type: 'migration' | 'volume' | 'clean',
    lang: string,
    content: string,
    title: string,
    message: string,
    targetSlug?: string,
    customPath?: string
) => {
    const defaultPath = type === 'migration' && targetSlug
        ? `data/migrations/${originSlug}/${targetSlug}.${lang}.md`
        : `data/cleanup/${originSlug}/${type}.${lang}.md`;
    const path = (customPath || defaultPath).replace(/^\/?(public\/)?/, 'public/');

    return submitContribution({
        kind: 'guide',
        slug: originSlug,
        files: [{ path, content: toBase64(content) }],
        title,
        message,
        body: `${type} guide contributed by ${author}.\n\nService: ${originSlug}${targetSlug ? `\nTarget: ${targetSlug}` : ''}\nLanguage: ${lang}`,
    });
};

export const createGitHubPR = async (
    formData: FormData,
    filename: string,
    fiche: object,
    title: string,
    message: string,
    type: string,
    isUpdate: boolean = false,
    slug?: string,
    additionalFiles: Array<{ path: string, content: string, isBinary?: boolean }> = []
) => {
    const serviceSlug = slug || filename.replace('.json', '');
    const cleanFiche = omitEmpty(renameLegacyFields(fiche as Record<string, unknown>));

    return submitContribution({
        kind: 'fiche',
        slug: serviceSlug,
        files: [
            ...additionalFiles.map(({ path, content, isBinary }) => ({ path, content: isBinary ? content : toBase64(content) })),
            { path: `public/data/manual/${filename}`, content: toBase64(JSON.stringify(cleanFiche, null, 2)) },
        ],
        title,
        message,
        body: `${type}: ${formData.name}.`,
        create: !isUpdate,
        history: {
            author: formData.author?.trim() || 'Unknown',
            type: REPORT_TYPES[type] ?? (isUpdate ? 'update' : 'create'),
        },
        announce: ANNOUNCED_TYPES.includes(type),
    });
};

export const createReviewPR = async (
    sidecar: Record<string, any>,
    slug: string,
    reviewerName: string,
    prTitle: string,
    prMessage: string
): Promise<string> => {
    return submitContribution({
        kind: 'review',
        slug,
        files: [{ path: `public/data/policy-analysis/reviews/${slug}.json`, content: toBase64(JSON.stringify(sidecar, null, 2) + "\n") }],
        title: prTitle,
        message: prMessage,
        body: `${prMessage}\n\nReviewer: ${reviewerName || "Anonymous"}`,
    });
};

/**
 * A policy a volunteer pasted, because no URL could reach it.
 *
 * Ships the text and its provenance sidecar together: the sidecar is what tells
 * a reader this was typed by a human rather than fetched, and shipping the text
 * without it would silently pass hand-supplied content off as scraped.
 */
export const createPolicyTextPR = async (
    slug: string,
    text: string,
    authorName: string,
    serviceName?: string,
): Promise<string> => {
    const meta = { pasted: true, by: authorName || "inconnu", at: new Date().toISOString() };
    const message = `Policy text supplied by hand — ${serviceName || slug}. The next pipeline run will analyse this text.`;
    return submitContribution({
        kind: 'policy-text',
        slug,
        files: [
            // Raw, no trailing newline: the pipeline hashes these exact bytes.
            { path: `public/data/policy-analysis/text/${slug}.md`, content: toBase64(text) },
            { path: `public/data/policy-analysis/text/${slug}.meta.json`, content: toBase64(JSON.stringify(meta, null, 2) + "\n") },
        ],
        title: `📄 Pasted policy: ${serviceName || slug}`,
        message,
        body: `${message}\n\nReviewer: ${authorName || "Anonymous"}`,
    });
};

export interface AppSuggestion {
    name: string;
    url?: string;
    mission: string;
    requested_by: string;
    reason?: string;
}

/** One file per suggestion: two edits of missions.json on the same day would conflict. */
export const createSuggestionPR = async (suggestion: AppSuggestion): Promise<string> => {
    const slug = generateSlug(suggestion.name).slice(0, 80);
    const message = `${suggestion.requested_by} asks for ${suggestion.name} (mission: ${suggestion.mission}).`;
    return submitContribution({
        kind: 'suggestion',
        slug,
        files: [{
            path: `public/data/suggestions/${slug}-${Date.now()}.json`,
            content: toBase64(JSON.stringify(suggestion, null, 2) + "\n"),
        }],
        title: `Suggest app: ${suggestion.name}`,
        message,
        body: [message, suggestion.url, suggestion.reason].filter(Boolean).join("\n\n"),
    });
};
