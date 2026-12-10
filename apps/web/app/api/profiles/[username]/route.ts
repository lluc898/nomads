import { getUserProfileByUsername } from "@viajeroshub/database";
import { publicProfileSchema, usernameSchema } from "@viajeroshub/shared";

import { getDatabase } from "@/lib/database";
import { apiError } from "@/lib/http/responses";

type PublicProfileRouteProps = {
  params: Promise<{ username: string }>;
};

export async function GET(
  _request: Request,
  { params }: PublicProfileRouteProps,
) {
  const result = usernameSchema.safeParse((await params).username);

  if (!result.success) {
    return apiError("profile_not_found", 404);
  }

  const profile = await getUserProfileByUsername(getDatabase(), result.data);

  if (!profile?.username) {
    return apiError("profile_not_found", 404);
  }

  return Response.json(
    publicProfileSchema.parse({
      name: profile.name,
      username: profile.username,
      image: profile.image,
      instagramUrl: profile.instagramUrl,
    }),
  );
}
