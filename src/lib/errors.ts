const COPY: Record<string, string> = {
  signed_out: "Log in to keep going.",
  no_profile: "Finish setting up your profile first.",
  suspended: "This account is suspended, so it can’t do that.",
  underage: "RateMyFit is only for people aged 18 and over.",
  bad_birthdate: "Enter your full date of birth.",
  terms_required: "Agree to the terms to continue.",
  bad_username: "Use 3 to 20 letters, numbers or underscores.",
  username_taken: "That username is taken. Try another.",
  profile_exists: "You already have a profile.",
  not_found: "That profile isn’t available any more.",
  own_profile: "You can’t rate yourself.",
  already_rated: "You’ve already rated this person.",
  bad_score: "Pick a score from 1 to 10.",
  slow_down: "You’re going very fast. Take a minute, then carry on.",
  too_many_photos: "You’ve reached the photo limit. Delete one to add another.",
  not_allowed: "You don’t have access to that.",
  consent_required: "Confirm the photo is yours to post.",
  photo_too_big: "That photo is too large. Try one under 4 MB.",
  photo_too_small: "That photo is too small. Use one at least 400 by 500 pixels.",
  photo_sideways: "Use an upright photo. Wide ones get cropped too much.",
  photo_unreadable: "That file can’t be read. Use a JPEG, PNG or WebP photo.",
};

export function errorCode(error: { message?: string } | null | undefined) {
  const m = error?.message ?? "";
  return m in COPY ? m : "unknown";
}
export function errorCopy(code: string) {
  return COPY[code] ?? "That didn’t work. Check your connection and try again.";
}
