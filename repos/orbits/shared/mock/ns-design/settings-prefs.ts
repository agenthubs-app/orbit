import type { NsScheduleFixture } from '../../../app/(app)/app/orbit-ns/settings/prefs/NsScheduleScreen';
import type { NsNotificationsFixture } from '../../../app/(app)/app/orbit-ns/settings/prefs/NsNotificationsScreen';
export const nsSettingsPrefsMe = {
  "name": "佐藤 健",
  "email": "k.sato@minatolink.example",
  "seed": null,
  "tier": "Free"
} as const;
export const nsSettingsScheduleFixture: NsScheduleFixture = {me:nsSettingsPrefsMe,settings:{weekdays:["mon","tue","wed","thu","fri"],start:'10:00',end:'18:00',lunch:{start:'12:00',end:'13:00'},durationMinutes:30,minimumNotice:'1d',bufferMinutes:15,timeZoneMode:'device',timeZone:null},records:[
  {
    "provider": "gmail",
    "status": "active",
    "healthStatus": "healthy",
    "accountEmail": "k.sato@minatolink.example"
  },
  {
    "provider": "google_calendar",
    "status": "active",
    "healthStatus": "healthy",
    "accountEmail": "k.sato@minatolink.example"
  }
] as NsScheduleFixture['records']};
export const nsSettingsNotificationsFixture: NsNotificationsFixture = {me:nsSettingsPrefsMe,data:{actorId:'ns-user',revision:1,messageEnabled:true,reminderEnabled:true,suggestionEnabled:true,updateEnabled:false,lockScreenContent:'private',quietHoursEnabled:true,timeZone:'Asia/Tokyo',mutedConversationIds:[],quietStart:'22:00',quietEnd:'07:00',dailyCap:3,meetingException:true}};
