import fs from "fs";
import path from "path";
import { toVerdictInput, trackersGood, VerdictInput } from "../verdict";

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

test("Amazon counts as a tech giant even without a parent group", () => {
    expect(models.amazon.bigTech).toBe(true);
});

test("a one- or two-tracker gap stays in the same colour bucket", () => {
    expect(trackersGood(4)).toBe(trackersGood(5));
    expect(trackersGood(2)).toBe(true);
    expect(trackersGood(7)).toBe(false);
});
