import { Suspense } from "react";
import { HomeScreen } from "@/components/HomeScreen";

// Pages render once the local database is open, so there is no static shell to validate.
export const instant = false;

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeScreen />
    </Suspense>
  );
}
