// Only dynamically loaded under the server-authorized ns-inbox design fixture.
// Kept within the N2b inbox edit boundary; no sample fields enter the live branch.
import type { NsInboxVM } from "./inbox-vm";
import type { NsInboxSourceVM } from "./NsInboxSourceScreen";
import { nsText } from "../ns-text";
import type { OrbitLanguage } from "../../../../../shared/contract/language";

export async function inboxSecondaryFixture(base:NsInboxVM,state:string,lang:OrbitLanguage) {
 const {nsInbox2DesignFixture}=await import("../../../../../shared/mock/ns-design/inbox-2");
 const vm=nsInbox2DesignFixture(base,state);
 if(vm.decisions[0])vm.decisions[0].mobileSrc={ja:"iOrbit の変更案 · Step 3 の候補 · 11/26 のやり取りから · あと 20 時間",zh:"iOrbit 的修改建议 · Step 3 候选 · 来自 11/26 的对话 · 还剩 20 小时",en:"iOrbit change proposal · Step 3 candidate · from 11/26 chat · 20 hrs left"};
 if(state==='kind') vm.notificationUnreadByKind={all:3,secretary:0,reminder:1,suggestion:1,update:1,history:3};
 if(state==='proposal') {
  const row=vm.notifs[1]!;
  vm.selectedNotif=row.id;
  vm.detail={id:row.id,icon:row.icon,title:row.title,kind:row.kind,kc:row.kc,legacy:false,fullPage:true,
   object:{name:vm.threads[1]!.name,initial:vm.threads[1]!.initial},
   reason:nsText({ja:"3 日前に面談 · お礼はまだ送っていません",zh:"3 天前面谈，尚未致谢",en:"Met 3 days ago · no thank-you sent yet"},lang),
   source:{icon:'pen',text:{ja:"交流の記録「伊藤 直子さんと面談」· 11/26",zh:"交流记录「与伊藤直子面谈」· 11/26",en:"Interaction “Met 伊藤 直子” · 11/26"}},
   buttons:[{key:'accept',label:{ja:"タスクに追加",zh:"加入待办",en:"Add to Task"},primary:true},{key:'snooze',label:{ja:"1時間後",zh:"1 小时后",en:"In 1 hour"},primary:false},{key:'dismiss',label:{ja:"不要",zh:"不要",en:"Dismiss"},primary:false}]};
 }
 const source:NsInboxSourceVM|undefined=state==='source'?{
  title:nsText({ja:"製造業の販路",zh:"制造业销售渠道",en:"Manufacturing channels"},lang),
  subtitle:{ja:"メモ · 11/18 更新",zh:"笔记 · 11/18 更新",en:"Note · updated 11/18"},
  body:nsText({ja:"伊藤さん（ハルモニア）は 製造業の販路 を探している。名古屋の部品メーカー 3 社とつながりたいとのこと。12 月の交流会で 製造業 の人がいれば紹介したい。",zh:"伊藤女士（Harmonia）正在寻找制造业销售渠道。希望认识名古屋的 3 家零部件制造商。如果 12 月交流会有制造业人士，希望介绍给她。",en:"伊藤 at Harmonia is looking for manufacturing channels and connections to three parts makers in Nagoya. I'd like to introduce people in manufacturing at the December meetup."},lang),
  arrived:{ja:"昨日 12:05",zh:"昨天 12:05",en:"Yesterday 12:05"},
  notificationTitle:vm.notifs[4]!.title,kind:vm.notifs[4]!.kind,kc:'goal',
  event:{id:'event-5',title:nsText({ja:"第5回 交流会",zh:"第 5 届交流会",en:"5th Meetup"},lang),sub:{ja:"12/6 · 製造業の参加者 8 人",zh:"12/6 · 制造业参与者 8 人",en:"12/6 · 8 manufacturing attendees"},href:'/app/events/event-5'},
  back:'/app/inbox?tab=notifications',noteHref:'/app/tasks?tab=memo&memo=n2-source-note',
 }:undefined;
 const preferences=state==='preferences'?await import("../../../../../shared/mock/ns-design/settings-prefs").then(({nsSettingsNotificationsFixture})=>({...nsSettingsNotificationsFixture,data:{...nsSettingsNotificationsFixture.data,quietEnd:'07:30'}})):undefined;
 return {vm,source,preferences};
}
