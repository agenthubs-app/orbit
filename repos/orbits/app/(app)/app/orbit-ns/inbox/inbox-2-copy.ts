import type { NsText } from "../ns-text";

// N2: ja from the boards; zh/en from global-overlays-new-style.json.
export const N2 = {
  "choose": {
    "ja": "通知を選ぶと、ここに詳細が出ます",
    "zh": "选择一条通知，这里会显示详情",
    "en": "Select a notification to see details here"
  },
  "few": {
    "ja": "見逃すと困ることだけ、ここに届きます。名刺やイベントが増えると、提案も届きます。",
    "zh": "只有不能错过的事才会发到这里。名片和活动多起来后，也会收到建议。",
    "en": "Only things you shouldn't miss come here. As you add cards and events, suggestions will arrive too."
  },
  "aboutSub": {
    "ja": "Orbit のメッセージでできること",
    "zh": "Orbit 消息能做什么",
    "en": "What Orbit messages can do"
  },
  "people": {
    "ja": "つながった人とだけやり取りします",
    "zh": "只和建立了联系的人往来",
    "en": "Only with people you're connected to"
  },
  "peopleSub": {
    "ja": "名刺交換やイベントで Orbit でつながった相手だけが並びます。",
    "zh": "只列出通过交换名片或活动在 Orbit 上建立联系的人。",
    "en": "Only people you've connected with on Orbit through card swaps or events appear here."
  },
  "reply": {
    "ja": "返信は相手に届きます",
    "zh": "回复会发给对方",
    "en": "Replies reach the other person"
  },
  "replySub": {
    "ja": "書きかけは下書きに保存できます。",
    "zh": "没写完的可以存为草稿。",
    "en": "Unfinished replies can be saved as drafts."
  },
  "thread": {
    "ja": "通知はスレッドごとに切り替えられます",
    "zh": "每个会话可以单独开关通知",
    "en": "Notifications can be set per thread"
  },
  "threadSub": {
    "ja": "対話の右上のベルから。",
    "zh": "点对话右上角的铃铛。",
    "en": "Use the bell at the top right of the thread."
  },
  "threadTitle": {
    "ja": "このスレッドの通知",
    "zh": "此会话的通知",
    "en": "Notifications for this thread"
  },
  "threadNote": {
    "ja": "オフにしても、メッセージは受信箱に届きます。",
    "zh": "关闭后，消息仍会进入收件箱。",
    "en": "Even when off, messages still arrive in your inbox."
  },
  "gotIt": {
    "ja": "わかりました",
    "zh": "知道了",
    "en": "Got it"
  },
  "sourceFailed": {
    "ja": "参照元が変更されたか利用できません。通知を更新してください。",
    "zh": "来源已变更或不可用，请刷新通知。",
    "en": "The source has changed or is unavailable. Refresh notifications."
  },
  "retry": {
    "ja": "再試行",
    "zh": "重试",
    "en": "Retry"
  },
  "week": {
    "ja": "内訳（今週）",
    "zh": "本周明细",
    "en": "This week by type"
  }
} satisfies Record<string, NsText>;
