import { Loader } from "@/shared/ui/loader";
import styles from "./page.module.css";

export default function Loading() {
  return <Loader className={styles.loading}>Загрузка…</Loader>;
}
