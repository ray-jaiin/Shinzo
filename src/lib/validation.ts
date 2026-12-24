export function campusEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9._+-]{0,63}@nsut\.ac\.in$/.test(email) &&
    !email.includes("..") && !email.includes(".@") ? email : null;
}
export const validCode = (value: unknown): value is string =>
  typeof value === "string" && /^\d{6,10}$/.test(value);

export const homes = ["Day scholar", "Hostel", "PG / rented accommodation"];
export const emptyProfile = {
  display_name: "", programme: null as string | null, graduation_year: null as number | null,
  bio: "", interests: [] as string[], living: null as string | null,
  show_living: false, show_photo: false, share_intro: false, complete: false
};
export type Profile = typeof emptyProfile;
export function validateProfile(input: unknown, programmes: string[], year: number): Profile | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const p = input as Profile;
  if (Object.keys(p).some(k => !Object.hasOwn(emptyProfile,k)) ||
    typeof p.display_name !== "string" || p.display_name.length > 60 || /[@\x00-\x1f]/.test(p.display_name) ||
    typeof p.bio !== "string" || p.bio.length > 280 ||
    (p.programme !== null && !programmes.includes(p.programme)) ||
    (p.graduation_year !== null && (!Number.isInteger(p.graduation_year) ||
      p.graduation_year < year || p.graduation_year > year+8)) ||
    (p.living !== null && !homes.includes(p.living)) || (p.show_living && !p.living) ||
    ![p.show_photo,p.show_living,p.share_intro,p.complete].every(v=>typeof v === "boolean") ||
    !Array.isArray(p.interests) || p.interests.length>8 ||
    p.interests.some(x=>typeof x !== "string" || !x.trim() || x.length > 30 || /[,\x00-\x1f]/.test(x)) ||
    (p.complete && (p.display_name.trim().length<2 || !p.programme || !p.graduation_year))) return null;
  return {...p, display_name:p.display_name.trim(), bio:p.bio.trim(),
    interests:[...new Set(p.interests.map(x=>x.trim()))]};
}
