import type { Priority, Stage } from "@/lib/types";

export const TEMPLATE_COLUMNS = [
  "alias",
  "age_band",
  "sex",
  "language",
  "coverage_tier",
  "female_team",
  "pathway",
  "stage",
  "fit_ug_g",
  "result_on",
  "priority",
  "origin_facility",
  "endoscopy_facility",
] as const;

export const STAGES: Stage[] = ["result_issued", "teach_back", "referral", "booking", "pathology", "closed"];
const PRIORITIES: Priority[] = ["routine", "urgent", "tier3"];

/** Headers that mean the file is identifiable. Compared after folding case, spaces, and punctuation. */
const IDENTIFIERS = new Set([
  "name",
  "patientname",
  "fullname",
  "firstname",
  "lastname",
  "givenname",
  "surname",
  "emiratesid",
  "eid",
  "nationalid",
  "phone",
  "mobile",
  "telephone",
  "tel",
  "email",
  "emailaddress",
  "passport",
  "passportnumber",
  "mrn",
  "address",
  "dob",
  "dateofbirth",
]);

export interface ImportRow {
  alias: string;
  ageBand: string;
  sex: "F" | "M";
  language: "ar" | "en";
  coverageTier: string;
  femaleTeam: boolean;
  pathway: string;
  stage: Stage;
  fitUgG: number | null;
  resultOn: string;
  priority: Priority;
  originFacility: string;
  endoscopyFacility: string;
}

export interface RejectedRow {
  row: number;
  reason: string;
}

export interface ImportPlan {
  rows: ImportRow[];
  rejected: RejectedRow[];
  error?: string;
}

export function csvTemplate(): string {
  return `${TEMPLATE_COLUMNS.join(",")}\n`;
}

export function foldHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let cell = "";
  let row: string[] = [];
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(cell.trim());
      cell = "";
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      if (row.some((item) => item.length > 0)) rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((item) => item.length > 0)) rows.push(row);
  }
  return rows;
}

function booleanCell(value: string): boolean | null {
  const folded = value.trim().toLowerCase();
  if (["true", "yes", "y", "1"].includes(folded)) return true;
  if (["false", "no", "n", "0", ""].includes(folded)) return false;
  return null;
}

export function validateImport(text: string, mapping?: Partial<Record<(typeof TEMPLATE_COLUMNS)[number], string>>): ImportPlan {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], rejected: [], error: "The file is empty." };
  const headers = table[0].map((header) => header.trim());
  const folded = headers.map(foldHeader);
  const blocked = headers.filter((_, index) => IDENTIFIERS.has(folded[index]));
  if (blocked.length > 0) {
    return {
      rows: [],
      rejected: [],
      error: `This file has identifier columns (${blocked.join(", ")}). Remove them. Do not upload names, Emirates ID, phone, email, or passport numbers.`,
    };
  }
  const indexOf = (column: (typeof TEMPLATE_COLUMNS)[number]) => {
    const header = mapping?.[column] ?? column;
    return folded.indexOf(foldHeader(header));
  };
  const required: (typeof TEMPLATE_COLUMNS)[number][] = ["alias", "sex", "stage"];
  const missing = required.filter((column) => indexOf(column) < 0);
  if (missing.length > 0) return { rows: [], rejected: [], error: `Missing required columns: ${missing.join(", ")}.` };

  const rows: ImportRow[] = [];
  const rejected: RejectedRow[] = [];
  for (let i = 1; i < table.length; i += 1) {
    const line = table[i];
    const cell = (column: (typeof TEMPLATE_COLUMNS)[number]) => {
      const index = indexOf(column);
      return index < 0 ? "" : (line[index] ?? "").trim();
    };
    const alias = cell("alias");
    const sex = cell("sex").toUpperCase();
    const stage = cell("stage") as Stage;
    const language = (cell("language") || "en").toLowerCase();
    const priority = (cell("priority") || "routine").toLowerCase() as Priority;
    const female = booleanCell(cell("female_team"));
    const fitRaw = cell("fit_ug_g");
    const fit = fitRaw === "" ? null : Number(fitRaw);
    const resultOn = cell("result_on");
    const reasons: string[] = [];
    if (!alias) reasons.push("alias is required");
    if (sex !== "F" && sex !== "M") reasons.push("sex must be F or M");
    if (!STAGES.includes(stage)) reasons.push(`stage must be one of ${STAGES.join(", ")}`);
    if (language !== "ar" && language !== "en") reasons.push("language must be ar or en");
    if (!PRIORITIES.includes(priority)) reasons.push("priority must be routine, urgent, or tier3");
    if (female === null) reasons.push("female_team must be yes or no");
    if (fit !== null && !Number.isFinite(fit)) reasons.push("fit_ug_g must be a number");
    if (resultOn && !/^\d{4}-\d{2}-\d{2}$/.test(resultOn)) reasons.push("result_on must be YYYY-MM-DD");
    if (reasons.length > 0) {
      rejected.push({ row: i + 1, reason: reasons.join("; ") });
      continue;
    }
    rows.push({
      alias,
      ageBand: cell("age_band"),
      sex: sex as "F" | "M",
      language: language as "ar" | "en",
      coverageTier: cell("coverage_tier"),
      femaleTeam: Boolean(female),
      pathway: cell("pathway") || "colorectal",
      stage,
      fitUgG: fit,
      resultOn,
      priority,
      originFacility: cell("origin_facility"),
      endoscopyFacility: cell("endoscopy_facility"),
    });
  }
  return { rows, rejected };
}
