import {
  pgTable,
  pgEnum,
  uuid,
  text,
  timestamp,
  doublePrecision,
  integer,
  boolean,
  index,
  uniqueIndex
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// --- Enums ---
export const postStatusEnum = pgEnum("post_status", [
  "open",
  "pending_approval",
  "closed",
  "expired",
  "completed",
]);

export const requestStatusEnum = pgEnum("request_status", [
  "pending",
  "approved",
  "rejected",
  "cancelled",
  // After approval: the poster said the picker never came (missed), or the
  // picker said they can't make it (withdrawn). Either puts the food back.
  "missed",
  "withdrawn",
  // Waited too long for the poster's answer (jobs/requestTimeout.ts), or the
  // pickup time ran out while it waited (jobs/expiry.ts).
  "timed_out",
]);

export const foodDietEnum = pgEnum("food_diet", ["veg", "egg", "non_veg"]);

export const notificationTypeEnum = pgEnum("notification_type", [
  "request_received",
  "request_cancelled",
  "request_approved",
  "request_rejected",
  "pickup_withdrawn",
  "pickup_reopened",
  "request_timed_out",
  "pickup_thanked",
]);

// --- Users ---
export const users = pgTable("users", {
  id:           uuid("id").primaryKey().defaultRandom(),
  name:         text("name").notNull(),
  email:        text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  phone:        text("phone").notNull(),
  locationText: text("location_text"),
  description:  text("description"),
  avatarUrl:    text("avatar_url"),
  // The default avatar they picked instead of uploading a photo (an id from
  // lib/avatarPresets.ts). Null: none picked, the app draws one from the id.
  avatarPreset: text("avatar_preset"),
  emailVerified:      boolean("email_verified").notNull().default(false),
  // Google's stable id for this person (the token's `sub`), set when they sign
  // in with Google. Matched on this, not the email, which Google lets people
  // change. See routes/auth.ts's /google.
  googleSub:          text("google_sub"),
  // When this person agreed to the Terms and Privacy Policy (and confirmed
  // they're 18 or older) at sign-up, and which version. Null for accounts
  // made before the policies existed.
  termsAcceptedAt:    timestamp("terms_accepted_at"),
  termsVersion:       text("terms_version"),
  verificationToken:  text("verification_token"),
  verificationTokenExpiry: timestamp("verification_token_expiry"),
  resetToken:         text("reset_token"),
  resetTokenExpiry:   timestamp("reset_token_expiry"),
  isDemo:       boolean("is_demo").notNull().default(false),
  demoExpiresAt: timestamp("demo_expires_at"),
  // Carried in every session token and checked on each request: bumping it
  // (a password reset) ends every session signed before. See middleware/auth.ts.
  tokenVersion: integer("token_version").notNull().default(0),
  // A deleted account is kept, hidden, for 30 days (jobs/deletedAccountPurge.ts
  // then erases it); see lib/domain/deleteAccount.ts.
  isDeleted:    boolean("is_deleted").notNull().default(false),
  deletedAt:    timestamp("deleted_at"),
  // Suspended by an admin: can't log in, every session ends, and their posts
  // are hidden like a deleted account's (postIsVisible). The reason is the
  // admin's own note, never shown to anyone else.
  suspendedAt:     timestamp("suspended_at"),
  suspendedReason: text("suspended_reason"),
  createdAt:    timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  // One live account per email. A deleted account keeps its email, so the
  // same person can sign up again as a new account straight away.
  uniqueIndex("users_email_active_idx").on(table.email).where(sql`${table.isDeleted} = false`),
  uniqueIndex("users_google_sub_active_idx").on(table.googleSub).where(sql`${table.isDeleted} = false`),
]);

// --- Food Posts ---
export const foodPosts = pgTable("food_posts", {
  id:                uuid("id").primaryKey().defaultRandom(),
  posterId:          uuid("poster_id").notNull().references(() => users.id),
  title:             text("title").notNull(),
  description:       text("description"),
  photoUrl:          text("photo_url"),
  pickupLat:         doublePrecision("pickup_lat").notNull(),
  pickupLng:         doublePrecision("pickup_lng").notNull(),
  pickupWindowStart: timestamp("pickup_window_start").notNull(),
  pickupWindowEnd:   timestamp("pickup_window_end").notNull(),
  status:            postStatusEnum("status").notNull().default("open"),
  approvedRequestId: uuid("approved_request_id"),             // set after approval
  seededForUserId:   uuid("seeded_for_user_id").references(() => users.id),
  isDemo:            boolean("is_demo").notNull().default(false),
  demoExpiresAt:     timestamp("demo_expires_at"),
  clientKey:         uuid("client_key"),                      // from the post form, see below
  // Marked collected by the expiry job rather than the poster: an approved
  // pickup nobody closed (jobs/expiry.ts). Kept apart so a count of food
  // shared can tell a confirmed pickup from an assumed one.
  autoCompleted:     boolean("auto_completed").notNull().default(false),
  // Asked on the post form from November 2026, so null on older posts.
  diet:              foodDietEnum("diet"),
  servings:          integer("servings"),
  cookedAt:          timestamp("cooked_at"),
  bringContainer:    boolean("bring_container").notNull().default(false),
  // Taken down by an admin: hidden everywhere, like a deleted account's posts.
  removedAt:         timestamp("removed_at"),
  createdAt:         timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  // Feed query (posts.ts) and the expiry cron (jobs/expiry.ts) both filter
  // on exactly this pair.
  index("food_posts_status_window_end_idx").on(table.status, table.pickupWindowEnd),
  index("food_posts_poster_id_idx").on(table.posterId),
  // One post per submission of the form: a retried submit finds the post it
  // already made instead of creating a duplicate. Posts without a key (made
  // before it existed) don't conflict, since NULLs are never equal.
  uniqueIndex("food_posts_poster_client_key_idx").on(table.posterId, table.clientKey),
]);

// --- Pickup Requests ---
export const pickupRequests = pgTable("pickup_requests", {
  id:         uuid("id").primaryKey().defaultRandom(),
  postId:     uuid("post_id").notNull().references(() => foodPosts.id),
  pickerId:   uuid("picker_id").notNull().references(() => users.id),
  pickerName: text("picker_name").notNull(),
  selfieUrl:  text("selfie_url"),
  etaMinutes: integer("eta_minutes").notNull(),
  status:     requestStatusEnum("status").notNull().default("pending"),
  approvedAt: timestamp("approved_at"),                        // null for approvals made before it existed
  // Each side's own choice to show their phone number to the other, only
  // while the approved pickup is on (GET /posts/:id).
  pickerSharesPhone: boolean("picker_shares_phone").notNull().default(false),
  posterSharesPhone: boolean("poster_shares_phone").notNull().default(false),
  // The picker confirming they collected the food, with an optional note of
  // thanks shown to the poster.
  pickedUpAt:    timestamp("picked_up_at"),
  thankYouNote:  text("thank_you_note"),
  isDemo:     boolean("is_demo").notNull().default(false),
  demoExpiresAt: timestamp("demo_expires_at"),
  createdAt:  timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("pickup_requests_post_id_idx").on(table.postId),
  index("pickup_requests_picker_id_idx").on(table.pickerId),
  index("pickup_requests_pending_created_at_idx").on(table.createdAt).where(sql`${table.status} = 'pending'`),
]);

// --- Notifications ---
export const notifications = pgTable("notifications", {
  id:        uuid("id").primaryKey().defaultRandom(),
  userId:    uuid("user_id").notNull().references(() => users.id),
  postId:    uuid("post_id").references(() => foodPosts.id, { onDelete: "set null" }),
  type:      notificationTypeEnum("type"),
  message:   text("message").notNull(),
  read:      boolean("read").notNull().default(false),
  isDemo:    boolean("is_demo").notNull().default(false),
  demoExpiresAt: timestamp("demo_expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("notifications_user_id_idx").on(table.userId),
]);
// --- Revoked sessions ---
// Session tokens logged out before they expired, by the token's id (its
// jti claim): authMiddleware refuses them. A row is only needed until the
// token would have expired anyway; a nightly job removes it then.
export const revokedSessions = pgTable("revoked_sessions", {
  jti:       uuid("jti").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
}, (table) => [
  index("revoked_sessions_expires_at_idx").on(table.expiresAt),
]);

// --- Push subscriptions ---
// One per browser that turned notifications on (lib/notifications/push.ts).
// The endpoint is unique: the same browser signing in as someone else moves
// its subscription to them rather than notifying both.
export const pushSubscriptions = pgTable("push_subscriptions", {
  id:        uuid("id").primaryKey().defaultRandom(),
  userId:    uuid("user_id").notNull().references(() => users.id),
  endpoint:  text("endpoint").notNull(),
  p256dh:    text("p256dh").notNull(),
  auth:      text("auth").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("push_subscriptions_endpoint_idx").on(table.endpoint),
  index("push_subscriptions_user_id_idx").on(table.userId),
]);

// --- Reports ---
// Someone reporting a post (and so its poster), or a poster reporting the
// person who asked for their food. Emailed to whoever runs Jyo to act on.
// One per reporter, person and post: reporting the same thing again changes
// nothing. The post's title is copied, and the link to the post cleared if
// it's deleted, so deleting a post neither fails nor erases the report.
// Erasing either account erases the report (cascade).
export const reportReasonEnum = pgEnum("report_reason", ["unsafe_food", "misleading", "money", "harassment", "other"]);

export const reports = pgTable("reports", {
  id:             uuid("id").primaryKey().defaultRandom(),
  reporterId:     uuid("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  reportedUserId: uuid("reported_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  postId:         uuid("post_id").references(() => foodPosts.id, { onDelete: "set null" }),
  postTitle:      text("post_title").notNull(),
  reason:         reportReasonEnum("reason").notNull(),
  details:        text("details"),
  resolvedAt:     timestamp("resolved_at"),                     // an admin dealt with it
  createdAt:      timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("reports_reporter_reported_post_idx").on(table.reporterId, table.reportedUserId, table.postId),
  index("reports_reported_user_id_idx").on(table.reportedUserId),
]);

// --- Blocks ---
// Either side of a block stops seeing the other's posts and can't ask for
// their food. The label is what the blocker saw ("Shared “Veg pulao”"), so
// their list of blocked people needs no other person's account details.
// Erasing either account erases the block (cascade).
export const blocks = pgTable("blocks", {
  id:        uuid("id").primaryKey().defaultRandom(),
  blockerId: uuid("blocker_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  blockedId: uuid("blocked_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  label:     text("label").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("blocks_blocker_blocked_idx").on(table.blockerId, table.blockedId),
  index("blocks_blocked_id_idx").on(table.blockedId),
]);
