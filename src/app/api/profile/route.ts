import {nameSuggestion} from "@/shinzo/core"
import { allowed, fail, member, reply } from "@/lib/server/session";
import { emptyProfile, validateProfile } from "@/lib/validation";

const columns = Object.keys(emptyProfile).join(",");
async function handle(req: Request) {
  if (!allowed(req)) return fail("Staging access only.",403);
  const auth = await member();
  if (!auth) return fail("Please sign in again.",401);
  const {db,id} = auth;
  const year = Number(new Intl.DateTimeFormat("en-IN",{year:"numeric",timeZone:"Asia/Kolkata"}).format(new Date()));
  const programmesQuery=()=>db.from("ah_programmes").select("name").order("name");
  if (req.method === "PUT") {
    const list=await programmesQuery();
    if (list.error) return fail("Programme settings unavailable.",503);
    const programmes=list.data.map(x=>x.name as string);
    if (!req.headers.get("content-type")?.startsWith("application/json") ||
        Number(req.headers.get("content-length")) > 8192) return fail("Invalid request.");
    const profile = validateProfile(await req.json().catch(()=>null),programmes,year);
    if (!profile) return fail("Check your name, programme, year and interests. Use up to eight interests of 30 characters each.");
    const saved = await db.from("ah_profiles").upsert({...profile,user_id:id}).select(columns).single();
    if (saved.error) return fail("Your changes weren’t saved. Check your connection and try again.",503);
    return reply({profile:saved.data});
  }
  const [record,photos,list] = await Promise.all([
    db.from("ah_profiles").select(columns).eq("user_id",id).maybeSingle(),
    db.storage.from("ah-portraits").list(id,{limit:1,search:"portrait.webp"}),
    programmesQuery()
  ]);
  if (list.error) return fail("Programme settings unavailable.",503);
  const programmes=list.data.map(x=>x.name as string);
  if (record.error) return fail("Profile unavailable. Try again.",503);
  return reply({suggestion:!(record.data as unknown as typeof emptyProfile)?.complete?nameSuggestion(auth.verifiedEmail):"",profile:record.data ?? emptyProfile,programmes,year,
    photo:photos.data?.some(x=>x.name==="portrait.webp") ?? false, storageError:!!photos.error});
}
async function route(req: Request) {
  try { return await handle(req); } catch { return fail("Profile service unavailable.",503); }
}
export {route as GET,route as PUT};
