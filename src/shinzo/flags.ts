import "server-only"
export function features(){
 const boot=process.env.SZ_BOOT==="1"
 const identity=boot&&process.env.SZ_IDENTITY==="1"
 const wall=identity&&process.env.SZ_WALL==="1",scene=identity&&process.env.SZ_SCENE==="1"
 const activation=boot&&process.env.SZ_ACTIVATE==="1"
 const extras=["quotes","media","requests","best","predict","social","notices","solo","live","surveys"].filter(x=>process.env["SZ_"+x.toUpperCase()]==="1")
 return {boot,identity,wall,scene,activation,extras}
}
export type Flags=ReturnType<typeof features>
