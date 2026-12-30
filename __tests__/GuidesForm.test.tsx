import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import GuidesForm from "@/components/GuidesForm";
import { createGuidePR } from "@/tools/github";

jest.mock("@/tools/github", () => ({ createGuidePR: jest.fn(async () => "https://pr/1") }));
jest.mock("next/navigation", () => {
  const params = new URLSearchParams("origin=gmail&type=clean");
  return { useSearchParams: () => params };
});
jest.mock("next/image", () => () => null);
jest.mock("next/dynamic", () => () =>
  function Editor({ value, onChange }: { value: string; onChange: (v: string, initial: boolean) => void }) {
    return <textarea value={value} onChange={(e) => onChange(e.target.value, false)} />;
  });

beforeEach(() => {
  (createGuidePR as jest.Mock).mockClear();
  global.fetch = jest.fn(async (url: any) =>
    String(url).endsWith(".md")
      ? { ok: true, text: async () => (String(url).includes(".fr.") ? "Guide FR" : "Guide EN") }
      : { ok: true, json: async () => ({}) }) as any;
});

test("only the edited language opens a pull request", async () => {
  render(<GuidesForm lang="fr" />);
  const french = await screen.findByDisplayValue("Guide FR");
  fireEvent.change(screen.getByPlaceholderText(/nom|pseudo/i), { target: { value: "Alice" } });
  const submit = screen.getByRole("button", { name: "Soumettre ma contribution" });
  expect(submit).toBeDisabled(); // nothing edited yet

  fireEvent.change(french, { target: { value: "Guide FR corrigé" } });
  fireEvent.click(submit);
  fireEvent.click(screen.getByRole("button", { name: "Confirmer l'envoi" }));

  await waitFor(() => expect(createGuidePR).toHaveBeenCalledTimes(1));
  expect((createGuidePR as jest.Mock).mock.calls[0].slice(3, 5)).toEqual(["fr", "Guide FR corrigé"]);
});
