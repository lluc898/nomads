import { describe, expect, it, vi } from "vitest";
import { translate } from "@viajeroshub/shared";

import { GET as tripsGet } from "@/app/api/trips/route";
import { POST as exchange } from "@/app/api/mobile/auth/exchange/route";
import { PATCH as profilePatch } from "@/app/api/mobile/profile/route";
import { GET as usernameAvailability } from "@/app/api/usernames/[username]/availability/route";
import { createTripAction } from "@/app/crear/actions";
import { updateProfileAction } from "@/app/perfil/actions";
import {
  apiRequest,
  bearerFor,
  routeParams,
  setupTestWorld,
  signInAs,
} from "@/test/api-helpers";

vi.mock("@/auth", () => import("@/test/mocks/auth"));
vi.mock("@/lib/database", () => import("@/test/mocks/database"));
vi.mock("@/lib/i18n/request-locale", () => ({
  getRequestLocale: async () => "es",
}));

const world = setupTestWorld();

describe("rate limit wiring", () => {
  it("limits trip search by IP", async () => {
    for (let index = 0; index < 120; index += 1) {
      expect(
        (
          await tripsGet(
            apiRequest("/api/trips", { headers: { "x-real-ip": "192.0.2.1" } }),
          )
        ).status,
      ).toBe(200);
    }
    const response = await tripsGet(
      apiRequest("/api/trips", { headers: { "x-real-ip": "192.0.2.1" } }),
    );
    expect(response.status).toBe(429);
  });

  it("limits mobile auth exchange by IP", async () => {
    for (let index = 0; index < 10; index += 1) {
      expect(
        (
          await exchange(
            apiRequest("/api/mobile/auth/exchange", {
              method: "POST",
              body: {},
              headers: { "x-real-ip": "192.0.2.2" },
            }),
          )
        ).status,
      ).toBe(400);
    }
    expect(
      (
        await exchange(
          apiRequest("/api/mobile/auth/exchange", {
            method: "POST",
            body: {},
            headers: { "x-real-ip": "192.0.2.2" },
          }),
        )
      ).status,
    ).toBe(429);
  });

  it("limits username availability by IP", async () => {
    for (let index = 0; index < 60; index += 1) {
      expect(
        (
          await usernameAvailability(
            apiRequest("/api/usernames/new_person/availability", {
              headers: { "x-real-ip": "192.0.2.3" },
            }),
            routeParams({ username: "new_person" }),
          )
        ).status,
      ).toBe(200);
    }
    const response = await usernameAvailability(
      apiRequest("/api/usernames/new_person/availability", {
        headers: { "x-real-ip": "192.0.2.3" },
      }),
      routeParams({ username: "new_person" }),
    );
    expect(response.status).toBe(429);
  });

  it("limits profile PATCH by authenticated user before parsing upload", async () => {
    const headers = await bearerFor(world.database(), "member");
    for (let index = 0; index < 10; index += 1) {
      expect(
        (
          await profilePatch(
            apiRequest("/api/mobile/profile", {
              method: "PATCH",
              headers,
            }),
          )
        ).status,
      ).toBe(415);
    }
    signInAs("member");
    const formData = new FormData();
    for (let index = 0; index < 10; index += 1) {
      expect(
        (await updateProfileAction({ status: "idle" }, formData)).status,
      ).toBe("error");
    }
    const response = await profilePatch(
      apiRequest("/api/mobile/profile", { method: "PATCH", headers }),
    );
    expect(response.status).toBe(429);
  });

  it("limits both web server actions by authenticated user", async () => {
    signInAs("outsider");
    const newTrip = {
      origin: "country:ES",
      destination: "country:IT",
      departureDate: "2099-06-01",
      returnDate: "2099-06-05",
      description: "Nuevo",
    };
    for (let index = 0; index < 10; index += 1) {
      expect((await createTripAction(newTrip)).ok).toBe(true);
    }
    expect((await createTripAction(newTrip)).message).toBe(
      translate("es", "tripCreationRateLimit"),
    );
  });

  it("returns specific localized create-trip action errors", async () => {
    const newTrip = {
      origin: "country:ES",
      destination: "country:IT",
      departureDate: "2099-06-01",
      returnDate: "2099-06-05",
      description: "Nuevo",
    };

    signInAs("outsider");
    expect(
      (
        await createTripAction({
          ...newTrip,
          departureDate: "2000-01-01",
        })
      ).message,
    ).toBe(translate("es", "tripDeparturePast"));

    signInAs("newcomer");
    expect((await createTripAction(newTrip)).message).toBe(
      translate("es", "tripProfileIncomplete"),
    );

    signInAs("outsider");
    expect(
      (await createTripAction({ ...newTrip, origin: "country:FR" })).message,
    ).toBe(translate("es", "tripLocationInvalid"));
  });
});
