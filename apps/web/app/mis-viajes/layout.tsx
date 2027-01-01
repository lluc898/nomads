import { requireCompleteProfilePage } from "@/lib/auth/guards";

export default async function MyTripsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireCompleteProfilePage("/mis-viajes");
  return children;
}
