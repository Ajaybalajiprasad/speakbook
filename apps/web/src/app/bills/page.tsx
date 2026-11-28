import { BillsScreen } from "@/components/BillsScreen";

// Pages render once the local database is open, so there is no static shell to validate.
export const instant = false;

export default function Bills() {
  return <BillsScreen />;
}
