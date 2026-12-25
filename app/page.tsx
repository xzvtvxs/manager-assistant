import { AnalyzeButton } from "@/features/analysis/components/analyze-button";
import { ImportForm } from "@/features/data-import/components/import-form";
import { SystemStatus } from "./system-status";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.main}>
      <h1>VIP Assistant</h1>
      <SystemStatus />
      <AnalyzeButton />
      <ImportForm />
    </main>
  );
}
