import { render, screen } from "@testing-library/react";
import NotAnalysedApp from "@/components/NotAnalysedApp";

// `npm run dev` throws on an unknown /app/<id> with `output: export`, so the e2e suite
// cannot reach this page: the 404.html served in production is checked here instead.
describe("NotAnalysedApp", () => {
  it("tells an unknown package is not analysed yet", async () => {
    window.history.pushState({}, "", "/app/org.example.not_analysed2/");
    render(<NotAnalysedApp><p>Page introuvable</p></NotAnalysedApp>);

    expect(await screen.findByRole("heading", { name: "Cette appli n'est pas encore analysée" })).toBeInTheDocument();
    expect(screen.getByText("org.example.not_analysed2")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nouvelle fiche" })).toHaveAttribute("href", "/contribuer/nouvelle-fiche");
  });

  it("speaks English under /en/app/", async () => {
    window.history.pushState({}, "", "/en/app/org.example.not_analysed2/");
    render(<NotAnalysedApp><p>Page introuvable</p></NotAnalysedApp>);

    expect(await screen.findByRole("heading", { name: "This app has not been analysed yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New fiche" })).toHaveAttribute("href", "/contribute/new-form");
  });

  it("keeps the generic 404 elsewhere", () => {
    window.history.pushState({}, "", "/liste-applications/nope/");
    render(<NotAnalysedApp><p>Page introuvable</p></NotAnalysedApp>);

    expect(screen.getByText("Page introuvable")).toBeInTheDocument();
  });
});
