import { describe, expect, it } from "vitest";
import { csvTemplate, validateImport } from "./csv";

describe("csv import", () => {
  it("accepts the template header and rejects a bad stage", () => {
    const header = csvTemplate().trim();
    const good = `${header}\nCase 1,50-59,F,en,basic,no,colorectal,result_issued,20,2024-01-02,routine,al-bateen,`;
    const plan = validateImport(good);
    expect(plan.error).toBeUndefined();
    expect(plan.rows).toHaveLength(1);
    expect(plan.rows[0]?.stage).toBe("result_issued");
    const bad = `${header}\nCase 2,50-59,F,en,basic,no,colorectal,mystery,20,2024-01-02,routine,al-bateen,`;
    const rejected = validateImport(bad);
    expect(rejected.rows).toHaveLength(0);
    expect(rejected.rejected[0]?.reason).toContain("stage");
  });

  it("rejects files with identifier columns", () => {
    const plan = validateImport("alias,name,sex,stage\nA,Sara,F,result_issued\n");
    expect(plan.error).toContain("name");
    expect(plan.rows).toHaveLength(0);
    for (const column of ["Emirates ID", "phone", "email", "passport"]) {
      const blocked = validateImport(`alias,${column},sex,stage\nA,x,F,result_issued\n`);
      expect(blocked.error, column).toContain(column);
    }
  });
});
