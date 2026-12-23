import { isFineInText } from "../manual-components/fineInText";

const fine = (date: string, fine_eur: number | null) => ({ date, fine_eur });

test.each([
    [fine("2026-01-08", 27000000), "Le 13 janvier 2026, une amende de 27 millions d’euros"],
    [fine("2024-09-12", 800000), "Sanctionné en 2024 à 800 000€ d'amende"],
    [fine("2023-05-10", 5200000), "2023 : astreinte de **5,2 millions d’euros**"],
    [fine("2025-09-01", 150000000), "SAN-2025-005 - 150.0M€"],
    [fine("2026-10-22", 1000000), "2026 : 7 millions d'euros (6 M€ + 1 M€)"],
    [fine("2022-11-10", 800000), "November 10, 2022: fine of 800,000 euros"],
])("recognises a fine the text already reports: %j", (f, text) => {
    expect(isFineInText(f, text)).toBe(true);
});

test.each([
    [fine("2021-12-28", 300000), "2026 : amende de 27 millions d'euros"],
    [fine("2021-12-28", 1000000), "2021 : amende de 21 millions d'euros"],
    [fine("2021-12-28", 300000), "2021 : amende de 1 300 000 euros en 2021"],
    [fine("2021-12-28", null), "2021 : rappel à l'ordre"],
    [fine("2021-12-28", 300000), undefined],
])("keeps the fine visible when unsure: %j", (f, text) => {
    expect(isFineInText(f, text)).toBe(false);
});
