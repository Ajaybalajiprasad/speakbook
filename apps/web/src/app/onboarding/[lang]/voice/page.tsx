import { redirect } from "next/navigation";
import { VoiceCheck } from "@/components/Onboarding";
import { isLang } from "@/i18n";

// Pages render once the local database is open, so there is no static shell to validate.
export const instant = false;

export default async function OnboardingVoice({
  params,
}: PageProps<"/onboarding/[lang]/voice">) {
  const { lang } = await params;
  if (!isLang(lang)) redirect("/onboarding/language");
  return <VoiceCheck lang={lang} />;
}
