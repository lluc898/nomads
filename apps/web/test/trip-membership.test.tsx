// @vitest-environment happy-dom

import { translate, type TripDetail } from "@viajeroshub/shared";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TripMembership } from "@/app/viajes/[slug]/trip-membership";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const locale = "ca";
const availableAt = "2027-06-07T17:30:00.000Z";
const localDateTime = new Intl.DateTimeFormat(locale, {
  dateStyle: "medium",
  timeStyle: "short",
}).format(new Date(availableAt));

describe("TripMembership join cooldown", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  async function renderMembership(
    status: TripDetail["viewerMembershipStatus"],
    viewerJoinAvailableAt: TripDetail["viewerJoinAvailableAt"],
    visibility: TripDetail["visibility"],
  ) {
    await act(async () =>
      root.render(
        <TripMembership
          slug="palma-paris"
          status={status}
          viewerJoinAvailableAt={viewerJoinAvailableAt}
          visibility={visibility}
          tripStatus="published"
          isFull={false}
          returnDateIsPast={false}
          pendingRequests={[]}
          locale={locale}
          chatLink={null}
        >
          {null}
        </TripMembership>,
      ),
    );
  }

  it.each([
    ["rejected", "private", "requestRejected"],
    ["left", "public", "youLeftTrip"],
  ] as const)(
    "shows the %s status and local availability instead of a join button",
    async (status, visibility, message) => {
      await renderMembership(status, availableAt, visibility);

      expect(container.textContent).toContain(translate(locale, message));
      expect(container.textContent).toContain(
        `${translate(locale, "joinAvailableFrom")} ${localDateTime}`,
      );
      expect(container.querySelector("time")?.dateTime).toBe(availableAt);
      expect(container.querySelector("button")).toBeNull();
    },
  );

  it.each([
    ["rejected", "private", "requestToJoin"],
    ["left", "public", "joinTrip"],
  ] as const)(
    "restores the join button when the %s cooldown has expired",
    async (status, visibility, label) => {
      await renderMembership(status, null, visibility);

      const button = container.querySelector("button");
      expect(button?.textContent).toBe(translate(locale, label));
      expect(button?.disabled).toBe(false);
      expect(container.querySelector("time")).toBeNull();
    },
  );
});
