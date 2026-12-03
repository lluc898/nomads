"use client";

import {
  formatDateRange,
  formatParticipants,
  formatPrice,
  tripLinkInputSchema,
  type TripLinkInput,
} from "@viajeroshub/shared";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { useI18n } from "@/components/i18n-provider";
import { PlusIcon, TrashIcon } from "@/components/icons";
import { LocationCombobox } from "@/components/location-combobox";
import { TravelDatePicker } from "@/components/travel-date-picker";

type EditableLink = TripLinkInput & { key: string };
type LinkErrors = { name: boolean; url: boolean };

const TOTAL_STEPS = 5;

/** Paso del asistente al que pertenece cada campo de la API. */
const stepByField: Record<string, number> = {
  origin: 0,
  destination: 0,
  departureDate: 0,
  returnDate: 0,
  description: 1,
  budget: 1,
  maxParticipants: 1,
  links: 2,
  visibility: 3,
};

function linkErrors(link: Pick<TripLinkInput, "name" | "url">): LinkErrors {
  return {
    name: !tripLinkInputSchema.shape.name.safeParse(link.name).success,
    url: !tripLinkInputSchema.shape.url.safeParse(link.url).success,
  };
}

function firstErrorStep(errors: unknown): number | null {
  if (typeof errors !== "object" || errors === null) return null;
  const steps = Object.keys(errors)
    .map((field) => stepByField[field])
    .filter((step): step is number => step !== undefined);
  return steps.length ? Math.min(...steps) : null;
}

const inputClass =
  "mt-2 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 font-normal text-slate-900 outline-none focus:border-[#0B6EFD] focus:ring-1 focus:ring-[#0B6EFD]";
const primaryButton =
  "min-h-14 cursor-pointer rounded-xl bg-[#0B6EFD] px-6 text-lg font-bold text-white transition hover:bg-[#0857C9] disabled:cursor-wait disabled:opacity-60";
const invalidInputClass =
  "border-red-600 focus:border-red-600 focus:ring-red-600";

export function CreateTripForm() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(0);
  const [links, setLinks] = useState<EditableLink[]>([]);
  const [showLinkErrors, setShowLinkErrors] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStep, setErrorStep] = useState<number | null>(null);
  const [review, setReview] = useState<Record<string, string>>({});
  const titles = [
    t("routeAndDates"),
    t("tripDetails"),
    t("bookingLinks"),
    t("privacy"),
    t("reviewAndPublish"),
  ];
  const help = [
    t("createStepHelpRoute"),
    t("createStepHelpDetails"),
    t("bookingLinksHelp"),
    t("createStepHelpPrivacy"),
    t("reviewSummary"),
  ];

  function values() {
    return new FormData(formRef.current ?? undefined);
  }

  function focusLater(selector: string) {
    requestAnimationFrame(() =>
      formRef.current?.querySelector<HTMLElement>(selector)?.focus(),
    );
  }

  function goTo(target: number) {
    setError(null);
    setErrorStep(null);
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function advance() {
    const data = values();
    setError(null);
    setErrorStep(null);
    if (
      step === 0 &&
      (!data.get("origin") ||
        !data.get("destination") ||
        !data.get("departureDate") ||
        !data.get("returnDate"))
    ) {
      setError(t("routeRequired"));
      focusLater('[data-step="0"] input:not([type="hidden"])');
      return;
    }
    if (step === 2) {
      const invalid = links
        .map((link) => ({ link, errors: linkErrors(link) }))
        .find(({ errors }) => errors.name || errors.url);
      if (invalid) {
        setShowLinkErrors(true);
        setError(t("linkRequired"));
        focusLater(
          `#link-${invalid.errors.name ? "name" : "url"}-${invalid.link.key}`,
        );
        return;
      }
    }
    if (step === 3) {
      setReview({
        origin: String(data.get("originLabel") ?? data.get("origin") ?? ""),
        destination: String(
          data.get("destinationLabel") ?? data.get("destination") ?? "",
        ),
        departureDate: String(data.get("departureDate") ?? ""),
        returnDate: String(data.get("returnDate") ?? ""),
        description: String(data.get("description") ?? ""),
        budget: String(data.get("budget") ?? "")
          .trim()
          .replace(",", "."),
        group: String(data.get("maxParticipants") ?? ""),
        visibility: String(data.get("visibility") ?? "public"),
      });
    }
    goTo(Math.min(TOTAL_STEPS - 1, step + 1));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step !== TOTAL_STEPS - 1) return advance();
    if (pending) return;
    setPending(true);
    setError(null);
    setErrorStep(null);
    const data = new FormData(event.currentTarget);
    const budget = String(data.get("budget") ?? "").replace(",", ".");
    const maxParticipants = String(data.get("maxParticipants") ?? "");
    try {
      const response = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: data.get("origin"),
          destination: data.get("destination"),
          departureDate: data.get("departureDate"),
          returnDate: data.get("returnDate"),
          description: data.get("description"),
          visibility: data.get("visibility"),
          budget: budget ? Number(budget) : null,
          maxParticipants: maxParticipants ? Number(maxParticipants) : null,
          links: links.map(({ name, type, url }) => ({ name, type, url })),
        }),
      });
      const result = (await response.json().catch(() => null)) as {
        message?: unknown;
        errors?: unknown;
      } | null;
      if (!response.ok) {
        // Solo se muestran los mensajes de validación del propio servidor
        // (400); cualquier otro fallo (502 con HTML, 500…) usa un texto claro.
        const serverMessage =
          response.status === 400 && typeof result?.message === "string"
            ? result.message
            : null;
        setError(serverMessage ?? t("publishError"));
        setErrorStep(firstErrorStep(result?.errors));
        setPending(false);
        return;
      }
      router.push("/mis-viajes?created=1");
      router.refresh();
    } catch {
      setError(t("publishError"));
      setPending(false);
    }
  }

  function updateLink(key: string, patch: Partial<TripLinkInput>) {
    setLinks((current) =>
      current.map((link) => (link.key === key ? { ...link, ...patch } : link)),
    );
  }

  const budgetValue = Number(review.budget);
  const groupValue = Number(review.group);

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="mt-8 space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div aria-live="polite">
          <p className="text-sm font-bold text-[#0857C9]">
            {t("stepOfTotal", { current: step + 1, total: TOTAL_STEPS })}
          </p>
          <h2 className="mt-1 text-xl font-extrabold text-slate-950">
            {titles[step]}
          </h2>
        </div>
        <div
          aria-hidden="true"
          className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"
        >
          <div
            className="h-full rounded-full bg-[#0B6EFD] transition-[width]"
            style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
          />
        </div>
        <p className="mt-4 leading-6 text-slate-600">{help[step]}</p>

        <fieldset data-step="0" hidden={step !== 0} className="mt-5">
          <legend className="sr-only">{t("routeAndDates")}</legend>
          <div className="-mx-5 border-t border-slate-200 sm:-mx-7 md:flex md:border-b md:[&>*:last-child]:border-r-0">
            <LocationCombobox
              label={t("from")}
              name="origin"
              placeholder={t("countryAirport")}
            />
            <LocationCombobox
              label={t("to")}
              name="destination"
              placeholder={t("countryAirport")}
            />
            <TravelDatePicker exactOnly />
          </div>
        </fieldset>

        <fieldset data-step="1" hidden={step !== 1} className="mt-5">
          <legend className="sr-only">{t("tripDetails")}</legend>
          <label className="block font-bold text-slate-800">
            {t("description")}
            <textarea
              name="description"
              maxLength={3000}
              rows={5}
              placeholder={t("descriptionPlaceholder")}
              className={`${inputClass} resize-y py-3`}
            />
          </label>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <label className="font-bold text-slate-800">
              {t("budgetOptional")}
              <span className="mt-2 flex rounded-xl border border-slate-300 bg-white focus-within:border-[#0B6EFD] focus-within:ring-1 focus-within:ring-[#0B6EFD]">
                <input
                  name="budget"
                  inputMode="decimal"
                  className="min-h-12 min-w-0 flex-1 rounded-xl px-4 font-normal text-slate-900 outline-none"
                />
                <span className="grid place-items-center px-4 text-sm font-semibold whitespace-nowrap text-slate-600">
                  {t("perPersonSuffix")}
                </span>
              </span>
            </label>
            <label className="font-bold text-slate-800">
              {t("groupSizeOptional")}
              <input
                name="maxParticipants"
                type="number"
                min={2}
                max={50}
                className={inputClass}
              />
            </label>
          </div>
        </fieldset>

        <fieldset data-step="2" hidden={step !== 2} className="mt-5">
          <legend className="sr-only">{t("bookingLinks")}</legend>
          <div className="space-y-4">
            {links.map((link, index) => {
              const n = index + 1;
              const errors = showLinkErrors
                ? linkErrors(link)
                : { name: false, url: false };
              const nameId = `link-name-${link.key}`;
              const urlId = `link-url-${link.key}`;
              return (
                <fieldset
                  key={link.key}
                  className="relative rounded-2xl border border-slate-200 bg-slate-50 p-4"
                >
                  <legend className="float-left flex min-h-11 items-center pr-32 text-sm font-bold text-slate-900">
                    {t("linkNumber", { n })}
                  </legend>
                  <button
                    type="button"
                    aria-label={t("removeLinkNumber", { n })}
                    onClick={() =>
                      setLinks((current) =>
                        current.filter((item) => item.key !== link.key),
                      )
                    }
                    className="absolute top-4 right-4 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-bold text-red-700 transition hover:bg-red-50"
                  >
                    <TrashIcon className="size-4" />
                    {t("remove")}
                  </button>
                  <div className="clear-both grid gap-4 pt-2 sm:grid-cols-[1fr_11rem]">
                    <div>
                      <label
                        htmlFor={nameId}
                        className="text-sm font-bold text-slate-800"
                      >
                        {t("linkName")}
                      </label>
                      <input
                        id={nameId}
                        value={link.name}
                        maxLength={80}
                        onChange={(event) =>
                          updateLink(link.key, { name: event.target.value })
                        }
                        aria-invalid={errors.name || undefined}
                        aria-describedby={
                          errors.name ? `${nameId}-error` : undefined
                        }
                        className={`${inputClass} ${errors.name ? invalidInputClass : ""}`}
                      />
                      {errors.name ? (
                        <p
                          id={`${nameId}-error`}
                          className="mt-2 text-sm font-semibold text-red-700"
                        >
                          {t("linkNameInvalid")}
                        </p>
                      ) : null}
                    </div>
                    <label className="text-sm font-bold text-slate-800">
                      {t("linkType")}
                      <select
                        value={link.type}
                        onChange={(event) =>
                          updateLink(link.key, {
                            type: event.target.value as TripLinkInput["type"],
                          })
                        }
                        className={inputClass}
                      >
                        <option value="flight">{t("flight")}</option>
                        <option value="accommodation">
                          {t("accommodation")}
                        </option>
                      </select>
                    </label>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor={urlId}
                        className="text-sm font-bold text-slate-800"
                      >
                        {t("linkUrl")}
                      </label>
                      <input
                        id={urlId}
                        type="url"
                        inputMode="url"
                        value={link.url}
                        onChange={(event) =>
                          updateLink(link.key, { url: event.target.value })
                        }
                        placeholder="https://"
                        aria-invalid={errors.url || undefined}
                        aria-describedby={
                          errors.url ? `${urlId}-error` : undefined
                        }
                        className={`${inputClass} placeholder:text-slate-500 ${errors.url ? invalidInputClass : ""}`}
                      />
                      {errors.url ? (
                        <p
                          id={`${urlId}-error`}
                          className="mt-2 text-sm font-semibold text-red-700"
                        >
                          {t("linkUrlInvalid")}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </fieldset>
              );
            })}
          </div>
          <button
            type="button"
            disabled={links.length >= 20}
            onClick={() =>
              setLinks((current) => [
                ...current,
                { key: crypto.randomUUID(), name: "", type: "flight", url: "" },
              ])
            }
            className={`${links.length ? "mt-4" : ""} inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-blue-200 px-4 font-bold text-[#0857C9] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <PlusIcon className="size-4" />
            {t("addLink")}
          </button>
        </fieldset>

        <fieldset data-step="3" hidden={step !== 3} className="mt-5">
          <legend className="sr-only">{t("privacy")}</legend>
          <label className="block font-bold text-slate-800">
            {t("privacy")}
            <select name="visibility" className={inputClass}>
              <option value="public">{t("public")}</option>
              <option value="private">{t("private")}</option>
            </select>
          </label>
        </fieldset>

        <section hidden={step !== 4} aria-label={t("reviewAndPublish")}>
          <ReviewRow
            label={t("routeAndDates")}
            onEdit={() => goTo(0)}
            edit={t("edit")}
          >
            <p>
              {review.origin} → {review.destination}
            </p>
            {review.departureDate && review.returnDate ? (
              <p className="mt-1 font-normal text-slate-700">
                {formatDateRange(
                  review.departureDate,
                  review.returnDate,
                  locale,
                )}
              </p>
            ) : null}
          </ReviewRow>
          <ReviewRow
            label={t("tripDetails")}
            onEdit={() => goTo(1)}
            edit={t("edit")}
          >
            {review.description ? (
              <p className="line-clamp-3 font-normal whitespace-pre-line text-slate-700">
                {review.description}
              </p>
            ) : null}
            {review.budget || review.group ? (
              <p className={review.description ? "mt-2" : ""}>
                {[
                  review.budget && Number.isFinite(budgetValue)
                    ? `${formatPrice(budgetValue, "EUR", locale)} ${t("perPersonSuffix").replace(/^€\s*/, "")}`
                    : "",
                  review.group && Number.isFinite(groupValue)
                    ? formatParticipants(groupValue, locale)
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
            {!review.description && !review.budget && !review.group ? (
              <p>-</p>
            ) : null}
          </ReviewRow>
          <ReviewRow
            label={t("bookingLinks")}
            onEdit={() => goTo(2)}
            edit={t("edit")}
          >
            <p>
              {links.length ? links.map((link) => link.name).join(", ") : "-"}
            </p>
          </ReviewRow>
          <ReviewRow
            label={t("privacy")}
            onEdit={() => goTo(3)}
            edit={t("edit")}
          >
            <p>
              {review.visibility === "private" ? t("private") : t("public")}
            </p>
          </ReviewRow>
        </section>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl bg-red-50 p-4 font-semibold text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>
          {errorStep !== null && errorStep !== step ? (
            <button
              type="button"
              onClick={() => goTo(errorStep)}
              className="min-h-11 shrink-0 cursor-pointer rounded-xl border border-red-200 bg-white px-4 text-sm font-bold text-red-700 transition hover:bg-red-100"
            >
              {t("fixStep", { step: titles[errorStep] ?? "" })}
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        {step > 0 ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => goTo(step - 1)}
            className="min-h-12 cursor-pointer rounded-xl border border-slate-300 bg-white px-6 font-bold text-slate-700 transition hover:bg-slate-50"
          >
            {t("back")}
          </button>
        ) : (
          <span />
        )}
        {/* Dos botones distintos (con key): si el mismo botón cambiara de
            "button" a "submit" durante el clic, el navegador enviaría el
            formulario y se publicaría sin pasar por la revisión. */}
        {step === TOTAL_STEPS - 1 ? (
          <button
            key="publish"
            type="submit"
            disabled={pending}
            className={primaryButton}
          >
            {pending ? t("publishingTrip") : t("publishTrip")}
          </button>
        ) : (
          <button
            key="next"
            type="button"
            onClick={advance}
            className={primaryButton}
          >
            {t("next")}
          </button>
        )}
      </div>
    </form>
  );
}

function ReviewRow({
  label,
  onEdit,
  edit,
  children,
}: {
  label: string;
  onEdit: () => void;
  edit: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-5 flex items-start justify-between gap-4 border-t border-slate-100 pt-5">
      <div className="min-w-0">
        <p className="text-sm font-bold text-slate-600">{label}</p>
        <div className="mt-1 font-semibold text-slate-900">{children}</div>
      </div>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`${edit}: ${label}`}
        className="min-h-11 shrink-0 cursor-pointer rounded-xl px-3 font-bold text-[#0857C9] transition hover:bg-blue-50"
      >
        {edit}
      </button>
    </div>
  );
}
