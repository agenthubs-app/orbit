import {notFound,redirect} from 'next/navigation';
import {auth} from '../../../../../../auth';
import {NotificationSourcePage} from '../../notification-source-page';
import {notificationIdFromRouteParam} from '../../notification-source-view-model';
import {NsInboxSourceScreen} from '../../../orbit-ns/inbox/NsInboxSourceScreen';
import {nsEnabledPages} from '../../../orbit-ns/ns-routes';
export const dynamic='force-dynamic';
export default async function SourcePage({params}:{params:Promise<{id:string}>}) {
 const notificationId=notificationIdFromRouteParam((await params).id);if(notificationId===null)notFound();
 if(!(await auth())?.user?.id)redirect('/app/account/login?'+new URLSearchParams({next:'/app/inbox/sources/'+encodeURIComponent(notificationId)}));
 if(nsEnabledPages().includes("inboxSource"))return <NsInboxSourceScreen notificationId={notificationId}/>;
 return <NotificationSourcePage notificationId={notificationId}/>;
}
