import { Suspense } from "react";
import { SalesScreen } from "@/components/SalesScreen";

export const instant = false;

export default function Sales() {
  return (
    <Suspense fallback={null}>
      <SalesScreen />
    </Suspense>
  );
}
