// PF-APP2 / PF-APP3 · プランを手動で編集（task-detail-mobile 画板 62 编辑 / 63 已用过 / 64 外す / 65 追加 / 66 追加枠なし /
// 67 读取失败 / 68 保存失败 / 69 断网 / 75 変更点）。只画，不请求。
// 外框借 NsPlanFlowView（无进度条）；人物类型行与初稿（42）同一套 typeRow / adjustLine / Stepper。
import {PanResponder,TextInput,View} from 'react-native';
import {useRef,type ReactNode} from 'react';
import {UiPressable} from '../../../components/ui/Pressable';
import {useOrbitLocale} from '../../../i18n/OrbitLocaleContext';
import {NsSheet} from '../../controls';
import {PlanButton,PlanCard,PlanIcon} from '../../task-plan-components';
import {FlowObject,SplitButtons} from './NsPlanFlowParts';
import {ChangeRow,ErrorBanner,Field as SheetField,LoadFailedCard,MoveRow,OfflineToast,OffButton,RadioOption,SheetStepper} from './NsPlanStateParts';
import {PlanListLine} from '../../task-plan-components';
import {FlowText,NsPlanFlowView,PlanHead,PlanTypeIcon,Stepper,useFlowStyles,type FlowActions,type FlowViewModel} from './NsPlanFlowView';
import {flowText,type FlowCopyKey} from './ns-task-plan-flow-model';
import type {EditStepRow,EditTypeRow,EditVM} from './ns-plan-edit-model';

export interface EditActions{
 back:()=>void;reset:()=>void;
 openStep:(id:string|null)=>void;stepTitle:(id:string,s:string)=>void;stepDone:(id:string,s:string)=>void;stepType:(id:string,key:string)=>void;
 removeStep:(id:string)=>void;addStep:()=>void;moveStep:(id:string,to:number)=>void;
 count:(key:string,delta:number)=>void;points:(key:string,delta:number)=>void;
 removeType:(key:string)=>void;addType:()=>void;pickType:(slot:string)=>void;addCount:(delta:number)=>void;addPoints:(delta:number)=>void;confirmSheet:()=>void;closeSheet:()=>void;
 save:()=>void;notice:()=>void;reload:()=>void;
}
/** 设计稿的 Step 行高（拖动时按它换算挪几格）。 */
const ROW_GUESS=64;

export function NsPlanEditView({vm,actions:a,initialOffset=0,designOnly=false}:{vm:EditVM;actions:EditActions;initialOffset?:number;designOnly?:boolean}){
 const {s,c,dark}=useFlowStyles(),{language}=useOrbitLocale(),t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,k,p);
 const flowVm:FlowViewModel={stage:0,goal:'',state:'draft',goalKind:null};
 const flowActions={back:a.back} as unknown as FlowActions;
 const hint=(text:string)=><FlowText style={[s.fieldLabel,{color:c.ink,transform:[{translateY:1/3}]}]}>{text}</FlowText>;
 const notice=vm.notice?<ErrorBanner title={vm.notice.title} sub={vm.notice.sub} action={vm.notice.action?t(vm.notice.action==='reload'?'rvLoadLatest':'retry'):null} onAction={a.notice} disabled={vm.busy}/>:null;
 const frame={back:t(vm.review?'rvTitle':'title'),title:t('edTitle'),sub:vm.purpose||null,steps:null};
 if(vm.failed){
  const content=<LoadFailedCard title={t('edLoadFailedTitle')} sub={t('edLoadFailedSub')} reload={t('reload')} onReload={a.reload} busy={vm.busy}/>;
  return <NsPlanFlowView vm={flowVm} actions={flowActions} initialOffset={initialOffset} designOnly={designOnly} frame={{...frame,sub:null}} content={content} footer={null}/>;
 }
 if(vm.used){
  const content=<>{notice}<View style={s.banner}><View style={s.bannerIcon}><PlanIcon name="info" size={14} color={dark?c.acc:c.accInk}/></View><FlowText style={[s.bold,s.grow]}>{t('manualUsedToast')}</FlowText><PlanButton compact raised label={t(vm.review?'edBackReview':'edBackDraft')} onPress={a.back}/></View></>;
  return <NsPlanFlowView vm={flowVm} actions={flowActions} initialOffset={initialOffset} designOnly={designOnly} frame={frame} content={content} footer={null}/>;
 }
 const content=<>
  <View style={{height:26,marginTop:2,marginBottom:0,paddingHorizontal:4,flexDirection:'row',alignItems:'flex-start'}}><FlowText style={[s.p12,{marginTop:3}]}>{t('edOnce')}</FlowText><View style={s.grow}/><PlanButton compact raised label={t('edReset')} onPress={a.reset} disabled={!vm.canReset||vm.busy}/></View>
  {notice}
  <PlanCard><PlanHead title={t('edSteps')} right={hint(t('edStepsHint'))}/><View>{vm.steps.map((r,i)=><StepRow key={r.id} r={r} first={i===0} count={vm.steps.length} a={a} designOnly={designOnly} busy={vm.busy}/>)}</View>
   {vm.canAddStep?<View style={{marginTop:10,alignSelf:'flex-start'}}><PlanButton compact raised icon="plus" label={t('edAddStep')} onPress={a.addStep} disabled={vm.busy}/></View>:null}</PlanCard>
  <PlanCard><PlanHead compact title={t('edTypes')}/><FlowText style={s.p12}>{t('edTypesHint')}</FlowText>
   {vm.types.map(r=><TypeRow key={r.key} r={r} a={a} busy={vm.busy}/>)}
   <View style={{gap:10}}>{vm.canAddType?<View style={{alignSelf:'flex-start'}}><PlanButton compact raised icon="plus" label={t('edAddType')} onPress={a.addType} disabled={vm.busy}/></View>:null}
    <View style={{height:28,flexDirection:'row',justifyContent:'flex-end',alignItems:'baseline',gap:4}}><FlowText style={[s.fieldLabel,{lineHeight:20}]}>{t('total')}</FlowText><FlowText style={[{fontSize:22,lineHeight:28,fontWeight:'600',letterSpacing:-0.44,marginRight:-2/3,color:c.ink},vm.total!==100&&s.bad]}>{String(vm.total)}</FlowText><FlowText style={[s.fieldLabel,{lineHeight:20}]}>{'/ 100 '+t('pointsN',{n:''}).trim()}</FlowText></View></View>
  </PlanCard>
  <PlanCard><PlanHead icon="pen" title={t('edChanges')} right={vm.changes.length?hint(t('edNItems',{n:vm.changes.length})):null}/>
   {vm.changes.length?<View>{vm.changes.map((r,i)=><ChangeRow key={i} {...r} first={i===0}/>)}</View>:<FlowText style={s.p12}>{t('edNoChanges')}</FlowText>}
  </PlanCard>
  <FlowText style={[s.p12,{paddingHorizontal:14}]}>{t('edSaved')}</FlowText>
 </>;
 const footer={note:t('edBarNote',{t:vm.total,n:vm.changes.length}),icon:null,node:vm.offline?<OffButton primary label={t('edStart')}/>:<PlanButton primary label={t('edStart')} onPress={a.save} disabled={!vm.canStart}/>};
 const sheet=vm.sheet?<EditSheetView sheet={vm.sheet} a={a} busy={vm.busy}/>:vm.offline?<OfflineToast text={t('offlineSave')} bottom={110}/>:null;
 return <NsPlanFlowView vm={flowVm} actions={flowActions} busy={vm.busy} initialOffset={initialOffset} designOnly={designOnly} frame={frame} content={content} footer={footer} overlay={sheet}/>;
}

/** 画板 64 / 65 / 66：外す · タイプを追加 · 追加枠なし。 */
function EditSheetView({sheet,a,busy}:{sheet:NonNullable<EditVM['sheet']>;a:EditActions;busy:boolean}){
 const {s}=useFlowStyles(),{language}=useOrbitLocale(),t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,k,p);
 const sub=(text:string)=><View style={{paddingHorizontal:12,marginTop:-4,marginBottom:10}}><FlowText style={s.p12}>{text}</FlowText></View>;
 const foot=(items:Parameters<typeof SplitButtons>[0]['items'])=><View style={{paddingTop:4}}><SplitButtons height={36} items={items}/></View>;
 if(sheet.kind==='remove')return <NsSheet visible onClose={a.closeSheet} title={sheet.title} closeLabel={t('cancel')}>
  <FlowObject lead={<PlanTypeIcon letter={sheet.letter}/>} title={sheet.name} sub={sheet.sub}/>
  {sheet.body?<View style={{paddingHorizontal:12}}><FlowText style={s.p14}>{sheet.body}</FlowText></View>:null}
  {sheet.rows.length?<SheetField label={t('edRemoveChanged')}><View>{sheet.rows.map(r=><MoveRow key={r.key} letter={r.letter} name={r.name} from={r.from} to={r.to}/>)}</View>{sheet.keep?<FlowText style={[s.p12,{marginTop:6}]}>{sheet.keep}</FlowText>:null}</SheetField>:null}
  <View style={{gap:8}}><PlanListLine icon="info">{sheet.effect}</PlanListLine></View>
  {foot([{label:t('cancel'),onPress:a.closeSheet},{label:t('edRemoveDo'),onPress:a.confirmSheet,primary:true,disabled:busy}])}
 </NsSheet>;
 if(sheet.kind==='addNone')return <NsSheet visible onClose={a.closeSheet} title={t('edAddTypeTitle')} closeLabel={t('cancel')}>
  {sub(t('edAddFrom'))}
  <View style={{gap:8}}><PlanListLine icon="info">{t('edAddNone1')}</PlanListLine><PlanListLine icon="pen">{t('edAddNone2')}</PlanListLine></View>
  {foot([{label:t('close'),onPress:a.closeSheet,primary:true}])}
 </NsSheet>;
 const line=(label:string,node:ReactNode)=><View style={{height:32,flexDirection:'row',alignItems:'center',gap:8}}><FlowText style={s.fieldLabel}>{label}</FlowText><View style={s.grow}/>{node}</View>;
 return <NsSheet visible onClose={a.closeSheet} title={t('edAddTypeTitle')} closeLabel={t('cancel')}>
  {sub(t('edAddFrom'))}
  <SheetField label={t('edAddKind')}>{sheet.options.map(o=><View key={o.slot} style={{gap:6}}><RadioOption label={o.label} on={o.slot===sheet.slot} onPress={()=>a.pickType(o.slot)}/><FlowText style={[s.p12,{paddingLeft:26}]}>{o.sub}</FlowText></View>)}</SheetField>
  {line(t('edAddCount'),<SheetStepper value={t('edNPpl',{n:sheet.count})} name={t('edAddCount')} minus={t('decrease',{name:t('edAddCount')})} plus={t('increase',{name:t('edAddCount')})} onChange={d=>{if(d<0?sheet.canFewer:sheet.canMorePeople)a.addCount(d);}} disabled={busy}/>)}
  {line(t('edKindPoints'),<SheetStepper value={t('pointsN',{n:sheet.points})} name={t('edKindPoints')} minus={t('decrease',{name:t('edKindPoints')})} plus={t('increase',{name:t('edKindPoints')})} onChange={d=>{if(d<0?sheet.canLess:sheet.canMore)a.addPoints(d);}} disabled={busy} on/>)}
  {sheet.rows.length||!sheet.canAdd?<SheetField label={t('edAddFromOthers')}>{sheet.rows.length?<View>{sheet.rows.map(r=><MoveRow key={r.key} letter={r.letter} name={r.name} from={r.from} to={r.to}/>)}</View>:null}<FlowText style={[s.p12,{marginTop:6},!sheet.canAdd&&s.bad]}>{sheet.canAdd?t('edAddRule'):t('edErrNoRoom')}</FlowText></SheetField>:null}
  {foot([{label:t('cancel'),onPress:a.closeSheet},{label:t('edAddDo'),onPress:a.confirmSheet,primary:true,disabled:busy||!sheet.canAdd}])}
 </NsSheet>;
}

function Grip(){const {c}=useFlowStyles();return <View style={{width:10,height:16}}>{[0,1,2].flatMap(r=>[0,1].map(k=><View key={`${r}${k}`} style={{position:'absolute',left:2.5+k*5-1.2,top:16/6+r*16/3-1.2,width:2.4,height:2.4,borderRadius:1.2,backgroundColor:c.ink2}}/>))}</View>;}

function Field({value,label,onChange,focus=false,designOnly}:{value:string;label:string;onChange:(s:string)=>void;focus?:boolean;designOnly:boolean}){
 const {s,c}=useFlowStyles();
 return <View style={[s.input,{paddingVertical:0,justifyContent:'center'},focus&&[{backgroundColor:c.card},s.focus]]}>{designOnly?<FlowText style={s.p14}>{value}</FlowText>:<TextInput accessibilityLabel={label} value={value} onChangeText={onChange} selectionColor={c.acc} maxLength={80} style={[s.nativeInput,{transform:[]}]}/>}</View>;
}

function StepRow({r,first,count,a,designOnly,busy}:{r:EditStepRow;first:boolean;count:number;a:EditActions;designOnly:boolean;busy:boolean}){
 const {s,c}=useFlowStyles(),{language}=useOrbitLocale(),t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,k,p);
 const top=r.mode!=='view';
 // 长按拖动把手换顺序（同旧页：松手时按位移换算挪几格）。
 const pan=useRef(PanResponder.create({onStartShouldSetPanResponder:()=>!busy,onPanResponderRelease:(_,g)=>{const d=Math.round(g.dy/ROW_GUESS);if(d)a.moveStep(r.id,Math.max(0,Math.min(count-1,r.n-1+d)));}})).current;
 return <View style={[{flexDirection:'row',gap:10,alignItems:top?'flex-start':'center'},first?{paddingBottom:10}:{paddingVertical:10,borderTopWidth:1,borderTopColor:c.line}]}>
  <View {...pan.panHandlers} accessibilityLabel={t('edStepsHint')} hitSlop={8} style={top?{marginTop:3}:null}><Grip/></View>
  <View style={{width:22,height:22,borderRadius:6,boxShadow:`inset 0 0 0 1px ${c.line2}`,alignItems:'center',justifyContent:'center'}}><FlowText style={{fontSize:12,lineHeight:16,fontWeight:'600',color:c.ink}}>{String(r.n)}</FlowText></View>
  <View style={[s.grow,{gap:4}]}>
   {r.mode==='view'?<UiPressable accessibilityRole="button" accessibilityLabel={r.title} disabled={busy} onPress={()=>a.openStep(r.id)} style={{gap:4}}><FlowText style={s.bold}>{r.title}</FlowText><FlowText style={s.fieldLabel}>{t('edDone',{v:r.done})}</FlowText></UiPressable>
   :r.mode==='rename'?<><UiPressable accessibilityRole="button" accessibilityLabel={r.title} disabled={busy} onPress={()=>a.openStep(r.id)}><Field value={r.title} label={t('edStepName')} onChange={v=>a.stepTitle(r.id,v)} focus designOnly/></UiPressable>{r.was?<FlowText style={s.fieldLabel}>{r.was}</FlowText>:null}</>
   :<><Field value={r.title} label={t('edStepName')} onChange={v=>a.stepTitle(r.id,v)} designOnly={designOnly}/><Field value={r.done} label={t('edStepDone')} onChange={v=>a.stepDone(r.id,v)} designOnly={designOnly}/>
     {r.was?<FlowText style={s.fieldLabel}>{r.was}</FlowText>:null}
     <FlowText style={s.fieldLabel}>{t('edStepTypes')}</FlowText>
     <View style={s.chips}>{r.chips.map(ch=><UiPressable key={ch.key} accessibilityRole="checkbox" accessibilityState={{checked:ch.on}} disabled={busy} onPress={()=>a.stepType(r.id,ch.key)} style={[s.chip,ch.on&&s.chipOn]}><FlowText style={[s.chipText,ch.on&&s.chipTextOn]}>{ch.letter}</FlowText></UiPressable>)}</View></>}
  </View>
  <View style={{width:28}}><UiPressable accessibilityRole="button" accessibilityLabel={t('edRemoveStep',{n:r.n})} disabled={busy||count<=1} onPress={()=>a.removeStep(r.id)} hitSlop={10} style={s.remove}><PlanIcon name="x" size={13} color={c.ink2}/></UiPressable></View>
 </View>;
}

function TypeRow({r,a,busy}:{r:EditTypeRow;a:EditActions;busy:boolean}){
 const {s,c,dark}=useFlowStyles(),{language}=useOrbitLocale(),t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,k,p);
 // 人数也改了（「1人 → 2人」粗体里有汉字）时设计稿这一行 20 高，否则 17。
 const lh=r.c0!==null?20:17;
 // 实测（3x 墨迹行）：只有配点改了（14px 粗体撑在 17 行里）时字落在设计位置，其余情况 RN 文字基线高 1pt（只平移，不改行高）。
 const subDy=r.p0!==null&&r.c0===null?0:1;
 const strike={fontSize:12,lineHeight:lh,letterSpacing:0.5,color:c.ink2,textDecorationLine:'line-through' as const},bold={fontSize:14,lineHeight:lh,fontWeight:'600' as const,color:c.acc};
 // 箭头单独包一层：跟在删除线片段后面的裸字符串 iOS 会换成窄字形（实测 → 窄 2pt）；删除线比设计短 1pt：删除线片段加字距、紧跟的箭头减回，后面的字不动。
 const plain={fontSize:12,lineHeight:lh,letterSpacing:-1/3,color:c.ink2};
 const unit=(n:number)=>r.isEvent?t('edTimesShort',{n}):t('edPplShort',{n});
 return <View style={s.typeRow}>
  <View style={s.typeTop}>{r.letter?<PlanTypeIcon letter={r.letter}/>:<View style={s.localTypeIcon}><PlanIcon name="calendar" size={16} color={dark?c.acc:'#4551B4'}/></View>}
   <View style={s.grow}><FlowText numberOfLines={1} style={s.bold}>{r.name}</FlowText>
    <FlowText style={{fontSize:12,lineHeight:lh,color:c.ink2,marginTop:2,transform:[{translateY:subDy}]}}>{t('edCompare')}
     {r.p0!==null?<><FlowText style={strike}>{String(r.p0)}</FlowText><FlowText style={plain}>{' → '}</FlowText><FlowText style={bold}>{String(r.points)}</FlowText></>:String(r.points)}
     {r.c0!==null?<>{' · '}<FlowText style={strike}>{unit(r.c0)}</FlowText><FlowText style={plain}>{' → '}</FlowText><FlowText style={bold}>{unit(r.count)}</FlowText></>:null}
    </FlowText>
    {r.skipped?<FlowText style={s.fieldLabel}>{t('edSkipped')}</FlowText>:null}</View>
   {r.isEvent?null:<UiPressable accessibilityRole="button" accessibilityLabel={t('edRemoveTitle',{name:r.name})} disabled={busy||!r.removable} onPress={()=>a.removeType(r.key)} hitSlop={10} style={[s.remove,!r.removable&&{opacity:0.45}]}><PlanIcon name="x" size={13} color={c.ink2}/></UiPressable>}
  </View>
  <View style={s.adjustLine}><FlowText style={s.fieldLabel}>{t('edGoal')}</FlowText><Stepper value={r.isEvent?t('edNTimes',{n:r.count}):t('edNPpl',{n:r.count})} name={`${r.name} ${t('edGoal')}`} onChange={d=>a.count(r.key,d)} disabled={busy} changed={r.c0!==null}/><View style={s.grow}/><FlowText style={s.fieldLabel}>{t('edKindPoints')}</FlowText><Stepper value={t('pointsN',{n:r.points})} name={`${r.name} ${t('edKindPoints')}`} onChange={d=>a.points(r.key,d)} disabled={busy||r.skipped} changed={r.p0!==null}/></View>
 </View>;
}
