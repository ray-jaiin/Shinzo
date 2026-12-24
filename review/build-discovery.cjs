// Separate offline entry. No Next route, public assets, env loading or session access.
const {webpack}=require("next/dist/compiled/webpack/webpack");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"afterhours-"));
const read=p=>fs.readFileSync(p,"utf8");
const css=(read("src/app/theme.css")+read("review/review.css")+read("src/app/globals.css").split(".rv legend").map((s,i)=>i?".rv legend"+s:"").join("")+read("src/app/dating/rendezvous.css")+"fieldset{min-width:0;border:0;padding:0;margin:0}footer{border-top:1px solid var(--line);min-height:60px}button{cursor:pointer}.reviewbar{gap:12px;font-size:11px}.reviewbar button{font-size:11px;display:block;min-height:36px}.reviewbar{height:38px}.board{height:calc(100dvh - 38px)}").replace(/url\("([^"]+)"\)/g,(_,file)=>{
 const type=file.endsWith(".svg")?"image/svg+xml":file.endsWith(".woff2")?"font/woff2":"image/webp";
 return 'url("data:'+type+';base64,'+fs.readFileSync(file.startsWith("/")?"public"+file:"review/"+file).toString("base64")+'")';
});
async function build(){
 webpack({mode:"production",entry:"./review/discovery.tsx",
 output:{path:tmp,filename:"app.js"},
 resolve:{alias:{"@":path.resolve("src")},extensions:[".json",".tsx",".ts",".js",".mjs"]},
 module:{rules:[{test:/\.css$/,type:"asset/source"},{test:/\.tsx?$/,loader:path.resolve("review/loader.cjs")}]},
 optimization:{minimize:false},devtool:false},(err,result)=>{
 if(err||result.hasErrors())throw err||Error(result.toString({all:false,errors:true}));
 const js=read(path.join(tmp,"app.js")).replace(/<\/script/gi,"<\\/script");
 const licenses=["react","react-dom","lucide-react"].map(lib=>read("node_modules/"+lib+"/LICENSE")).join("\n").replace(/--/g,"—");
 fs.writeFileSync("AfterHours-Discovery.html",`<!doctype html><html lang="en"><meta charset="UTF-8">
 <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src data: blob:;font-src data:;style-src 'unsafe-inline';script-src 'unsafe-inline';form-action 'none';base-uri 'none'">
 <title>AfterHours · Discovery walkthrough</title><style>${css}</style>
 <div id="app"></div><script>${js}</script><!--${read("public/fonts/lora-LICENSE.txt").replace(/--/g,"—")}
${licenses}\n${read("public/fonts/dm-sans-LICENSE.txt").replace(/--/g,"—")}--></html>`);
 fs.rmSync(tmp,{recursive:true,force:true});
});
}
build().catch(error=>{console.error(error);process.exitCode=1});
