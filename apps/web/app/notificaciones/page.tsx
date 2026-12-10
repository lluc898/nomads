import { listUserNotifications } from "@viajeroshub/database";
import { translate } from "@viajeroshub/shared";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth/session";
import { PageContainer } from "@/components/page-container";
import { SiteHeader } from "@/components/site-header";
import { getDatabase } from "@/lib/database";
import { getRequestLocale } from "@/lib/i18n/request-locale";

import { NotificationList } from "./notification-list";

export default async function NotificationsPage() {
  const [session, locale] = await Promise.all([
    getSession(),
    getRequestLocale(),
  ]);
  if (!session?.user?.id) redirect("/acceso");
  const center = await listUserNotifications(getDatabase(), session.user.id);
  return (
    <main className="min-h-screen bg-slate-50">
      <SiteHeader />
      <PageContainer width="narrow">
        <NotificationList
          title={translate(locale, "notifications")}
          initialNotifications={center.notifications}
          locale={locale}
        />
      </PageContainer>
    </main>
  );
}
