// PF-APP: task-detail-mobile 画板 49–57 / 60（背景 わたし・チーム、メンバーを追加、背景を直す、前提の確認・前提を直す、確定済み）。
// 数值抄自 ns-dump（浅 / 深）；只画，不发请求。共用的卡片 / 文字 / わかったこと 在 NsPlanFlowView。
import {useState,type ReactNode} from 'react';
import {ScrollView,StyleSheet,TextInput,View} from 'react-native';
import type {PlanMemberRelation,PlanStance} from '../../../api/contract/plan-v2';
import {UiPressable} from '../../../components/ui/Pressable';
import type {IconName} from '../../../components/ui/Icon';
import Svg,{Path} from '../../../components/ui/svg';
import {useOrbitLocale} from '../../../i18n/OrbitLocaleContext';
import {NsSheet} from '../../controls';
import {PlanAvatar,PlanCard,PlanIcon} from '../../task-plan-components';
import {flowText,type FlowCopyKey} from './ns-task-plan-flow-model';
import {FlowSmallAction,FlowText,Numbered,PlanHead,PlanTypeIcon,useFlowStyles} from './NsPlanFlowView';

export type BgRow={block:'me'|'team'|'purpose';state:'done'|'open'|'later';text:string};
export interface BgVM{
 block:'me'|'team';edit:boolean;long:boolean;rows:BgRow[];
 me:{name:string;sub:string;stance:PlanStance|null;stanceFrom:string|null;wants:string;wantsChanged:boolean};
 team:{mode:'solo'|'team';title:string|null;members:{id:string;name:string;self:boolean}[];caps:{key:string;label:string;on:boolean[];changed:boolean}[];count:string};
 canSave:boolean;canConfirm:boolean;note?:string|null;
}
export type AddCandidateVM={id:string;name:string;sub:string;state:'member'|'on'|'off'};
export interface AddSheetVM{tab:'net'|'man';query:string;candidates:AddCandidateVM[]|null;empty:string|null;preview:{name:string;caps:string}|null;selected:number;name:string;relation:PlanMemberRelation|null;caps:{key:string;label:string;on:boolean}[];otherOn:boolean;other:string;alsoNetwork:boolean;canAdd:boolean;limit:boolean;/** 只给 showcase：画板 53 的名字输入框画成聚焦态。 */designNameFocus?:boolean}
export type FlowSheetVM={kind:'add';add:AddSheetVM}|{kind:'reopen'|'redo';title:string;sub:string};
export interface PremiseEditVM{rows:{key:string;label:string;value:string;source:string;editing:boolean;options:{id:string;label:string;on:boolean}[];text:string;canApply:boolean}[];canDraft:boolean;note:string}
export interface PlannedVM{kind:'planned';note:string;conclusion:string;types:{letter:string;name:string;value:string}[];history:{label:string;value:string}[]}
export interface BgActions{stance:(s:PlanStance)=>void;wants:(s:string)=>void;mode:(m:'solo'|'team')=>void;toggleCap:(memberId:string,cap:string)=>void;openAdd:()=>void;editBlock:(b:'me'|'team')=>void}
export interface SheetActions{close:()=>void;confirm:()=>void;tab:(t:'net'|'man')=>void;query:(s:string)=>void;pick:(id:string)=>void;name:(s:string)=>void;relation:(r:PlanMemberRelation)=>void;cap:(c:string)=>void;otherToggle:()=>void;other:(s:string)=>void;alsoNetwork:()=>void}
export interface PremiseActions{row:(key:string)=>void;option:(key:string,id:string)=>void;text:(key:string,s:string)=>void;cancel:()=>void;apply:()=>void}

const STANCES:readonly PlanStance[]=['owner','cofounder','employee','individual'];
const STANCE_KEY:Record<PlanStance,FlowCopyKey>={owner:'chipOwner',cofounder:'chipCofounder',employee:'chipEmployee',individual:'chipIndividual'};
const RELATIONS:readonly PlanMemberRelation[]=['cofounder','employee','contractor','advisor'];
const RELATION_KEY:Record<PlanMemberRelation,FlowCopyKey>={cofounder:'chipCofounder',employee:'relEmployee',contractor:'relContractor',advisor:'relAdvisor'};

function useT(){const {language}=useOrbitLocale();return (k:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,k,p);}
function Check({size=11}:{size?:number}){return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><Path d="m5 12.5 4.5 4.5L19 7.5"/></Svg>}
/** .mk2.chg：「⟳ 変更」（主色字 600，图标 12 / 2.4）。 */
export function ChangeMark(){const {c,dark}=useFlowStyles(),t=useT();return <View style={{height:20,flexDirection:'row',alignItems:'center',gap:3}}><Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={dark?c.acc:c.accInk} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><Path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"/></Svg><FlowText style={{fontSize:12,lineHeight:20,fontWeight:'600',color:dark?c.acc:c.accInk}}>{t('changed')}</FlowText></View>}
/** .fld > label（12 / 20 灰，可带 変更）。 */
function FieldLabel({label,changed=false,right}:{label:string;changed?:boolean;right?:ReactNode}){const {s}=useFlowStyles();/* 设计稿 label 高 20 且裁切溢出：右侧 24 高的 XS 按钮上下各被裁 2、外环右缘也被裁（画板 51–54 照此）。 */return <View style={[{height:20,flexDirection:'row',alignItems:'center',gap:6},right?{overflow:'hidden'}:null]}><FlowText style={s.fieldLabel}>{label}</FlowText>{changed?<ChangeMark/>:null}{right?<><View style={s.grow}/><View style={{marginVertical:-2}}>{right}</View></>:null}</View>}
/** .mw-chip（32 高，选中 = 主色浅底 + 主色细边 + 600）。 */
export function FlowChip({label,on,onPress,disabled=false,role='radio',icon}:{label:string;on:boolean;onPress:()=>void;disabled?:boolean;role?:'radio'|'checkbox';icon?:IconName}){const {s,c,dark}=useFlowStyles();return <UiPressable accessibilityRole={role} accessibilityLabel={label} accessibilityState={{checked:on,disabled}} disabled={disabled} onPress={onPress} style={[s.chip,{height:32,flexDirection:'row',alignItems:'center',gap:4},on&&s.chipOn]}>{icon?<PlanIcon name={icon} size={14} color={on?(dark?c.acc:c.accInk):c.ink}/>:null}<FlowText style={[s.chipText,on&&s.chipTextOn]}>{label}</FlowText></UiPressable>}
/** .inp（44 高，well 底；focus = 白底 + 主色 1.5 内描边）。 */
function FlowInput({value,label,onChange,disabled=false,placeholder,icon,maxLength=300,designFocus=false}:{value:string;label:string;onChange:(s:string)=>void;disabled?:boolean;placeholder?:string;icon?:IconName;maxLength?:number;designFocus?:boolean}){const {s,c}=useFlowStyles();const [typing,setFocus]=useState(false),focus=typing||designFocus,mirror=!typing&&Boolean(value);/* 未聚焦时用 FlowText 镜像显示（拉丁字走 Inter），同 NsProfileEditView 的 mirror 做法。 */return <View style={[p.inp,{backgroundColor:focus?c.card:c.well},focus&&{boxShadow:`inset 0 0 0 1.5px ${c.acc}`}]}>{icon?<PlanIcon name={icon} size={14} color={c.ink2}/>:null}<View style={s.grow}><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} editable={!disabled} maxLength={maxLength} onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)} selectionColor={c.acc} style={[s.nativeInput,{fontSize:14,lineHeight:20,height:20,transform:[{translateY:-4/3}]},mirror&&{color:'transparent'}]}/>{!value||mirror?<FlowText pointerEvents="none" numberOfLines={1} style={{position:'absolute',left:0,right:0,top:0,fontSize:14,lineHeight:20,color:mirror?c.ink:c.ink2}}>{mirror?value:placeholder??label}</FlowText>:null}</View></View>}
/** .mw-obj（well 块：头像 / 图标 + 标题 + 一行灰字，可带一行依据）。 */
export function FlowObject({lead,title,sub,note}:{lead:ReactNode;title:string;sub:string;note?:string|null}){const {s,c}=useFlowStyles();return <View style={[p.obj,{backgroundColor:c.well}]}><View style={p.objRow}>{lead}<View style={[s.grow,{gap:1,marginRight:10}]}><FlowText numberOfLines={1} style={s.bold}>{title}</FlowText><FlowText numberOfLines={1} style={{fontSize:12,lineHeight:16,color:c.ink2}}>{sub}</FlowText></View></View>{note?<FlowText style={[s.p12,{marginTop:10}]}>{note}</FlowText>:null}</View>}
/** .mw-ic.sq 32（well 底，15 图标）。 */
export function SquareIcon({name}:{name:IconName}){const {c}=useFlowStyles();return <View style={{width:32,height:32,borderRadius:10,backgroundColor:c.well,alignItems:'center',justifyContent:'center'}}><PlanIcon name={name} size={15} color={c.ink2}/></View>}
/** .mw-chk 行：✓（完成，带 直す）或空圈（之后）。 */
function CheckRow({row,onEdit,disabled}:{row:BgRow;onEdit?:(()=>void)|undefined;disabled:boolean}){const {s,c}=useFlowStyles(),t=useT(),done=row.state==='done';return <View style={p.chkRow}><View style={[p.chkCircle,done?{backgroundColor:c.acc}:{boxShadow:`inset 0 0 0 1.5px ${c.ink4}`}]}>{done?<Check/>:null}</View><FlowText style={[s.grow,{fontSize:12,lineHeight:18,color:done?c.ink2:c.ink},!(done&&onEdit)&&{marginRight:10}]}>{row.text}</FlowText>{done&&onEdit?<FlowSmallAction label={t('edit')} onPress={onEdit} disabled={disabled}/>:null}</View>}
function groups(rows:BgRow[]){const out:BgRow[][]=[];for(const r of rows){const last=out.at(-1);if(r.state!=='open'&&last&&last[0]!.state===r.state)last.push(r);else out.push([r]);}return out;}

/** 画板 49 / 50 / 51 / 54：背景の確認（わたし · チーム 展开，其余一行）。 */
export function BackgroundCard({bg,a,busy}:{bg:BgVM;a:BgActions;busy:boolean}){
 const {s}=useFlowStyles(),t=useT();
 return <PlanCard style={s.form}>
  <View style={{gap:2}}><FlowText style={s.bold}>{t('background')}</FlowText><FlowText style={s.p12}>{t(bg.long?'bgIntro':'backgroundHint')}</FlowText></View>
  {groups(bg.rows).map((g,i)=>g[0]!.state==='open'?<View key={i} style={s.form}>{g[0]!.block==='me'?<MeBlock bg={bg} a={a} busy={busy}/>:<TeamBlock bg={bg} a={a} busy={busy}/>}</View>:<View key={i}>{g.map(r=><CheckRow key={r.block} row={r} disabled={busy} {...(r.block!=='purpose'?{onEdit:()=>a.editBlock(r.block as 'me'|'team')}:{})}/>)}</View>)}
 </PlanCard>;
}
function MeBlock({bg,a,busy}:{bg:BgVM;a:BgActions;busy:boolean}){
 const {s}=useFlowStyles(),t=useT(),m=bg.me;
 return <>
  <Numbered n={1}><FlowText style={[s.inlineBold,{transform:[{translateY:1/3}]}]}>{t('me')}</FlowText></Numbered>
  <FlowObject lead={<PlanAvatar initial={[...m.name.trim()][0]??'?'} size={36}/>} title={m.name} sub={m.sub}/>
  <View style={{gap:6}}><FieldLabel label={t('stanceLabel')} changed={Boolean(m.stanceFrom)}/><View style={s.chips}>{STANCES.map(k=><FlowChip key={k} label={t(STANCE_KEY[k])} on={m.stance===k} onPress={()=>a.stance(k)} disabled={busy}/>)}</View>{m.stanceFrom?<FlowText style={s.fieldLabel}>{m.stanceFrom}</FlowText>:null}</View>
  <View style={{gap:6}}><FieldLabel label={t('wantsLabel')} changed={m.wantsChanged}/><FlowInput label={t('wantsLabel')} value={m.wants} onChange={a.wants} disabled={busy}/></View>
 </>;
}
function TeamBlock({bg,a,busy}:{bg:BgVM;a:BgActions;busy:boolean}){
 const {s}=useFlowStyles(),t=useT(),team=bg.team;
 return <>
  <Numbered n={2}><FlowText style={[s.inlineBold,{transform:[{translateY:1/3}]}]}>{t('teamBlock')}</FlowText></Numbered>
  <View style={{gap:6}}><FieldLabel label={t('team')}/><Seg items={[{key:'solo',label:t('solo')},{key:'team',label:t('teamBlock')}]} value={team.mode} onChange={k=>a.mode(k as 'solo'|'team')} disabled={busy}/></View>
  {team.title?<View style={{gap:6}}><FieldLabel label={team.title} right={<FlowSmallAction icon="plus" label={t('addMember')} onPress={a.openAdd} disabled={busy}/>}/><CapTable team={team} onToggle={a.toggleCap} disabled={busy}/><FlowText style={s.fieldLabel}>{t('capHint')}</FlowText></View>:null}
 </>;
}
/** .seg3（36 高，槽内 3 内边距，选中 = 白块浮起）。 */
export function Seg({items,value,onChange,disabled=false,full=false}:{items:{key:string;label:string}[];value:string;onChange:(k:string)=>void;disabled?:boolean;full?:boolean}){const {c,dark}=useFlowStyles();return <View accessibilityRole="tablist" style={[p.seg,{backgroundColor:dark?'#000000':'#EDEDEA',boxShadow:dark?'inset 0 0 0 1px rgba(255,255,255,0.08)':'inset 0 1px 2px rgba(20,20,29,0.10)',alignSelf:full?'stretch':'flex-start',gap:full?0:2}]}>{items.map(i=>{const on=i.key===value;return <UiPressable key={i.key} accessibilityRole="tab" accessibilityLabel={i.label} accessibilityState={{selected:on,disabled}} disabled={disabled} onPress={()=>onChange(i.key)} style={[p.segItem,{borderRadius:full?6:8,paddingHorizontal:full?10:12},on&&{backgroundColor:dark?'#2A2A2F':c.card,boxShadow:dark?'inset 0 0 0 1px rgba(255,255,255,0.10)':c.liftSm}]}><FlowText style={{fontSize:full?14:12,lineHeight:20,color:on?c.ink:c.ink2,fontWeight:on?'600':'400'}}>{i.label}</FlowText></UiPressable>;})}</View>}
/** .mwt4-cap（改过的行：设计稿里标签与内联「変更」同处 22 高行框，3x 实测标签 +4/3、标记 −2/3）：必要な力の表（行 = 能力，列 = 成员；>3 列横滑）。 */
function CapTable({team,onToggle,disabled}:{team:BgVM['team'];onToggle:(memberId:string,cap:string)=>void;disabled:boolean}){
 const {s,c,dark}=useFlowStyles(),t=useT(),n=team.members.length,scroll=n>3;
 const body=<View style={scroll?{width:142+n*40+48}:undefined}>
  <View style={[p.capRow,{minHeight:46}]}><FlowText style={[s.grow,{fontSize:12,lineHeight:20,color:c.ink2}]}>{team.count}</FlowText>{team.members.map(m=><View key={m.id} style={p.capCol}><View style={{alignItems:'center',gap:2}}><PlanAvatar initial={[...m.name.trim()][0]??'?'} size={24}/><FlowText numberOfLines={1} style={{fontSize:12,lineHeight:20,color:c.ink2}}>{m.self?t('you'):m.name}</FlowText></View></View>)}<View style={{width:44}}/></View>
  {team.caps.map(cap=>{const count=cap.on.filter(Boolean).length;return <View key={cap.key} style={[p.capRow,{borderTopWidth:1,borderTopColor:c.line}]}><View style={[s.grow,{flexDirection:'row',alignItems:'center',gap:3.4}]}><FlowText numberOfLines={1} style={[{fontSize:12,lineHeight:20,color:c.ink},cap.changed&&{transform:[{translateY:4/3}]}]}>{cap.label}</FlowText>{cap.changed?<View style={{transform:[{translateY:-2/3}]}}><ChangeMark/></View>:null}</View>{team.members.map((m,i)=><View key={m.id} style={p.capCol}><UiPressable accessibilityRole="checkbox" accessibilityLabel={t('capToggle',{capability:cap.label,name:m.self?t('you'):m.name})} accessibilityState={{checked:cap.on[i],disabled}} disabled={disabled} hitSlop={9} onPress={()=>onToggle(m.id,cap.key)} style={[p.ck,cap.on[i]?{backgroundColor:c.acc}:{boxShadow:`inset 0 0 0 1.5px ${c.ink4}`}]}>{cap.on[i]?<Check/>:null}</UiPressable></View>)}<View style={{width:44,alignItems:'flex-end'}}><FlowText style={count?{fontSize:12,lineHeight:20,color:c.ink2}:{fontSize:12,lineHeight:20,fontWeight:'600',color:dark?c.acc:c.accInk}}>{count?t('peopleCount',{n:count}):t('gap')}</FlowText></View></View>;})}
 </View>;
 return <View style={[p.cap,{backgroundColor:c.well}]}>{scroll?<ScrollView horizontal showsHorizontalScrollIndicator={false}>{body}</ScrollView>:body}</View>;
}

/** .mw-actbar 的 キャンセル | 保存 / 主操作行（两按钮按 CSS flex 1 1 0 + 内边距算宽）。 */
export function SplitButtons({items,height=40}:{items:{label:string;onPress:()=>void;primary?:boolean;disabled?:boolean}[];height?:number}){
 const {c,dark}=useFlowStyles(),[w,setW]=useState(0),pads=items.map(i=>i.primary?28:24),share=(w-8*(items.length-1)-pads.reduce((x,y)=>x+y,0))/items.length;
 return <View style={{flexDirection:'row',gap:8}} onLayout={e=>setW(e.nativeEvent.layout.width)}>{items.map((i,k)=><UiPressable key={k} accessibilityRole="button" accessibilityLabel={i.label} accessibilityState={{disabled:Boolean(i.disabled)}} disabled={i.disabled} onPress={i.onPress} style={[{height,borderRadius:10,alignItems:'center',justifyContent:'center',paddingHorizontal:i.primary?14:12,opacity:i.disabled?0.4:1},w?{width:pads[k]!+share}:{flex:1},i.primary?{backgroundColor:c.acc}:{backgroundColor:dark?'transparent':c.card,boxShadow:`inset 0 0 0 1px ${dark?'rgba(255,255,255,0.18)':c.line}`}]}><FlowText numberOfLines={1} style={{fontSize:14,lineHeight:20,fontWeight:'600',color:i.primary?'#FFFFFF':c.ink}}>{i.label}</FlowText></UiPressable>)}</View>;
}

/** 画板 52 / 53 / 55 / 57：底部面板。 */
export function FlowSheet({sheet,a,busy}:{sheet:FlowSheetVM;a:SheetActions;busy:boolean}){
 const {s}=useFlowStyles(),t=useT();
 if(sheet.kind!=='add'){
  const reopen=sheet.kind==='reopen';
  return <NsSheet visible onClose={a.close} title={t(reopen?'reopenTitle':'redoTitle')} closeLabel={t('cancel')}>
   <FlowObject lead={<SquareIcon name={reopen?'user':'flag'}/>} title={sheet.title} sub={sheet.sub}/>
   <View style={{paddingHorizontal:12}}><FlowText style={s.p14}>{t(reopen?'reopenBody':'redoBody')}</FlowText></View>
   <View style={{paddingTop:4}}><SplitButtons height={36} items={[{label:t('cancel'),onPress:a.close},{label:t(reopen?'reopen':'editPremise'),onPress:a.confirm,primary:true,disabled:busy}]}/></View>
  </NsSheet>;
 }
 const v=sheet.add;
 return <NsSheet visible onClose={a.close} title={t('addMember')} closeLabel={t('cancel')}>
  <View style={{paddingHorizontal:12,marginTop:-4,marginBottom:10}}><FlowText style={s.p12}>{t('addNote')}</FlowText></View>
  <Seg full items={[{key:'net',label:t('addNet')},{key:'man',label:t('addMan')}]} value={v.tab} onChange={k=>a.tab(k as 'net'|'man')}/>
  {v.tab==='net'?<AddNetwork v={v} a={a} busy={busy}/>:<AddManual v={v} a={a} busy={busy}/>}
  <View style={{paddingTop:4}}><SplitButtons height={36} items={[{label:t('cancel'),onPress:a.close},{label:v.tab==='net'?t('addCount',{n:v.selected}):t('addDo'),onPress:a.confirm,primary:true,disabled:busy||!v.canAdd}]}/></View>
 </NsSheet>;
}
function AddNetwork({v,a,busy}:{v:AddSheetVM;a:SheetActions;busy:boolean}){
 const {s,c}=useFlowStyles(),t=useT();
 return <>
  <View style={{marginTop:12}}><FlowInput icon="search" label={t('addSearch')} value={v.query} onChange={a.query} disabled={busy} maxLength={80}/></View>
  <View style={{paddingTop:10,paddingBottom:2}}><FlowText style={{fontSize:12,lineHeight:18,fontWeight:'600',color:c.ink2}}>{t('addGroup')}</FlowText></View>
  <View style={{marginTop:-4}}>
   {v.candidates===null?null:v.empty?<View style={{paddingHorizontal:12,paddingVertical:6}}><FlowText style={s.p12}>{v.empty}</FlowText></View>:v.candidates.map(m=>{const on=m.state!=='off',member=m.state==='member';return <UiPressable key={m.id} accessibilityRole="checkbox" accessibilityLabel={m.name} accessibilityState={{checked:on,disabled:member||busy||(!on&&v.limit)}} disabled={member||busy||(!on&&v.limit)} onPress={()=>a.pick(m.id)} style={[p.pick,member&&{opacity:0.5}]}><View style={[p.cb,on?{backgroundColor:c.acc}:{backgroundColor:c.card,boxShadow:`inset 0 0 0 1.5px ${c.line2}`}]}>{on?<Check/>:null}</View><PlanAvatar initial={[...m.name.trim()][0]??'?'} size={34}/><View style={[s.grow,{gap:2}]}><FlowText numberOfLines={1} style={s.bold}>{m.name}</FlowText><FlowText numberOfLines={1} style={s.p12}>{m.sub}</FlowText></View></UiPressable>;})}
  </View>
  {v.preview?<FlowObject lead={<PlanAvatar initial={[...v.preview.name.trim()][0]??'?'} size={36}/>} title={t('addCanDo',{name:v.preview.name})} sub={v.preview.caps} note={t('addBasis')}/>:null}
 </>;
}
function AddManual({v,a,busy}:{v:AddSheetVM;a:SheetActions;busy:boolean}){
 const {s,c}=useFlowStyles(),t=useT();
 return <View style={[s.form,{marginTop:12}]}>
  <View style={{gap:6}}><FieldLabel label={t('addName')}/><FlowInput label={t('addName')} value={v.name} onChange={a.name} disabled={busy} maxLength={80} designFocus={Boolean(v.designNameFocus)}/></View>
  <View style={{gap:6}}><FieldLabel label={t('addRelation')}/><View style={s.chips}>{RELATIONS.map(r=><FlowChip key={r} label={t(RELATION_KEY[r])} on={v.relation===r} onPress={()=>a.relation(r)} disabled={busy}/>)}</View></View>
  <View style={{gap:6}}><FieldLabel label={t('addCaps')}/><View style={s.chips}>{v.caps.map(cap=><FlowChip key={cap.key} role="checkbox" label={cap.label} on={cap.on} onPress={()=>a.cap(cap.key)} disabled={busy}/>)}<FlowChip role="checkbox" icon="plus" label={t('addOther')} on={v.otherOn} onPress={a.otherToggle} disabled={busy}/></View>{v.otherOn?<><FlowInput label={t('addOther')} value={v.other} onChange={a.other} disabled={busy} maxLength={200}/><FlowText style={s.fieldLabel}>{t('addOtherHint')}</FlowText></>:null}</View>
  <View style={{paddingVertical:6,flexDirection:'row',alignItems:'center',gap:10}}><View style={[s.grow,{gap:2}]}><FlowText style={s.bold}>{t('addAlso')}</FlowText><FlowText style={s.p12}>{t('addAlsoNote')}</FlowText></View><UiPressable accessibilityRole="switch" accessibilityLabel={t('addAlso')} accessibilityState={{checked:v.alsoNetwork,disabled:busy}} disabled={busy} onPress={a.alsoNetwork} style={{width:44,height:26,borderRadius:13,backgroundColor:v.alsoNetwork?c.acc:c.line2}}><View style={{position:'absolute',top:2,left:v.alsoNetwork?20:2,width:22,height:22,borderRadius:11,backgroundColor:'#FFFFFF',boxShadow:'0 1px 2px rgba(0,0,0,0.20)'}}/></UiPressable></View>
 </View>;
}

/** 画板 56：確定した前提（行をタップで直せます；编辑行 = chip + XS キャンセル / この内容にする）。 */
/** .mw-kv（单行值 = 行内居中，36 高）/ .mw-kv.t（值折行 = 顶对齐，标签带 1px 上内边距）：按值实际行数切换。 */
function PremiseRow({label,value,source,a11y,disabled,onPress}:{label:string;value:string;source:string;a11y:string;disabled:boolean;onPress:()=>void}){const {s,c}=useFlowStyles(),[multi,setMulti]=useState(false);return <UiPressable accessibilityRole="button" accessibilityLabel={a11y} disabled={disabled} onPress={onPress} style={[p.kv,{alignItems:multi?'flex-start':'center'}]}><FlowText style={[p.kvLabel,{color:c.ink2},multi&&{paddingTop:1}]}>{label}</FlowText><FlowText onTextLayout={e=>setMulti(e.nativeEvent.lines.length>1)} style={[s.body,s.grow]}>{value}</FlowText>{source?<FlowText style={s.fieldLabel}>{source}</FlowText>:null}</UiPressable>}
export function PremiseEditCard({vm,a,busy}:{vm:PremiseEditVM;a:PremiseActions;busy:boolean}){
 const {s,c}=useFlowStyles(),t=useT(),editing=vm.rows.some(r=>r.editing);
 return <PlanCard><PlanHead title={t('confirmedPremise')} right={<FlowText style={[s.fieldLabel,{color:c.ink,transform:[{translateY:1/3}]}]}>{t('premiseTap')}</FlowText>}/>
  <View>{vm.rows.map((r,i)=>r.editing?<View key={r.key} style={[p.kv,{alignItems:'flex-start',minHeight:0},i>0&&{marginTop:6},i<vm.rows.length-1&&{marginBottom:6}]}><FlowText style={[p.kvLabel,{color:c.ink2,paddingTop:1}]}>{[r.label,r.source].filter(Boolean).join(' · ')}</FlowText><View style={[s.grow,{marginRight:10}]}>{r.options.length?<View style={s.chips}>{r.options.map(o=><FlowChip key={o.id} label={o.label} on={o.on} onPress={()=>a.option(r.key,o.id)} disabled={busy}/>)}</View>:<FlowInput label={r.label} value={r.text} onChange={x=>a.text(r.key,x)} disabled={busy}/>}<View style={{marginTop:8,height:28,flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:8}}><FlowSmallAction ink label={t('cancel')} onPress={a.cancel} disabled={busy}/><FlowSmallAction primary label={t('premiseApply')} onPress={a.apply} disabled={busy||!r.canApply}/></View></View></View>
   :<PremiseRow key={r.key} label={r.label} value={r.value} source={r.source} a11y={t('premiseEditRow',{label:r.label})} disabled={busy||editing} onPress={()=>a.row(r.key)}/>)}</View>
 </PlanCard>;
}

/** 画板 60：確定済み（确认卡 → 確定した方案 → この会話の記録 → 只读说明）。 */
/** 画板 60 / 61 顶部「✓ 标题 + 一行说明」卡。 */
export function CheckCard({title,note}:{title:string;note:string}){const {s,c}=useFlowStyles();return <PlanCard><View style={p.chkRow}><View style={[p.chkCircle,{backgroundColor:c.acc}]}><Check/></View><FlowText style={[s.grow,{fontSize:12,lineHeight:18,color:c.ink2}]}><FlowText style={{fontSize:12,lineHeight:18,fontWeight:'600',color:c.ink}}>{title}</FlowText>{'\n'}{note}</FlowText></View></PlanCard>;}
export function PlannedCards({vm}:{vm:PlannedVM}){
 const {s,c}=useFlowStyles(),t=useT();
 return <>
  <CheckCard title={t('plannedTitle')} note={vm.note}/>
  <PlanCard><PlanHead compact title={t('plannedPlan')}/><View><FlowText style={s.p14Bold}>{vm.conclusion}</FlowText></View>{vm.types.map(v=><View key={v.letter} style={p.typeRow}><PlanTypeIcon letter={v.letter}/><FlowText numberOfLines={1} style={[s.bold,s.grow]}>{v.name}</FlowText>{/* 右对齐的「n 人 · n 点」：CSS 落在 1/3pt 处，3x 实测右缘差 1 设备像素 */}<FlowText style={[s.fieldLabel,{transform:[{translateX:1/3}]}]}>{v.value}</FlowText></View>)}</PlanCard>
  {vm.history.length?<PlanCard><PlanHead title={t('historyTitle')}/><View>{vm.history.map(h=><View key={h.label} style={p.kv}><FlowText style={[p.kvLabel,{color:c.ink2}]}>{h.label}</FlowText><FlowText style={[s.body,s.grow]}>{h.value}</FlowText></View>)}</View></PlanCard>:null}
  <View style={{paddingHorizontal:14}}><FlowText style={s.p12}>{t('plannedReadOnly')}</FlowText></View>
 </>;
}

const p=StyleSheet.create({
 inp:{height:44,paddingHorizontal:14,borderRadius:12,flexDirection:'row',alignItems:'center',gap:8},
 obj:{paddingVertical:10,paddingHorizontal:12,borderRadius:12},
 objRow:{flexDirection:'row',alignItems:'center',gap:10},
 chkRow:{minHeight:36,flexDirection:'row',alignItems:'center',gap:10},
 chkCircle:{width:18,height:18,borderRadius:9,alignItems:'center',justifyContent:'center'},
 seg:{height:36,padding:3,borderRadius:10,flexDirection:'row',alignItems:'center'},
 segItem:{height:28,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5},
 cap:{borderRadius:12,paddingVertical:4,paddingHorizontal:12},
 capRow:{minHeight:36,flexDirection:'row',alignItems:'center',gap:4},
 capCol:{width:36,alignItems:'center'},
 ck:{width:18,height:18,borderRadius:9,alignItems:'center',justifyContent:'center'},
 pick:{minHeight:52,paddingVertical:6,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:10},
 cb:{width:16,height:16,borderRadius:4,marginRight:4,alignItems:'center',justifyContent:'center'},
 kv:{minHeight:36,paddingVertical:4,flexDirection:'row',alignItems:'center',gap:10},
 kvLabel:{width:84,fontSize:12,lineHeight:18},
 typeRow:{paddingVertical:9,flexDirection:'row',alignItems:'center',gap:10},
});
