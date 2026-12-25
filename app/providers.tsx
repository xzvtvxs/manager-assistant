"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { DATA_KEY } from "@/shared/api/browser-adapter";
import { ApiError } from "@/shared/api/client";
import { useUiStore, useUiStoreReady } from "@/shared/store/ui-store";
import { HintLayer } from "@/shared/ui/hint";
import { Toaster } from "@/shared/ui/toast";
import { Tour } from "@/views/tour/tour";

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Ошибки 4xx повтором не исправить.
        retry: (count, error) =>
          count < 2 && !(error instanceof ApiError && error.status !== undefined && error.status < 500),
      },
    },
  });
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  useEffect(() => {
    void useUiStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    // Данные изменила другая вкладка.
    const onStorage = ({ key }: StorageEvent) => {
      if (key === DATA_KEY) void queryClient.invalidateQueries();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [queryClient]);

  const isReady = useUiStoreReady();
  const theme = useUiStore((state) => state.theme);
  useLayoutEffect(() => {
    // До восстановления выбора тему уже поставил скрипт из app/layout.tsx.
    if (!isReady) return;
    if (theme === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [isReady, theme]);

  return (
    <QueryClientProvider client={queryClient}>
      <HintLayer>
        {children}
        <Tour />
        <Toaster />
      </HintLayer>
    </QueryClientProvider>
  );
}
