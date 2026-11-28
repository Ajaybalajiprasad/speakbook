import { Suspense } from "react";
import { AskScreen } from "@/components/AskScreen";

// Pages render once the local database is open, so there is no static shell to validate.
export const instant = false;

export default function Ask() {
  return (
    <Suspense fallback={null}>
      <AskScreen />
    </Suspense>
  );
}
