import { requireCompleteProfilePage } from "@/lib/auth/guards";

export default async function MyTripsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireCompleteProfilePage("/mis-viajes");
  return children;
}
