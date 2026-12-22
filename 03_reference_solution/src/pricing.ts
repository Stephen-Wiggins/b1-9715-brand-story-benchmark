export type OptOneId = "linen" | "merino" | "hemp";
export type OptTwoId = "raw" | "botanical";

export interface PlanSpec {
  optOne: OptOneId;
  optTwo: OptTwoId;
  units: number;
}

export interface PlanResult {
  totalCostCny: number;
  projectedGrossCny: number;
  breakevenRatio: number;
}

const OPT1_COST: Record<OptOneId, number> = { linen: 300, merino: 450, hemp: 760 };
const OPT1_SALE: Record<OptOneId, number> = { linen: 1140, merino: 1580, hemp: 2260 };
const OPT2_COST: Record<OptTwoId, number> = { raw: 0, botanical: 540 };

export function calcEstimate(cfg: PlanSpec): PlanResult {
  const safeUnits = Math.max(1, Math.min(200, Math.round(cfg.units)));
  const unitCost = OPT1_COST[cfg.optOne] + OPT2_COST[cfg.optTwo];
  const totalCostCny = unitCost * safeUnits + 1600;
  const projectedGrossCny = OPT1_SALE[cfg.optOne] * safeUnits;
  const breakevenRatio = Number((projectedGrossCny / Math.max(1, totalCostCny)).toFixed(2));
  return { totalCostCny, projectedGrossCny, breakevenRatio };
}
