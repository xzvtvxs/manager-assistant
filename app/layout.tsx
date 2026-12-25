import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { AppProviders } from "./providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: "VIP Assistant",
  description: "Помощник VIP-менеджера: очередь, разбор диалога, варианты ответа и план действий",
};

/** Ставит сохранённую тему до первой отрисовки, чтобы страница не мигала. Дальше темой управляет AppProviders. */
const THEME_SCRIPT = `try{const t=JSON.parse(localStorage.getItem("vip-assistant-ui")).state.theme;if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={geistSans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
