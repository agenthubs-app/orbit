"use client";
import { useEffect } from "react";
const frames=new Set<{desktop:Element|null;mobile:Element|null}>();
const listeners=new Set<()=>void>();
const changed=()=>{for(const listener of listeners)listener();};
/** Called at the NsShell mount boundary, after its NsRoot has hydrated. Never insert a portal into an unhydrated route. */
export function useNsGlobalFrames() {
 useEffect(()=>{
  const root=Array.from(document.querySelectorAll(".ns-root")).find(element=>element.getClientRects().length);
  const frame={desktop:root?.querySelector(".m3:not(.mw) .main3")??null,mobile:root?.querySelector(".m3.mw")??null};
  root?.setAttribute("data-ns-shell-ready", "");
  frames.add(frame);changed();
  return()=>{root?.removeAttribute("data-ns-shell-ready");frames.delete(frame);changed();};
 },[]);
}
export function subscribeNsGlobalFrames(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
export function nsGlobalFrameTarget(mobile:boolean):Element|null {
 for(const frame of frames){const element=mobile?frame.mobile:frame.desktop;if(element?.isConnected&&element.getClientRects().length)return element;}
 return null;
}
