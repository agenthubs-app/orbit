import type { NsText } from "../ns-text";

/** 分区（顺序 = 产品 AccountLayout menu；设计稿 MENU 分 4 组）。 */
export const NS_SETTINGS_MENU: readonly (readonly (readonly [import("./NsSettingsFrame").NsSettingsSection, string, NsText, string])[])[] = [
  [
    ["profile", "user", {"ja": "プロフィール", "zh": "个人资料", "en": "Profile"}, "/app/profile"],
    ["account", "settings", {"ja": "アカウント", "zh": "账户", "en": "Account"}, "/app/settings/account"],
    ["plan", "star", {"ja": "プラン", "zh": "套餐", "en": "Plan"}, "/app/settings/plan"],
  ],
  [
    ["iorbit", "sparkle", {"ja": "iOrbit が使う情報", "zh": "iOrbit 使用的信息", "en": "Information iOrbit uses"}, "/app/settings/iorbit"],
    ["tasks", "clock", {"ja": "定期タスク", "zh": "定时任务", "en": "Scheduled tasks"}, "/app/settings/tasks"],
  ],
  [
    ["integrations", "link", {"ja": "連携", "zh": "连接", "en": "Connections"}, "/app/settings/integrations"],
    ["agent", "msg", {"ja": "外部 AI アシスタント", "zh": "外部 AI 助手", "en": "External AI assistants"}, "/app/settings/agent-connections"],
    ["schedule", "calendar", {"ja": "日程", "zh": "日程", "en": "Schedule"}, "/app/settings/schedule"],
  ],
  [
    ["notifications", "bell", {"ja": "通知", "zh": "通知", "en": "Notifications"}, "/app/settings/notifications"],
    ["appearance", "grid", {"ja": "言語と外観", "zh": "语言与外观", "en": "Language and appearance"}, "/app/settings/appearance"],
    ["permissions", "layers", {"ja": "権限", "zh": "权限", "en": "Permissions"}, "/app/settings/permissions"],
    ["export", "share", {"ja": "データの書き出し", "zh": "导出数据", "en": "Export data"}, "/app/settings/exports"],
    ["help", "book", {"ja": "ヘルプ", "zh": "帮助", "en": "Help"}, "/app/settings/help"],
  ],
];

export const NS_SETTINGS_TEXT = {
  settings: {"ja": "設定", "zh": "设置", "en": "Settings"},
  signOut: {"ja": "ログアウト", "zh": "退出登录", "en": "Sign out"},
  home: {"ja": "ホーム", "zh": "首页", "en": "Home"},
} satisfies Record<string, NsText>;


export const ST = {
  hostedSummary: {"ja": "3件 · 運営中 1件", "zh": "3 场 · 进行中 1 场", "en": "3 · 1 running"},
  suggestionNotice: {"ja": "プロフィールの更新の提案が 2件あります（新しい名刺 · iOrbit との会話）", "zh": "有 2 条资料更新建议（新名片 · 与 iOrbit 的对话）", "en": "2 suggested profile updates (new card · chat with iOrbit)"},
  "profile": {
    "ja": "プロフィール",
    "zh": "个人资料",
    "en": "Profile"
  },
  "intro": {
    "ja": "Orbit 名刺と公開プロフィールを管理し、ほかの人からの見え方を確認できます。",
    "zh": "管理 Orbit 名片和公开资料，并查看别人看到的内容。",
    "en": "Manage your Orbit card and preview what others can see."
  },
  "card": {
    "ja": "Orbit 名刺",
    "zh": "Orbit 名片",
    "en": "Orbit card"
  },
  "edit": {
    "ja": "プロフィールを編集",
    "zh": "编辑资料",
    "en": "Edit profile"
  },
  "offer": {
    "ja": "力になれること",
    "zh": "能提供",
    "en": "Can help with"
  },
  "seek": {
    "ja": "求めていること",
    "zh": "在寻找",
    "en": "Looking for"
  },
  "unset": {
    "ja": "未設定",
    "zh": "未填写",
    "en": "Not set"
  },
  "completeness": {
    "ja": "プロフィール完成度",
    "zh": "资料完成度",
    "en": "Profile completeness"
  },
  "oneLeft": {
    "ja": "あと1項目で完成です",
    "zh": "还差 1 项就完成了",
    "en": "1 item left"
  },
  "fourLeft": {
    "ja": "あと4項目で、提案が具体的になります",
    "zh": "再填 4 项，建议会更具体",
    "en": "Fill 4 more for sharper suggestions"
  },
  "companyRole": {
    "ja": "会社・役職",
    "zh": "公司与职位",
    "en": "Company & title"
  },
  "bio": {
    "ja": "自己紹介",
    "zh": "自我介绍",
    "en": "Introduction"
  },
  "cardSource": {
    "ja": "名刺から",
    "zh": "来自名片",
    "en": "From card"
  },
  "selfSource": {
    "ja": "本人",
    "zh": "本人填写",
    "en": "Self-reported"
  },
  "aiSource": {
    "ja": "AI 候補",
    "zh": "AI 候选",
    "en": "AI suggestion"
  },
  "offerSeek": {
    "ja": "提供・求めていること",
    "zh": "能提供 · 在寻找",
    "en": "Offer · looking for"
  },
  "offerHint": {
    "ja": "ここが埋まると、iOrbit が「あなたが力になれる相手」も見つけます",
    "zh": "填好后，iOrbit 也会帮你找「你能帮上忙的人」",
    "en": "Once filled, iOrbit also finds people you can help"
  },
  "contacts": {
    "ja": "連絡先",
    "zh": "联系方式",
    "en": "Contact info"
  },
  "contactHint": {
    "ja": "人脈の相手と、申し込んだイベントの主催者だけに表示されます。",
    "zh": "只有人脉里的人和你报名活动的主办方能看到。",
    "en": "Only people in your network and hosts of events you apply to can see this."
  },
  "email": {
    "ja": "メール",
    "zh": "邮件",
    "en": "Email"
  },
  "attending": {
    "ja": "参加するイベント",
    "zh": "我参加的活动",
    "en": "Events I am attending"
  },
  "all": {
    "ja": "すべて見る",
    "zh": "查看全部",
    "en": "See all"
  },
  "going": {
    "ja": "参加予定",
    "zh": "将参加",
    "en": "Going"
  },
  "hosted": {
    "ja": "主催したイベント",
    "zh": "我主办的活动",
    "en": "Hosted events"
  },
  "preview": {
    "ja": "公開プレビュー",
    "zh": "公开预览",
    "en": "Public preview"
  },
  "othersSee": {
    "ja": "相手からの見え方",
    "zh": "别人看到的内容",
    "en": "What others see"
  },
  "visibleFields": {
    "ja": "公開する項目",
    "zh": "公开的内容",
    "en": "Visible details"
  },
  "invite": {
    "ja": "招待コード",
    "zh": "邀请码",
    "en": "Invite code"
  },
  "createCode": {
    "ja": "コードを作る",
    "zh": "生成邀请码",
    "en": "Create a code"
  },
  "inviteHint": {
    "ja": "リンク・QR · 登録するとお互いの人脈に追加",
    "zh": "链接 · 二维码 · 注册后互相加入人脉",
    "en": "Link · QR · join each other's network after sign-up"
  },
  "addCompany": {
    "ja": "会社・役職を追加",
    "zh": "添加公司和职位",
    "en": "Add company and title"
  },
  "noEvents": {
    "ja": "参加予定のイベントはありません。",
    "zh": "暂无计划参加的活动。",
    "en": "No upcoming events."
  },
  "hiddenParen": {
    "ja": "（表示されません）",
    "zh": "（不显示）",
    "en": "(Not shown)"
  },
  "name": {
    "ja": "名前",
    "zh": "姓名",
    "en": "Name"
  },
  "company": {
    "ja": "会社",
    "zh": "公司",
    "en": "Company"
  },
  "role": {
    "ja": "役職",
    "zh": "职位",
    "en": "Title"
  },
  "add": {
    "ja": "追加",
    "zh": "添加",
    "en": "Add"
  },
  "body": {
    "ja": "本文",
    "zh": "正文",
    "en": "Text"
  },
  "phone": {
    "ja": "電話",
    "zh": "电话",
    "en": "Phone"
  },
  "public": {
    "ja": "公開",
    "zh": "公开",
    "en": "Public"
  },
  "review": {
    "ja": "確認する",
    "zh": "查看",
    "en": "Review"
  },
  "offerExample": {
    "ja": "例：製造業の知見",
    "zh": "例：制造业经验",
    "en": "e.g. Manufacturing know-how"
  },
  "industryOffer": {
    "ja": "紹介できる業界",
    "zh": "能引荐的行业",
    "en": "Industries you can intro"
  },
  "seekExample": {
    "ja": "例：投資家",
    "zh": "例：投资人",
    "en": "e.g. Investors"
  },
  "industrySeek": {
    "ja": "会いたい業界",
    "zh": "想认识的行业",
    "en": "Industries to meet"
  },
  "addSeek": {
    "ja": "求めていることを追加",
    "zh": "添加在寻找的",
    "en": "Add what you seek"
  },
  "companyHint": {
    "ja": "会社・役職が公開されます。",
    "zh": "公司和职位会公开。",
    "en": "Your company and title are public."
  },
  "names": {
    "ja": "名前・会社・役職",
    "zh": "姓名 · 公司 · 职位",
    "en": "Name · company · title"
  },
  "bioOff": {
    "ja": "公開する項目でオフにしています（表示されません）",
    "zh": "已在「公开的内容」中关闭（不显示）",
    "en": "Turned off in Visible details (not shown)"
  },
  "previewWhere": {
    "ja": "イベントの参加者一覧 · 人物ページ",
    "zh": "活动参加者列表 · 人物页",
    "en": "Event attendee list · Profile"
  },
  "bioHidden": {
    "ja": "自己紹介（表示されません）",
    "zh": "自我介绍（不显示）",
    "en": "Introduction (not shown)"
  },
  "hidden": {
    "ja": "表示されません",
    "zh": "不显示",
    "en": "Hidden"
  },
  "exchangeOnly": {
    "ja": "名刺交換後のみ",
    "zh": "交换名片后可见",
    "en": "After card exchange"
  },
  "companyEmpty": {
    "ja": "会社 未入力",
    "zh": "公司 未填写",
    "en": "Company Not set"
  },
  "contactsEmpty": {
    "ja": "連絡先 未入力",
    "zh": "联系方式 未填写",
    "en": "Contact info Not set"
  },
  "running": {
    "ja": "運営中",
    "zh": "进行中",
    "en": "Running"
  }
} satisfies Record<string, NsText>;

/** G1c: plan and notification read-failure copy. */
export const ST_G1C = {
  "plan": {
    "ja": "プラン",
    "zh": "套餐",
    "en": "Plan"
  },
  "usage": {
    "ja": "今月の利用",
    "zh": "本月用量",
    "en": "Usage this month"
  },
  "compare": {
    "ja": "Free と Pro",
    "zh": "Free 与 Pro",
    "en": "Free and Pro"
  },
  "contact": {
    "ja": "お問い合わせ",
    "zh": "联系我们",
    "en": "Contact us"
  },
  "item": {
    "ja": "項目",
    "zh": "项目",
    "en": "Item"
  },
  "soon": {
    "ja": "準備中",
    "zh": "准备中",
    "en": "Coming soon"
  },
  "failed": {
    "ja": "読み込めませんでした。接続を確認してもう一度お試しください。",
    "zh": "加载失败，请检查网络后重试。",
    "en": "Could not load this. Check your connection and try again."
  },
  "reload": {
    "ja": "もう一度読み込む",
    "zh": "重新加载",
    "en": "Reload"
  },
  "note": {
    "ja": "イベントの AI（申込の質問 · 自己紹介 · 会後まとめ · 席決め）は回数に数えません。連絡先 · 手入力 · 検索 · イベントへの参加は制限なし。",
    "zh": "活动里的 AI（报名问题 · 自我介绍 · 会后总结 · 排座）不计次数。联系人 · 手动输入 · 搜索 · 参加活动不限。",
    "en": "Event AI (sign-up questions · intros · recaps · seating) doesn't count. Contacts, manual entry, search and joining events are unlimited."
  },
  "notifications": {
    "ja": "通知",
    "zh": "通知",
    "en": "Notifications"
  },
  "notificationSub": {
    "ja": "プッシュは見逃すと困るものだけ。ほかは受信箱に残ります。",
    "zh": "只推送不能错过的，其余留在收件箱。",
    "en": "Only must-see items are pushed. Everything else stays in your inbox."
  },
  "notificationFailed": {
    "ja": "通知設定を確認できませんでした。更新してもう一度お試しください。",
    "zh": "无法读取通知设置，请刷新后再试。",
    "en": "Couldn't load notification settings. Refresh and try again."
  },
  "refresh": {
    "ja": "設定を更新",
    "zh": "刷新设置",
    "en": "Refresh"
  },
  "push": {
    "ja": "プッシュするもの",
    "zh": "推送内容",
    "en": "What gets pushed"
  },
  "quiet": {
    "ja": "静かな時間帯",
    "zh": "免打扰时段",
    "en": "Quiet hours"
  },
  "secretary": {
    "ja": "秘書の通知",
    "zh": "助手通知",
    "en": "Assistant alerts"
  },
  "secretaryHint": {
    "ja": "期限とイベントのおすすめはアプリで設定できます。",
    "zh": "截止提醒和活动推荐可在 App 中设置。",
    "en": "Due dates and event recommendations can be set in the app."
  },
  "current": {
    "ja": "現在のプラン · {tier}",
    "zh": "当前套餐 · {tier}",
    "en": "Current plan · {tier}"
  },
  "reset": {
    "ja": "{date}にリセット",
    "zh": "{date}重置",
    "en": "Resets on {date}"
  },
  "resetMonthly": {
    "ja": "毎月1日にリセット",
    "zh": "每月 1 日重置",
    "en": "Resets on the 1st"
  },
  "cap": {
    "ja": "上限 {n} {unit}",
    "zh": "上限 {n} {unit}",
    "en": "Limit {n}"
  },
  "capShort": {
    "ja": "上限",
    "zh": "上限",
    "en": "Limit"
  },
  "common": {
    "ja": "{limit} · 共通",
    "zh": "{limit} · 共同",
    "en": "{limit} · Both"
  },
  "mobileNote": {
    "ja": "イベントの AI · 連絡先 · 検索 · イベント参加は回数に数えません",
    "zh": "活动 AI · 联系人 · 搜索 · 参加活动不计次数",
    "en": "Event AI · contacts · search · joining events do not count"
  },
  "proSoon": {
    "ja": "Pro 準備中",
    "zh": "Pro 准备中",
    "en": "Pro coming soon"
  }
} satisfies Record<string, NsText>;

/** G1b: profile fixture editor and account / deletion views. */
export const ST_G1B = {
  "account": {
    "ja": "アカウント",
    "zh": "账户",
    "en": "Account"
  },
  "accountSub": {
    "ja": "ログイン情報とデータの扱いを管理します。",
    "zh": "管理登录信息和你的数据。",
    "en": "Manage how you sign in and your data."
  },
  "loginInfo": {
    "ja": "ログイン情報",
    "zh": "登录信息",
    "en": "Sign-in details"
  },
  "loginHint": {
    "ja": "ログインに使うアドレスです",
    "zh": "用于登录的邮箱",
    "en": "Used to sign in"
  },
  "emailAddress": {
    "ja": "メールアドレス",
    "zh": "邮箱",
    "en": "Email"
  },
  "locked": {
    "ja": "変更できません",
    "zh": "不可修改",
    "en": "Can't be changed"
  },
  "loginMethod": {
    "ja": "ログイン方法",
    "zh": "登录方式",
    "en": "Sign-in method"
  },
  "passwordLogin": {
    "ja": "パスワードでログイン",
    "zh": "密码登录",
    "en": "Password"
  },
  "data": {
    "ja": "データ",
    "zh": "数据",
    "en": "Data"
  },
  "dataHint": {
    "ja": "人脈・メモ・プランを、いつでも手元に保存できます",
    "zh": "随时把人脉、笔记和计划保存到本地",
    "en": "Save your network, notes and plans anytime"
  },
  "export": {
    "ja": "書き出し",
    "zh": "导出",
    "en": "Export"
  },
  "exportFormats": {
    "ja": "人脈 CSV / vCard · メモ · プラン · すべて（JSON）",
    "zh": "人脉 CSV / vCard · 笔记 · 计划 · 全部（JSON）",
    "en": "Network CSV / vCard · notes · plans · all (JSON)"
  },
  "exportGo": {
    "ja": "書き出す",
    "zh": "导出",
    "en": "Export"
  },
  "deleteTitle": {
    "ja": "アカウントの削除",
    "zh": "删除账户",
    "en": "Delete account"
  },
  "apply": {
    "ja": "申請",
    "zh": "申请",
    "en": "Request"
  },
  "logoutNow": {
    "ja": "すぐにログアウト",
    "zh": "立即退出登录",
    "en": "Signed out right away"
  },
  "undoPeriod": {
    "ja": "取り消せる期間",
    "zh": "可撤销期",
    "en": "Undo window"
  },
  "days30": {
    "ja": "30日間",
    "zh": "30 天",
    "en": "30 days"
  },
  "deleteAll": {
    "ja": "すべて削除",
    "zh": "全部删除",
    "en": "All deleted"
  },
  "deleteKinds": {
    "ja": "人脈・メモ・プラン・連携",
    "zh": "人脉 · 笔记 · 计划 · 连接",
    "en": "Network · notes · plans · connections"
  },
  "deleteGo": {
    "ja": "アカウントを削除…",
    "zh": "删除账户…",
    "en": "Delete account…"
  },
  "leave": {
    "ja": "退会",
    "zh": "注销账户",
    "en": "Delete account"
  },
  "leaveSub": {
    "ja": "アカウントと、すべてのデータを削除します",
    "zh": "删除账户和所有数据",
    "en": "Deletes your account and all of its data"
  },
  "deleteList": {
    "ja": "削除されるもの",
    "zh": "将删除的内容",
    "en": "What will be deleted"
  },
  "deleteTag": {
    "ja": "削除",
    "zh": "删除",
    "en": "Delete"
  },
  "exportFirstNote": {
    "ja": "必要なデータは先に書き出してください。",
    "zh": "如需保留数据，请先导出。",
    "en": "Export anything you want to keep first."
  },
  "stop": {
    "ja": "やめる",
    "zh": "取消",
    "en": "Cancel"
  },
  "next": {
    "ja": "本人確認へ進む",
    "zh": "前往身份验证",
    "en": "Continue to verification"
  },
  "undo30": {
    "ja": "30日間は取り消せます",
    "zh": "30 天内可撤销",
    "en": "You can undo for 30 days"
  },
  "undo": {
    "ja": "取り消せる",
    "zh": "可撤销",
    "en": "Can undo"
  },
  "purge": {
    "ja": "完全に削除",
    "zh": "彻底删除",
    "en": "Fully deleted"
  },
  "exportFirst": {
    "ja": "先にデータを書き出す",
    "zh": "先导出数据",
    "en": "Export your data first"
  },
  "exportPage": {
    "ja": "データの書き出しへ",
    "zh": "前往导出数据",
    "en": "Go to export"
  },
  "exportPageMobile": {
    "ja": "書き出しへ",
    "zh": "前往导出",
    "en": "Go to export"
  },
  "exportAll": {
    "ja": "人脈 CSV / vCard · メモ · プラン · 全部 JSON",
    "zh": "人脉 CSV / vCard · 笔记 · 计划 · 全部 JSON",
    "en": "Network CSV / vCard · notes · plans · all as JSON"
  },
  "loginLinks": {
    "ja": "ログインと連携",
    "zh": "登录与连接",
    "en": "Sign-in and connections"
  },
  "loginLinksHint": {
    "ja": "申請後はログアウトします。取り消した後、Gmail とカレンダーは再接続してください。",
    "zh": "申请后会退出登录。撤销后请重新连接 Gmail 和日历。",
    "en": "You are signed out after the request. If you cancel it, reconnect Gmail and Calendar."
  },
  "verify": {
    "ja": "本人確認",
    "zh": "验证身份",
    "en": "Verify your identity"
  },
  "verifySub": {
    "ja": "退会の申請には、もう一度ログインが必要です。",
    "zh": "申请注销需要重新登录一次。",
    "en": "You need to sign in again to request deletion."
  },
  "password": {
    "ja": "パスワード",
    "zh": "密码",
    "en": "Password"
  },
  "passwordError": {
    "ja": "パスワードを確認してください。",
    "zh": "请检查密码。",
    "en": "Check your password."
  },
  "hostBlocked": {
    "ja": "申込者がいる主催イベントがあります。先に中止するか共同運営者に引き継いでください。",
    "zh": "你主办的活动仍有人报名，请先取消活动或移交给共同运营者。",
    "en": "An event you host has sign-ups. Cancel it or hand it to a co-host first."
  },
  "understand": {
    "ja": "30日後にアカウントが削除されることを理解しました",
    "zh": "我了解账户将在 30 天后删除",
    "en": "I understand my account will be deleted after 30 days"
  },
  "requestDelete": {
    "ja": "削除を申請",
    "zh": "申请删除",
    "en": "Request deletion"
  },
  "cancel": {
    "ja": "キャンセル",
    "zh": "取消",
    "en": "Cancel"
  },
  "pending": {
    "ja": "削除申請を受け付けました",
    "zh": "已收到删除申请",
    "en": "Deletion requested"
  },
  "pendingHint": {
    "ja": "削除予定日までは申請を取り消せます。通常の機能は利用できません。",
    "zh": "删除日期前可取消申请。其他功能暂不可用。",
    "en": "You can cancel before the deletion date. Other features are unavailable during this period."
  },
  "untilDelete": {
    "ja": "削除まで",
    "zh": "距离删除",
    "en": "Until deletion"
  },
  "day": {
    "ja": "日",
    "zh": "日",
    "en": "Sun"
  },
  "reconnect": {
    "ja": "連携サービスは必要に応じて再接続してください。",
    "zh": "如需使用连接的服务，请重新连接。",
    "en": "Reconnect linked services if you need them."
  },
  "logout": {
    "ja": "ログアウト",
    "zh": "退出登录",
    "en": "Sign out"
  },
  "undoDelete": {
    "ja": "削除を取り消す",
    "zh": "取消删除",
    "en": "Cancel deletion"
  },
  "deleted": {
    "ja": "アカウントを削除しました",
    "zh": "账户已删除",
    "en": "Account deleted"
  },
  "thanks": {
    "ja": "これまでご利用いただき、ありがとうございました。",
    "zh": "感谢你使用 Orbit。",
    "en": "Thank you for using Orbit."
  },
  "deletedHint": {
    "ja": "データの削除が完了しました。",
    "zh": "数据删除已完成。",
    "en": "Your data has been deleted."
  },
  "start": {
    "ja": "はじめの画面へ",
    "zh": "返回起始页",
    "en": "Back to the start"
  },
  "editSub": {
    "ja": "会社・役職が公開されます。力になれることを追加すると、相手にも伝わります",
    "zh": "公司和职位会公开。添加能提供的，对方也能看到",
    "en": "Your company and title are public. Add what you can offer so others see it too"
  },
  "instantPreview": {
    "ja": "入力するとすぐ反映",
    "zh": "输入后立即更新",
    "en": "Updates as you type"
  },
  "nameError": {
    "ja": "名前を入力してください",
    "zh": "请填写姓名",
    "en": "Enter your name"
  },
  "maxTags": {
    "ja": "各 5 件まで",
    "zh": "各最多 5 项",
    "en": "Up to 5 each"
  },
  "provide": {
    "ja": "提供できること",
    "zh": "我能提供",
    "en": "I can offer"
  },
  "seekPlaceholder": {
    "ja": "＋ 例：投資家",
    "zh": "＋ 例：投资人",
    "en": "+ e.g. Investors"
  },
  "bioLimit": {
    "ja": "80 文字まで",
    "zh": "最多 80 字",
    "en": "Up to 80 characters"
  },
  "bioError": {
    "ja": "あと 12 文字減らしてください",
    "zh": "请再删减 12 字",
    "en": "Remove 12 more characters"
  },
  "wechatPlaceholder": {
    "ja": "例）wxid_xxxx",
    "zh": "例如：wxid_xxxx",
    "en": "e.g. wxid_xxxx"
  },
  "phonePlaceholder": {
    "ja": "例）090-1234-5678",
    "zh": "例如：090-1234-5678",
    "en": "e.g. 090-1234-5678"
  },
  "saveError": {
    "ja": "保存できませんでした。通信を確認して、もう一度お試しください。",
    "zh": "保存失败。请检查网络后再试一次。",
    "en": "Couldn't save. Check your connection and try again."
  },
  "save": {
    "ja": "保存",
    "zh": "保存",
    "en": "Save"
  },
  "discardTitle": {
    "ja": "変更を破棄しますか？",
    "zh": "要放弃修改吗？",
    "en": "Discard your changes?"
  },
  "discardHint": {
    "ja": "編集中の内容は保存されません。",
    "zh": "正在编辑的内容不会保存。",
    "en": "Your edits won't be saved."
  },
  "continueEdit": {
    "ja": "編集を続ける",
    "zh": "继续编辑",
    "en": "Keep editing"
  },
  "discard": {
    "ja": "破棄する",
    "zh": "放弃",
    "en": "Discard"
  },
  "publicHint": {
    "ja": "公開されます",
    "zh": "将公开",
    "en": "Public"
  },
  "people": {
    "ja": "人脈",
    "zh": "人脉",
    "en": "Network"
  },
  "memo": {
    "ja": "メモ",
    "zh": "笔记",
    "en": "Notes"
  },
  "plan": {
    "ja": "プラン",
    "zh": "套餐",
    "en": "Plan"
  },
  "links": {
    "ja": "連携",
    "zh": "连接",
    "en": "Connections"
  },
  "eventsHost": {
    "ja": "イベント・主催",
    "zh": "活动 · 主办",
    "en": "Events · hosting"
  }
} satisfies Record<string, NsText>;
