import { Suspense } from "react";
import { HomeScreen } from "@/components/HomeScreen";

export const instant = false;

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeScreen />
    </Suspense>
  );
}
