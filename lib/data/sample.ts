import { CASES } from "@/lib/cases";
import { FACILITIES } from "@/lib/facilities";
import { defaultIllnesses } from "@/lib/illnesses";

/** A copy of the synthetic demo cohort. Aliases are the case id, not a name column. */
export function sampleCohort() {
  return {
    facilities: FACILITIES.map((facility) => ({
      facility_key: facility.id,
      name: facility.name,
      daily_slots: facility.dailySlots,
      queue: null as number | null,
      open_booking_age_days: null as number | null,
      female_endoscopist: facility.femaleTeam,
      kind: facility.kind,
    })),
    pathways: defaultIllnesses().map((illness) => ({
      pathway_key: illness.id,
      name: illness.name,
      test: illness.test,
      rules_json: illness.requirements,
    })),
    cases: CASES.map((item) => ({
      external_id: item.id,
      alias: item.id,
      age_band: String(item.age),
      sex: item.sex,
      language: item.language,
      coverage_tier: "",
      female_team: item.femaleTeamRequested,
      pathway: "colorectal",
      stage: item.stage,
      fit_ug_g: item.fitUgG,
      result_on: item.resultOn,
      priority: item.priority,
      origin_facility: item.originFacilityId,
      endoscopy_facility: item.endoscopyFacilityId ?? "",
      handover_status: item.handoverStatus,
      next_action: item.nextAction,
      eligible_facility_ids: item.hardEligibleFacilityIds,
      procedure_attended: item.procedureAttended,
      report_received: item.reportReceived,
      disposition_recorded: item.dispositionRecorded,
      closed: item.closed,
      physician: item.physician,
      owner_team: item.ownerTeam,
      owner_name: item.ownerName,
      navigator: item.navigator ?? null,
      events: item.events.map((event) => ({
        kind: event.kind,
        label: event.label,
        detail: event.detail,
        actor: event.actor,
        facility_id: event.facilityId ?? null,
        at: `${event.on}T00:00:00.000Z`,
      })),
    })),
  };
}
