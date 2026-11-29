import { describe, expect, it } from "vitest";
import { getCase } from "./cases";
import { demoSource } from "./data/demo-source";
import { accountsEnabled } from "./accounts/flag";
import { estimateImpact } from "./sim/calibration";
import { buildCohort } from "./sim/model";

describe("demo snapshot", () => {
  it("keeps the synthetic case and the calibrated same-team figures", async () => {
    expect(accountsEnabled(undefined)).toBe(false);
    const item = await demoSource.getCase("FIT-26771");
    expect(item?.id).toBe("FIT-26771");
    expect(getCase("FIT-26771")?.id).toBe(item?.id);
    const primary = estimateImpact(buildCohort(26771, 2500, true), 8, 26771);
    const next = estimateImpact(buildCohort(26772, 2500, false), 8, 26772);
    expect(primary.calibration.every((row) => row.pass)).toBe(true);
    expect((primary.sameTeam.central.completion * 100).toFixed(1)).toBe("38.6");
    expect((next.sameTeam.central.completion * 100).toFixed(1)).toBe("38.7");
    expect(primary.calibration.map((row) => (row.model * 100).toFixed(1))).toEqual(["30.5", "13.4", "36.3", "9.3", "11.3", "16.1", "13.7"]);
  });
});
