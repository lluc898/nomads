import { listUserTripConversations } from "@viajeroshub/database";
import { formatSystemMessage, translate } from "@viajeroshub/shared";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth/session";
import { MessagesIcon } from "@/components/icons";
import { LocalTime } from "@/components/local-time";
import { LinkPendingIndicator } from "@/components/pending-indicator";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { SiteHeader } from "@/components/site-header";
import { getDatabase } from "@/lib/database";
import { getRequestLocale } from "@/lib/i18n/request-locale";

export default async function MessagesPage() {
  const [session, locale] = await Promise.all([
    getSession(),
    getRequestLocale(),
  ]);
  if (!session?.user?.id) redirect("/acceso");
  const conversations = await listUserTripConversations(
    getDatabase(),
    session.user.id,
  );
  const t = (
    key: Parameters<typeof translate>[1],
    values?: Record<string, string | number>,
  ) => translate(locale, key, values);
  return (
    <main className="min-h-screen bg-slate-50">
      <SiteHeader />
      <PageContainer width="narrow">
        <PageHeader title={t("messages")} description={t("messagesSubtitle")} />
        <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white">
          {conversations.length ? (
            conversations.map((conversation) => (
              <Link
                key={conversation.tripSlug}
                href={`/mensajes/${conversation.tripSlug}`}
                className="flex items-center gap-4 border-b border-slate-100 p-5 transition last:border-0 hover:bg-slate-50"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-blue-50 text-[#0B6EFD]">
                  <MessagesIcon className="size-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold text-slate-950">
                    {conversation.tripTitle}
                  </span>
                  <span className="mt-1 block truncate text-sm text-slate-500">
                    {conversation.lastMessage
                      ? conversation.lastMessageKind === "system"
                        ? formatSystemMessage(
                            t,
                            conversation.lastSystemAction,
                            conversation.lastSenderName,
                            conversation.lastMessage,
                          )
                        : `${conversation.lastSenderName ?? t("aTraveler")}: ${conversation.lastMessage}`
                      : t("noMessages")}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-2">
                  {conversation.lastMessageAt ? (
                    <LocalTime
                      value={conversation.lastMessageAt}
                      locale={locale}
                      variant="conversation"
                      className="text-xs text-slate-500"
                    />
                  ) : null}
                  {conversation.unreadCount ? (
                    <span className="grid min-w-6 place-items-center rounded-full bg-[#0B6EFD] px-1.5 text-xs leading-6 font-bold text-white">
                      <span aria-hidden="true">{conversation.unreadCount}</span>
                      <span className="sr-only">
                        {t("unreadCount", {
                          count: conversation.unreadCount,
                        })}
                      </span>
                    </span>
                  ) : null}
                </span>
              </Link>
            ))
          ) : (
            <div className="p-10 text-center">
              <p className="font-semibold text-slate-700">
                {t("noConversations")}
              </p>
              <p className="mt-2 text-sm text-slate-600">
                {t("emptyMessagesHelp")}
              </p>
              <Link
                href="/buscar"
                className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#0B6EFD] px-5 text-sm font-bold text-white transition hover:bg-[#0857C9]"
              >
                {t("navExplore")}
                <LinkPendingIndicator />
              </Link>
            </div>
          )}
        </div>
      </PageContainer>
    </main>
  );
}
