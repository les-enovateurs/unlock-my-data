import { FR_TO_EN_MAPPING } from "@/components/Header";
import { detectLangFromPath } from "@/context/LanguageContext";

// An English route missing from LanguageContext is read as French, and the language button stops working there.
test.each(Object.entries(FR_TO_EN_MAPPING))("%s is French and %s is English", (fr, en) => {
    expect(detectLangFromPath(`${fr}/`)).toBe("fr");
    expect(detectLangFromPath(`${en}/`)).toBe("en");
});
