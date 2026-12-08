import fs from "fs";
import path from "path";
import { toVerdictInput, verdictOf, VerdictInput } from "../verdict";

const DATA = path.join(__dirname, "../../../public/data");
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(DATA, p), "utf8"));
const readIfAny = (p: string) => (fs.existsSync(path.join(DATA, p)) ? read(p) : {});

const services: { slug: string; name: string; country_code?: string; last_update_breach?: string | null; alternatives?: string[] }[] = read("services.json");
const enforcement = read("enforcement/index-by-slug.json");

const models: Record<string, VerdictInput> = {};
for (const s of services) {
    const manual = readIfAny(`manual/${s.slug}.json`);
    models[s.slug] = toVerdictInput({
        name: s.name,
        countryCode: s.country_code,
        lastBreach: s.last_update_breach,
        groupName: manual.group_name,
        outsideEuStorage: manual.outside_eu_storage,
        sanctionedByCnil: manual.sanctioned_by_cnil,
        trackers: readIfAny(`compare/${s.slug}.json`).trackers,
        euFines: enforcement[s.slug],
    });
}

const verdict = (a: string, b: string) => {
    const w = verdictOf(models[a], models[b]).winner;
    return w === "a" ? a : w === "b" ? b : null;
};

test("Amazon counts as a tech giant even without a parent group", () => {
    expect(models.amazon.bigTech).toBe(true);
});

test("Fnac vs Amazon never sends people from Fnac to Amazon", () => {
    expect(verdict("fnac", "amazon")).not.toBe("amazon");
    expect(verdict("amazon", "fnac")).not.toBe("amazon");
});

test("a one-tracker gap does not decide a verdict", () => {
    const base = { euStorage: false, euFromCountry: false, bigTech: false, breach: false, breachKinds: [] };
    expect(verdictOf({ ...base, trackers: 4 }, { ...base, trackers: 5 }).winner).toBeNull();
});

test("across every pair of the catalogue, no giant beats an independent service", () => {
    const wrong: string[] = [];
    const slugs = Object.keys(models);
    for (let i = 0; i < slugs.length; i++) {
        for (let j = i + 1; j < slugs.length; j++) {
            const w = verdict(slugs[i], slugs[j]);
            const l = w === slugs[i] ? slugs[j] : slugs[i];
            if (w && models[w].bigTech && !models[l].bigTech) wrong.push(`${w} > ${l}`);
        }
    }
    expect(wrong).toEqual([]);
});

test("the verdict does not depend on which side a service is picked", () => {
    const slugs = Object.keys(models);
    const flipped: string[] = [];
    for (const a of slugs) for (const b of slugs) {
        if (a < b && verdict(a, b) !== verdict(b, a)) flipped.push(`${a}/${b}`);
    }
    expect(flipped).toEqual([]);
});

test("no verdict when one side has no tracker measure", () => {
    expect(verdict("clearview-ai", "amazon")).toBeNull();
});
