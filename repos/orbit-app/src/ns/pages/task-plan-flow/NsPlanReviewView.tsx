// PF-APP2 / PF-APP3 · 方案を見直す（task-detail-mobile 画板 58 前提 / 59 AI 修正 / 61 確定済み · 70 读取失败 / 71 修正案失败 /
// 72 断网 / 73 开始页 / 74 开始页·用完 / 76 / 77 確定済み 前提 0 / 多行）。只画，不请求。
// 外框（顶栏 · 三段进度 · 底部条）借 NsPlanFlowView（frame / footer / content），卡片照 ns-dump b58 / b59 / b61。
// 印付き行：设计稿里行内 tag 把第一行撑到 21.5、tag 顶在行内 +1.5；App 的 tag 比设计稿高 4–6 设备像素（随值里的字形），取下移 5/3（3x 实测两行各 ±1）。
import type {ReactNode} from 'react';
import {TextInput,View} from 'react-native';
import {UiPressable} from '../../../components/ui/Pressable';
import {useOrbitLocale} from '../../../i18n/OrbitLocaleContext';
import {NsButtonRow} from '../../controls';
import {PlanButton,PlanCard,PlanIcon,PlanListLine,PlanPips} from '../../task-plan-components';
import {CheckCard} from './NsPlanFlowParts';
import {ErrorBanner,LoadFailedCard,OfflineToast,OffButton,ScoreBar,ThumbIcon} from './NsPlanStateParts';
import {FlowText,Input,KV,NsPlanFlowView,PlanHead,PlanTypeIcon,Tag,useFlowStyles,type FlowActions,type FlowViewModel} from './NsPlanFlowView';
import {flowText,type FlowCopyKey} from './ns-task-plan-flow-model';
import type {RevKv,RevPremRow,ReviewVM} from './ns-plan-review-model';

export interface ReviewActions{
 back:()=>void;
 /** 点前提行就地改（null = 取消）。 */edit:(key:string|null)=>void;editValue:(s:string)=>void;applyEdit:()=>void;
 suggest:(key:string)=>void;other:(s:string)=>void;send:()=>void;
 toggle:(key:string,accepted:boolean)=>void;manual:()=>void;again:()=>void;keep:()=>void;confirm:()=>void;
 openPlan:()=>void;notice:()=>void;
 /** 画板 70「再読み込み」/ 73「見直しを始める」/ 74「手動で編集」。 */reload:()=>void;start:()=>void;manualPlan:()=>void;
}

/** 值会折行时标签顶对齐，一行放得下就居中（画板 61「3 → 2 人 · 30 → 25 点」18 字仍居中）。
 *  按 14px 字估宽：全角 14、半角 ≈8，值栏 230（390 宽手机：334 − 标签 84 − 间距 10 − 右内边距 10）。 */
const longVal=(v:string)=>[...v].reduce((w,ch)=>w+(ch.charCodeAt(0)>0x2e7f?14:8),0)>230;

export function NsPlanReviewView({vm,actions:a,initialOffset=0,designOnly=false}:{vm:ReviewVM;actions:ReviewActions;initialOffset?:number;designOnly?:boolean}){
 const {s,c,dark}=useFlowStyles(),{language}=useOrbitLocale(),t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,k,p);
 const stage=vm.stage==='send'||vm.stage==='start'?0:vm.stage==='turn'?1:3;
 const flowVm:FlowViewModel={stage,goal:vm.goal,state:vm.stage==='done'?'planned':'draft',goalKind:null};
 const flowActions={back:a.back,openPlan:a.openPlan} as unknown as FlowActions;
 // ✓ / ✕ 不在内置字体里，iOS 回退字体把含它们的那一行压低 4 设备像素（3x 实测）：表头那一处传 -1。
 const hint=(text:string,dy=1/3)=><FlowText style={[s.fieldLabel,{color:c.ink,transform:[{translateY:dy}]}]}>{text}</FlowText>;
 const rows=(list:RevKv[])=><View>{list.map((r,i)=>r.sub?<View key={i} style={s.kv}><FlowText style={s.kvLabel}>{r.label}</FlowText><View style={s.grow}><FlowText>{r.value}</FlowText><FlowText style={s.p12}>{r.sub}</FlowText></View></View>:r.label?<KV key={i} label={r.label} value={r.value} top={longVal(r.value)}/>:<FlowText key={i} style={s.p12}>{r.value}</FlowText>)}</View>;
 const quota=<PlanCard><PlanHead title={t('rvQuota')} right={<View style={s.row}><PlanPips count={vm.quota.limit} used={Math.max(0,vm.quota.limit-vm.quota.left)}/><FlowText style={[s.fieldLabel,{color:c.ink}]}>{t('left',{n:vm.quota.left})}</FlowText></View>}/><PlanListLine icon="info">{t('rvQuotaRule')}</PlanListLine></PlanCard>;
 const notice=vm.notice?<ErrorBanner title={vm.notice.title} sub={vm.notice.sub} action={vm.notice.action?t(vm.notice.action==='reload'?'rvLoadLatest':'retry'):null} onAction={a.notice} disabled={vm.busy}/>:null;
 const offline=Boolean(vm.offline);
 let toast:ReactNode=null;
 const frameBase={back:t('back'),title:t('rvTitle'),sub:vm.goal?t('goalSubtitle',{goal:vm.goal}):null,steps:[t('rvSPremise'),t('rvSFix'),t('rvSManual')] as string[]|null};

 let content=null,footer=undefined as Parameters<typeof NsPlanFlowView>[0]['footer'];
 if(vm.stage==='send'&&vm.send){
  const v=vm.send,locked=Boolean(v.usedUp)||vm.busy;
  content=<>{notice}
   <PlanCard><PlanHead title={t('confirmedPremise')} right={hint(t('rvMarkLegend'))}/><View style={{gap:6}}><FlowText style={s.p12}>{v.intro}</FlowText>{premGroups(v.rows).map((g,i)=>g.length===1&&(g[0]!.mark||g[0]!.editing!==null)?<PremRow key={g[0]!.key} r={g[0]!} a={a} locked={locked}/>:<View key={`g${i}`}>{g.map(r=><PremRow key={r.key} r={r} a={a} locked={locked}/>)}</View>)}</View></PlanCard>
   <PlanCard style={{gap:6}}><FlowText style={s.fieldLabel}>{t('rvOther')}</FlowText><View style={{height:72,paddingVertical:12,paddingHorizontal:14,borderRadius:12,backgroundColor:c.well}}>{designOnly?null:<TextInput accessibilityLabel={t('rvOther')} multiline editable={!locked} value={v.other} onChangeText={a.other} maxLength={1000} selectionColor={c.acc} style={[s.nativeInput,{height:48,letterSpacing:-0.14}]}/>}{v.other?(designOnly?<FlowText style={[s.p14,{letterSpacing:-0.14}]}>{v.other}</FlowText>:null):<FlowText pointerEvents="none" style={[s.p14,{position:'absolute',top:12,left:14,right:14,color:c.ink2,letterSpacing:-0.14}]}>{t('rvOtherEx')}</FlowText>}</View></PlanCard>
   {quota}
   <PlanCard><PlanHead title={t('rvData')} right={hint(t('rvDataSub'))}/>{rows(v.data)}</PlanCard>
  </>;
  footer={note:vm.busy?t('rvSending'):v.usedUp??t('rvSendNote',{from:vm.quota.left,to:Math.max(0,vm.quota.left-1)}),icon:vm.busy?'sparkle':v.usedUp?'info':'layers',
   node:offline?<OffButton primary icon="sparkle" label={t('rvSend')}/>:<PlanButton primary icon="sparkle" label={t('rvSend')} onPress={a.send} disabled={!v.canSend}/>};
  if(offline)toast=<OfflineToast text={t('offlineSend')} bottom={110}/>;
 }else if(vm.stage==='turn'&&vm.turn){
  const v=vm.turn;
  content=<>{notice}
   <View style={s.banner}><View style={s.bannerIcon}><PlanIcon name="refresh" size={14} color={dark?c.acc:c.accInk}/></View><View style={[s.grow,{gap:2}]}><FlowText style={s.bold}>{v.banner}</FlowText>{v.sub?<FlowText style={s.p12}>{v.sub}</FlowText>:null}</View></View>
   <PlanCard><PlanHead compact title={t('types')} right={hint(t('rvPickHint'),-1)}/>{v.rows.map(r=><View key={r.key} style={{paddingVertical:9,flexDirection:'row',alignItems:'center',gap:10}}>{r.letter?<PlanTypeIcon letter={r.letter}/>:<View style={[s.localTypeIcon]}><PlanIcon name="layers" size={16} color={dark?c.acc:'#4551B4'}/></View>}<View style={s.grow}><FlowText numberOfLines={1} style={s.bold}>{r.name}</FlowText><FlowText numberOfLines={1} style={[s.fieldLabel,{marginTop:2}]}>{r.value}</FlowText></View>{r.toggle?<View style={[{flexDirection:'row',gap:6},offline&&{opacity:0.45}]}><Toggle icon="check" on={r.toggle.accepted} label={t('rvAccept',{name:r.name})} onPress={()=>a.toggle(r.key,true)} disabled={vm.busy||offline}/><Toggle icon="x" on={!r.toggle.accepted} label={t('rvReject',{name:r.name})} onPress={()=>a.toggle(r.key,false)} disabled={vm.busy||offline}/></View>:null}</View>)}<FlowText style={s.p12}>{v.reflow}</FlowText></PlanCard>
   {quota}
   {v.sent.length?<PlanCard><PlanHead title={t('rvSent')}/>{rows(v.sent)}</PlanCard>:null}
  </>;
  footer={node:<View style={{marginTop:-16,gap:8}}><NsButtonRow><RevButton label={t('manualEdit')} onPress={a.manual} off={!v.manual||offline}/><RevButton label={t('rvAgain')} onPress={a.again} off={v.left<=0||vm.busy||offline}/><RevButton label={t('rvKeep')} onPress={a.keep} off={vm.busy||offline}/></NsButtonRow>{offline?<OffButton primary label={t('confirm')}/>:<PlanButton primary label={t('confirm')} onPress={a.confirm} disabled={!v.canConfirm}/>}</View>};
  if(offline)toast=<OfflineToast text={t('offlinePick')} bottom={132}/>;
 }else if(vm.stage==='done'&&vm.done){
  const v=vm.done;
  content=<>{notice}
   <CheckCard title={v.title} note={v.note}/>
   <PlanCard><PlanHead title={t('rvChanges')} right={v.changesRight?hint(v.changesRight):null}/>{rows(v.changes)}</PlanCard>
   <PlanCard><PlanHead title={t('historyTitle')}/>{rows(v.log)}</PlanCard>
   <View style={{paddingHorizontal:14}}><FlowText style={s.p12}>{t('plannedReadOnly')}</FlowText></View>
  </>;
  footer=undefined; // 'planned' 自带「プランを見る ›」
 }else if(vm.stage==='start'&&vm.start){
  const v=vm.start,u=v.usedUp;
  if(u){
   content=<>{notice}<PlanCard style={{gap:10}}><PlanHead title={u.title}/>
    <View style={{paddingVertical:10,paddingHorizontal:12,borderRadius:12,backgroundColor:c.well,flexDirection:'row',alignItems:'center',gap:10}}><ThumbIcon name="refresh" well={false}/><View style={[s.grow,{gap:1}]}><FlowText numberOfLines={1} style={s.bold}>{t('rvUsedObj')}</FlowText><FlowText numberOfLines={1} style={{fontSize:12,lineHeight:16,color:c.ink2}}>{u.resets}</FlowText></View>{u.pips?<PlanPips count={vm.quota.limit} used={vm.quota.limit}/>:null}</View>
    <View style={{gap:8}}><PlanListLine icon="check">{t('rvUsed1')}</PlanListLine><PlanListLine icon="check">{t('rvUsed2')}</PlanListLine><PlanListLine icon="pen">{t('rvUsed3')}</PlanListLine></View>
   </PlanCard></>;
   footer={node:<View style={{marginTop:-16}}><NsButtonRow><PlanButton label={t('manualEdit')} onPress={a.manualPlan}/><PlanButton primary label={t('rvBackPlan')} onPress={a.openPlan}/></NsButtonRow></View>};
   frameBase.steps=null;
  }else{
   content=<>{notice}
    <PlanCard><View style={{paddingVertical:9,flexDirection:'row',alignItems:'center',gap:10}}><View style={{marginVertical:-2}}><ThumbIcon name="flag" well/></View><View style={[s.grow,{gap:2}]}><FlowText numberOfLines={1} style={s.bold}>{v.object.title}</FlowText><FlowText numberOfLines={1} style={{fontSize:12,lineHeight:20,color:c.ink2}}>{v.object.sub}</FlowText></View><View style={{width:56,gap:1,alignItems:'flex-end'}}><ScoreBar value={v.object.score}/><FlowText style={s.bold}>{String(v.object.score)}</FlowText></View></View></PlanCard>
    <PlanCard style={{gap:10}}><PlanHead title={t('rvStartTitle')}/><FlowText style={s.p14}>{t('rvStartBody')}</FlowText><View style={{gap:8}}><PlanListLine icon="check">{t('rvStartRule1')}</PlanListLine><PlanListLine icon="pen">{t('rvStartRule2')}</PlanListLine></View></PlanCard>
    {quota}
    {v.data.length?<PlanCard><PlanHead title={t('rvData')} right={hint(t('rvDataSub'))}/>{rows(v.data)}</PlanCard>:null}
   </>;
   footer={node:<View style={{marginTop:-16}}><NsButtonRow>{offline?<OffButton label={t('rvBackPlan')}/>:<PlanButton label={t('rvBackPlan')} onPress={a.openPlan}/>}{offline?<OffButton primary icon="sparkle" label={t('rvStartGo')}/>:<PlanButton primary icon="sparkle" label={t('rvStartGo')} onPress={a.start} disabled={vm.busy}/>}</NsButtonRow></View>};
   if(offline)toast=<OfflineToast text={t('offlineSend')} bottom={84}/>;
  }
 }else if(vm.stage==='failed'){
  content=<LoadFailedCard title={t('rvLoadFailed')} sub={t('rvLoadFailedSub')} reload={t('reload')} onReload={a.reload} busy={vm.busy}/>;
  footer=null;frameBase.sub=null;frameBase.steps=null;
 }else{
  content=notice;footer=null;
 }
 return <NsPlanFlowView vm={flowVm} actions={flowActions} busy={vm.busy} initialOffset={initialOffset} designOnly={designOnly}
  frame={frameBase} content={content} {...(footer!==undefined?{footer}:{})} overlay={toast}/>;
}

/** 设计稿 KV()：连续的普通行装在一起；印付き / 正在改的行单独一块（块间 6）。 */
function premGroups(rows:RevPremRow[]):RevPremRow[][]{
 const out:RevPremRow[][]=[];let group:RevPremRow[]=[];
 for(const r of rows){if(r.mark||r.editing!==null){if(group.length)out.push(group);group=[];out.push([r]);}else group.push(r);}
 if(group.length)out.push(group);
 return out;
}

function PremRow({r,a,locked}:{r:RevPremRow;a:ReviewActions;locked:boolean}){
 const {s,c}=useFlowStyles(),{language}=useOrbitLocale(),t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,k,p);
 const value=r.edited!==null?t('rvToArrow',{a:r.value,b:r.edited}):r.value;
 const label=<FlowText style={[s.kvLabel,{paddingTop:1}]}>{r.label}</FlowText>;
 if(r.editing!==null)return <View style={[s.kv,{alignItems:'flex-start'}]}>{label}<View style={s.grow}><Input value={r.editing} label={r.label} onChange={a.editValue}/><View style={{flexDirection:'row',justifyContent:'flex-end',gap:8,marginTop:8}}><PlanButton compact raised label={t('cancel')} onPress={()=>a.edit(null)}/><PlanButton compact primary label={t('rvApply')} onPress={a.applyEdit} disabled={!r.editing.trim()}/></View></View></View>;
 if(r.mark)return <View style={[s.kv,{alignItems:'flex-start'}]}>{label}<View style={s.grow}>
  <View style={{minHeight:21.5,flexDirection:'row',flexWrap:'wrap',alignItems:'flex-start',columnGap:4}}><UiPressable accessibilityRole="button" accessibilityLabel={r.label} disabled={locked} onPress={()=>a.edit(r.key)}><FlowText>{value}</FlowText></UiPressable><View style={{marginTop:1.5,transform:[{translateY:5/3}]}}><Tag label={t('rvMaybe')}/></View></View>
  {r.mark.basis?<FlowText style={[s.p12,{transform:[{translateY:2/3}]}]}>{r.mark.basis}</FlowText>:null}
  {r.mark.suggest?<View style={{marginTop:6,alignSelf:'flex-start'}}><PlanButton compact raised label={t('rvUseSuggest',{v:r.mark.suggest})} onPress={()=>a.suggest(r.key)} disabled={locked}/></View>:null}
 </View></View>;
 const top=longVal(value);
 return <UiPressable accessibilityRole="button" accessibilityLabel={r.label} disabled={locked} onPress={()=>a.edit(r.key)} style={[s.kv,top&&{alignItems:'flex-start'},r.source?{paddingRight:0}:null]}>
  <FlowText style={[s.kvLabel,top&&{paddingTop:1}]}>{r.label}</FlowText><FlowText style={s.grow}>{value}</FlowText>{r.source?<FlowText style={{fontSize:12,lineHeight:20,color:c.ink2}}>{r.source}</FlowText>:null}
 </UiPressable>;
}

function Toggle({icon,on,label,onPress,disabled}:{icon:'check'|'x';on:boolean;label:string;onPress:()=>void;disabled:boolean}){
 const {c,dark}=useFlowStyles();
 return <UiPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:on,disabled}} disabled={disabled} onPress={onPress} hitSlop={6}
  style={{width:28,height:24,borderRadius:6,alignItems:'center',justifyContent:'center',backgroundColor:on?c.acc:dark?c.well:'#E4E9FB',boxShadow:on?(dark?'none':'inset 0 1px 0 rgba(255,255,255,0.25),0 1px 2px rgba(20,20,60,0.15),0 6px 12px -6px rgba(78,91,214,0.70)'):c.liftSm}}>
  <PlanIcon name={icon} size={12} color={on?'#FFFFFF':dark?c.acc:c.accInk}/>
 </UiPressable>;
}

/** 底部条的次按钮：不可用时淡出但仍可点（Screen 判断：手動で編集 给 Toast，其余不动作）。NsButtonRow 按 label 分宽。 */
function RevButton({label,onPress,off=false,width}:{label:string;onPress:()=>void;off?:boolean;width?:number}){
 return <View style={[width!==undefined&&{width},off&&{opacity:0.45}]} accessibilityState={{disabled:off}}><PlanButton label={label} onPress={onPress} {...(width!==undefined?{width}:{})}/></View>;
}
