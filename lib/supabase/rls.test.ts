import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../../supabase/migrations");

async function database() {
  const db = new PGlite();
  await db.exec(`
    create schema if not exists auth;
    create or replace function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    create or replace function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
    $$;
  `);
  const files = readdirSync(root).filter((file) => file.endsWith(".sql") && !file.includes("storage")).sort();
  for (const file of files) await db.exec(readFileSync(path.join(root, file), "utf8"));
  return db;
}

describe("row level security", () => {
  it("keeps organisation 1 from reading or writing organisation 2", async () => {
    const db = await database();
    const userA = "00000000-0000-0000-0000-00000000000a";
    const userB = "00000000-0000-0000-0000-00000000000b";
    await db.exec(`
      insert into public.organisations (id, name, created_by) values
        ('10000000-0000-0000-0000-000000000001', 'One', '${userA}'),
        ('10000000-0000-0000-0000-000000000002', 'Two', '${userB}');
      insert into public.memberships (org_id, user_id, role) values
        ('10000000-0000-0000-0000-000000000001', '${userA}', 'clinician'),
        ('10000000-0000-0000-0000-000000000002', '${userB}', 'clinician');
      insert into public.patients (id, org_id, display_alias, sex, language) values
        ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Case A', 'F', 'en'),
        ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Case B', 'M', 'en');
      insert into public.cases (id, org_id, patient_id, external_id, stage) values
        ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'A-1', 'result_issued'),
        ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'B-1', 'result_issued');
      insert into public.audit_log (org_id, actor, action, entity, entity_id) values
        ('10000000-0000-0000-0000-000000000002', '${userB}', 'seed', 'cases', 'B-1');
    `);
    await db.exec(`set role authenticated`);
    await db.exec(`select set_config('request.jwt.claim.sub', '${userA}', false)`);
    const visible = await db.query<{ external_id: string }>(`select external_id from public.cases order by external_id`);
    expect(visible.rows.map((row) => row.external_id)).toEqual(["A-1"]);
    const otherPatients = await db.query(`select id from public.patients where org_id = '10000000-0000-0000-0000-000000000002'`);
    expect(otherPatients.rows).toHaveLength(0);
    await expect(db.query(`
      insert into public.cases (org_id, patient_id, external_id, stage)
      values ('10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'stolen', 'result_issued')
    `)).rejects.toThrow();
    const updated = await db.query(`
      update public.audit_log set action = 'tamper' where org_id = '10000000-0000-0000-0000-000000000002'
    `);
    expect(updated.affectedRows ?? 0).toBe(0);
    await db.exec(`reset role`);
    const audit = await db.query<{ action: string }>(`select action from public.audit_log`);
    expect(audit.rows.map((row) => row.action)).toEqual(["seed"]);
    await db.close();
  });
});
