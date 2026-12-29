"use client";
import { usePathname } from "next/navigation";
import { CampusNav } from "./ah2/Shell";
import { TabBar } from "./experiences";

export function Navigation({market=false}:{market?:boolean}) {
  const page = usePathname().slice(1);
  // AppShell handles ordinary taps. Private data still requires a server check.
  if(market)return <CampusNav current={page==="account"?"profile":page}/>;
  return <TabBar current={page==="account"?"profile":page}/>;
}
