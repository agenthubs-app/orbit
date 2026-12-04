// C3 values extracted from task-detail-mobile.html b9–13 / b16–21.
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle } from 'react-native';
import { Icon, type IconName, type IconSize } from '../components/ui/Icon';
import { UiPressable } from '../components/ui/Pressable';
import { NsCard, NsTag } from './components';
import { NsHuman, nsAvatarPick } from './human';
import { NsText } from './NsText';
import { NsTaskDetailFrame } from './task-detail-components';
import { NsButtonRow } from './controls';
import { createNsStyles } from './theme';
import { useOrbitLocale } from '../i18n/OrbitLocaleContext';
import { interHas } from './inter-coverage';
import type { TodoPerson, TodoTag } from './pages/task-todo/ns-task-todo-model';
export { NsTaskDetailButton as TodoButton } from './task-detail-components';
export function TodoFrame(p: { title: string; sub?: string; backLabel: string; onBack: () => void; children: ReactNode; rows: ReactNode[]; note?: ReactNode; initialOffset?: number }) {
  const { s } = useTodoStyles();
  return <NsTaskDetailFrame title={p.title} sub={p.sub ?? ''} backLabel={p.backLabel} onBack={p.onBack} initialOffset={p.initialOffset ?? 0}
    bar={<View style={s.barRows}>{p.note ? <View style={s.barNote}>{p.note}</View> : null}{p.rows.map((r,i) => <View key={i} style={s.barRow}><NsButtonRow>{r}</NsButtonRow></View>)}</View>}>{p.children}<View style={s.scrollClearance}/></NsTaskDetailFrame>;
}
export function TodoForm({children}: {children:ReactNode}) { const {s}=useTodoStyles(); return <NsCard style={s.form}>{children}</NsCard>; }
export function TodoSection({title,children}: {title:string;children:ReactNode}) {const {s}=useTodoStyles();return <NsCard style={s.card}><View style={s.ch}><NsText maxFontSizeMultiplier={1} style={[s.b14,s.sectionTitle]}>{title}</NsText></View><View style={s.formBody}>{children}</View></NsCard>;}
/** .mw-grp.t has Inter,sans-serif; its CJK face is the system sans, as in the existing iOrbit pill. */
export function TodoGroupText({children,style}:{children:string;style:StyleProp<TextStyle>}){const {language}=useOrbitLocale();const runs:{text:string;inter:boolean}[]=[];for(const ch of children){const inter=interHas(ch.codePointAt(0)!);const last=runs[runs.length-1];if(last?.inter===inter)last.text+=ch;else runs.push({text:ch,inter});}return <NsText maxFontSizeMultiplier={1} style={style}>{runs.map((r,i)=><Text key={i} style={r.inter?undefined:{fontFamily:language==='zh'?'PingFangSC-Semibold':'HiraginoSans-W6',fontWeight:'normal'}}>{r.text}</Text>)}</NsText>;}
export function TodoObject({person,title,sub,tag,card=false,note,right}: {person:TodoPerson; title?:string;sub?:string;tag?:TodoTag|null;card?:boolean;note?:string|null;right?:ReactNode}) {
 const {s}=useTodoStyles(); const [i,b]=nsAvatarPick(person.initial,person.seed,false); const size=card?32:36;
 const badge=tag?<NsTag label={tag.label} tone={tag.tone}/>:null;
 const row=<View style={card?s.objRow:s.obj}><View style={[s.avatar,{width:size,height:size,borderRadius:size/2},!person.initial&&s.avatarRing,person.initial&&!card?s.avatarHalf:null]}>{person.initial?<NsHuman i={i} b={b} size={size}/>:<Icon name="task" size={20} color={s.b14.color}/>}</View><View style={s.grow}><NsText numberOfLines={1} maxFontSizeMultiplier={1} style={s.b14}>{title??person.name}</NsText>{(sub??person.sub)?<NsText numberOfLines={1} maxFontSizeMultiplier={1} style={card?s.objSubCard:s.objSub}>{sub??person.sub}</NsText>:null}</View>{card&&badge?<View style={s.objTag}>{badge}</View>:badge}{right}</View>;
 return card?<NsCard style={s.card}>{row}{note?<NsText maxFontSizeMultiplier={1} style={s.p12}>{note}</NsText>:null}</NsCard>:row;
}
export function TodoField({label,children,hint}: {label:string;children:ReactNode;hint?:string}) {const {s}=useTodoStyles();return <View style={s.field}><NsText maxFontSizeMultiplier={1} style={s.label}>{label}</NsText>{children}{hint?<NsText maxFontSizeMultiplier={1} style={s.hint}>{hint}</NsText>:null}</View>;}
export function TodoInput({label,value,onChange,multiline=false,tall=false,focus=false,placeholder,designOnly=false,disabled=false,maxLength=2000}: {label:string;value:string;onChange:(v:string)=>void;multiline?:boolean;tall?:boolean;focus?:boolean;placeholder?:string;designOnly?:boolean;disabled?:boolean;maxLength?:number}) {
 const {s,c}=useTodoStyles(); const [focused,setFocused]=useState(false);
 return <View style={[s.inputBox,multiline&&s.textarea,tall&&s.tall,(focus||focused)&&s.focus]}>
 {designOnly?<NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" style={[multiline?s.body22:s.body,value?null:s.placeholder]}>{value||placeholder}</NsText>:<><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} editable={!disabled} multiline={multiline} maxLength={maxLength} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} placeholderTextColor={c.ink2} maxFontSizeMultiplier={1} textAlignVertical={multiline?'top':'center'} style={[s.input,multiline&&s.inputMulti]} />{!value&&placeholder?<View pointerEvents="none" style={s.ph}><NsText style={s.placeholder}>{placeholder}</NsText></View>:null}</>}
 </View>;
}
export function TodoBannerIcon({warn=false}:{warn?:boolean}){const {s}=useTodoStyles();return <View style={s.bannerIcon}><Icon name={warn?'alert':'info'} size={14 as IconSize} color={s.bannerIconInk.color}/></View>;}
export function TodoBanner({title,sub,warn=false}: {title:string;sub?:string;warn?:boolean}) {const {s}=useTodoStyles();return <View style={[s.banner,warn&&s.bannerWarn]}><TodoBannerIcon warn={warn}/><View style={s.grow}><NsText maxFontSizeMultiplier={1} style={s.bannerTitle}>{title}</NsText>{sub?<NsText maxFontSizeMultiplier={1} style={s.bannerSub}>{sub}</NsText>:null}</View></View>;}
export function TodoPick({title,sub,selected,onPress,disabled=false}: {title:string;sub:string;selected:boolean;onPress:()=>void;disabled?:boolean}) {const {s}=useTodoStyles();return <UiPressable accessibilityRole="radio" accessibilityLabel={title} accessibilityState={{checked:selected,disabled}} disabled={disabled} onPress={onPress} style={s.pick}><View style={s.optSlot}><View style={[s.opt,selected&&s.optOn]}>{selected?<View style={s.optDot}/>:null}</View></View><View style={s.pickMain}><NsText maxFontSizeMultiplier={1} style={s.b14}>{title}</NsText><NsText maxFontSizeMultiplier={1} style={s.p12}>{sub}</NsText></View><View/></UiPressable>;}
export function TodoIconButton({icon,label,onPress}: {icon:IconName;label:string;onPress:()=>void}) {const {s,c}=useTodoStyles();return <UiPressable accessibilityRole="button" accessibilityLabel={label} hitSlop={10} onPress={onPress} style={s.iconButton}><Icon name={icon} size={13 as IconSize} color={c.ink2}/></UiPressable>;}
export const useTodoStyles=createNsStyles((c,dark)=>StyleSheet.create({
 scrollClearance:{height:32},grow:{flex:1,minWidth:0},row:{flexDirection:'row',alignItems:'center',gap:8},wrap:{flexDirection:'row',flexWrap:'wrap',gap:6},
 card:{paddingVertical:12,paddingHorizontal:14},form:{paddingVertical:12,paddingHorizontal:14,gap:14},formBody:{gap:14},ch:{height:31,marginBottom:10,justifyContent:'center'},
 b14:{fontSize:14,lineHeight:20,fontWeight:'600',color:c.ink},sectionTitle:{transform:[{translateY:2/3}]},body:{fontSize:14,lineHeight:20,color:c.ink},body22:{fontSize:14,lineHeight:22,color:c.ink},p12:{fontSize:12,lineHeight:18,color:c.ink2},label:{fontSize:12,lineHeight:20,color:c.ink2},hint:{fontSize:12,lineHeight:20,color:c.ink2},
 // The SVG fills the circle above the design's inset ring. Keep the ring on the fallback icon only.
 avatar:{alignItems:'center',justifyContent:'center',overflow:'hidden'},avatarRing:{boxShadow:`inset 0 0 0 1px ${c.chipRing}`},avatarHalf:{transform:[{translateY:1/3}]},
 obj:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10,paddingHorizontal:12,borderRadius:12,backgroundColor:c.well},objRow:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:9,minHeight:60},objSub:{fontSize:12,lineHeight:16,color:c.ink2,marginTop:1},objSubCard:{fontSize:12,lineHeight:20,color:c.ink2,marginTop:2},
 objTag:{transform:[{translateX:1/3}]},
 field:{gap:6},inputBox:{height:44,borderRadius:12,paddingHorizontal:14,justifyContent:'center',backgroundColor:c.well},textarea:{height:undefined,minHeight:96,paddingVertical:12,justifyContent:'flex-start'},tall:{minHeight:200},focus:{backgroundColor:c.card,boxShadow:`inset 0 0 0 1.5px ${c.acc}`},input:{padding:0,color:c.ink,fontSize:14,fontFamily:'NotoSansJP-Regular',height:44,transform:[{translateY:-4/3}]},inputMulti:{height:undefined,minHeight:72,lineHeight:22,transform:[]},placeholder:{fontSize:14,lineHeight:20,color:c.ink2},ph:{position:'absolute',left:14,right:14,top:12},
 banner:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10,paddingHorizontal:12,borderRadius:12,backgroundColor:c.well},bannerIcon:{width:28,height:28,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:dark?'#2A2A2F':c.card},bannerIconInk:{color:dark?c.acc:c.accInk},bannerWarn:{backgroundColor:c.well},bannerTitle:{fontSize:14,lineHeight:20,fontWeight:'600',color:c.ink},bannerSub:{fontSize:12,lineHeight:18,color:c.ink2,marginTop:2},
 pick:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:6},pickMain:{flex:1,minWidth:0,gap:2},optSlot:{width:20},opt:{width:16,height:16,borderRadius:8,backgroundColor:c.card,boxShadow:`inset 0 0 0 1.5px ${c.line2}`,alignItems:'center',justifyContent:'center'},optOn:{backgroundColor:c.acc,boxShadow:'none'},optDot:{width:6,height:6,borderRadius:3,backgroundColor:'#FFFFFF'},
 barRows:{gap:8},barRow:{marginTop:-16},barNote:{flexDirection:'row',alignItems:'center',gap:6},iconButton:{width:24,height:24,borderRadius:6,backgroundColor:c.ctlBg,boxShadow:c.liftSm,alignItems:'center',justifyContent:'center'},
}));
