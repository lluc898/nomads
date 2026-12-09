import { translate } from "@viajeroshub/shared";

import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { SiteHeader } from "@/components/site-header";
import { requireCompleteProfilePage } from "@/lib/auth/guards";
import { getRequestLocale } from "@/lib/i18n/request-locale";

import { CreateTripForm } from "./trip-form";

export const runtime = "nodejs";

export default async function CreateTripPage() {
  await requireCompleteProfilePage("/crear");
  const locale = await getRequestLocale();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  return (
    <main className="min-h-screen bg-slate-50">
      <SiteHeader />
      <PageContainer width="narrow">
        <PageHeader
          eyebrow={t("navCreate")}
          title={t("createTrip")}
          description={t("createIntro")}
        />
        <CreateTripForm />
      </PageContainer>
    </main>
  );
}
