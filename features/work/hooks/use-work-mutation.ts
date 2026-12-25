import { useMutation, useQueryClient } from "@tanstack/react-query";

/** Изменение статуса игрока. Завершается, когда экран и очередь уже показывают новые данные. */
export function useWorkMutation<Input>(playerId: string, mutationFn: (input: Input) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["player", playerId] }),
        queryClient.invalidateQueries({ queryKey: ["queue"] }),
      ]),
  });
}
