import type { AnalysisResult } from "./api-types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export interface AnalyzeResponse extends AnalysisResult {
  project_id: number;
  snapshot_id: number;
  engine_source: "brim" | "mock";
}

export interface ProjectSummary {
  id: number;
  title: string;
  created_at: string;
  snapshot_count: number;
  latest_snapshot_id: number | null;
  has_approved_edit: boolean;
}

export interface ProjectDetail {
  id: number;
  title: string;
  created_at: string;
  snapshots: { id: number; original_text: string; verified_payload: AnalysisResult; engine_source: string }[];
  approved_edit: {
    base_snapshot_id: number | null;
    edited_brief: Record<string, unknown>;
    checklist_state: Record<string, boolean>;
  } | null;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  } catch {
    throw new Error("Cannot reach the BriefReady API. Start the backend and try again.");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    throw new Error(typeof detail === "string" ? detail : `API request failed (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

export const analyzeRequest = (text: string, projectId?: number) =>
  request<AnalyzeResponse>("/api/analyze", {
    method: "POST",
    body: JSON.stringify({ text, ...(projectId ? { project_id: projectId } : {}) }),
  });

export const listProjects = () => request<ProjectSummary[]>("/api/projects");
export const getProject = (id: number) => request<ProjectDetail>(`/api/projects/${id}`);
export const saveApprovedEdit = (id: number, baseSnapshotId: number, editedBrief: Record<string, unknown>) =>
  request(`/api/projects/${id}/approved-edit`, {
    method: "PUT",
    body: JSON.stringify({ base_snapshot_id: baseSnapshotId, edited_brief: editedBrief, checklist_state: {}, is_approved: true }),
  });
