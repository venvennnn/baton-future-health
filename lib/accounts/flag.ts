/** Account features are off unless this is the exact string "true". */
export function accountsEnabled(value = process.env.NEXT_PUBLIC_ENABLE_ACCOUNTS): boolean {
  return value === "true";
}

export const WORKSPACE_BANNER =
  "Synthetic or de-identified data only. Do not upload identifiable patient information.";

/** TODO(team): a real pilot needs onshore hosting that meets ADHICS. Do not connect this project to identifiable patient data. */
export const ADHICS_TODO =
  "TODO(team): confirm onshore hosting (ADHICS) before any real pilot. This deployment is for synthetic or de-identified data only.";
