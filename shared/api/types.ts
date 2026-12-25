export interface ApiErrorBody {
  error: { code: string; message: string; details?: string[] };
}

export interface HealthResponse {
  llmConfigured: boolean;
  counts: { players: number; dialogs: number; messages: number };
}
