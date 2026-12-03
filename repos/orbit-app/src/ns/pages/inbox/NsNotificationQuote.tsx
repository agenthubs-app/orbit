import { useMemo,useState,type ReactNode } from 'react';
import { StyleSheet,View } from 'react-native';
import { NsText } from '../../NsText';
import { useNsTheme } from '../../theme';

type Run={text:string;start:number;end:number;padding?:boolean};
type Line={text:string;x:number;y:number;width:number};
/**
 * CSS mark is an inline box with 2pt padding and a 17pt font box inside a 24pt
 * line. Native attributed backgrounds fill the whole line; inline Views also
 * change its baseline. Keep the native text flow, measure its prefixes, and
 * paint the font boxes behind it (3pt leading = floor((24 - 17) / 2)). Only explicit source matches are marked.
 */
export function NsNotificationQuote({body,matches}:{body:string;matches?:readonly string[]|undefined}){
 const {c,dark}=useNsTheme();
 const [lines,setLines]=useState<Line[]>([]),[widths,setWidths]=useState<Record<string,number>>({});
 const layout=useMemo(()=>{
  const words=[...new Set(matches?.filter(Boolean))].sort((a,b)=>b.length-a.length);
  const runs:Run[]=[],marks:{start:number;end:number}[]=[];let cursor=0;
  const add=(text:string,padding=false)=>{if(!text)return;const start=cursor;cursor+=text.length;runs.push({text,start,end:cursor,...(padding?{padding:true}:{})});};
  if(!words.length){add(body);return{runs,marks,text:body};}
  const pattern=new RegExp('('+words.map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','g');
  for(const part of body.split(pattern))if(words.includes(part)){const start=cursor;add(' ',true);add(part);add(' ',true);marks.push({start,end:cursor});}else add(part);
  return{runs,marks,text:runs.map(r=>r.text).join('')};
 },[body,matches]);
 const slice=(start:number,end:number)=>layout.runs.flatMap<ReactNode>((r,index)=>{
  const a=Math.max(start,r.start),b=Math.min(end,r.end);if(a>=b)return[];const text=r.text.slice(a-r.start,b-r.start);
  // Inter space advances 576/2048 em = 3.9375pt at 14; this span advances 2pt.
  return r.padding?[<NsText key={index} style={{fontSize:14,letterSpacing:-1.9375}}>{text}</NsText>]:[text];
 });
 const boxes:{key:string;start:number;end:number;prefixStart:number;x:number;y:number}[]=[];let cursor=0;
 for(const line of lines){const index=layout.text.indexOf(line.text,cursor);if(index<0)continue;const end=index+line.text.length;
  for(const mark of layout.marks){const start=Math.max(index,mark.start),stop=Math.min(end,mark.end);if(start<stop)boxes.push({key:`${start}:${stop}`,start,end:stop,prefixStart:index,x:line.x,y:line.y});}
  cursor=end;
 }
 const textStyle={fontSize:14,lineHeight:24,color:c.ink} as const;
 return <View>
  {boxes.map(box=>{const prefix=widths['p'+box.key],width=widths['w'+box.key];return prefix!==undefined&&width!==undefined?<View key={box.key} pointerEvents="none" style={{position:'absolute',left:box.x+prefix,top:box.y+3,width,height:17,borderRadius:3,backgroundColor:dark?'#2d314d':c.accSoft}}/>:null;})}
  <NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" style={textStyle} onTextLayout={e=>{const next=e.nativeEvent.lines.map(({text,x,y,width})=>({text,x,y,width}));setLines(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);}}>{slice(0,layout.text.length)}</NsText>
  {boxes.flatMap(box=>[['p',box.prefixStart,box.start],['w',box.start,box.end]].map(([kind,start,end])=>{
   const key=kind+box.key;return <NsText key={key} accessible={false} aria-hidden numberOfLines={1} maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" style={[textStyle,styles.measure]} onLayout={e=>{const width=e.nativeEvent.layout.width;setWidths(previous=>previous[key]===width?previous:{...previous,[key]:width});}}>{slice(Number(start),Number(end))}</NsText>;
  }))}
 </View>;
}
const styles=StyleSheet.create({measure:{position:'absolute',left:0,top:0,opacity:0}});
