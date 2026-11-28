import { Suspense } from "react";
import { SalesScreen } from "@/components/SalesScreen";

// Pages render once the local database is open, so there is no static shell to validate.
export const instant = false;

export default function Sales() {
  return (
    <Suspense fallback={null}>
      <SalesScreen />
    </Suspense>
  );
}
