import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ServiceForm from "@/components/ServiceForm";

jest.mock("next/navigation", () => {
  const params = new URLSearchParams();
  return { useSearchParams: () => params };
});
jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>
}));
jest.mock("next/image", () => ({ __esModule: true, default: () => null }));
jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: string }) => <div>{children}</div>
}));

const createGitHubPR = jest.fn(async () => "https://github.com/example/pr");
jest.mock("@/tools/github", () => ({
  createGitHubPR: (...args: unknown[]) => createGitHubPR(...(args as [])),
  generateSlug: (name: string) => name.toLowerCase()
}));

const card = {
  name: "Zalando", slug: "zalando", status: "published", country_code: "de", logo: "/img/logos/zalando.webp",
  easy_access_data: 4, details_required_documents_fr: "Aucun",
};

// The service picked in the list is not in the URL: the fiche used to point to "service.jpg".
test("the fiche points to the logo file that is actually sent", async () => {
  global.fetch = jest.fn(async (url: any) => ({
    ok: true, json: async () => (String(url).includes("/data/manual/zalando") ? card : [card]),
  })) as any;
  render(<ServiceForm lang="en" mode="update" />);

  const search = await screen.findByRole("combobox");
  fireEvent.change(search, { target: { value: "Zalando" } });
  await screen.findByRole("option");
  fireEvent.keyDown(search, { key: "Enter", keyCode: 13 });

  const author = await waitFor(() => {
    const el = document.querySelector('input[name="author"]') as HTMLInputElement;
    expect(el).toBeTruthy();
    return el;
  });
  fireEvent.change(author, { target: { name: "author", value: "Marco" } });
  const picker = document.querySelector('input[type="file"][accept="image/*"]') as HTMLInputElement;
  fireEvent.change(picker, { target: { files: [new File(["x"], "photo.jpg", { type: "image/jpeg" })] } });
  fireEvent.submit(document.querySelector("form") as HTMLFormElement);
  fireEvent.click(await screen.findByText(/confirm/i, { selector: "button" }));

  await waitFor(() => expect(createGitHubPR).toHaveBeenCalled());
  const call = createGitHubPR.mock.calls[0] as any[];
  expect(call[8][0].path).toBe("public/img/logos/zalando.jpg");
  expect(call[2].logo).toBe("/img/logos/zalando.jpg");
});
