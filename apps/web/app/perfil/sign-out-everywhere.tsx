"use client";

import { useActionState, useState } from "react";

import { useI18n } from "@/components/i18n-provider";

import {
  type SignOutEverywhereState,
  signOutEverywhereAction,
} from "./actions";

const initialState: SignOutEverywhereState = { status: "idle" };

export function SignOutEverywhere() {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState(async () => {
    const next = await signOutEverywhereAction();
    setConfirming(false);
    return next;
  }, initialState);

  return (
    <section aria-labelledby="sign-out-everywhere-title">
      <h2
        id="sign-out-everywhere-title"
        className="text-lg font-extrabold text-slate-950"
      >
        {t("signOutEverywhere")}
      </h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">
        {t("signOutEverywhereHelp")}
      </p>
      {confirming ? (
        <form action={formAction} className="mt-4">
          <p role="alert" className="text-sm font-semibold text-slate-900">
            {t("signOutEverywhereConfirm")}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={pending}
              className="min-h-11 cursor-pointer rounded-xl bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-60"
            >
              {t("signOutEverywhere")}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirming(false)}
              className="min-h-11 cursor-pointer rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              {t("cancel")}
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-4 min-h-11 cursor-pointer rounded-xl border border-red-200 bg-white px-4 text-sm font-bold text-red-700 hover:bg-red-50"
        >
          {t("signOutEverywhere")}
        </button>
      )}
      {state.message ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={`mt-3 rounded-xl p-3 text-sm ${state.status === "error" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}
        >
          {state.message}
        </p>
      ) : null}
    </section>
  );
}
