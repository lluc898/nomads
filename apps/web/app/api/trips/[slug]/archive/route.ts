import {
  archiveTrip,
  TripAlreadyArchivedError,
  TripNotFoundError,
  TripOwnerRequiredError,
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
    const result = await archiveTrip(
      getDatabase(),
      (await params).slug,
      userId,
    );
    return Response.json(tripLifecycleResultSchema.parse(result));
  } catch (error) {
    if (error instanceof TripOwnerRequiredError) {
      return apiError("trip_owner_required", 403, { message: error.message });
    }
    if (error instanceof TripAlreadyArchivedError) {
      return apiError("trip_already_archived", 409, {
        message: error.message,
      });
    }
    if (error instanceof TripNotFoundError) {
      return apiError("trip_not_found", 404, { message: error.message });
    }
    throw error;
  }
}
