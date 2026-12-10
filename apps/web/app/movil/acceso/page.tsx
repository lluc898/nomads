import { translate } from "@viajeroshub/shared";

import { signIn } from "@/auth";
import { getSession } from "@/lib/auth/session";
import { Logo } from "@/components/logo";
import { getRequestLocale } from "@/lib/i18n/request-locale";
import {
  getSafeMobileReturnUrl,
  isValidPkceChallenge,
} from "@/lib/mobile-auth";

type MobileAccessPageProps = {
  searchParams: Promise<{
    returnTo?: string;
    challenge?: string;
    error?: string;
  }>;
};

export default async function MobileAccessPage({
  searchParams,
}: MobileAccessPageProps) {
  const params = await searchParams;
  const locale = await getRequestLocale();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const returnTo = getSafeMobileReturnUrl(params.returnTo ?? null);
  const challenge = params.challenge ?? "";

  if (!returnTo || !isValidPkceChallenge(challenge)) {
    return (
      <InvalidRequest
        title={t("invalidLinkTitle")}
        help={t("invalidLinkHelp")}
      />
    );
  }

  // Tras iniciar sesión se vuelve aquí: el código solo se emite al confirmar.
  const confirmUrl = `/movil/acceso?returnTo=${encodeURIComponent(returnTo.toString())}&challenge=${challenge}`;
  const session = await getSession();
  if (session?.user?.id) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-[0_20px_60px_rgba(15,23,42,.08)]">
          <Logo />
          <p className="mt-8 text-sm font-bold text-[#0857C9]">
            {t("mobileAccessEyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">
            {t("mobileConsentTitle")}
          </h1>
          <p className="mt-3 leading-6 text-slate-600">
            {t("mobileConsentSubtitle")}
          </p>
          <dl className="mt-6 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm">
            <div>
              <dt className="font-bold text-slate-500">
                {t("mobileConsentAccount")}
              </dt>
              <dd className="mt-0.5 font-semibold break-all text-slate-900">
                {session.user.email ?? session.user.name}
              </dd>
            </div>
            <div>
              <dt className="font-bold text-slate-500">
                {t("mobileConsentDestination")}
              </dt>
              <dd className="mt-0.5 font-semibold break-all text-slate-900">
                {returnTo.toString()}
              </dd>
            </div>
          </dl>
          <form className="mt-6" method="post" action="/movil/finalizar">
            <input type="hidden" name="returnTo" value={returnTo.toString()} />
            <input type="hidden" name="challenge" value={challenge} />
            <button
              type="submit"
              className="min-h-12 w-full cursor-pointer rounded-xl bg-[#0B6EFD] px-4 font-bold text-white hover:bg-[#0857C9]"
            >
              {t("mobileConsentAuthorize")}
            </button>
          </form>
          <p className="mt-6 text-center text-xs leading-5 text-slate-500">
            {t("mobileAccessCancel")}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-[0_20px_60px_rgba(15,23,42,.08)]">
        <Logo />
        <p className="mt-8 text-sm font-bold text-[#0857C9]">
          {t("mobileAccessEyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">
          {t("mobileAccessTitle")}
        </h1>
        <p className="mt-3 leading-6 text-slate-600">
          {t("mobileAccessSubtitle")}
        </p>
        {params.error ? (
          <p
            role="alert"
            className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700"
          >
            {t("accessErrorCallback")}
          </p>
        ) : null}
        <form
          className="mt-8"
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: confirmUrl });
          }}
        >
          <button className="min-h-12 w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-4 font-bold text-slate-800 hover:bg-slate-50">
            {t("continueGoogle")}
          </button>
        </form>
        <p className="mt-6 text-center text-xs leading-5 text-slate-500">
          {t("mobileAccessCancel")}
        </p>
      </div>
    </main>
  );
}

function InvalidRequest({ title, help }: { title: string; help: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md rounded-2xl bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-950">{title}</h1>
        <p className="mt-2 text-slate-600">{help}</p>
      </div>
    </main>
  );
}
