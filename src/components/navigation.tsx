"use client";
import { usePathname } from "next/navigation";
import { TabBar } from "./experiences";

export function Navigation() {
  const page = usePathname().slice(1);
  // AppShell handles ordinary taps. Private data still requires a server check.
  return <TabBar current={page==="account"?"profile":page}/>;
}
