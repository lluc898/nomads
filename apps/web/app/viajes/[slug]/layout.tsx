import { notFound } from "next/navigation";

import { hasViewableTripWithSlug } from "./route-exists";

export default async function TripLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!(await hasViewableTripWithSlug(slug))) notFound();
  return children;
}
