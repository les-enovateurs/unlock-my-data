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

  it("leaves a current fiche untouched", () => {
    const fiche = { name: "Umay", data_access_type_fr: "x" };
    expect(renameLegacyFields(fiche)).toEqual(fiche);
  });
});
