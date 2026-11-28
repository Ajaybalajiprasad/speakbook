import { Suspense } from "react";
import BareHome from "@/components/BareHome";

export default function Home() {
  return (
    <Suspense fallback={<p className="p-4">Loading…</p>}>
      <BareHome />
    </Suspense>
  );
}
