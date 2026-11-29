import { redirect } from "next/navigation";
import { TradePicker } from "@/components/Onboarding";
import { isLang } from "@/i18n";

export const instant = false;

export default async function OnboardingBusiness({
  params,
}: PageProps<"/onboarding/[lang]/business">) {
  const { lang } = await params;
  if (!isLang(lang)) redirect("/onboarding/language");
  return <TradePicker lang={lang} />;
}
