import type { ReactNode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import ReviewFormsPage from "@/components/ReviewFormsPage";
import ServiceForm from "@/components/ServiceForm";

jest.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("slug=sans-logo") }));
jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));
jest.mock("next/image", () => ({ __esModule: true, default: () => null }));
jest.mock("react-markdown", () => ({ __esModule: true, default: () => null }));

const serve = (incomplete: unknown[]) => {
  global.fetch = jest.fn(async (url: string) => ({
    ok: true,
    json: async () => url.includes("incomplete") ? incomplete : url.includes("/data/manual/") ? { name: "Sans Logo", leaks: [] } : [],
  })) as unknown as typeof fetch;
};

test.each([
  ["fr", "Fiches à compléter (1)", "/contribuer/modifier-fiche?slug=sans-logo"],
  ["en", "Forms to complete (1)", "/contribute/update-form?slug=sans-logo"],
] as const)("the review page lists the forms to complete (%s)", async (lang, title, href) => {
  serve([{ slug: "sans-logo", name: "Sans Logo" }]);
  render(<ReviewFormsPage lang={lang} contributePath="/" />);
  expect(await screen.findByRole("heading", { name: title })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Sans Logo" }).getAttribute("href")).toBe(href);
});

test("nothing is shown when every form is complete", async () => {
  serve([]);
  render(<ReviewFormsPage lang="fr" contributePath="/" />);
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith("/data/incomplete.json"));
  expect(screen.queryByText(/Fiches à compléter/)).toBeNull();
});

test("the edit form opens a form without a logo", async () => {
  serve([{ slug: "sans-logo", name: "Sans Logo" }]);
  render(<ServiceForm lang="fr" mode="update" />);
  expect(await screen.findByDisplayValue("Sans Logo")).toBeTruthy();
});
