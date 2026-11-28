import { Suspense } from "react";
import { CustomersScreen } from "@/components/CustomersScreen";

// Pages render once the local database is open, so there is no static shell to validate.
export const instant = false;

export default function Customers() {
  return (
    <Suspense fallback={null}>
      <CustomersScreen />
    </Suspense>
  );
}
