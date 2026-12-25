export const formatUsd = (value: number) => `$${value.toLocaleString("ru-RU", { maximumFractionDigits: 2 })}`;
