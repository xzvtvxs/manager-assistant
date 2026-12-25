import type { Metadata } from "next";
import { DashboardView } from "@/views/dashboard-view";

export const metadata: Metadata = { title: "Дашборд — VIP Assistant" };

export default function DashboardPage() {
  return <DashboardView />;
}
