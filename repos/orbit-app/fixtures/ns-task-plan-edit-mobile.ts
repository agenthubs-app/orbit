// PF-APP2: design-only data from task-detail-mobile.html 62 / 63（プランを手動で編集）; never used by business routes.
import type {EditActions} from '../src/ns/pages/task-plan-flow/NsPlanEditView';
import type {EditVM} from '../src/ns/pages/task-plan-flow/ns-plan-edit-model';
import {flowText,type FlowCopyKey} from '../src/ns/pages/task-plan-flow/ns-task-plan-flow-model';
const t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText('ja',k,p);
const letters=['A','B','C','D','E'];
const type=(i:number,name:string,count:number,points:number,c0:number|null=null,p0:number|null=null)=>({key:letters[i]!,letter:letters[i]!,name,isEvent:false,count,c0,points,p0,removable:true,skipped:false});
export function nsPlanEditFixture(board:number):EditVM{
 const base={review:false,purpose:'シリーズA を調達し、2 年で ARR 10億円',busy:false,notice:null,sheet:null};
 if(board===63)return {...base,used:true,steps:[],canAddStep:false,types:[],canAddType:false,total:100,changes:[],canReset:false,canStart:false};
 return {...base,used:false,canAddStep:true,canAddType:true,total:100,canReset:true,canStart:true,
  steps:[
   {id:'s1',n:1,title:'実績をつくる',done:'エンジェルと起業家 3 人に話を聞けた',mode:'view',was:null,chips:[]},
   {id:'s2',n:2,title:'リード候補と会う',done:'',mode:'rename',was:t('edWas',{v:'投資家と会う'}),chips:[]},
   {id:'s3',n:3,title:'条件を固める',done:'資本政策を CFO 経験者に見てもらった',mode:'view',was:null,chips:[]},
   {id:'s4',n:4,title:'ピッチ資料を固める',done:'VC 2 社に資料を見てもらった',mode:'new',was:null,chips:letters.map(l=>({key:l,letter:l,on:l==='B'}))},
  ],
  types:[type(0,'エンジェル投資家',3,15),type(1,'VC パートナー',3,25,null,30),type(2,'CVC 投資担当',2,15),type(3,'シリーズA 経験の起業家',2,10),type(4,'CFO 経験者',2,20,1,15),
   {key:'event',letter:null,name:t('event'),isEvent:true,count:2,c0:null,points:15,p0:null,removable:false,skipped:false}],
  changes:[
   {tag:t('edKindName'),text:t('edChName',{n:2,from:'投資家と会う',to:'リード候補と会う'})},
   {tag:t('edKindAdd'),text:t('edChAddStep',{title:'ピッチ資料を固める'})},
   {tag:t('edKindPoints'),text:t('edChPoints',{type:'B VC パートナー',from:30,to:25})},
   {tag:t('edKindCount'),text:t('edChCount',{type:'E CFO 経験者',from:1,to:2,units:t('edUnitsEven',{points:5})})},
   {tag:t('edKindPoints'),text:t('edChPoints',{type:'E CFO 経験者',from:15,to:20})},
  ]};
}
const noop=()=>{};
export const nsPlanEditFixtureActions:EditActions={back:noop,reset:noop,openStep:noop,stepTitle:noop,stepDone:noop,stepType:noop,removeStep:noop,addStep:noop,moveStep:noop,count:noop,points:noop,removeType:noop,addType:noop,pickType:noop,confirmSheet:noop,closeSheet:noop,save:noop,notice:noop};
