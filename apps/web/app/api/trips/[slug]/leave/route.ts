import {
  leaveTrip,
  TripNotFoundError,
  TripOwnerCannotLeaveError,
  TripParticipantRequiredError,
} from "@viajeroshub/database";
import { tripLifecycleResultSchema } from "@viajeroshub/shared";

import { getDatabase } from "@/lib/database";
import { apiError, unauthorized } from "@/lib/http/responses";
import { authenticatedUserId } from "@/lib/request-auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const userId = await authenticatedUserId(request);
  if (!userId) return unauthorized();
  try {
    const result = await leaveTrip(getDatabase(), (await params).slug, userId);
    return Response.json(tripLifecycleResultSchema.parse(result));
  } catch (error) {
    if (error instanceof TripOwnerCannotLeaveError) {
      return apiError("trip_owner_cannot_leave", 409, {
        message: error.message,
      });
    }
    if (error instanceof TripParticipantRequiredError) {
      return apiError("participant_required", 409, { message: error.message });
    }
    if (error instanceof TripNotFoundError) {
      return apiError("trip_not_found", 404, { message: error.message });
    }
    throw error;
  }
}
