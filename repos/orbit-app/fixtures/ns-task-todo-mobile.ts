// Design-only samples. Never imported by a business Screen.
import { nsTaskFixture } from './ns-task-mobile';
import type { TodoDraft, TodoFollow, TodoProposal } from '../src/ns/pages/task-todo/ns-task-todo-model';
export const todoPerson={initial:'山',name:'山本 彩',sub:'Sora Ventures'};
export function todoDraftFixture(board:number):TodoDraft{return {moveKey:'design',to:'naoko.ito@example.co.jp',subject:'先日はありがとうございました',body:board===10?'伊藤さん\n\n先日はありがとうございました。\n\nミライ在庫株式会社　山田':'伊藤さん\n\n先日は面談のお時間をいただき、ありがとうございました。\nお話にあった製造業の販路について、商社で調達を担当している知人をご紹介できるかもしれません。\n来週、15分ほどオンラインでお話しできればうれしいです。\n\nミライ在庫株式会社　山田',person:{initial:'伊',name:'伊藤 直子',sub:'3 日前の面談 · 「製造業の販路を探している」'},tag:{label:'お礼',tone:'plain'},ai:board!==10,basic:board===10};}
export const todoFollowFixture:TodoFollow={title:'山本 彩さんに資料を再送',person:todoPerson,due:'11/20',promise:'DD 資料の最新版を送ると伝えた',tag:{label:'約束',tone:'todo'},medium:'email',note:'最新版と財務モデルの前提を送付。来週中に返事をもらう約束。',kind:'nurture',nextTitle:'山本さんに DD の進み具合を確認',nextDays:7,goal:''};
export function todoProposalFixture(board:number):TodoProposal{return {person:{initial:'王',name:'王 浩然',sub:'東亜テック CVC · 交換リクエストを承認済み'},orbit:true,step:board===19?3:1,duration:30,durations:[15,30,60],rules:'あなたの空き時間：平日 10:00–18:00 · 4時間前まで',month:{title:'2026年12月',lead:2,days:Array.from({length:31},(_,i)=>({d:i+1,free:[1,2,3,4,7,8,9,10,11,14,15,16,17,18].includes(i+1),on:i===2,has:[2,3,4].includes(i+1)})),dayTitle:'12/3（木）の空き時間',times:['10:00','10:30','11:00','14:00','14:30','15:00','16:30','17:00'].map(t=>({t,on:t==='14:00'}))},chosen:[{short:'12/2（水）10:00',range:'12/2（水）10:00–10:30'},{short:'12/3（木）14:00',range:'12/3（木）14:00–14:30'},{short:'12/4（金）11:00',range:'12/4（金）11:00–11:30'}],format:'video',place:'https://meet.google.com/abc-defg-hij'};}
export const todoBaseFixture=()=>nsTaskFixture(1);

export const todoSentFixture={name:'伊藤 直子',subject:'お礼のメール',at:'14:20',headline:'伊藤 直子さんに送りましたか？',paragraph:'お礼のメール · 14:20 にメールアプリで開きました'};
