import { CustomerDetail } from "@/components/CustomerDetail";

export const instant = false;

export default async function CustomerPage({
  params,
}: PageProps<"/customers/[id]">) {
  const { id } = await params;
  return <CustomerDetail id={id} />;
}
