import type { CaseEvent, Priority, ScreeningCase, Stage } from "@/lib/types";

export interface StoredPatient {
  id: string;
  display_alias: string;
  age_band: string | null;
  sex: "F" | "M" | null;
  language: "ar" | "en" | null;
  coverage_tier: string | null;
  female_team: boolean;
}

export interface StoredCase {
  id: string;
  external_id: string;
  patient_id: string;
  pathway_id: string;
  stage: Stage;
  owner_name: string;
  owner_team: string;
  navigator: string | null;
  physician: string;
  handover_status: ScreeningCase["handoverStatus"];
  next_action: string;
  fit_ug_g: number | null;
  priority: Priority;
  female_team_requested: boolean;
  eligible_facility_ids: string[] | null;
  origin_facility_id: string | null;
  endoscopy_facility_id: string | null;
  result_on: string | null;
  procedure_attended: boolean;
  report_received: boolean;
  disposition_recorded: boolean;
  closed: boolean;
  closure_reason: string | null;
}

export interface StoredEvent {
  id: string;
  kind: CaseEvent["kind"];
  label: string;
  detail: string;
  actor: string;
  facility_id: string | null;
  at: string;
}

export function ageFromBand(band: string | null): number | null {
  if (!band) return null;
  const trimmed = band.trim();
  if (/^\d{1,3}$/.test(trimmed)) return Number(trimmed);
  const range = trimmed.match(/^(\d{1,3})\s*-\s*(\d{1,3})$/);
  if (!range) return null;
  return Number(range[1]);
}

export function toScreeningCase(patient: StoredPatient, item: StoredCase, events: StoredEvent[]): ScreeningCase {
  const age = ageFromBand(patient.age_band);
  return {
    id: item.external_id,
    name: patient.display_alias,
    initials: patient.display_alias.slice(0, 2).toUpperCase(),
    age: age ?? 0,
    sex: patient.sex ?? "F",
    emiratesId: "",
    language: patient.language ?? "en",
    originFacilityId: item.origin_facility_id ?? "",
    facilityId: item.origin_facility_id ?? "",
    endoscopyFacilityId: item.endoscopy_facility_id ?? undefined,
    stage: item.stage,
    ownerTeam: item.owner_team,
    ownerName: item.owner_name,
    navigator: item.navigator ?? undefined,
    physician: item.physician,
    handoverStatus: item.handover_status,
    nextAction: item.next_action,
    fitUgG: item.fit_ug_g ?? 0,
    priority: item.priority,
    femaleTeamRequested: item.female_team_requested,
    hardEligibleFacilityIds: item.eligible_facility_ids ?? [],
    resultOn: item.result_on ?? "",
    procedureAttended: item.procedure_attended,
    reportReceived: item.report_received,
    dispositionRecorded: item.disposition_recorded,
    closed: item.closed,
    closurePendingReason: item.closure_reason ?? undefined,
    eligibleSlotConstraint: false,
    spans: [],
    events: events.map((event) => ({
      id: event.id,
      on: event.at.slice(0, 10),
      label: event.label,
      detail: event.detail,
      actor: event.actor,
      facilityId: event.facility_id ?? undefined,
      kind: event.kind,
    })),
    outreach: [],
    sbar: { situation: "", background: "", assessment: "", recommendation: "" },
  };
}
