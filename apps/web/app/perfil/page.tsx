import { getUserProfileById } from "@viajeroshub/database";
import { translate } from "@viajeroshub/shared";

import { Logo } from "@/components/logo";
import { LanguageSelector } from "@/components/language-selector";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { SiteHeader } from "@/components/site-header";
import { requirePageAuth } from "@/lib/auth/guards";
import { getSafeCallbackUrl } from "@/lib/auth/redirects";
import { getDatabase } from "@/lib/database";
import { getRequestLocale } from "@/lib/i18n/request-locale";

import { ProfileForm } from "./profile-form";
import { SignOutEverywhere } from "./sign-out-everywhere";

export const metadata = {
  title: "Mi perfil | ViajerosHub",
};

type ProfilePageProps = {
  searchParams: Promise<{ callbackUrl?: string }>;
};

export default async function ProfilePage({ searchParams }: ProfilePageProps) {
  const user = await requirePageAuth();
  const locale = await getRequestLocale();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const profile = await getUserProfileById(getDatabase(), user.id);
  const callbackUrl = getSafeCallbackUrl((await searchParams).callbackUrl);

  if (!profile) {
    throw new Error("No se ha encontrado el perfil del usuario autenticado.");
  }

  return (
    <main className="min-h-screen bg-slate-50">
      {profile.username ? (
        <SiteHeader />
      ) : (
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5">
            <Logo />
            <div className="flex items-center gap-4">
              <LanguageSelector />
              <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#0857C9]">
                {t("firstStep")}
              </span>
            </div>
          </div>
        </header>
      )}

      <PageContainer width="narrow" headerOffset={Boolean(profile.username)}>
        <PageHeader
          eyebrow={t("yourAccount")}
          title={profile.username ? t("editProfile") : t("completeProfile")}
          description={t("profileIntro")}
        />

        <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_16px_45px_rgba(15,23,42,.06)] sm:p-9">
          <ProfileForm
            profile={profile}
            callbackUrl={profile.username ? undefined : callbackUrl}
          />
        </div>

        {profile.username ? (
          <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 sm:p-9">
            <SignOutEverywhere />
          </div>
        ) : null}
      </PageContainer>
    </main>
  );
}
