/** На Vercel нет диска, поэтому данные хранит браузер. Значение задаёт next.config.ts при сборке. */
export const BROWSER_STORAGE = process.env.NEXT_PUBLIC_BROWSER_STORAGE === "1";
