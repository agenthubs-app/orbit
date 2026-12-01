import type { NsIorbitFixture } from '../../../app/(app)/app/orbit-ns/settings/iorbit/NsIorbitScreen';
const me = {
  "name": "佐藤 健",
  "email": "k.sato@minatolink.example",
  "seed": null,
  "tier": "Free"
} as const;
const memories: NsIorbitFixture['memories'] = [
  {
    "id": "ns-memory-0",
    "text": "製造業の販路を広げたい",
    "source": "memo",
    "date": "11/20"
  },
  {
    "id": "ns-memory-1",
    "text": "投資家は SaaS に詳しい人を優先",
    "source": "conversation",
    "date": "11/18"
  },
  {
    "id": "ns-memory-2",
    "text": "平日の夜は 19 時以降が空いている",
    "source": "conversation",
    "date": "11/12"
  },
  {
    "id": "ns-memory-3",
    "text": "上海の工場とつながりがある",
    "source": "memo",
    "date": "11/02"
  },
  {
    "id": "ns-memory-4",
    "text": "英語のピッチ資料を準備中",
    "source": "memo",
    "date": "10/28"
  },
  {
    "id": "ns-memory-5",
    "text": "CFO Night には毎月参加している",
    "source": "conversation",
    "date": "10/15"
  }
];
export function nsSettingsIorbitFixture(state?: string): NsIorbitFixture {return { me, empty:state==='empty',remove:state==='remove',goal:state==='empty'?'資金調達 · 製造業の販路':'シリーズA で 3 億円を調達', bio:"ミナトリンクで製造業向けの SaaS を作っています。シリーズA の資金調達中で、投資家と製造業の方に会いたいです。", asks:['投資家','見込み顧客'],memories};}
