import {redirect} from "next/navigation";
import {sectionAccess} from "@/lib/server/session";
import {rollout,viewScope} from "@/lib/server/rollout";
import {destination,withDestination} from "@/lib/destination";
import Market from "./market";
export const metadata={title:"Marketplace"};
export default async function MarketPage({searchParams}:{searchParams:Promise<{item?:string}>}){
 if(!rollout().market)redirect("/wall");
 const q=await searchParams, next=destination("/market?item="+q.item)||"/market";
 const user=await sectionAccess(true,true);
 if(!user)redirect("/access?reauth=1&next="+encodeURIComponent(next));
 if(user.failed)return <p role="alert">Unable to check your profile. <a href={next}>Retry</a></p>;
 if(!user.complete)redirect(withDestination("/account",next));
 const scope=await viewScope("market",user.id);
 return <Market key={scope} scope={scope} initial={next==="/market"?"":q.item!}/>;
}
