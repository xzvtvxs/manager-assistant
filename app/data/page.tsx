import type { Metadata } from "next";
import Link from "next/link";
import { AnalyzeButton } from "@/features/analysis/components/analyze-button";
import { ImportForm } from "@/features/data-import/components/import-form";
import styles from "../page.module.css";
import { SystemStatus } from "../system-status";

export const metadata: Metadata = { title: "Данные и анализ — VIP Assistant" };

export default function DataPage() {
  return (
    <main className={styles.main}>
      <Link href="/" className={styles.back}>
        К очереди
      </Link>
      <h1>Данные и анализ</h1>
      <SystemStatus />
      <AnalyzeButton />
      <ImportForm />
    </main>
  );
}
