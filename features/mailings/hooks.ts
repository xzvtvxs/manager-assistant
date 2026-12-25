import { useMutation, useQueryClient } from "@tanstack/react-query";

/** Изменение рассылки. Завершается, когда журнал и список игроков уже обновлены. */
export function useMailingMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["mailings"] }),
  });
}
