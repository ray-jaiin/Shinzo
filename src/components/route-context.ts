"use client";
import {createContext} from "react";

// Shared activity views also run in the detached, offline review bundle.
// Only the Next.js application supplies a router.
export type OpenPage = (path:string,replace?:boolean)=>void;
export const RouteContext=createContext<OpenPage|null>(null);
