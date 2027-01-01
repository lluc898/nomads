"use client";

import {
  apiErrorCodeFrom,
  apiErrorText,
  translate,
  type SupportedLocale,
  type TripDetail,
} from "@viajeroshub/shared";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";

import { LocalTime } from "@/components/local-time";
import { UserAvatar } from "@/components/user-avatar";

export function TripMembership({
  slug,
  visibility,
  tripStatus,
  status,
  viewerJoinAvailableAt,
  isFull,
  returnDateIsPast,
  pendingRequests,
  locale,
  chatLink,
  children,
}: {
  slug: string;
  visibility: TripDetail["visibility"];
  tripStatus: TripDetail["status"];
  status: TripDetail["viewerMembershipStatus"];
  viewerJoinAvailableAt: TripDetail["viewerJoinAvailableAt"];
  isFull: boolean;
  returnDateIsPast: boolean;
  pendingRequests: TripDetail["pendingRequests"];
  locale: SupportedLocale;
  /** Enlace al chat del grupo cuando la persona tiene acceso; va primero. */
  chatLink: React.ReactNode;
  /** Datos del viaje (creador, precio, plazas), entre la acción y la gestión. */
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);

  async function join() {
    setBusy("join");
    setMessage(null);
    try {
      const response = await fetch(`/api/trips/${slug}/join`, {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        code?: string;
        status?: "pending" | "approved";
      } | null;
      if (!response.ok) {
        throw Object.assign(new Error(), { code: payload?.code });
      }
      setMessage(
        payload?.status === "pending" ? t("requestSent") : t("joinedSuccess"),
      );
      router.refresh();
    } catch (error) {
      setMessage(apiErrorText(locale, apiErrorCodeFrom(error), t("loadError")));
    } finally {
      setBusy(null);
    }
  }

  async function review(requestId: string, action: "accept" | "reject") {
    setBusy(requestId);
    setMessage(null);
    try {
      const response = await fetch(`/api/trips/${slug}/requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        code?: string;
      } | null;
      if (!response.ok) {
        throw Object.assign(new Error(), { code: payload?.code });
      }
      router.refresh();
    } catch (error) {
      setMessage(apiErrorText(locale, apiErrorCodeFrom(error), t("loadError")));
    } finally {
      setBusy(null);
    }
  }

  async function archiveTrip() {
    if (!window.confirm(t("closeTripConfirm"))) return;
    setBusy("close");
    setMessage(null);
    try {
      const response = await fetch(`/api/trips/${slug}/archive`, {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        code?: string;
      } | null;
      if (!response.ok) {
        throw Object.assign(new Error(), { code: payload?.code });
      }
      setMessage(t("closeTripSuccess"));
      router.refresh();
    } catch (error) {
      setMessage(apiErrorText(locale, apiErrorCodeFrom(error), t("loadError")));
    } finally {
      setBusy(null);
    }
  }

  async function leaveTrip() {
    if (!window.confirm(t("leaveTripConfirm"))) return;
    setBusy("leave");
    setMessage(null);
    try {
      const response = await fetch(`/api/trips/${slug}/leave`, {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        code?: string;
      } | null;
      if (!response.ok) {
        throw Object.assign(new Error(), { code: payload?.code });
      }
      setMessage(t("leaveTripSuccess"));
      router.refresh();
    } catch (error) {
      setMessage(apiErrorText(locale, apiErrorCodeFrom(error), t("loadError")));
    } finally {
      setBusy(null);
    }
  }

  const ghostDanger =
    "flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl px-4 text-sm font-bold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50";
  const canLeave = status === "approved";
  const isOwner = status === "owner";
  const showManagement = canLeave || (isOwner && tripStatus !== "archived");

  return (
    <div>
      <div className="space-y-4">
        {chatLink}
        {returnDateIsPast ? (
          <p className="rounded-xl bg-amber-50 p-4 font-semibold text-amber-900">
            {t("tripEndedNotice")}
          </p>
        ) : null}
        {tripStatus === "archived" && !returnDateIsPast ? (
          <div className="rounded-xl bg-slate-100 p-4">
            <p className="font-extrabold text-slate-900">{t("tripClosed")}</p>
            <p className="mt-1 text-sm leading-5 text-slate-600">
              {t("closedTripHelp")}
            </p>
          </div>
        ) : isOwner ? (
          <p>
            <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-sm font-bold text-[#0857C9]">
              {t("owner")}
            </span>
          </p>
        ) : status === "approved" ? (
          <p className="font-bold text-green-700">{t("alreadyMember")}</p>
        ) : status === "pending" ? (
          <p className="font-bold text-amber-800">{t("requestPending")}</p>
        ) : returnDateIsPast ? null : isFull ? (
          <p className="font-bold text-red-700">{t("tripFull")}</p>
        ) : viewerJoinAvailableAt &&
          (status === "rejected" || status === "left") ? (
          <div>
            <p className="font-bold text-amber-800">
              {t(status === "rejected" ? "requestRejected" : "youLeftTrip")}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {t("joinAvailableFrom")}{" "}
              <LocalTime
                value={viewerJoinAvailableAt}
                locale={locale}
                variant="full"
              />
            </p>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy !== null}
            onClick={join}
            className="min-h-12 w-full cursor-pointer rounded-xl bg-[#0B6EFD] px-5 font-bold text-white transition hover:bg-[#0857C9] disabled:opacity-50"
          >
            {visibility === "private" ? t("requestToJoin") : t("joinTrip")}
          </button>
        )}
      </div>

      <div className="mt-6 border-t border-slate-200 pt-6">{children}</div>

      {showManagement ? (
        <section
          aria-labelledby="manage-participation"
          className="mt-6 border-t border-slate-200 pt-6"
        >
          <h2
            id="manage-participation"
            className="font-extrabold text-slate-950"
          >
            {t("manageParticipation")}
          </h2>
          {isOwner && pendingRequests.length ? (
            <div className="mt-4">
              <h3 className="text-sm font-bold text-slate-700">
                {t("joinRequests")} ({pendingRequests.length})
              </h3>
              <div className="mt-3 space-y-3">
                {pendingRequests.map((request) => (
                  <div key={request.id} className="rounded-xl bg-slate-50 p-3">
                    {request.username ? (
                      <Link
                        href={`/viajeros/${request.username}`}
                        className="flex items-center gap-3 rounded-lg transition hover:text-[#0857C9]"
                      >
                        <UserAvatar
                          image={request.image}
                          name={request.name}
                          username={request.username}
                          size="sm"
                        />
                        <span>
                          <span className="block font-bold text-slate-900">
                            {request.name ?? `@${request.username}`}
                          </span>
                          <span className="block text-sm text-slate-500">
                            @{request.username}
                          </span>
                        </span>
                      </Link>
                    ) : (
                      <p className="font-bold text-slate-900">{request.name}</p>
                    )}
                    <div className="mt-3 flex gap-2">
                      {!returnDateIsPast ? (
                        <button
                          type="button"
                          disabled={busy !== null || isFull}
                          onClick={() => review(request.id, "accept")}
                          className="min-h-11 cursor-pointer rounded-lg bg-[#0B6EFD] px-4 text-sm font-bold text-white transition hover:bg-[#0857C9] disabled:opacity-50"
                        >
                          {t("accept")}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => review(request.id, "reject")}
                        className="min-h-11 cursor-pointer rounded-lg border border-slate-300 px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                      >
                        {t("reject")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <button
            type="button"
            disabled={busy !== null}
            onClick={isOwner ? archiveTrip : leaveTrip}
            className={`${ghostDanger} mt-4`}
          >
            {isOwner ? t("closeTrip") : t("leaveTrip")}
          </button>
        </section>
      ) : null}
      <p
        role="status"
        className={
          message ? "mt-4 text-sm font-semibold text-slate-700" : "sr-only"
        }
      >
        {message}
      </p>
    </div>
  );
}
