// Separate offline entry. No Next route, public assets, env loading or session access.
const {webpack}=require("next/dist/compiled/webpack/webpack");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"afterhours-"));
const read=p=>fs.readFileSync(p,"utf8");
const css=(read("src/app/theme.css")+read("src/app/events/scene.css")+read("src/app/wall/wall.css")+read("src/app/dating/rendezvous.css")+read("src/app/admin/campus.css")).replace(/url\("([^"]+)"\)/g,(_,file)=>{
 const type=file.endsWith(".svg")?"image/svg+xml":file.endsWith(".woff2")?"font/woff2":"image/webp";
 return 'url("data:'+type+';base64,'+fs.readFileSync(file.startsWith("/")?"public"+file:"review/"+file).toString("base64")+'")';
});
webpack({mode:"production",entry:"./review/campus-entry.tsx",output:{path:tmp,filename:"app.js"},
 resolve:{alias:{"@":path.resolve("src")},extensions:[".tsx",".ts",".js",".mjs"]},
 module:{rules:[{test:/\.css$/,type:"asset/source"},{test:/\.tsx?$/,loader:path.resolve("review/loader.cjs")}]},
 optimization:{minimize:false},devtool:false},(err,result)=>{
 if(err||result.hasErrors())throw err||Error(result.toString({all:false,errors:true}));
 const js=read(path.join(tmp,"app.js")).replace(/<\/script/gi,"<\\/script");
 const licenses=["react","react-dom","lucide-react"].map(lib=>read("node_modules/"+lib+"/LICENSE")).join("\n").replace(/--/g,"—");
 fs.writeFileSync("AfterHours-M15.html",`<!doctype html><html lang="en"><meta charset="UTF-8">
 <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src data: blob:;font-src data:;style-src 'unsafe-inline';script-src 'unsafe-inline';form-action 'none';base-uri 'none'">
 <title>AfterHours · Test campus · Fictional accounts</title><style>${css}</style>
 <div id="app"></div><script>${js}</script><!--${licenses}\n${[read("public/fonts/dm-sans-LICENSE.txt"),read("public/fonts/lora-LICENSE.txt")].join("\n").replace(/--/g,"—")}--></html>`);
 fs.rmSync(tmp,{recursive:true,force:true});
});
