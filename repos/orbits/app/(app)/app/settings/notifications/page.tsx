import { NsNotificationsScreen } from "../../orbit-ns/settings/prefs/NsNotificationsScreen";
import { NsNotificationFailureScreen } from '../../orbit-ns/settings/prefs/NsNotificationFailureScreen';
import { nsDesignFixtureOn, nsEnabledPages } from '../../orbit-ns/ns-routes';
import {redirect} from 'next/navigation';
import {auth} from '../../../../../auth';
import {NotificationSettingsPageClient} from './NotificationSettingsPageClient';

export const dynamic='force-dynamic';
export default async function NotificationSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }){
 const session=await auth();
 if(!session?.user?.id)redirect('/app/account/login?next=%2Fapp%2Fsettings%2Fnotifications');
 const params = await searchParams;
 if (nsEnabledPages().includes('settingsNotifications') && nsDesignFixtureOn('settingsNotifications') && params.nsfx === 'fail') {
  const { NS_SETTINGS_DESIGN_ME } = await import('../../../../../shared/mock/ns-design/settings');
  return <NsNotificationFailureScreen me={NS_SETTINGS_DESIGN_ME}/>;
 }
 if(nsEnabledPages().includes('settingsNotificationPrefs')) {
  if(nsDesignFixtureOn('settingsNotifications')) {
   const {nsSettingsNotificationsFixture}=await import('../../../../../shared/mock/ns-design/settings-prefs');
   return <NsNotificationsScreen fixture={nsSettingsNotificationsFixture}/>;
  }
  return <NsNotificationsScreen/>;
 }
 return <NotificationSettingsPageClient/>;
}
