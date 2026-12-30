import { useState, useEffect, useCallback } from "react";
import type { Service } from "@/constants/protectData";
import { calculateBatchRisks, type RiskLevel } from "@/lib/riskCalculation";

interface BreachInfo {
  pwnCount: number;
  dataClasses: string[];
}

interface ManualServiceData {
  sanctioned_by_cnil?: boolean;
  outside_eu_storage?: boolean;
}

/**
 * Custom hook to load and cache risk data
 * Eco-conception: Single source of truth, optimized fetches
 */
export function useRiskData(services: Service[]) {
  const [quickRiskCache, setQuickRiskCache] = useState<Record<string, RiskLevel>>({});
  const [quickRiskScoreCache, setQuickRiskScoreCache] = useState<Record<string, number>>({});
  const [breachData, setBreachData] = useState<Record<string, BreachInfo[]>>({});
  const [manualData, setManualData] = useState<Record<string, ManualServiceData>>({});
  const [loading, setLoading] = useState(false);

  const loadRiskData = useCallback(async () => {
    if (services.length === 0) return;

    setLoading(true);
    let breaches: Record<string, BreachInfo[]> = {};
    // services.json already carries these two fields: no request per fiche.
    const manualCache: Record<string, ManualServiceData> = Object.fromEntries(
      services.map(({ slug, sanctioned_by_cnil, outside_eu_storage }) => [slug, { sanctioned_by_cnil, outside_eu_storage }])
    );

    try {
      // Load breach data (single fetch)
      const breachRes = await fetch("/data/compare/breach-mapping.json");
      if (breachRes.ok) {
        breaches = await breachRes.json();
        setBreachData(breaches);
      }
    } catch (error) {
      console.error("Failed to load breach data:", error);
    }

    setManualData(manualCache);

    // Calculate risks efficiently
    const { levels, scores } = calculateBatchRisks(services, breaches, manualCache);
    setQuickRiskCache(levels);
    setQuickRiskScoreCache(scores);
    setLoading(false);
  }, [services]);

  useEffect(() => {
    loadRiskData();
  }, [loadRiskData]);

  return {
    quickRiskCache,
    quickRiskScoreCache,
    breachData,
    manualData,
    loading,
    reload: loadRiskData,
  };
}

