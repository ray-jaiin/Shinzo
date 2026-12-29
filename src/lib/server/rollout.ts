import "server-only";
import {createHash} from "node:crypto";
import {cookies} from "next/headers";
export async function viewScope(area:string,id:string){
 const key=createHash("sha256").update(area+":nsut:"+id)
 for(const c of (await cookies()).getAll())if(c.name.startsWith("ah-session"))key.update(c.value)
 return key.digest("hex")
}
export function rollout(){
 const nav=process.env.AH_NAV_V3==="1";
 return {nav, market:nav&&process.env.AH_MARKET==="1",dating:process.env.AH_RENDEZVOUS_V3==="1"&&process.env.AH_RV_HOLD!=="1"};
}
