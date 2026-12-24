import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { portrait } from "../src/lib/portrait.ts";
import { campusEmail, validCode, validateProfile, emptyProfile } from "../src/lib/validation.ts";

test("email syntax, allowed domain and OTP format",()=>{
  assert.equal(campusEmail(" Test@NSUT.AC.IN "), "test@nsut.ac.in");
  for(const e of [null, "", "a@nsut.ac.in.invalid","a@x.nsut.ac.in","a@@nsut.ac.in","a..b@nsut.ac.in","a@other.invalid"])
    assert.equal(campusEmail(e),null);
  assert.ok(validCode("012345"));
  assert.ok(!validCode("12 34"));
});
test("owner and visibility cannot be forged through profile input",()=>{
  const parse=p=>validateProfile({...emptyProfile,...p},["Biotechnology"],2026);
  assert.ok(parse({}));
  for(const p of [{user_id:"other"},{role:"admin"},{complete:true},{bio:"x".repeat(281)},
    {show_living:true},{show_photo:"true"},{graduation_year:2000},{programme:"not approved"},{interests:Array(9).fill("x")}])
    assert.equal(parse(p),null);
  assert.ok(parse({display_name:"QA",programme:"Biotechnology",graduation_year:2027,complete:true}));
});
test("photo validation rejects unsupported, corrupt, mismatched and oversized files",async()=>{
  const png=await sharp({create:{width:900,height:800,channels:3,background:"navy"}}).png().toBuffer();
  const result=await sharp(await portrait(png,"image/png")).metadata();
  assert.equal(result.format,"webp"); assert.equal(result.width,768); assert.equal(result.exif,undefined);
  for(const [bytes,mime] of [[png,"image/jpeg"],[png,"image/svg+xml"],[Buffer.from("x"),"image/png"],[Buffer.alloc(2097153),"image/webp"]])
    await assert.rejects(portrait(bytes,mime));
});
