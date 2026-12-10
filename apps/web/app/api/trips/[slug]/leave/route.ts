import {
  leaveTrip,
  TripNotFoundError,
  TripOwnerCannotLeaveError,
  TripParticipantRequiredError,
} from "@viajeroshub/database";
import { tripLifecycleResultSchema } from "@viajeroshub/shared";

import { getDatabase } from "@/lib/database";
import { authenticatedUserId } from "@/lib/request-auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const userId = await authenticatedUserId(request);
  if (!userId)
    return Response.json({ message: "No autorizado." }, { status: 401 });
  try {
    const result = await leaveTrip(getDatabase(), (await params).slug, userId);
    return Response.json(tripLifecycleResultSchema.parse(result));
  } catch (error) {
    if (
      error instanceof TripOwnerCannotLeaveError ||
      error instanceof TripParticipantRequiredError
    ) {
      return Response.json({ message: error.message }, { status: 409 });
    }
    if (error instanceof TripNotFoundError) {
      return Response.json({ message: error.message }, { status: 404 });
    }
    throw error;
  }
}
