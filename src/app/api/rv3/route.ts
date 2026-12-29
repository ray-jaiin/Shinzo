import {endpoint} from "@/lib/server/v3";
const handle=endpoint("rv");
export {handle as GET,handle as POST,handle as PUT};
