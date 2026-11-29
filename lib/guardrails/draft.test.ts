import { describe, expect, it } from "vitest";
import { templateDraft } from "@/lib/draft";
import { getCase } from "@/lib/cases";
import { checkDraft, hasDiagnosticLanguage } from "./draft";

const facts = { id: "FIT-1", fitUgG: 42, resultOn: "2024-05-01", name: "Case FIT-1" };

describe("draft guardrails", () => {
  it("rejects diagnostic language, extra measurements, the wrong language, and long text", () => {
    expect(hasDiagnosticLanguage("This is not a diagnosis.")).toBe(false);
    expect(checkDraft("The FIT was 42 µg/g on 2024-05-01.", facts, "en").ok).toBe(true);
    expect(checkDraft("The FIT was 99 µg/g.", facts, "en").ok).toBe(false);
    expect(checkDraft("This finds cancer.", facts, "en").ok).toBe(false);
    expect(checkDraft("هذه رسالة عربية للمراجعة فقط بدون أرقام جديدة.", facts, "en").ok).toBe(false);
    expect(checkDraft("a".repeat(1201), facts, "en").ok).toBe(false);
  });

  it("accepts the built-in English template for the demo case", () => {
    const item = getCase("FIT-26771");
    expect(item).toBeTruthy();
    const text = templateDraft(item!, "teachback", "en");
    const result = checkDraft(text, {
      id: item!.id,
      name: item!.name,
      fitUgG: item!.fitUgG,
      resultOn: item!.resultOn,
      navigator: item!.navigator,
      origin: "Al Bateen",
    }, "en");
    expect(result.ok).toBe(true);
  });
});
