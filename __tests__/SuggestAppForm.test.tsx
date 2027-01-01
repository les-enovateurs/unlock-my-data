import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SuggestAppForm from "@/components/SuggestAppForm";

const missions = [{ id: "messaging", label: "Messagerie" }];

async function fillAndSend(ok: boolean) {
    const send = jest.fn().mockResolvedValue({ ok, status: ok ? 200 : 502, json: async () => (ok ? { url: "https://pr/1" } : { error: "x" }) });
    global.fetch = send;
    render(<SuggestAppForm lang="fr" missions={missions} />);
    await userEvent.type(screen.getByLabelText(/Nom de l'application/), " WeDo ");
    await userEvent.selectOptions(screen.getByLabelText(/Catégorie/), "messaging");
    await userEvent.type(screen.getByLabelText(/Votre organisation/), "Les Chouettes effraient");
    fireEvent.submit(screen.getByRole("button", { name: /Envoyer/ }).closest("form")!);
    return send;
}

it("sends one suggestion file without the empty fields", async () => {
    const send = await fillAndSend(true);
    expect(await screen.findByRole("link", { name: /Suivre la demande/ })).toHaveAttribute("href", "https://pr/1");
    const body = JSON.parse(send.mock.calls[0][1].body);
    expect(body.kind).toBe("suggestion");
    expect(body.files[0].path).toMatch(/^public\/data\/suggestions\/wedo-\d{13}\.json$/);
    expect(JSON.parse(atob(body.files[0].content))).toEqual({ name: "WeDo", mission: "messaging", requested_by: "Les Chouettes effraient" });
});

it("keeps what was typed when the sending fails", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    await fillAndSend(false);
    expect(await screen.findByRole("alert")).toHaveTextContent("L'envoi n'a pas fonctionné");
    expect(screen.getByLabelText(/Votre organisation/)).toHaveValue("Les Chouettes effraient");
});
