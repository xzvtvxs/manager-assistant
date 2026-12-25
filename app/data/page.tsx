import type { Metadata } from "next";
import { AnalyzeButton } from "@/features/analysis/components/analyze-button";
import { ImportForm } from "@/features/data-import/components/import-form";
import { AppHeader } from "@/views/app-header";
import styles from "../page.module.css";
import { SystemStatus } from "../system-status";

export const metadata: Metadata = { title: "Данные и анализ — VIP Assistant" };

export default function DataPage() {
  return (
    <>
      <AppHeader />
      <main className={styles.main}>
        <h1>Данные и анализ</h1>
        <SystemStatus />
        <AnalyzeButton />
        <ImportForm />
      </main>
    </>
  );
}
