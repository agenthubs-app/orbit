"use client";
import { createElement, Fragment, type CSSProperties, type ReactNode } from "react";
import { Av } from "../ns-avatar";
import { NS_LOGO_GLYPH } from "../kit/avatars.generated";
/** Read-only design backdrop tree. Loaded only from the opted-in visual fixture, never fetched or used in production. */
export type NsDesignNode = string | { tag:string;attrs:Record<string,string|null>;children:NsDesignNode[] };
const ATTR:Record<string,string>={class:"className",viewbox:"viewBox",'clip-path':"clipPath",'stroke-width':"strokeWidth",'stroke-linecap':"strokeLinecap",'stroke-linejoin':"strokeLinejoin",'fill-rule':"fillRule",'clip-rule':"clipRule",tabindex:"tabIndex"};
function render(node:NsDesignNode,key:number):ReactNode {
 if(typeof node==="string")return node;
 const classes=node.attrs.class?.split(" ")??[];
 // ns.js upgrades these placeholders after rendering the design board.
 if(classes.includes("avM")&&!classes.includes("hum"))return <Av key={key} cls={node.attrs.class??"avM"} t={node.children.filter(c=>typeof c==="string").join("")} seed={null}/>;
 if(classes.includes("lg"))return createElement(node.tag,{key,className:"lg g",dangerouslySetInnerHTML:{__html:NS_LOGO_GLYPH}});
 const attrs:Record<string,unknown>={key};
 for(const [name,value] of Object.entries(node.attrs)){
  if(name.startsWith("on"))continue;
  if(name==="style")attrs.style=Object.fromEntries((value??"").split(";").filter(v=>v.includes(":" )).map(v=>{const at=v.indexOf(":");const prop=v.slice(0,at).trim();return [prop.startsWith("--")?prop:prop.replace(/-([a-z])/gu,(_,c:string)=>c.toUpperCase()),v.slice(at+1).trim()];})) as CSSProperties;
  else attrs[ATTR[name]??name]=value;
 }
 const tag=node.tag==="clippath"?"clipPath":node.tag;
 return createElement(tag,attrs,...node.children.map(render));
}
export function NsGlobalFixtureBackdrop({nodes}:{nodes:NsDesignNode[]}) {return <Fragment>{nodes.map(render)}</Fragment>;}
