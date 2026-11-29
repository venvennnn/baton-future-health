const SENSITIVE = /name|email|phone|emirates|passport|alias|address|body|sbar|mrn|dob|token|password|secret|key/i;

/** Drop patient-shaped fields before an error is sent anywhere. */
export function scrubEvent(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrubEvent);
  if (!value || typeof value !== "object") return value;
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    output[key] = SENSITIVE.test(key) ? "[scrubbed]" : scrubEvent(item);
  }
  return output;
}

export async function captureError(error: unknown, context?: Record<string, unknown>): Promise<void> {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return;
  const payload = scrubEvent({
    message: error instanceof Error ? error.message : "error",
    context: context ?? {},
  });
  try {
    await fetch(dsn, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    /* reporting must not break the request */
  }
}
