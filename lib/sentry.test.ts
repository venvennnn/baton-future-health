import { describe, expect, it } from "vitest";
import { scrubEvent } from "./sentry";

describe("error scrubbing", () => {
  it("removes patient-shaped fields", () => {
    const scrubbed = scrubEvent({
      message: "failed",
      patient: { display_alias: "A", email: "a@example.com", phone: "050", stage: "booking" },
      nested: [{ passport: "X", fit: 20 }],
    }) as { message: string; patient: { display_alias: string; stage: string }; nested: { passport: string; fit: number }[] };
    expect(scrubbed.message).toBe("failed");
    expect(scrubbed.patient.display_alias).toBe("[scrubbed]");
    expect(scrubbed.patient.stage).toBe("booking");
    expect(scrubbed.nested[0]?.passport).toBe("[scrubbed]");
    expect(scrubbed.nested[0]?.fit).toBe(20);
  });
});
