// PF-APP2 / PF-APP3: design-only data from task-detail-mobile.html 62–69 · 75（プランを手動で編集）; never used by business routes.
import type {EditActions} from '../src/ns/pages/task-plan-flow/NsPlanEditView';
import type {EditChangeRow,EditSheet,EditVM} from '../src/ns/pages/task-plan-flow/ns-plan-edit-model';
import {flowText,type FlowCopyKey} from '../src/ns/pages/task-plan-flow/ns-task-plan-flow-model';
import {tightClose} from '../src/ns/pages/task-plan-flow/ns-plan-edit-model';
const t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText('ja',k,p);
const letters=['A','B','C','D','E'];
const type=(i:number,name:string,count:number,points:number,c0:number|null=null,p0:number|null=null)=>({key:letters[i]!,letter:letters[i]!,name,isEvent:false,count,c0,points,p0,removable:true,skipped:false});
export function nsPlanEditFixture(board:number):EditVM{
 const base={review:false,purpose:'シリーズA を調達し、2 年で ARR 10億円',busy:false,failed:board===67,offline:board===69,
  notice:board===68?{title:t('edSaveFailedTitle'),sub:t('edSaveFailedSub'),action:'retry' as const}:null,sheet:SHEETS[board]??null};
 if(board===63||board===67)return {...base,used:board===63,steps:[],canAddStep:false,types:[],canAddType:false,total:100,changes:[],canReset:false,canStart:false};
 return {...base,used:false,canAddStep:true,canAddType:true,total:100,canReset:true,canStart:board!==69,
  steps:[
   {id:'s1',n:1,title:'実績をつくる',done:'エンジェルと起業家 3 人に話を聞けた',mode:'view',was:null,chips:[]},
   {id:'s2',n:2,title:'リード候補と会う',done:'',mode:'rename',was:t('edWas',{v:'投資家と会う'}),chips:[]},
   {id:'s3',n:3,title:'条件を固める',done:'資本政策を CFO 経験者に見てもらった',mode:'view',was:null,chips:[]},
   {id:'s4',n:4,title:'ピッチ資料を固める',done:'VC 2 社に資料を見てもらった',mode:'new',was:null,chips:letters.map(l=>({key:l,letter:l,on:l==='B'}))},
  ],
  types:[type(0,'エンジェル投資家',3,15),type(1,'VC パートナー',3,25,null,30),type(2,'CVC 投資担当',2,15),type(3,'シリーズA 経験の起業家',2,10),type(4,'CFO 経験者',2,20,1,15),
   {key:'event',letter:null,name:t('event'),isEvent:true,count:2,c0:null,points:15,p0:null,removable:false,skipped:false}],
  changes:board===75?CHANGES_75:CHANGES_62};
}
const step=(n:number,gone=false)=>({lead:{kind:'step' as const,n},gone});
const tp=(letter:string,gone=false)=>({lead:{kind:'type' as const,letter},gone});
/** 62 的 5 项（画板 62 / 68 / 69 仍画旧的纯标签行；App 统一用画板 75 的左方块行，报告已列）。 */
const CHANGES_62:EditChangeRow[]=[
 {...step(2),tag:t('edKindName'),text:t('edC2Name',{from:'投資家と会う',to:'リード候補と会う'})},
 {...step(4),tag:t('edKindAdd'),text:t('edC2Quote',{title:'ピッチ資料を固める'})},
 {...tp('B'),tag:t('edKindPoints'),text:t('edC2Move',{type:'VC パートナー',from:30,to:25})},
 {...tp('E'),tag:t('edKindCount'),text:t('edC2Move',{type:'CFO 経験者',from:t('edPplShort',{n:1}),to:t('edPplShort',{n:2})})},
 {...tp('E'),tag:t('edKindPoints'),text:t('edC2Move',{type:'CFO 経験者',from:15,to:20})},
];
/** 画板 75：変更点 种类一览（10 件）。 */
const CHANGES_75:EditChangeRow[]=[
 {...step(2),tag:t('edKindName'),text:t('edC2Name',{from:'投資家と会う',to:'リード候補と会う'})},
 {...step(2),tag:t('edKindOrder'),text:t('edC2Order',{title:'リード候補と会う',from:3,to:2})},
 {...step(3),tag:t('edKindDone'),text:t('edC2Done',{from:'資本政策を固めた'})},
 {...step(4),tag:t('edKindAdd'),text:t('edC2Quote',{title:'ピッチ資料を固める'})},
 {...step(5,true),tag:t('edKindRemove'),text:t('edC2Quote',{title:'チームを固める'})},
 {...tp('B'),tag:t('edKindPoints'),text:t('edC2Move',{type:'VC パートナー',from:30,to:25})},
 {...tp('E'),tag:t('edKindCount'),text:t('edC2Move',{type:'CFO 経験者',from:t('edPplShort',{n:1}),to:t('edPplShort',{n:2})})},
 {...tp('F'),tag:t('edKindAdd'),text:tightClose(t('edC2AddType',{type:'弁護士（投資契約）',count:t('edPplShort',{n:1}),points:t('edPtsShort',{n:10})}))},
 {...tp('D',true),tag:t('edKindRemove'),text:'シリーズA 経験の起業家'},
 {lead:{kind:'event'},gone:false,tag:t('edKindCount'),text:t('edC2Move',{type:t('event'),from:t('edTimesShort',{n:2}),to:t('edTimesShort',{n:3})})},
];
const SHEETS:Record<number,EditSheet>={
 64:{kind:'remove',key:'E',letter:'E',title:t('edRemoveTitle',{name:'CFO 経験者'}),name:'CFO 経験者',sub:t('edRemoveObjSub',{p:20,c:t('edPplShort',{n:2})})+t('edRemoveObjStep',{n:3}),
  body:t('edRemoveBody',{points:20}),
  rows:[{key:'A',letter:'A',name:'エンジェル投資家',from:15,to:20},{key:'B',letter:'B',name:'VC パートナー',from:25,to:30},{key:'C',letter:'C',name:'CVC 投資担当',from:15,to:20},{key:'event',letter:null,name:t('event'),from:15,to:20}],
  keep:t('edKeepOne',{name:'シリーズA 経験の起業家',p:10})+' · '+t('edTotal100'),effect:t('edRemoveEffect')+t('edRemoveEffectStep',{n:3})},
 // 设计稿的说明句「資本政策と投資契約を見てもらう」模板里没有（数据缺口），只出「おすすめ n人」。
 65:{kind:'add',options:[{slot:'lawyer',label:'弁護士（投資契約）',sub:t('edAddRecommend',{n:1})}],slot:'lawyer',count:1,points:10,
  rows:[{key:'B',letter:'B',name:'VC パートナー',from:25,to:20},{key:'E',letter:'E',name:'CFO 経験者',from:20,to:15}],canAdd:true,canLess:true,canMore:true,canFewer:false,canMorePeople:true,noRoom:false},
 66:{kind:'addNone'},
};
const noop=()=>{};
export const nsPlanEditFixtureActions:EditActions={back:noop,reset:noop,openStep:noop,stepTitle:noop,stepDone:noop,stepType:noop,removeStep:noop,addStep:noop,moveStep:noop,count:noop,points:noop,removeType:noop,addType:noop,pickType:noop,addCount:noop,addPoints:noop,confirmSheet:noop,closeSheet:noop,save:noop,notice:noop,reload:noop};
