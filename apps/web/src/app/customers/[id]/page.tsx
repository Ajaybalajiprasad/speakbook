import { CustomerDetail } from "@/components/CustomerDetail";

// Pages render once the local database is open, so there is no static shell to validate.
export const instant = false;

export default async function CustomerPage({
  params,
}: PageProps<"/customers/[id]">) {
  const { id } = await params;
  return <CustomerDetail id={id} />;
}
