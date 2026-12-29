import type {MetadataRoute} from "next";

function manifest():MetadataRoute.Manifest {
  return {
    id:"/", name:"AfterHours", short_name:"AfterHours",
    description:"Meet, make plans and join conversations on campus.",
    lang:"en-IN", start_url:"/?launch=1",scope:"/",display:"standalone",
    theme_color:"#ffffff", background_color:"#ffffff",
    icons:[
      {src:"/ah2/brand/icon-maskable-192.png",sizes:"192x192",type:"image/png",purpose:"maskable"},
      {src:"/ah2/brand/icon-192.png",sizes:"192x192",type:"image/png",purpose:"any"},
      {src:"/ah2/brand/icon-512.png",sizes:"512x512",type:"image/png",purpose:"any"},
      {src:"/ah2/brand/icon-maskable-512.png",sizes:"512x512",type:"image/png",purpose:"maskable"}
    ]
  };
}

export const dynamic="force-static";
export function GET(){
  return Response.json(manifest(),{headers:{"Content-Type":"application/manifest+json"}});
}
