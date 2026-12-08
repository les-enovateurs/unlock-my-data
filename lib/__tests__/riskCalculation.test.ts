import { calculateBatchRisks } from "@/lib/riskCalculation";
import type { Service } from "@/constants/protectData";

const risky = (slug: string) => ({ slug, name: slug, country_code: "us" } as unknown as Service);
const breach = [{ pwnCount: 5_000_000, dataClasses: ["Passwords"] }];

test("public services nobody can leave are never rated by risk", () => {
  const { levels } = calculateBatchRisks(
    [risky("caisse-nationale-dassurance-maladie"), risky("some-app")],
    { "caisse-nationale-dassurance-maladie": breach, "some-app": breach },
    {},
  );
  expect(levels["caisse-nationale-dassurance-maladie"]).toBe("noChoice");
  expect(levels["some-app"]).toBe("high");
});
