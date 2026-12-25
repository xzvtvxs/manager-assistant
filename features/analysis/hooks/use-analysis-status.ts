import { useQuery } from "@tanstack/react-query";
import { fetchProgress } from "../api";

const POLL_MS = 2_000;

export function useAnalysisStatus() {
  return useQuery({
    queryKey: ["analysis"],
    queryFn: ({ signal }) => fetchProgress(signal),
    refetchInterval: ({ state: { data } }) =>
      data?.batchRunning || data?.dialogs.some(({ state }) => state === "running") ? POLL_MS : false,
  });
}
