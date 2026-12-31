import { breachProvider, servicesByProvider, servicesHitThrough } from "@/components/company/providerLinks";

const providers = { yotpo: { name: "Yotpo" }, maileva: { name: "Maileva", service: "maileva" } };
const affected = servicesByProvider({
    ikea: { name: "Ikea", leaks: [{ provider: "yotpo" }, { provider: "yotpo" }] },
    nuxe: { name: "Nuxe", status: "published", leaks: [{ provider: "yotpo" }, {}] },
    hidden: { name: "Hidden", status: "draft", leaks: [{ provider: "yotpo" }] },
    sia: { name: "Sia", leaks: [{ provider: "maileva" }] },
    maileva: { name: "Maileva", leaks: [{}] },
});

test("lists each published service once per provider", () => {
    expect(affected.yotpo.map((s) => s.slug)).toEqual(["ikea", "nuxe"]);
});

test("a breach names its provider and the other services hit there", () => {
    expect(breachProvider("yotpo", "ikea", providers, affected)).toEqual({ name: "Yotpo", slug: undefined, others: [{ slug: "nuxe", name: "Nuxe" }] });
    expect(breachProvider("maileva", "sia", providers, affected)).toEqual({ name: "Maileva", slug: "maileva", others: [] });
    expect(breachProvider(undefined, "ikea", providers, affected)).toBeUndefined();
});

test("a provider's own fiche lists the services hit through it", () => {
    expect(servicesHitThrough("maileva", providers, affected)).toEqual([{ slug: "sia", name: "Sia" }]);
    expect(servicesHitThrough("ikea", providers, affected)).toEqual([]);
});
