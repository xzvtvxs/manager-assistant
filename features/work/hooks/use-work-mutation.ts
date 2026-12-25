import { useMutation, useQueryClient } from "@tanstack/react-query";
import { showToast } from "@/shared/ui/toast";

/** Сводные данные, на которые влияет работа с любым игроком. */
const SHARED_KEYS = [["queue"], ["team"], ["contacts"], ["stats"], ["reminders"], ["handoffs"]];

/** Изменение статуса игрока. Завершается, когда экран и очередь уже показывают новые данные. */
export function useWorkMutation<Input, Output = unknown>(
  playerId: string,
  mutationFn: (input: Input) => Promise<Output>,
  /** Сообщение об успехе. Нужно, когда результат не виден на месте нажатия. */
  successText?: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      if (successText) showToast(successText);
    },
    onSettled: () =>
      Promise.all(
        [["player", playerId], ["history", playerId], ...SHARED_KEYS].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}
