import { getPushDeliveries, type Database } from "@viajeroshub/database";
import {
  isSupportedLocale,
  notificationTextForLocale,
  notificationTitleKey,
  translate,
} from "@viajeroshub/shared";

export async function sendNotificationPushes(
  database: Database,
  notificationIds: string[],
) {
  const deliveries = await getPushDeliveries(database, notificationIds);
  if (!deliveries.length) return;
  const messages = deliveries.map((delivery) => {
    const locale = isSupportedLocale(delivery.locale) ? delivery.locale : "es";
    return {
      to: delivery.token,
      sound: "default",
      title: translate(locale, notificationTitleKey(delivery.type)),
      body: notificationTextForLocale(locale, delivery),
      data: {
        tripSlug: delivery.tripSlug,
        type: delivery.type,
        notificationId: delivery.notificationId,
      },
      threadId: `trip-${delivery.tripSlug}`,
    };
  });
  await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "gzip, deflate",
      "Content-Type": "application/json",
      ...(process.env.EXPO_ACCESS_TOKEN
        ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` }
        : {}),
    },
    body: JSON.stringify(messages),
  }).catch(() => undefined);
}
