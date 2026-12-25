import { Suspense } from "react";
import { WorkspaceView } from "@/views/workspace-view";
import Loading from "./loading";

export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <WorkspaceView />
    </Suspense>
  );
}
