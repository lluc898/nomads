import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const tripVisibility = pgEnum("trip_visibility", ["public", "private"]);
export const tripStatus = pgEnum("trip_status", [
  "draft",
  "published",
  "closed",
  "archived",
]);
export const tripLinkType = pgEnum("trip_link_type", [
  "flight",
  "accommodation",
]);
export const affiliateLinkStatus = pgEnum("affiliate_link_status", [
  "pending_review",
  "monetized",
]);
export const tripParticipantStatus = pgEnum("trip_participant_status", [
  "pending",
  "approved",
  "rejected",
  "expired",
  "left",
]);
export const messageKind = pgEnum("message_kind", ["message", "system"]);
export const notificationType = pgEnum("notification_type", [
  "join_request",
  "join_accepted",
  "join_rejected",
  "participant_joined",
  "chat_message",
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("display_name", { length: 120 }),
  username: varchar("username", { length: 24 }).unique(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  emailVerified: timestamp("email_verified", { withTimezone: true }),
  image: text("image"),
  instagramUrl: varchar("instagram_url", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 32 }).notNull(),
    provider: varchar("provider", { length: 64 }).notNull(),
    providerAccountId: varchar("provider_account_id", {
      length: 255,
    }).notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: varchar("token_type", { length: 32 }),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => [
    primaryKey({ columns: [account.provider, account.providerAccountId] }),
  ],
);

export const sessions = pgTable("sessions", {
  sessionToken: varchar("session_token", { length: 255 }).primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { withTimezone: true }).notNull(),
});

export const mobileAuthCodes = pgTable("mobile_auth_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  codeHash: varchar("code_hash", { length: 64 }).notNull().unique(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  pkceChallenge: varchar("pkce_challenge", { length: 64 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const mobileSessions = pgTable("mobile_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: varchar("identifier", { length: 320 }).notNull(),
    token: varchar("token", { length: 255 }).notNull(),
    expires: timestamp("expires", { withTimezone: true }).notNull(),
  },
  (token) => [primaryKey({ columns: [token.identifier, token.token] })],
);

export const countries = pgTable("countries", {
  code: varchar("code", { length: 2 }).primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  nameEs: varchar("name_es", { length: 120 }).notNull(),
  continentCode: varchar("continent_code", { length: 2 }).notNull(),
  keywords: text("keywords"),
  searchText: text("search_text").notNull(),
  airportCount: integer("airport_count").default(0).notNull(),
  heroImageUrl: text("hero_image_url"),
  heroImageSourceUrl: text("hero_image_source_url"),
  heroImageAuthor: varchar("hero_image_author", { length: 255 }),
  heroImageLicense: varchar("hero_image_license", { length: 64 }),
  heroImageLicenseUrl: text("hero_image_license_url"),
  heroImageAlt: varchar("hero_image_alt", { length: 255 }),
  heroImageUpdatedAt: timestamp("hero_image_updated_at", {
    withTimezone: true,
  }),
});

export const locationCatalogImports = pgTable("location_catalog_imports", {
  dataset: varchar("dataset", { length: 64 }).primaryKey(),
  checksum: varchar("checksum", { length: 64 }).notNull(),
  importedAt: timestamp("imported_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const airports = pgTable(
  "airports",
  {
    id: integer("id").primaryKey(),
    ident: varchar("ident", { length: 16 }).notNull().unique(),
    type: varchar("type", { length: 32 }).notNull(),
    name: varchar("name", { length: 200 }).notNull(),
    municipality: varchar("municipality", { length: 160 }),
    countryCode: varchar("country_code", { length: 2 })
      .notNull()
      .references(() => countries.code, { onDelete: "restrict" }),
    iataCode: varchar("iata_code", { length: 3 }),
    icaoCode: varchar("icao_code", { length: 4 }),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    scheduledService: boolean("scheduled_service").default(false).notNull(),
    keywords: text("keywords"),
    searchText: text("search_text").notNull(),
    priority: integer("priority").default(0).notNull(),
  },
  (airport) => [
    index("airports_country_code_idx").on(airport.countryCode),
    index("airports_iata_code_idx").on(airport.iataCode),
  ],
);

export const geoPlaces = pgTable("geo_places", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 160 }).notNull(),
  type: varchar("type", { length: 32 }).notNull(),
  countryCode: varchar("country_code", { length: 2 }).notNull(),
  parentId: uuid("parent_id"),
});

export const trips = pgTable(
  "trips",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    creatorId: uuid("creator_id")
      .references(() => users.id)
      .notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    slug: varchar("slug", { length: 180 }).notNull().unique(),
    originPlaceId: uuid("origin_place_id").references(() => geoPlaces.id),
    destinationPlaceId: uuid("destination_place_id").references(
      () => geoPlaces.id,
    ),
    originCountryCode: varchar("origin_country_code", { length: 2 }).references(
      () => countries.code,
    ),
    originAirportId: integer("origin_airport_id").references(() => airports.id),
    destinationCountryCode: varchar("destination_country_code", {
      length: 2,
    }).references(() => countries.code),
    destinationAirportId: integer("destination_airport_id").references(
      () => airports.id,
    ),
    destinationAnywhere: boolean("destination_anywhere")
      .default(false)
      .notNull(),
    departureDate: date("departure_date"),
    returnDate: date("return_date"),
    flexibleMonth: date("flexible_month"),
    visibility: tripVisibility("visibility").default("public").notNull(),
    status: tripStatus("status").default("draft").notNull(),
    maxParticipants: integer("max_participants"),
    budget: numeric("budget", { precision: 12, scale: 2 }),
    currency: varchar("currency", { length: 3 }).default("EUR").notNull(),
    description: text("description").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (trip) => [
    index("trips_creator_id_idx").on(trip.creatorId),
    index("trips_status_departure_idx").on(trip.status, trip.departureDate),
    index("trips_status_created_id_idx").on(
      trip.status,
      trip.createdAt,
      trip.id,
    ),
    index("trips_origin_country_idx").on(trip.originCountryCode),
    index("trips_origin_airport_idx").on(trip.originAirportId),
    index("trips_destination_country_idx").on(trip.destinationCountryCode),
    index("trips_destination_airport_idx").on(trip.destinationAirportId),
  ],
);

export const tripParticipants = pgTable(
  "trip_participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: tripParticipantStatus("status").notNull(),
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    respondedBy: uuid("responded_by").references(() => users.id, {
      onDelete: "set null",
    }),
  },
  (participant) => [
    uniqueIndex("trip_participants_trip_user_uidx").on(
      participant.tripId,
      participant.userId,
    ),
    index("trip_participants_user_status_idx").on(
      participant.userId,
      participant.status,
    ),
    index("trip_participants_trip_status_idx").on(
      participant.tripId,
      participant.status,
    ),
  ],
);

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (conversation) => [
    uniqueIndex("conversations_trip_id_uidx").on(conversation.tripId),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    kind: messageKind("kind").default("message").notNull(),
    systemAction: text("system_action"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (message) => [
    index("messages_conversation_created_idx").on(
      message.conversationId,
      message.createdAt,
    ),
    index("messages_sender_created_idx").on(
      message.senderId,
      message.createdAt,
    ),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => users.id, {
      onDelete: "set null",
    }),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    joinRequestId: uuid("join_request_id").references(
      () => tripParticipants.id,
      { onDelete: "set null" },
    ),
    type: notificationType("type").notNull(),
    preview: varchar("preview", { length: 180 }),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (notification) => [
    index("notifications_user_created_idx").on(
      notification.userId,
      notification.createdAt,
    ),
    index("notifications_user_read_idx").on(
      notification.userId,
      notification.readAt,
    ),
  ],
);

export const pushDevices = pgTable(
  "push_devices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mobileSessionId: uuid("mobile_session_id").references(
      () => mobileSessions.id,
      { onDelete: "cascade" },
    ),
    expoPushToken: varchar("expo_push_token", { length: 255 }).notNull(),
    platform: varchar("platform", { length: 16 }).notNull(),
    locale: varchar("locale", { length: 5 }).default("es").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (device) => [
    uniqueIndex("push_devices_token_uidx").on(device.expoPushToken),
    index("push_devices_user_idx").on(device.userId),
    index("push_devices_mobile_session_idx").on(device.mobileSessionId),
  ],
);

export const tripNotificationPreferences = pgTable(
  "trip_notification_preferences",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    chatMuted: boolean("chat_muted").default(false).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (preference) => [
    primaryKey({ columns: [preference.userId, preference.tripId] }),
  ],
);

export const tripLinks = pgTable(
  "trip_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 80 }).notNull(),
    type: tripLinkType("type").notNull(),
    originalUrl: text("original_url").notNull(),
    affiliateUrl: text("affiliate_url"),
    affiliateStatus: affiliateLinkStatus("affiliate_status")
      .default("pending_review")
      .notNull(),
    position: integer("position").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (link) => [
    index("trip_links_trip_id_position_idx").on(link.tripId, link.position),
  ],
);

export const affiliateClicks = pgTable(
  "affiliate_clicks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tripLinkId: uuid("trip_link_id")
      .notNull()
      .references(() => tripLinks.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    userAgent: varchar("user_agent", { length: 512 }),
    ipHash: varchar("ip_hash", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (click) => [
    index("affiliate_clicks_link_created_idx").on(
      click.tripLinkId,
      click.createdAt,
    ),
  ],
);
