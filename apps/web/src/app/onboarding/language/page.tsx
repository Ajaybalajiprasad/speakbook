import { LanguageStep } from "@/components/Onboarding";

// Pages render once the local database is open, so there is no static shell to validate.
export const instant = false;

export default function OnboardingLanguage() {
  return <LanguageStep />;
}
