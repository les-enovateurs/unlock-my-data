import { REVIEW_BOOLEAN_FIELDS, REVIEW_MARKDOWN_FIELDS, getReviewFieldDefinition } from "../fieldDefinitions";

describe("review field definitions", () => {
  test("maps markdown fields correctly", () => {
    expect(REVIEW_MARKDOWN_FIELDS.has("sanction_details_fr")).toBe(true);
    expect(getReviewFieldDefinition("sanction_details_fr").type).toBe("markdown");
  });

  test("maps boolean fields correctly", () => {
    expect(REVIEW_BOOLEAN_FIELDS.has("need_id_card")).toBe(true);
    expect(getReviewFieldDefinition("need_id_card").type).toBe("checkbox");
  });

  test("maps select fields correctly", () => {
    expect(getReviewFieldDefinition("group").type).toBe("select");
    expect(getReviewFieldDefinition("response_format_fr").type).toBe("select");
    expect(getReviewFieldDefinition("transfer_destination_countries").type).toBe("multiselect");
  });

  test("maps app field correctly", () => {
    expect(getReviewFieldDefinition("app").type).toBe("app");
  });
});
