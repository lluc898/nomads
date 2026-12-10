export class InvalidTripLocationError extends Error {}
export class TripCreationRateLimitError extends Error {
  constructor(public readonly retryAfter: number) {
    super("Se ha alcanzado el límite diario de creación de viajes.");
  }
}
export class TripCreationError extends Error {}
export class TripNotFoundError extends Error {}
export class TripOwnerCannotJoinError extends Error {}
export class TripUnavailableError extends Error {}
export class TripFullError extends Error {}
export class TripJoinCooldownError extends Error {}
export class TripJoinRequestNotFoundError extends Error {}
export class TripOwnerRequiredError extends Error {}
export class TripAlreadyArchivedError extends Error {}
export class TripParticipantRequiredError extends Error {}
export class TripOwnerCannotLeaveError extends Error {}
