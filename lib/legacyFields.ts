// Fiche attributes renamed by #456. A form tab opened before the deploy, or a fiche
// still served from the edge cache, carries the old name: the schema rejects it, and a
// form reading only the new name would show it empty and drop it on save.
const RENAMED: Record<string, string> = {
  data_access_type: "data_access_type_fr",
};

type Fiche = Record<string, unknown>;

export function renameLegacyFields<T extends Fiche>(fiche: T): T {
  const out: Fiche = { ...fiche };
  for (const [from, to] of Object.entries(RENAMED)) {
    if (!(from in out)) continue;
    out[to] = out[to] || out[from];
    delete out[from];
  }
  if (Array.isArray(out.review)) {
    out.review = out.review.map((entry) =>
      entry && RENAMED[entry.field] ? { ...entry, field: RENAMED[entry.field] } : entry,
    );
  }
  return out as T;
}
