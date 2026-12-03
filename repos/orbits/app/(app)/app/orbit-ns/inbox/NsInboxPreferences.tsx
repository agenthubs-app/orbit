"use client";
import { NsDrawer, go } from "../overlays/ns-overlay";
import { I, useNsText } from "../ns-ui";
import { useNsNotificationsForm, type NsNotificationsFixture } from "../settings/prefs/NsNotificationsScreen";
import { N2B as C } from "./inbox-secondary-copy";

/** The settings form owns reads, optimistic revision and all writes in both entry points. */
export function NsInboxPreferences({mobile,onClose,fixture}:{mobile:boolean;onClose:()=>void;fixture?:NsNotificationsFixture}) {
 const t=useNsText(),{cards,banner,rail}=useNsNotificationsForm(fixture,{presentation:"drawer"});
 const body=<>{banner(mobile)}{cards(mobile)}{rail(mobile)}</>;
 if(mobile)return <><div className="mw-nav"><span className="bk" {...go(onClose)}><I n="left" />{t({ja:"受信箱",zh:"收件箱",en:"Inbox"})}</span></div><div className="mw-top"><h2>{t(C.notifications)}</h2></div><div className="mw-sub">{t(C.preferencesSub)}</div>{body}</>;
 return <NsDrawer scope="ns-x-global ns-x-settings" title={t(C.notifications)} sub={t(C.preferencesSub)} onClose={onClose} foot={<><span className="nt"><I n="check" />{t(C.saved)}</span><span className="sp" /><span className="btn3" {...go(onClose)}>{t({ja:"閉じる",zh:"关闭",en:"Close"})}</span></>}>{body}</NsDrawer>;
}
