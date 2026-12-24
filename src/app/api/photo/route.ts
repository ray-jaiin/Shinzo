import { allowed, fail, member, privileged, reply } from "@/lib/server/session";
import { portrait } from "@/lib/portrait";

async function route(req: Request) {
  if (!allowed(req)) return fail("Staging access only.",403);
  try {
    const auth = await member();
    if (!auth) return fail("Please sign in again.",401);
    const path = auth.id + "/portrait.webp";
    if (req.method === "GET") {
      const file = await auth.db.storage.from("ah-portraits").download(path);
      if (file.error) return fail("No photo available.",404);
      return new Response(file.data,{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store"}});
    }
    const bucket = privileged().storage.from("ah-portraits");
    if (req.method === "DELETE") {
      // Revoke sharing first so a replacement cannot inherit the old setting.
      const {error}=await auth.db.from("ah_profiles").update({show_photo:false}).eq("user_id",auth.id);
      if(error)return fail("Unable to turn off photo sharing. Please retry.",503);
      const removed = await bucket.remove([path]);
      return removed.error ? fail("Photo sharing is off. Please retry removing the photo.",503) : reply({removed:true});
    }
    const size = Number(req.headers.get("content-length"));
    if (!size || size>2097152) return fail("Choose a photo up to 2 MB.",413);
    const clean = await portrait(Buffer.from(await req.arrayBuffer()),req.headers.get("content-type") ?? "")
      .catch(()=>null);
    if (!clean) return fail("Choose a still JPEG, PNG or WebP up to 2 MB and 16 megapixels.");
    const result = await bucket.upload(path,clean,{contentType:"image/webp",upsert:true,cacheControl:"0"});
    return result.error ? fail("Upload failed. Check Storage settings and try again.",503) : reply({uploaded:true});
  } catch { return fail("Photo service unavailable.",503); }
}
export {route as GET,route as PUT,route as DELETE};
