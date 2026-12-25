import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { needsTranslation, translationQuery } from "./api";

/** Пауза после правки: переводить каждую набранную букву незачем. */
const EDIT_PAUSE_MS = 1_000;

export interface TranslationState {
  /** null — перевода ещё нет. */
  text: string | null;
  error: Error | null;
  retry: () => void;
}

const translatable = (texts: string[]) => [...new Set(texts.map((text) => text.trim()).filter(needsTranslation))];

function useTranslations(texts: string[]) {
  const { data, error, isFetching, refetch } = useQuery({ ...translationQuery(texts), enabled: texts.length > 0 });
  return { texts, data, error: isFetching ? null : error, retry: () => void refetch() };
}

/**
 * Переводы вариантов ответа на русский: сохранённых текстов — одним запросом, правок — после паузы в наборе.
 * Возвращает поиск перевода по тексту. null — текст уже на русском.
 */
export function useReplyTranslations(saved: string[], current: string[]) {
  const currentKey = JSON.stringify(translatable(current));
  const [settledKey, setSettledKey] = useState(currentKey);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettledKey(currentKey), EDIT_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [currentKey]);

  const savedTexts = translatable(saved);
  const settled = JSON.parse(settledKey) as string[];
  const sources = [
    useTranslations(savedTexts),
    useTranslations(settled.filter((text) => !savedTexts.includes(text))),
  ];

  return (text: string): TranslationState | null => {
    const content = text.trim();
    if (!needsTranslation(content)) return null;
    const source = sources.find(({ texts }) => texts.includes(content));
    return {
      text: source?.data?.[content] ?? null,
      error: source?.error ?? null,
      retry: () => source?.retry(),
    };
  };
}
