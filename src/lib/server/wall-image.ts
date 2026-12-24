import sharp from "sharp";


export async function wallImage(file:File){
 if(!["image/webp","image/png","image/jpeg"].includes(file.type)||!file.size||file.size>2097152)return;
 const img=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:16000000,failOn:"warning"});
 const info=await img.metadata();
 if("image/"+info.format!==file.type||(info.pages??1)!==1)return;
 const bytes=await img.rotate().resize({width:1440,height:1440,fit:"inside",withoutEnlargement:true}).webp({quality:85}).toBuffer();
 if(bytes.length<=2097152)return bytes;
}
