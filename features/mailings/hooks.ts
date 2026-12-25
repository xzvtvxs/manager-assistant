import { useMutation, useQueryClient } from "@tanstack/react-query";

/** Изменение рассылки. Отправка меняет переписку, поэтому обновляются и чаты, и очередь, и статистика. */
export function useMailingMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries(),
  });
}
