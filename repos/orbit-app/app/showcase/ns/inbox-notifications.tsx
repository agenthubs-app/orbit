import { Redirect,useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { showcaseEnabled } from '../../../src/components/ui/showcase';
import { nsInboxMeInitial,nsInboxThreadFixture } from '../../../fixtures/ns-inbox-mobile';
import { nsInboxNotificationsFixture,nsNotificationDetailFixture,nsNotificationSourceFailureFixture,nsNotificationSourceFixture,nsNotificationPreferencesFixture } from '../../../fixtures/ns-inbox-notifications-mobile';
import { useOrbitLocale } from '../../../src/i18n/OrbitLocaleContext';
import { NsInboxView } from '../../../src/ns/pages/inbox/NsInboxView';
import { NsInboxThreadView } from '../../../src/ns/pages/inbox/NsInboxThreadView';
import { NsNotificationAboutSheet,NsNotificationDetailView,NsNotificationKindSheet,NsNotificationList,NsNotificationSourceView,NsNotificationStatus,NsNotificationThreadSheet,NsNotificationTools } from '../../../src/ns/pages/inbox/NsNotificationViews';
import { NsNotificationPreferencesView } from '../../../src/ns/pages/inbox/NsNotificationPreferences';
import type { NsNotifFilter } from '../../../src/ns/pages/inbox/ns-inbox-model';
export default function NsInboxNotificationsShowcase(){const {board,y}=useLocalSearchParams<{board?:string;y?:string}>(),{t}=useOrbitLocale(),n=Number(board??22),offset=Number(y??0),[kind,setKind]=useState<NsNotifFilter>('all'),[muted,setMuted]=useState(false);const noop=()=>undefined;if(!showcaseEnabled())return <Redirect href="/"/>;
 if(n===25||n===26)return <NsNotificationDetailView data={n===25?nsNotificationDetailFixture:nsNotificationSourceFailureFixture} onBack={noop} onAction={noop} onSource={noop} onObject={noop} sourceFailed={n===26} onRetry={noop} initialOffset={offset}/>;
 if(n===27)return <NsNotificationSourceView data={nsNotificationSourceFixture} onBack={noop} onNote={noop} onEvent={noop} onRetry={noop} initialOffset={offset}/>;
 if(n===28)return <NsNotificationPreferencesView data={nsNotificationPreferencesFixture} onBack={noop} onChange={noop} onTime={noop} onRetry={noop} initialOffset={offset}/>;
 if(n===29){const f=nsInboxThreadFixture;return <><NsInboxThreadView backLabel={t('inbox.ns.back')} onBack={noop} who={f.who} bell={{label:t('inbox.ns.bellOn'),muted,onPress:noop}} tags={f.tags} facts={f.facts} profile={{label:t('inbox.ns.profile'),onPress:noop}} days={f.days} reply={{value:'',onChangeText:noop,placeholder:f.placeholder,editable:true,saveLabel:t('inbox.ns.saveDraft'),onSave:noop,saveDisabled:false,sendLabel:t('inbox.ns.send'),onSend:noop,sendDisabled:false}}/><NsNotificationThreadSheet visible onClose={noop} who={f.who} muted={muted} busy={false} onToggle={()=>setMuted(v=>!v)}/></>;}
 const d=nsInboxNotificationsFixture(n);return <NsInboxView shell={{searchLabel:t('network.ns.shellSearch'),onSearch:noop,inboxLabel:t('network.ns.shellInbox'),inboxUnread:true,onInbox:noop,meLabel:t('network.ns.shellMe'),meInitial:nsInboxMeInitial,onMe:noop}} data={d} tab={n===30?'msg':'notif'} onTab={noop} search="" onSearch={noop} kindLabel={t('inbox.ns.kindIs',{v:t('inbox.ns.kindAll')})} onKind={noop} onMarkAll={noop} onOpenThread={noop} onOpenNotif={noop} onReview={noop} onSkip={noop} onScan={noop} onNetwork={noop} noMatch={false} ownTabBar initialOffset={offset}
 notificationTools={n===22?null:<NsNotificationTools label={t('inbox.ns.kindIs',{v:t('inbox.ns.kindAll')})} onKind={noop} onMarkAll={noop} selected={n===24}/>}
 notificationBody={n===22||n===23?<NsNotificationList rows={d.notifs} empty={n===22} onOpen={noop} status={n===22?<NsNotificationStatus used={0} cap={5} start="22:00" end="7:30" on onToggle={noop} onPreferences={noop}/>:undefined}/>:undefined}
 sheet={<><NsNotificationKindSheet visible={n===24} value={kind} onPick={setKind} onClose={noop} counts={{all:12,secretary:2,reminder:4,suggestion:3,update:3,history:2}}/><NsNotificationAboutSheet visible={n===30} onClose={noop}/></>}/>;
}
