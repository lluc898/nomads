import { vi } from "vitest";

const { getPushDeliveries } = vi.hoisted(() => ({
  getPushDeliveries: vi.fn(),
}));

vi.mock("@viajeroshub/database", () => ({ getPushDeliveries }));

import { afterEach, describe, expect, it } from "vitest";

import { sendNotificationPushes } from "@/lib/notification-push";

afterEach(() => {
  vi.unstubAllGlobals();
  getPushDeliveries.mockReset();
});

describe("sendNotificationPushes", () => {
  it("includes the notification type and ID in the push data", async () => {
    getPushDeliveries.mockResolvedValueOnce([
      {
        notificationId: "77d8ed2a-cdc0-49c9-a8a0-33f02ea66a63",
        token: "ExponentPushToken[test]",
        locale: "es",
        type: "chat_message",
        tripSlug: "mallorca-paris",
        tripTitle: "Mallorca a París",
        actorName: "Ana",
        preview: "¡Hola!",
      },
    ]);
    const fetchMock = vi.fn().mockResolvedValue(new Response(null));
    vi.stubGlobal("fetch", fetchMock);

    await sendNotificationPushes({} as never, [
      "77d8ed2a-cdc0-49c9-a8a0-33f02ea66a63",
    ]);

    const payload = JSON.parse(
      fetchMock.mock.calls[0]?.[1]?.body as string,
    ) as {
      data: { tripSlug: string; type: string; notificationId: string };
    }[];
    expect(payload[0]?.data).toEqual({
      tripSlug: "mallorca-paris",
      type: "chat_message",
      notificationId: "77d8ed2a-cdc0-49c9-a8a0-33f02ea66a63",
    });
  });
});
