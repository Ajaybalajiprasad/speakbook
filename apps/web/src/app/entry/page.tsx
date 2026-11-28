import { Suspense } from "react";
import { EntryScreen } from "@/components/EntryScreen";

// Pages render once the local database is open, so there is no static shell to validate.
export const instant = false;

export default function Entry() {
  return (
    <Suspense fallback={null}>
      <EntryScreen />
    </Suspense>
  );
}
