import type { DraftLanguage } from "@/lib/draft";

export const DRAFT_MAX_CHARS = 1200;

const DIAGNOSTIC = /\b(cancer|carcinoma|malignant|malignancy|tumou?r|polyp|adenoma|you have been diagnosed|diagnosis of)\b/i;

export interface GuardrailResult {
  ok: boolean;
  reasons: string[];
}

function factText(facts: Record<string, unknown>): string {
  return JSON.stringify(facts).toLowerCase();
}

/** Measurements and long numbers in the draft must already be in the case facts. */
export function unsupportedFacts(text: string, facts: Record<string, unknown>): string[] {
  const haystack = factText(facts);
  const found = new Set<string>();
  const patterns = [/\b\d+(?:\.\d+)?\s*(?:µg\/g|ug\/g|mm|cm)\b/gi, /\b\d{4}-\d{2}-\d{2}\b/g, /\bFIT-\d+\b/g];
  for (const pattern of patterns) {
    for (const match of text.match(pattern) ?? []) {
      const token = match.toLowerCase().replace(/\s+/g, "");
      const loose = match.toLowerCase();
      if (!haystack.includes(loose) && !haystack.includes(token) && !haystack.includes(match.toLowerCase().replace("µg/g", "").trim())) {
        const numeric = match.replace(/[^\d.]/g, "");
        if (numeric && haystack.includes(numeric)) continue;
        found.add(match);
      }
    }
  }
  return [...found];
}

export function hasDiagnosticLanguage(text: string): boolean {
  const stripped = text.replace(/not a diagnosis/gi, "").replace(/لا يشخص/g, "");
  return DIAGNOSTIC.test(stripped);
}

export function languageMismatch(text: string, language: DraftLanguage): boolean {
  const arabic = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  if (language === "ar") return arabic < 12 || latin > arabic;
  return arabic > latin && arabic > 12;
}

export function checkDraft(text: string, facts: Record<string, unknown>, language: DraftLanguage): GuardrailResult {
  const reasons: string[] = [];
  if (text.length > DRAFT_MAX_CHARS) reasons.push(`Over ${DRAFT_MAX_CHARS} characters.`);
  if (hasDiagnosticLanguage(text)) reasons.push("Diagnostic language.");
  if (languageMismatch(text, language)) reasons.push(`Not in ${language}.`);
  const extra = unsupportedFacts(text, facts);
  if (extra.length > 0) reasons.push(`Facts not in the record: ${extra.join(", ")}.`);
  return { ok: reasons.length === 0, reasons };
}
