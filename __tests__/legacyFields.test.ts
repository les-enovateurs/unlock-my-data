import { renameLegacyFields } from "@/lib/legacyFields";

describe("renameLegacyFields", () => {
  it("moves the old name to the new one", () => {
    expect(renameLegacyFields({ data_access_type: "Par e-mail" })).toEqual({
      data_access_type_fr: "Par e-mail",
    });
  });

  it("keeps the new value when both are set", () => {
    expect(
      renameLegacyFields({ data_access_type: "ancien", data_access_type_fr: "nouveau" }),
    ).toEqual({ data_access_type_fr: "nouveau" });
  });

  it("fills an empty new value from the old one", () => {
    expect(
      renameLegacyFields({ data_access_type: "ancien", data_access_type_fr: "" }),
    ).toEqual({ data_access_type_fr: "ancien" });
  });

  it("renames review threads attached to the old field", () => {
    const review = [{ field: "data_access_type", message: "?" }, { field: "name", message: "!" }];
    expect(renameLegacyFields({ review }).review).toEqual([
      { field: "data_access_type_fr", message: "?" },
      { field: "name", message: "!" },
    ]);
  });

  it("renames the old leak label inside each leak", () => {
    const leaks = [{ date: "2025-01-01", type: "IBAN" }, { date: "2025-02-02", type_fr: "nom" }];
    expect(renameLegacyFields({ leaks }).leaks).toEqual([
      { date: "2025-01-01", type_fr: "IBAN" },
      { date: "2025-02-02", type_fr: "nom" },
    ]);
  });

  it("turns a known group name into its slug and keeps an unknown one for review", () => {
    expect(renameLegacyFields({ belongs_to_group: true, group_name: "Meta" })).toEqual({ group: "meta" });
    expect(renameLegacyFields({ belongs_to_group: true, group_name: "Acme" })).toEqual({ group_name: "Acme" });
    expect(renameLegacyFields({ group: "google", group_name: "Acme" })).toEqual({ group: "google" });
    expect(renameLegacyFields({ belongs_to_group: false, group_name: "" })).toEqual({});
  });

  it("leaves a current fiche untouched", () => {
    const fiche = { name: "Umay", data_access_type_fr: "x" };
    expect(renameLegacyFields(fiche)).toEqual(fiche);
  });
});
