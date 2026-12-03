import { nsHostConsoleDesignFixture } from "./host-console";
import type { CohostsVM } from "../../../app/(app)/app/orbit-ns/host/cohosts/cohosts-vm";
export const NS_HOST_COHOSTS_FIXTURES=["found","not-found"] as const;
export function nsHostCohostsDesignFixture(name="found"):CohostsVM {
 const notFound=name==="not-found";
 return {console:nsHostConsoleDesignFixture("pre"),fixture:true,canManage:true,target:notFound?"k.mori@example.com":"yamada@kizuna-hr.example",notFound,found:notFound?null:{initial:"山",name:"山田 健太",detail:{ja:"Kizuna HR · 代表 · Orbit に登録済み",zh:"Kizuna HR · 代表 · 已注册 Orbit",en:"Kizuna HR · CEO · Registered on Orbit"}},members:[{id:"fx-owner",initial:"林",name:"林 誠",self:true,role:"owner",revision:1},{id:"fx-manager",initial:"陳",name:"陳 婷",self:false,role:"manager",revision:2},{id:"fx-checkin",initial:"佐",name:"佐藤 健",self:false,role:"check_in",revision:1}],history:[{icon:"pen",date:"11/20",title:{ja:"陳 婷 を管理者に",zh:"将陈婷改为管理员",en:"Changed Chen Ting to manager"},detail:{ja:"理由：当日の受付責任者としてテーブル編成も担当するため · 林 誠",zh:"理由：作为当天签到负责人同时负责分桌 · 林诚",en:"Reason: Responsible for check-in and table assignments · Makoto Hayashi"}},{icon:"plus",date:"11/12",title:{ja:"佐藤 健 を追加（受付）",zh:"添加佐藤健（签到）",en:"Added Ken Sato (check-in)"},detail:"林 誠"}]};
}
