import { requirePageAuth } from "@/lib/auth/guards";

export default async function MessagesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePageAuth();
  return children;
}
