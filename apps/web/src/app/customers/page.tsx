import { Suspense } from "react";
import { CustomersScreen } from "@/components/CustomersScreen";

export const instant = false;

export default function Customers() {
  return (
    <Suspense fallback={null}>
      <CustomersScreen />
    </Suspense>
  );
}
