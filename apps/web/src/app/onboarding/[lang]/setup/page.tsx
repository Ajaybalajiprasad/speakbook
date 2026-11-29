import { redirect } from "next/navigation";
import { SetupStep } from "@/components/Onboarding";
import { tradeById } from "@/components/trades";
import { isLang } from "@/i18n";

export const instant = false;

export default async function OnboardingSetup({
  params,
  searchParams,
}: PageProps<"/onboarding/[lang]/setup">) {
  const { lang } = await params;
  const { trade: id } = await searchParams;
  if (!isLang(lang)) redirect("/onboarding/language");
  const trade = tradeById(typeof id === "string" ? id : undefined);
  if (!trade) redirect(`/onboarding/${lang}/business`);
  return <SetupStep lang={lang} trade={trade} />;
}
