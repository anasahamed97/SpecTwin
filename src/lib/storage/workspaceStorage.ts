import { z } from "zod";
import { AnalysisResultSchema } from "@/lib/schemas/analysis";

export const WORKSPACE_STORAGE_KEY = "spectwin.workspace.v1";

export const PersistedWorkspaceSchema = z.object({
  projectName: z.string(),
  originalRequest: z.string(),
  analysis: AnalysisResultSchema.nullable(),
  isDemoMode: z.boolean().default(false),
  savedAt: z.string(),
});

export type PersistedWorkspace = z.infer<typeof PersistedWorkspaceSchema>;

export function loadWorkspaceFromStorage(): PersistedWorkspace | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;

    const parsedJson = JSON.parse(raw) as unknown;
    const validated = PersistedWorkspaceSchema.safeParse(parsedJson);
    if (!validated.success) {
      return null;
    }

    if (
      !validated.data.projectName.trim() &&
      !validated.data.originalRequest.trim() &&
      !validated.data.analysis
    ) {
      return null;
    }

    return validated.data;
  } catch {
    return null;
  }
}

export function saveWorkspaceToStorage(workspace: PersistedWorkspace): boolean {
  if (typeof window === "undefined") return false;

  try {
    window.localStorage.setItem(
      WORKSPACE_STORAGE_KEY,
      JSON.stringify(workspace)
    );
    return true;
  } catch {
    return false;
  }
}

export function clearWorkspaceFromStorage(): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
  } catch {
    // Ignore storage errors in private mode
  }
}
