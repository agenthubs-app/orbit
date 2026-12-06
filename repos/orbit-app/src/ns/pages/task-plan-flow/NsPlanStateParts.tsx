// PF-APP3 · 見直し / 手動で編集 补画（task-detail-mobile 画板 64–77）的共用小件。只画，不请求。
// 数值照 ns-dump b64–b77（.bnr.bad / .mw-sk / .tst.mw-tst / .mw-row + .mwt4-ba / .mw-step / .opt.rd / .mwt4-chg2 / .mw-th.s / .mw-pb）。
import type {ReactNode} from 'react';
import {View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {UiPressable} from '../../../components/ui/Pressable';
import Svg,{Path} from '../../../components/ui/svg';
import {useNsFontsReady} from '../../NsText';
import {PlanButton,PlanCard,PlanIcon} from '../../task-plan-components';
import {FlowText,PlanTypeIcon,useFlowStyles} from './NsPlanFlowView';

/** .bnr 的警告三角（kit alert，28 圆里 14）。 */
function Alert({color}:{color:string}){return <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Path d="M10.3 4.6 2.9 17.5A2 2 0 0 0 4.6 20.5h14.8a2 2 0 0 0 1.7-3L13.7 4.6a2 2 0 0 0-3.4 0Z"/><Path d="M12 9.5v4.5"/><Path d="M12 16.9v.2"/></Svg>}

/**
 * .bnr.bad：28 圆 + 粗体一句 + 灰字一句 + 右 XS 主色按钮。
 * inCard = 列表卡里的读取失败（well 底、白圆）；否则 = 顶层白卡（lift 阴影、浅主色圆），见 画板 67 / 68。
 */
export function ErrorBanner({title,sub,action,onAction,disabled=false,inCard=false,icon}:{title:string;sub?:string|null;action?:string|null;onAction?:()=>void;disabled?:boolean;inCard?:boolean;icon?:'refresh'}){
 const {s,c,dark}=useFlowStyles();
 return <View style={[s.banner,inCard&&{backgroundColor:c.well,boxShadow:'none'}]}>
  <View style={[s.bannerIcon,inCard&&{backgroundColor:dark?c.bar:c.card}]}><Alert color={dark?c.acc:c.accInk}/></View>
  <View style={[s.grow,{gap:2}]}><FlowText style={s.bold}>{title}</FlowText>{sub?<FlowText style={s.p12}>{sub}</FlowText>:null}</View>
  {action&&onAction?<XsPrimary label={action} onPress={onAction} disabled={disabled} {...(icon?{icon}:{})}/>:null}
 </View>;
}

/** .btn3.xs.p：24 高主色小按钮（可带 12 图标）。 */
export function XsPrimary({label,onPress,disabled=false,icon}:{label:string;onPress:()=>void;disabled?:boolean;icon?:'refresh'}){
 const {c,dark}=useFlowStyles();
 return <UiPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} hitSlop={10}
  style={{height:24,paddingHorizontal:8,borderRadius:6,flexDirection:'row',alignItems:'center',gap:4,backgroundColor:c.acc,boxShadow:dark?'none':'inset 0 1px 0 rgba(255,255,255,0.25),0 1px 2px rgba(20,20,60,0.15),0 6px 12px -6px rgba(78,91,214,0.70)',opacity:disabled?0.4:1}}>
  {icon?<PlanIcon name={icon} size={12} color="#FFFFFF"/>:null}<FlowText style={{fontSize:12,lineHeight:20,fontWeight:'600',color:'#FFFFFF'}}>{label}</FlowText>
 </UiPressable>;
}

/** 画板 67 / 70：列表卡 = 读取失败横幅 + 5 行同形骨架（.mw-sk 52 高：32 圆 · 40% / 72% 两条 · 右 48）。 */
export function LoadFailedCard({title,sub,reload,onReload,busy=false}:{title:string;sub:string;reload:string;onReload:()=>void;busy?:boolean}){
 const {s}=useFlowStyles();
 return <PlanCard><ErrorBanner inCard title={title} sub={sub} action={reload} icon="refresh" onAction={onReload} disabled={busy}/>
  {[0,1,2,3,4].map(i=><View key={i} style={s.skeletonRow}><View style={[s.bone,{width:32,height:32,borderRadius:16}]}/><View style={[s.grow,{gap:6}]}><View style={[s.bone,{height:14,width:'40%'}]}/><View style={[s.bone,{width:'72%'}]}/></View><View style={[s.bone,{width:48}]}/></View>)}
 </PlanCard>;
}

/** .tst.mw-tst（断网）：深色 44 高、wifioff 15（72% 白）+ 14 白字。bottom = 设计稿的值（底部条下内边距 26 时）；
 *  App 底部条按安全区加高（NsPlanFlowView：max(insets.bottom + 8, 26)），Toast 跟着上移同样的量，和底部条的间距同设计稿。字体没好先不画。 */
export function OfflineToast({text,bottom}:{text:string;bottom:number}){
 const ready=useNsFontsReady(),insets=useSafeAreaInsets();
 if(!ready)return null;
 return <View pointerEvents="none" style={{position:'absolute',left:14,right:14,bottom:bottom+Math.max(insets.bottom+8,26)-26}}>
  <View accessibilityRole="alert" style={{height:44,paddingLeft:14,paddingRight:8,borderRadius:10,flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#1F1F22',boxShadow:'0 12px 30px -10px rgba(0,0,0,0.40)'}}>
   <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Path d="M3 3l18 18"/><Path d="M8.6 16.3a5 5 0 0 1 6.8 0M5.2 12.7a10 10 0 0 1 4-2.3M18.8 12.7a10 10 0 0 0-2.4-1.7M2.2 9.2a15 15 0 0 1 4.2-2.7M21.8 9.2a15 15 0 0 0-10.6-3.9"/><Path d="M12 19.6v.2"/></Svg>
   <FlowText numberOfLines={1} style={{flex:1,fontSize:14,lineHeight:20,color:'#FFFFFF'}}>{text}</FlowText>
  </View>
 </View>;
}

/** 类型的小圆（.mwt2-lt.ic）：letter = null → イベント 日历。size 24（.s）/ 32。 */
export function TypeDot({letter,size=24,gone=false}:{letter:string|null;size?:24|32;gone?:boolean}){
 const {s,c,dark}=useFlowStyles();
 if(letter)return <View style={gone&&{opacity:0.6}}><PlanTypeIcon letter={letter} small={size===24}/></View>;
 return <View style={[s.localTypeIcon,size===24&&{width:24,height:24},gone&&{opacity:0.6}]}><PlanIcon name="calendar" size={size===24?12:16} color={dark?c.acc:'#4551B4'}/></View>;
}

/** .mw-row（52 高）：类型圆 24 + 粗体名 + 右「旧（删除线）→ 新」。 */
export function MoveRow({letter,name,from,to}:{letter:string|null;name:string;from:number;to:number}){
 const {s,c}=useFlowStyles();
 return <View style={{height:52,flexDirection:'row',alignItems:'center',gap:10}}>
  <TypeDot letter={letter}/>
  <FlowText numberOfLines={1} style={[s.bold,s.grow]}>{name}</FlowText>
  {/* 同 TypeRow：嵌套文字；删除线片段加字距、紧跟的箭头减回（iOS 删除线数字比设计稿窄 1pt）。 */}
  <FlowText style={{fontSize:12,lineHeight:17,color:c.ink2}}><FlowText style={{fontSize:12,lineHeight:17,letterSpacing:0.5,color:c.ink2,textDecorationLine:'line-through'}}>{String(from)}</FlowText><FlowText style={{fontSize:12,lineHeight:17,letterSpacing:-1/3,color:c.ink2}}>{' → '}</FlowText><FlowText style={{fontSize:14,lineHeight:17,fontWeight:'600',color:c.ink}}>{String(to)}</FlowText></FlowText>
 </View>;
}

/** .fld > label（12 / 20 灰）+ 内容（间距 6）。 */
export function Field({label,children}:{label:string;children:ReactNode}){
 const {s}=useFlowStyles();
 return <View style={{gap:6}}><View style={{height:20,justifyContent:'center'}}><FlowText style={s.fieldLabel}>{label}</FlowText></View>{children}</View>;
}

/** 面板里的 .mw-step（104 × 32；面板里 −/＋ 是平的，页面里是凸起的 → 不能用页面的 Stepper）；on = 主色 1.5 内描边。 */
export function SheetStepper({value,name,onChange,on=false,disabled=false,minus,plus}:{value:string;name:string;onChange:(d:number)=>void;on?:boolean;disabled?:boolean;minus:string;plus:string}){
 const {s}=useFlowStyles();
 const sign=(d:number)=><UiPressable accessibilityRole="button" accessibilityLabel={d<0?minus:plus} disabled={disabled} onPress={()=>onChange(d)} hitSlop={6}
  style={{width:32,height:32,borderRadius:10,alignItems:'center',justifyContent:'center'}}><FlowText style={s.stepperSign}>{d<0?'−':'＋'}</FlowText></UiPressable>;
 return <View accessibilityLabel={name} style={[s.stepper,on&&s.focus]}>{sign(-1)}<FlowText style={s.stepperValue}>{value}</FlowText>{sign(1)}</View>;
}

/** .opt.rd：16 圆单选（on = 主色 + 6 白点）+ 14 字，32 高。 */
export function RadioOption({label,on,onPress}:{label:string;on:boolean;onPress:()=>void}){
 const {s,c}=useFlowStyles();
 return <UiPressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{checked:on}} onPress={onPress} style={{height:32,flexDirection:'row',alignItems:'center',gap:10}}>
  <View style={{width:16,height:16,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:on?c.acc:c.card,boxShadow:on?'none':`inset 0 0 0 1.5px ${c.ink4}`}}>{on?<View style={{width:6,height:6,borderRadius:3,backgroundColor:'#FFFFFF'}}/>:null}</View>
  <FlowText style={[s.body,s.grow]}>{label}</FlowText>
 </UiPressable>;
}

/** .mwt4-chg2：左 24 方块（Step 号 / 类型圆 / イベント 日历；删掉的变淡 + 号码删除线）· Tag · 一行内容。 */
export function ChangeRow({lead,gone,tag,text,first}:{lead:{kind:'step';n:number}|{kind:'type';letter:string}|{kind:'event'};gone:boolean;tag:string;text:string;first:boolean}){
 const {c,dark}=useFlowStyles();
 const box=lead.kind==='step'
  ?<View style={[{width:24,height:24,borderRadius:6,boxShadow:`inset 0 0 0 1px ${c.line2}`,alignItems:'center',justifyContent:'center'},gone&&{opacity:0.6}]}><FlowText style={{fontSize:12,lineHeight:16,fontWeight:'600',color:gone?c.ink2:c.ink,textDecorationLine:gone?'line-through':'none'}}>{String(lead.n)}</FlowText></View>
  :<TypeDot letter={lead.kind==='type'?lead.letter:null} gone={gone}/>;
 return <View style={[{flexDirection:'row',alignItems:'center',gap:8},first?{paddingBottom:8}:{paddingVertical:8,borderTopWidth:1,borderTopColor:c.line}]}>
  {box}
  <View style={{height:20,paddingHorizontal:6,borderRadius:6,backgroundColor:dark?'rgba(108,124,220,0.18)':'rgba(82,90,214,0.12)',justifyContent:'center'}}><FlowText style={{fontSize:12,lineHeight:20,color:c.acc}}>{tag}</FlowText></View>
  <FlowText numberOfLines={1} style={{flex:1,minWidth:0,fontSize:14,lineHeight:20,color:c.ink}}>{text}</FlowText>
 </View>;
}

/** .mw-th.s（36 方块，8 圆角，16 图标）。well = 放在白卡里（灰底）；否则白底（放在 .mw-obj 的灰块里）。 */
export function ThumbIcon({name,well}:{name:'flag'|'refresh';well:boolean}){
 const {c,dark}=useFlowStyles();
 return <View style={{width:36,height:36,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:well?c.well:dark?c.bar:c.card}}><PlanIcon name={name} size={16} color={c.ink2}/></View>;
}

/** .mw-pb（56 × 6 进度条）。 */
export function ScoreBar({value}:{value:number}){
 const {c}=useFlowStyles();
 return <View style={{width:56,height:6,borderRadius:3,backgroundColor:c.well,overflow:'hidden'}}><View style={{width:`${Math.max(0,Math.min(100,value))}%`,height:6,borderRadius:3,backgroundColor:c.acc}}/></View>;
}

/** 断网时的底部条按钮：样子照常、整体 0.45（.btnS.off / .btnP.off），点了不动作。 */
export function OffButton({label,primary=false,icon,width}:{label:string;primary?:boolean;icon?:'sparkle';width?:number}){
 return <View style={[{opacity:0.45},width!==undefined&&{width}]} accessibilityState={{disabled:true}}><PlanButton label={label} primary={primary} onPress={()=>{}} {...(icon?{icon}:{})} {...(width!==undefined?{width}:{})}/></View>;
}
