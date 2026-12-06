// PF-APP2 / PF-APP3: design-only data from task-detail-mobile.html 58 / 59 / 61 · 70–74 · 76 / 77（方案を見直す）; never used by business routes.
import type {ReviewActions} from '../src/ns/pages/task-plan-flow/NsPlanReviewView';
import {premiseLogRow,type ReviewVM} from '../src/ns/pages/task-plan-flow/ns-plan-review-model';
import {flowText,type FlowCopyKey} from '../src/ns/pages/task-plan-flow/ns-task-plan-flow-model';
const t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText('ja',k,p);
const goal='シリーズA で 3 億円を調達する';
const base={goal,notice:null,busy:false,start:null,offline:false};
const data=[{label:t('rvTalked'),value:t('peopleCount',{n:5})},{label:t('rvEvents'),value:t('rvTimesN',{n:2})},{label:t('rvStepsDone'),value:'1'}];
export function nsPlanReviewFixture(board:number):ReviewVM{
 if(board===70)return {...base,stage:'failed',quota:{left:0,limit:0},send:null,turn:null,done:null};
 if(board===73||board===74)return {...base,stage:'start',quota:{left:board===74?0:2,limit:3},send:null,turn:null,done:null,start:{
  object:{title:'シリーズA の資金調達',sub:t('rvSinceShort',{date:'10/02',span:t('rvSpanWeeks',{n:8})}),score:52},data,
  usedUp:board===74?{title:t('rvUsedUp'),resets:t('rvResets',{m:12,d:1,n:2}),pips:true}:null}};
 if(board===76)return {...base,stage:'done',quota:{left:2,limit:3},send:null,turn:null,done:{
  title:t('rvKept'),note:t('rvUpdatedSub',{n:38,d:'12/06'}),changesRight:'',changes:[{label:'',value:t('rvNoChangeDone')}],
  log:[premiseLogRow([],'ja'),{label:t('rvLogReview'),value:t('rvLogReviewV',{k:1,n:2})}]}};
 if(board===77)return {...base,stage:'done',quota:{left:1,limit:3},send:null,turn:null,done:{
  title:t('rvUpdated'),note:t('rvUpdatedSub',{n:38,d:'12/06'}),changesRight:t('rvAccepted',{n:3}),
  changes:[{label:'VC パートナー',value:'3 → 2 人 · 30 → 25 点'},{label:'CVC 投資担当',value:'2 → 3 人 · 15 → 20 点'},{label:'CFO 経験者',value:'1 → 2 人'}],
  log:[premiseLogRow(['投資家','時期','リードに'],'ja'),{label:t('rvSentOther'),value:'CVC にも並行で当たりたい'},{label:t('rvLogReview'),value:t('rvLogReviewV',{k:2,n:1})}]}};
 if(board===59||board===72)return {...base,offline:board===72,stage:'turn',quota:{left:1,limit:3},send:null,done:null,turn:{
  banner:t('rvTurnBanner',{k:2,m:3}),sub:t('unchanged',{text:'ステージ · CFO · '+t('rvEarnedKept',{n:38})}),
  rows:[
   {key:'b',letter:'B',name:'VC パートナー',value:'3 → 2 人 · 30 → 25 点',toggle:{accepted:true}},
   {key:'c',letter:'C',name:'CVC 投資担当',value:'2 → 3 人 · 15 → 20 点',toggle:{accepted:true}},
   {key:'a',letter:'A',name:'エンジェル投資家',value:'3 人 · 15 点',toggle:null},
   {key:'d',letter:'D',name:'シリーズA 経験の起業家',value:'2 人 · 10 点',toggle:null},
   {key:'e',letter:'E',name:'CFO 経験者',value:'1 人 · 15 点',toggle:null},
  ],
  reflow:`${t('rvReflow')} · ${t('rvEarnedLine',{n:38})}`,manual:board!==72,left:1,canConfirm:board!==72,
  sent:[{label:'投資家',value:'2〜3 社と面談した → 条件の話まで進んでいる'},{label:t('rvSentOther'),value:'CVC にも並行で当たりたい'}],
 }};
 if(board===61)return {...base,stage:'done',quota:{left:1,limit:3},send:null,turn:null,done:{
  title:t('rvUpdated'),note:t('rvUpdatedSub',{n:38,d:'12/06'}),changesRight:t('rvAccepted',{n:2}),
  changes:[{label:'VC パートナー',value:'3 → 2 人 · 30 → 25 点'},{label:'CVC 投資担当',value:'2 → 3 人 · 15 → 20 点'}],
  // 「前提 1 行を直した」是设计稿示例；真实接口算不出（同 Web，只出「見直し」一行）。
  log:[{label:'前提',value:'1 行を直した'},{label:t('rvLogReview'),value:t('rvLogReviewV',{k:2,n:1})}],
 }};
 return {...base,stage:'send',quota:{left:2,limit:3},turn:null,done:null,
  notice:board===71?{title:t('rvFixFailedTitle'),sub:t('rvFixFailedSub'),action:'retry'}:null,send:{
  intro:t('rvSince',{date:'10/04',span:t('rvSpanWeeks',{n:8})})+t('rvMarked')+t('rvFixAsk'),
  rows:[
   {key:'purpose',label:'目的',value:'シリーズA を調達し、2 年で ARR 10億円',source:'背景',edited:null,mark:null,editing:null},
   {key:'investor',label:'投資家',value:'2〜3 社と面談した',source:'',edited:null,mark:{suggest:'条件の話まで進んでいる',basis:t('rvBasis',{v:'高橋さんとの面談メモ（11/27）· 記録 3件'})},editing:null},
   {key:'timing',label:'時期',value:'半年以内',source:'Q2 · 推測',edited:null,mark:null,editing:null},
   {key:'lead',label:'リードに',value:'業界の知見',source:'',edited:null,mark:{suggest:'事業会社とのつながり',basis:t('rvBasis',{v:'王さんとの面談メモ（11/24）'})},editing:null},
  ],
  other:'',canSend:true,usedUp:null,
  data,
 }};
}
const noop=()=>{};
export const nsPlanReviewFixtureActions:ReviewActions={back:noop,edit:noop,editValue:noop,applyEdit:noop,suggest:noop,other:noop,send:noop,toggle:noop,manual:noop,again:noop,keep:noop,confirm:noop,openPlan:noop,notice:noop,reload:noop,start:noop,manualPlan:noop};
