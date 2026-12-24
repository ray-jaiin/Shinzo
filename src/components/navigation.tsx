"use client";
import { usePathname } from "next/navigation";
import { TabBar } from "./experiences";

export function Navigation() {
  const page = usePathname().slice(1);
  // Full navigations let the server recheck private routes on each visit.
  return <TabBar current={page==="account"?"profile":page}/>;
}
