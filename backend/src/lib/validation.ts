import { z } from "zod";
import { cursorSchema, limitSchema, searchSchema } from "./pagination.js";
import { AVATAR_PRESET_IDS } from "./avatarPresets.js";

// ─────────────────────────────────────────────────────────────────────────────
// Field rules. frontend/src/lib/validation.ts defines the same `fields`, rule
// for rule and message for message, so a user sees the same wording whether
// the browser or the API rejects their input. validation.parity.test.ts fails
// CI if the two ever disagree. Change a rule here → change it there too.
//
// The API is the real boundary — anyone can call it without our frontend —
// so these are what actually protect the data. The frontend copy only exists
// to give faster, field-level feedback.
// ─────────────────────────────────────────────────────────────────────────────
export const fields = {
  acceptTerms: z.literal(true, "Agree to the Terms and Privacy Policy to sign up"),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100, "Name is too long"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: z.string().trim().regex(/^\d{10}$/, "Enter a valid 10-digit phone number"),
  // bcrypt only uses a password's first 72 bytes and silently ignores the
  // rest, so the limit is in bytes, not characters: 72 English letters, but
  // only 24 in Telugu (3 bytes each).
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .refine((p) => new TextEncoder().encode(p).length <= 72, "Password is too long"),
  loginPassword: z.string().min(1, "Enter your password"),
  locationText: z.string().trim().max(200, "Area is too long"),
  about: z.string().trim().max(500, "About you is too long"),
  etaMinutes: z
    .number({ error: "Enter how many minutes you need" })
    .int("Enter whole minutes")
    .min(1, "Enter at least 1 minute")
    .max(180, "It must be 180 minutes or less"),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(100, "Title is too long"),
  description: z.string().trim().max(500, "Description is too long"),
  diet: z.enum(["veg", "egg", "non_veg"], "Choose veg, egg or non-veg"),
  reportReason: z.enum(["unsafe_food", "misleading", "money", "harassment", "other"], "Choose a reason"),
  reportDetails: z.string().trim().max(500, "Keep it under 500 characters"),
  thanksNote: z.string().trim().max(200, "Keep it under 200 characters"),
  servings: z
    .number({ error: "Enter how many people it serves" })
    .int("Enter a whole number")
    .min(1, "Enter at least 1")
    .max(50, "It must be 50 or less"),
};

// ─── Auth ────────────────────────────────────────────────────────────────────
export const registerSchema = z.object({
  name: fields.name,
  email: fields.email,
  phone: fields.phone,
  password: fields.newPassword,
  acceptTerms: fields.acceptTerms,
});

export const loginSchema = z.object({
  email: fields.email,
  password: fields.loginPassword,
});

// Deleting your account asks for your password again, so a session left
// open on someone else's phone can't be used to do it.
export const deleteAccountSchema = z.object({
  password: fields.loginPassword,
});

// Sign in with Google: the token Google issued, plus the two things Google
// doesn't know and a new account needs (the phone number and agreeing to the
// Terms), sent on a second call once the person has filled them in.
export const googleSignInSchema = z.object({
  credential: z.string().min(1, "Missing Google sign-in").max(4096, "Invalid Google sign-in"),
  phone: fields.phone.optional(),
  acceptTerms: z.literal(true, "Agree to the Terms and Privacy Policy to sign up").optional(),
});

// Deleting works with the password or, for an account that signs in with
// Google, a fresh Google token proving it's still them.
export const deleteAccountRequestSchema = z
  .object({
    password: fields.loginPassword.optional(),
    credential: z.string().min(1).max(4096).optional(),
  })
  .refine((body) => body.password !== undefined || body.credential !== undefined, {
    path: ["password"],
    message: "Enter your password",
  });

export const forgotPasswordSchema = z.object({
  email: fields.email,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  password: fields.newPassword,
});

export const resendVerificationSchema = z.object({
  email: fields.email,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1, "Verification token is required"),
});

// ─── Profile ─────────────────────────────────────────────────────────────────
// Every field optional: PATCH /users/me updates only what it's sent.
export const updateProfileSchema = z.object({
  name: fields.name.optional(),
  phone: fields.phone.optional(),
  locationText: fields.locationText.optional(),
  description: fields.about.optional(),
});

// Choosing a default avatar in place of a photo.
export const chooseAvatarSchema = z.object({
  preset: z.enum(AVATAR_PRESET_IDS, "Choose one of the avatars shown"),
});

// ─── Pickup request ──────────────────────────────────────────────────────────
export const createRequestSchema = z.object({
  postId: z.uuid("Invalid post ID"),
  pickerName: fields.name,
  selfieUrl: z.url("Invalid selfie URL").optional(),
  etaMinutes: fields.etaMinutes,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  sharePhone: z.boolean().optional(),
});

export const updateRequestSchema = z.object({
  sharePhone: z.boolean(),
});

// ─── Picked up, with thanks ──────────────────────────────────────────────────
export const thanksSchema = z.object({
  note: fields.thanksNote.optional(),
});

// ─── Report ──────────────────────────────────────────────────────────────────
export const reportSchema = z.object({
  reason: fields.reportReason,
  details: fields.reportDetails.optional(),
});

// ─── Feed ────────────────────────────────────────────────────────────────────
// A plain decimal number in range, from the query string: "13abc", "Infinity", "1e9"
// and an empty value are all refused (a bare parseFloat let them through,
// and a demo visitor's sample post is placed at these coordinates).
const queryCoordinate = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^-?\d+(\.\d+)?$/, "Must be a number")
    .transform(Number)
    .pipe(z.number().min(min).max(max));

export const feedQuerySchema = z.object({
  lat: queryCoordinate(-90, 90),
  lng: queryCoordinate(-180, 180),
});

// ─── My posts / My requests (paged) ─────────────────────────────────────────
export const myPostsQuerySchema = z.object({
  status: z.enum(["all", "active", "collected", "ended"]).default("all"),
  search: searchSchema.optional(),
  cursor: cursorSchema.optional(),
  limit: limitSchema.optional(),
});

export const myRequestsQuerySchema = z.object({
  status: z.enum(["all", "waiting", "approved", "collected", "declined", "cancelled"]).default("all"),
  search: searchSchema.optional(),
  cursor: cursorSchema.optional(),
  limit: limitSchema.optional(),
});

// ─── Create / edit post ──────────────────────────────────────────────────────
const postFields = {
  title: fields.title,
  description: fields.description.optional(),
  photoUrl: z.url("Invalid photo URL").optional(),
  pickupWindowStart: z.iso.datetime("Invalid start time"),
  pickupWindowEnd: z.iso.datetime("Invalid end time"),
};

type PickupWindow = { pickupWindowStart: string; pickupWindowEnd: string };

const endAfterStart = (data: PickupWindow) => new Date(data.pickupWindowEnd) > new Date(data.pickupWindowStart);
const endInFuture = (data: PickupWindow) => new Date(data.pickupWindowEnd) > new Date();

// Leftover food doesn't keep, so a pickup can't be set more than a week out.
// The frontend's validation.ts has the same limit, and its date picker stops
// there. The extra hour is slack for a device whose clock runs a little fast.
export const MAX_PICKUP_DAYS_AHEAD = 7;
const endWithinLimit = (data: PickupWindow) =>
  new Date(data.pickupWindowEnd).getTime() <= Date.now() + MAX_PICKUP_DAYS_AHEAD * 86_400_000 + 3_600_000;
const WITHIN_LIMIT = { message: `Pickup has to end within ${MAX_PICKUP_DAYS_AHEAD} days`, path: ["pickupWindowEnd"] };

// When the food was cooked: not in the future (a few minutes' slack for a
// phone clock running fast), and not more than a day ago.
const COOKED_SLACK_MS = 10 * 60_000;
const COOKED_MAX_AGE_MS = 24 * 3_600_000;
const cookedAt = z.iso.datetime("Invalid cooked time");
type Cooked = { cookedAt?: string };
const cookedNotFuture = (d: Cooked) => !d.cookedAt || new Date(d.cookedAt).getTime() <= Date.now() + COOKED_SLACK_MS;
const cookedRecently = (d: Cooked) => !d.cookedAt || new Date(d.cookedAt).getTime() >= Date.now() - COOKED_MAX_AGE_MS;
const NOT_FUTURE = { message: "That time hasn't happened yet", path: ["cookedAt"] };
const TOO_OLD = { message: "Food cooked more than a day ago can't be shared", path: ["cookedAt"] };

export const createPostSchema = z
  .object({
    ...postFields,
    diet: fields.diet,
    servings: fields.servings,
    cookedAt,
    bringContainer: z.boolean().optional(),
    pickupLat: z.number().min(-90).max(90),
    pickupLng: z.number().min(-180).max(180),
    // Made once per visit to the post form, so a retried submit can be
    // recognised. Optional: a page loaded before it existed doesn't send one.
    clientKey: z.uuid().optional(),
  })
  .refine(endAfterStart, { message: "End time must be after start time", path: ["pickupWindowEnd"] })
  .refine(endInFuture, { message: "End time must be in the future", path: ["pickupWindowEnd"] })
  .refine(endWithinLimit, WITHIN_LIMIT)
  .refine(cookedNotFuture, NOT_FUTURE)
  .refine(cookedRecently, TOO_OLD);

// The pickup spot can't be edited: it was checked against the service area
// when the post was made. Omitting photoUrl, description or a food detail keeps the current
// one, which is why editing is a PATCH rather than a PUT.
export const updatePostSchema = z
  .object({
    ...postFields,
    diet: fields.diet.optional(),
    servings: fields.servings.optional(),
    cookedAt: cookedAt.optional(),
    bringContainer: z.boolean().optional(),
  })
  .refine(endAfterStart, { message: "End time must be after start time", path: ["pickupWindowEnd"] })
  .refine(endInFuture, { message: "End time must be in the future", path: ["pickupWindowEnd"] })
  .refine(endWithinLimit, WITHIN_LIMIT)
  .refine(cookedNotFuture, NOT_FUTURE)
  .refine(cookedRecently, TOO_OLD);
