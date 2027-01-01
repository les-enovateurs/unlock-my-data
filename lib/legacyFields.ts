import { GROUPS } from "@/lib/groups";

// Fiche attributes renamed by #456. A form tab opened before the deploy, or a fiche
// still served from the edge cache, carries the old name: the schema rejects it, and a
// form reading only the new name would show it empty and drop it on save.
const RENAMED: Record<string, string> = {
  data_access_type: "data_access_type_fr",
  better_alternative_explication_en: "better_alternative_explanation_en",
  better_alternative_explication_fr: "better_alternative_explanation_fr",
  confidentiality_policy_url_en: "privacy_policy_url_en",
  confidentiality_policy_url_fr: "privacy_policy_url_fr",
};

// Comments on the old group fields now belong to `group` (#852).
const RENAMED_REVIEW_FIELDS: Record<string, string> = { ...RENAMED, belongs_to_group: "group", group_name: "group" };

const RENAMED_IN_ITEMS: Record<string, Record<string, string>> = {
  leaks: { type: "type_fr" },
};

type Fiche = Record<string, unknown>;

function renameKeys(record: Fiche, renamed: Record<string, string>): Fiche {
  const out: Fiche = { ...record };
  for (const [from, to] of Object.entries(renamed)) {
    if (!(from in out)) continue;
    out[to] = out[to] || out[from];
    delete out[from];
  }
  return out;
}

// An unknown name is kept on purpose: the schema check then asks a human for the right group.
function replaceGroupName(fiche: Fiche): void {
  delete fiche.belongs_to_group;
  delete fiche.enforcement_group_aliases;
  if (!("group_name" in fiche)) return;
  fiche.group ||= Object.keys(GROUPS).find((slug) => GROUPS[slug].name === fiche.group_name);
  if (fiche.group || !fiche.group_name) delete fiche.group_name;
  if (!fiche.group) delete fiche.group;
}

export function renameLegacyFields<T extends Fiche>(fiche: T): T {
  const out = renameKeys(fiche, RENAMED);
  replaceGroupName(out);
  for (const [list, renamed] of Object.entries(RENAMED_IN_ITEMS)) {
    const items = out[list];
    if (Array.isArray(items)) {
      out[list] = items.map((item) => (item && typeof item === "object" ? renameKeys(item, renamed) : item));
    }
  }
  if (Array.isArray(out.review)) {
    out.review = out.review.map((entry) =>
      entry && RENAMED_REVIEW_FIELDS[entry.field] ? { ...entry, field: RENAMED_REVIEW_FIELDS[entry.field] } : entry,
    );
  }
  return out as T;
}
