import { CASES, getCase } from "@/lib/cases";
import { FACILITIES } from "@/lib/facilities";
import { defaultIllnesses } from "@/lib/illnesses";
import type { IllnessProgramme } from "@/lib/illnesses";
import type { Facility, ScreeningCase } from "@/lib/types";

/** Today's synthetic file. This source never reads or writes Supabase. */
export interface DemoSource {
  kind: "demo";
  listCases(): Promise<ScreeningCase[]>;
  getCase(id: string): Promise<ScreeningCase | null>;
  facilities(): Promise<Facility[]>;
  pathways(): Promise<IllnessProgramme[]>;
}

export const demoSource: DemoSource = {
  kind: "demo",
  async listCases() {
    return CASES;
  },
  async getCase(id) {
    return getCase(id) ?? null;
  },
  async facilities() {
    return FACILITIES;
  },
  async pathways() {
    return defaultIllnesses();
  },
};
