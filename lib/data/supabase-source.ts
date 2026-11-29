import { createServerSupabase } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toScreeningCase, type StoredCase, type StoredEvent, type StoredPatient } from "./map-case";
import type { ScreeningCase } from "@/lib/types";

export async function listWorkspaceRecordsWith(supabase: SupabaseClient, orgId: string): Promise<ScreeningCase[]> {
  const { data: cases, error } = await supabase.from("cases").select("*").eq("org_id", orgId).is("deleted_at", null);
  if (error || !cases) return [];
  const caseRows = cases as StoredCase[];
  const patientIds = [...new Set(caseRows.map((item) => item.patient_id))];
  const caseIds = caseRows.map((item) => (item as StoredCase & { id: string }).id);
  const [{ data: patients }, { data: events }] = await Promise.all([
    patientIds.length ? supabase.from("patients").select("*").in("id", patientIds).is("deleted_at", null) : Promise.resolve({ data: [] }),
    caseIds.length ? supabase.from("case_events").select("*").in("case_id", caseIds) : Promise.resolve({ data: [] }),
  ]);
  const patientById = new Map(((patients ?? []) as (StoredPatient & { id: string })[]).map((item) => [item.id, item]));
  const eventsByCase = new Map<string, StoredEvent[]>();
  for (const event of (events ?? []) as (StoredEvent & { case_id: string })[]) {
    const list = eventsByCase.get(event.case_id) ?? [];
    list.push(event);
    eventsByCase.set(event.case_id, list);
  }
  return caseRows.flatMap((item) => {
    const patient = patientById.get(item.patient_id);
    if (!patient) return [];
    const id = (item as StoredCase & { id: string }).id;
    return [toScreeningCase(patient, item, eventsByCase.get(id) ?? [])];
  });
}

export async function listWorkspaceRecords(orgId: string): Promise<ScreeningCase[]> {
  const supabase = await createServerSupabase();
  if (!supabase) return [];
  return listWorkspaceRecordsWith(supabase, orgId);
}

export async function workspaceCaseByExternalId(orgId: string, externalId: string): Promise<{ id: string; record: ScreeningCase } | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data } = await supabase.from("cases").select("*").eq("org_id", orgId).eq("external_id", externalId).is("deleted_at", null).maybeSingle();
  if (!data) return null;
  const item = data as StoredCase & { id: string };
  const { data: patient } = await supabase.from("patients").select("*").eq("id", item.patient_id).maybeSingle();
  if (!patient) return null;
  const { data: events } = await supabase.from("case_events").select("*").eq("case_id", item.id);
  return {
    id: item.id,
    record: toScreeningCase(patient as StoredPatient, item, (events ?? []) as StoredEvent[]),
  };
}
