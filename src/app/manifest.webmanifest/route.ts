import type { MetadataRoute } from 'next'

// Merge with app/manifest.ts. Preserve an existing installed id if different.
// Assumes canonical HTTPS origin at the root and the legacy id "/".
// The launch handler MUST take /?launch=1 through the new session gate.
function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: 'Shinzo', short_name: 'Shinzo', lang: 'en-IN',
    description: 'Dates, plans & campus buzz.',
    start_url: '/?launch=1', scope: '/', display: 'standalone',
    background_color: '#C6FC05', theme_color: '#FFFFFF',
    icons: [
      {src:'/shinzo/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
      {src:'/shinzo/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},
      {src:'/shinzo/maskable-192.png',sizes:'192x192',type:'image/png',purpose:'maskable'},
      {src:'/shinzo/maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}
    ]
  }
}

export const dynamic="force-static";
export function GET(){
  return Response.json(manifest(),{headers:{"Content-Type":"application/manifest+json"}});
}
