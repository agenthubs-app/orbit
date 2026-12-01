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
    "en": "Company"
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
    "zh": "名字",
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
    "en": "Body"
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
    "zh": "公司 未填",
    "en": "Company not set"
  },
  "contactsEmpty": {
    "ja": "連絡先 未入力",
    "zh": "联系方式 未填",
    "en": "Contacts not set"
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
    "zh": "已满",
    "en": "Full"
  },
  "common": {
    "ja": "{limit} · 共通",
    "zh": "{limit} · 共同",
    "en": "{limit} · Both"
  },
  "mobileNote": {
    "ja": "イベントの AI · 連絡先 · 検索 · イベント参加は回数に数えません",
    "zh": "活动的 AI · 联系人 · 搜索 · 报名活动不计次数",
    "en": "Event AI, contacts, search and event sign-ups don't count"
  },
  "proSoon": {
    "ja": "Pro 準備中",
    "zh": "Pro 准备中",
    "en": "Pro coming soon"
  }
} satisfies Record<string, NsText>;

/** G1b: profile fixture editor and account / deletion views. */
export const ST_G1B = {
  "peopleCount": {"ja": "{n}人 · やりとりの記録", "zh": "{n} 人 · 互动记录", "en": "{n} people · interaction history"},
  "peopleCardCount": {"ja": "{n}人 · 名刺画像 {images}件 · やりとりの記録", "zh": "{n} 人 · {images} 张名片图片 · 互动记录", "en": "{n} people · {images} card images · interaction history"},
  "memoCount": {"ja": "{n}件", "zh": "{n} 条", "en": "{n} notes"},
  "memoVoiceCount": {"ja": "{n}件 · 音声メモ {voice}件を含む", "zh": "{n} 条 · 含 {voice} 条语音笔记", "en": "{n} notes · including {voice} voice memos"},
  "planCount": {"ja": "目標 {goals}件 · 進捗ログ {logs}件 · タスク {tasks}件", "zh": "{goals} 个目标 · {logs} 条进展记录 · {tasks} 项任务", "en": "{goals} goals · {logs} progress logs · {tasks} tasks"},
  "linksCount": {"ja": "{services}の接続と取り込んだデータ", "zh": "{services} 的连接及导入数据", "en": "{services} connections and imported data"},
  "noLinks": {"ja": "接続中のサービスはありません", "zh": "没有已连接的服务", "en": "No connected services"},
  "calendarService": {"ja": "Google カレンダー", "zh": "Google 日历", "en": "Google Calendar"},
  "eventCount": {"ja": "参加履歴 {n}件 · 主催イベント {hosted}件の公開ページ", "zh": "{n} 条参加记录 · {hosted} 场主办活动的公开页面", "en": "{n} past events · public pages for {hosted} hosted events"},
  "purgeDate": {"ja": "{date}に削除", "zh": "{date} 删除", "en": "Deleted on {date}"},
  "requestedDate": {"ja": "{date} 申請", "zh": "{date} 申请", "en": "Requested {date}"},
  "deletedDate": {"ja": "{date} 削除", "zh": "{date} 删除", "en": "Deletion {date}"},
  "hostRegistered": {"ja": "申込 {n}人", "zh": "{n} 人报名", "en": "{n} registered"},
  "googleLogin": {"ja": "Google でログイン", "zh": "Google 登录", "en": "Google sign-in"},
  "googleVerify": {"ja": "Google で本人確認", "zh": "使用 Google 验证身份", "en": "Verify with Google"},
  "googleReady": {"ja": "本人確認が完了しました", "zh": "身份验证已完成", "en": "Identity verified"},
  "loading": {"ja": "読み込み中…", "zh": "正在加载…", "en": "Loading…"},
  "loadError": {"ja": "アカウント情報を読み込めませんでした。", "zh": "无法加载账户信息。", "en": "Could not load account information."},
  "retry": {"ja": "再試行", "zh": "重试", "en": "Retry"},
  "generalError": {"ja": "処理を完了できませんでした。もう一度お試しください。", "zh": "操作未完成，请重试。", "en": "Could not complete the action. Please try again."},
  "rateLimited": {"ja": "少し待ってから、もう一度お試しください。", "zh": "请稍后重试。", "en": "Please wait and try again."},
  "cancelTooLate": {"ja": "削除処理が始まったため、取り消せません。", "zh": "删除已开始，无法撤销。", "en": "Deletion has started and can no longer be cancelled."},
  "unsynced": {"ja": "未送信の下書きがあります。退会前に確認してください。", "zh": "有尚未发送的草稿，请在退会前确认。", "en": "You have unsent drafts. Review them before deleting your account."},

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
    "en": "Network · notes · plans · apps"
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
    "zh": "去导出",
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
    "zh": "会公开",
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


/** G1d: source board copy, with variable data kept in the fixture or live view model. */
export const ST_G1D = {
  calendarAgenda: { ja: "予定", zh: "日程", en: "Schedule" },
  "reads": {
    "ja": "Orbit が読むもの・読まないもの",
    "zh": "Orbit 读取的和不读取的",
    "en": "What Orbit reads and doesn't"
  },
  "mailMeta": {
    "ja": "メールの件名・相手・日時",
    "zh": "邮件主题、对方和时间",
    "en": "Email subjects, people and dates"
  },
  "calendarMeta": {
    "ja": "予定のタイトル・時間・参加者",
    "zh": "日程标题、时间和参加者",
    "en": "Event titles, times and attendees"
  },
  "mailBody": {
    "ja": "メールの本文",
    "zh": "邮件正文",
    "en": "Email bodies"
  },
  "attachments": {
    "ja": "添付ファイル · 予定の本文",
    "zh": "附件 · 日程说明",
    "en": "Attachments · event descriptions"
  },
  "integrations": {
    "ja": "連携",
    "zh": "连接",
    "en": "Connections"
  },
  "light": {
    "ja": "ライト",
    "zh": "浅色",
    "en": "Light"
  },
  "dark": {
    "ja": "ダーク",
    "zh": "深色",
    "en": "Dark"
  },
  "system": {
    "ja": "システム",
    "zh": "系统",
    "en": "System"
  },
  "plum": {
    "ja": "プラム",
    "zh": "梅紫",
    "en": "Plum"
  },
  "indigo": {
    "ja": "インディゴ",
    "zh": "靛蓝",
    "en": "Indigo"
  },
  "teal": {
    "ja": "ティール",
    "zh": "青绿",
    "en": "Teal"
  },
  "coral": {
    "ja": "コーラル",
    "zh": "珊瑚",
    "en": "Coral"
  },
  "graphite": {
    "ja": "グラファイト",
    "zh": "石墨",
    "en": "Graphite"
  },
  "language": {
    "ja": "言語",
    "zh": "语言",
    "en": "Language"
  },
  "theme": {
    "ja": "テーマ",
    "zh": "主题",
    "en": "Theme"
  },
  "accent": {
    "ja": "主色",
    "zh": "主色",
    "en": "Accent color"
  },
  "background": {
    "ja": "背景",
    "zh": "背景",
    "en": "Background"
  },
  "matchAccent": {
    "ja": "主色に合わせる",
    "zh": "跟随主色",
    "en": "Match accent"
  },
  "tintBackground": {
    "ja": "地色に主色を少し混ぜます",
    "zh": "底色带一点主色",
    "en": "Tints the background with the accent"
  },
  "neutral": {
    "ja": "ニュートラル",
    "zh": "中性",
    "en": "Neutral"
  },
  "grayBackground": {
    "ja": "グレーの地色",
    "zh": "灰色底色",
    "en": "Gray background"
  },
  "nativeJa": {
    "ja": "日本語",
    "zh": "日本語",
    "en": "日本語"
  },
  "nativeEn": {
    "ja": "English",
    "zh": "English",
    "en": "English"
  },
  "nativeZh": {
    "ja": "简体中文",
    "zh": "简体中文",
    "en": "简体中文"
  },
  "japanese": {
    "ja": "Japanese",
    "zh": "Japanese",
    "en": "Japanese"
  },
  "english": {
    "ja": "英語",
    "zh": "英文",
    "en": "English"
  },
  "chinese": {
    "ja": "中国語（簡体）",
    "zh": "中文（简体）",
    "en": "Chinese (Simplified)"
  },
  "appearance": {
    "ja": "言語と外観",
    "zh": "语言与外观",
    "en": "Language and appearance"
  },
  "appearanceDesc": {
    "ja": "この端末とアカウントの両方に反映されます",
    "zh": "同时应用到这台设备和你的账户",
    "en": "Applies to this device and your account"
  },
  "lunch": {
    "ja": "昼休み",
    "zh": "午休",
    "en": "Lunch break"
  },
  "hours": {
    "ja": "時間帯",
    "zh": "时段",
    "en": "Hours"
  },
  "days": {
    "ja": "曜日",
    "zh": "星期",
    "en": "Days"
  },
  "duration": {
    "ja": "標準の長さ",
    "zh": "默认时长",
    "en": "Default length"
  },
  "notice": {
    "ja": "最短の事前時間",
    "zh": "至少提前",
    "en": "Minimum notice"
  },
  "buffer": {
    "ja": "前後の余裕",
    "zh": "前后留出",
    "en": "Buffer"
  },
  "bufferHint": {
    "ja": "予定の前後{n}分は提案しません",
    "zh": "日程前后 {n} 分钟不提供候选时间",
    "en": "Do not suggest within {n} minutes before or after an event"
  },
  "timeZone": {
    "ja": "タイムゾーン",
    "zh": "时区",
    "en": "Time zone"
  },
  "daysHours": {
    "ja": "曜日と時間帯",
    "zh": "星期与时段",
    "en": "Days and hours"
  },
  "durationBuffer": {
    "ja": "面談の長さと余裕",
    "zh": "会面时长与间隔",
    "en": "Meeting length and buffer"
  },
  "deviceZone": {
    "ja": "{zone}（端末に合わせる）",
    "zh": "{zone}（跟随设备）",
    "en": "{zone} (device)"
  },
  "minutes": {
    "ja": "{n}分",
    "zh": "{n} 分钟",
    "en": "{n} min"
  },
  "calendarConnection": {
    "ja": "カレンダー連携",
    "zh": "日历连接",
    "en": "Calendar connection"
  },
  "available": {
    "ja": "提案できる時間",
    "zh": "可约时间",
    "en": "Availability"
  },
  "schedule": {
    "ja": "日程",
    "zh": "日程",
    "en": "Schedule"
  },
  "scheduleDesc": {
    "ja": "面談を提案するときは、この時間の中から選びます。予定がある時間は自動で外します。",
    "zh": "向别人提议见面时，只从这些时间里挑；已有安排的时段会自动避开。",
    "en": "When you propose a meeting, times come from these hours. Busy times are skipped."
  },
  "scheduleMobileDesc": {
    "ja": "面談の候補はこの時間から選びます · 週 {n} 時間",
    "zh": "面谈候选从这些时间中选择 · 每周 {n} 小时",
    "en": "Meeting times are chosen from these hours · {n} hours per week"
  },
  "push": {
    "ja": "プッシュするもの",
    "zh": "推送内容",
    "en": "What gets pushed"
  },
  "messages": {
    "ja": "連絡先のメッセージ",
    "zh": "联系人发来的消息",
    "en": "Messages from contacts"
  },
  "reminders": {
    "ja": "リマインダー",
    "zh": "提醒",
    "en": "Reminder"
  },
  "recommendations": {
    "ja": "おすすめ",
    "zh": "推荐",
    "en": "Recommended"
  },
  "updates": {
    "ja": "更新",
    "zh": "更新",
    "en": "Update"
  },
  "dailyCap": {
    "ja": "1日の上限",
    "zh": "每日上限",
    "en": "Daily limit"
  },
  "dailyCapShort": {
    "ja": "提案は 1日1件まで · 超えた分は受信箱に",
    "zh": "建议每天最多 1 条 · 超出的放在收件箱",
    "en": "Suggestions: 1 a day max · extras go to inbox"
  },
  "dailyCapHint": {
    "ja": "自動のお知らせの上限です（提案は1日1件まで）。人からのメッセージは数えません。上限を超えた分は受信箱で確認できます。",
    "zh": "自动通知的上限（建议每天最多 1 条）。别人发来的消息不计入。超出的部分可在收件箱查看。",
    "en": "Limit for automatic alerts (at most 1 suggestion a day). Messages from people don't count. Anything over the limit is in your inbox."
  },
  "items": {
    "ja": "{n}件",
    "zh": "{n} 条",
    "en": "{n} items"
  },
  "quiet": {
    "ja": "静かな時間帯",
    "zh": "免打扰时段",
    "en": "Quiet hours"
  },
  "meetingException": {
    "ja": "面談30分前は例外",
    "zh": "面谈前 30 分钟除外",
    "en": "Except 30 min before meetings"
  },
  "lockScreen": {
    "ja": "ロック画面での表示",
    "zh": "锁屏显示",
    "en": "On the lock screen"
  },
  "notificationContent": {
    "ja": "通知の内容",
    "zh": "通知内容",
    "en": "Alert content"
  },
  "hideContent": {
    "ja": "内容を隠す",
    "zh": "隐藏内容",
    "en": "Hide content"
  },
  "showContent": {
    "ja": "内容を表示",
    "zh": "显示内容",
    "en": "Show content"
  },
  "secretary": {
    "ja": "秘書の通知",
    "zh": "助手通知",
    "en": "Assistant alerts"
  },
  "notificationFailed": {
    "ja": "通知設定を確認できませんでした。更新してもう一度お試しください。",
    "zh": "无法读取通知设置，请刷新后再试。",
    "en": "Couldn't load notification settings. Refresh and try again."
  },
  "notifications": {
    "ja": "通知",
    "zh": "通知",
    "en": "Notifications"
  },
  "notificationDesc": {
    "ja": "プッシュは見逃すと困るものだけ。ほかは受信箱に残ります。",
    "zh": "只推送不能错过的，其余留在收件箱。",
    "en": "Only must-see items are pushed. Everything else stays in your inbox."
  },
  "iorbit": {
    "ja": "iOrbit が使う情報",
    "zh": "iOrbit 使用的信息",
    "en": "Information iOrbit uses"
  },
  "iorbitDesc": {
    "ja": "ここを直すと、提案・プラン・イベント評価が変わります。",
    "zh": "改这里，建议、计划和活动评估都会跟着变。",
    "en": "Changes here update suggestions, plans and event ratings."
  },
  "memo": {
    "ja": "メモ",
    "zh": "笔记",
    "en": "Notes"
  },
  "conversation": {
    "ja": "iOrbit との会話",
    "zh": "iOrbit 对话",
    "en": "iOrbit conversation"
  },
  "currentGoal": {
    "ja": "現在の目標",
    "zh": "当前目标",
    "en": "Current goal"
  },
  "makePlan": {
    "ja": "プランをつくる",
    "zh": "制定计划",
    "en": "Create plan"
  },
  "change": {
    "ja": "変更",
    "zh": "修改",
    "en": "Edit"
  },
  "noBioShort": {
    "ja": "まだありません",
    "zh": "暂无",
    "en": "Not provided"
  },
  "noBio": {
    "ja": "自己紹介はまだありません",
    "zh": "还没有自我介绍",
    "en": "No introduction yet"
  },
  "bio": {
    "ja": "自己紹介",
    "zh": "自我介绍",
    "en": "Introduction"
  },
  "remembered": {
    "ja": "iOrbit が覚えていること",
    "zh": "iOrbit 记住的信息",
    "en": "What iOrbit remembers"
  },
  "memoryCount": {
    "ja": "{n} 件",
    "zh": "{n} 条",
    "en": "{n} entries"
  },
  "delete": {
    "ja": "削除",
    "zh": "删除",
    "en": "Delete"
  },
  "recommendationBasis": {
    "ja": "おすすめの基準",
    "zh": "推荐依据",
    "en": "Recommendation basis"
  },
  "matchPlan": {
    "ja": "プランに合わせる",
    "zh": "按计划",
    "en": "Follow my Plan"
  },
  "noPlan": {
    "ja": "プランがありません",
    "zh": "还没有计划",
    "en": "No plan yet"
  },
  "peopleForSteps": {
    "ja": "「{goal}」の各 Step に必要な人",
    "zh": "「{goal}」各步骤需要的人",
    "en": "People needed for each step of “{goal}”"
  },
  "needsIndustry": {
    "ja": "求めていることと業界",
    "zh": "在寻找 + 行业",
    "en": "Looking for + industry"
  },
  "memory": {
    "ja": "メモリー",
    "zh": "记忆",
    "en": "Memory"
  },
  "enableMemory": {
    "ja": "メモリーを有効にする",
    "zh": "启用记忆",
    "en": "Enable memory"
  },
  "learnConversation": {
    "ja": "会話から学習する",
    "zh": "从对话中学习",
    "en": "Learn from conversations"
  },
  "semantic": {
    "ja": "意味検索",
    "zh": "语义搜索",
    "en": "Semantic"
  },
  "needs": {
    "ja": "求めていること",
    "zh": "在寻找",
    "en": "Looking for"
  },
  "attention": {
    "ja": "対応が必要",
    "zh": "需要处理",
    "en": "Needs you"
  },
  "running": {
    "ja": "実行中",
    "zh": "执行中",
    "en": "Running"
  },
  "paused": {
    "ja": "停止中",
    "zh": "已暂停",
    "en": "Paused"
  },
  "ended": {
    "ja": "終了",
    "zh": "已结束",
    "en": "Ended"
  },
  "pausedEnded": {
    "ja": "停止中・終了",
    "zh": "已暂停 · 已结束",
    "en": "Paused · ended"
  },
  "noRun": {
    "ja": "実行しません",
    "zh": "不会再运行",
    "en": "Will not run"
  },
  "next": {
    "ja": "次回 {at}",
    "zh": "下次 {at}",
    "en": "Next {at}"
  },
  "today": {
    "ja": "今日",
    "zh": "今天",
    "en": "Today"
  },
  "runs": {
    "ja": "{n}回",
    "zh": "{n} 次",
    "en": "{n} runs"
  },
  "taskStats": {
    "ja": "実行中 {active}件 · 対応が必要 {attention}件",
    "zh": "运行中 {active} 条 · 需要处理 {attention} 条",
    "en": "{active} running · {attention} need attention"
  },
  "createTask": {
    "ja": "定期タスクを作る",
    "zh": "新建定时任务",
    "en": "New scheduled task"
  },
  "createTaskDesc": {
    "ja": "時刻のあと約10分以内に実行し、結果を受信箱に届けます。",
    "zh": "到点后约 10 分钟内运行，结果发到收件箱。",
    "en": "Runs within about 10 minutes of the set time and sends the result to your inbox."
  },
  "tasks": {
    "ja": "定期タスク",
    "zh": "定时任务",
    "en": "Scheduled tasks"
  },
  "tasksDesc": {
    "ja": "時間になると Orbit が自分で実行し、結果を受信箱に届けます。Web やアプリを閉じていても動きます。",
    "zh": "到点后 Orbit 自动运行，结果发到收件箱。关掉网页和 App 也照常运行。",
    "en": "At the set time Orbit runs it and sends the result to your inbox, even with the web and app closed."
  },
  "weekly": {
    "ja": "毎週",
    "zh": "每周",
    "en": "Weekly"
  },
  "daily": {
    "ja": "毎日",
    "zh": "每天",
    "en": "Daily"
  },
  "clock": {
    "ja": "時刻",
    "zh": "时间",
    "en": "Time"
  },
  "weekendEvents": {
    "ja": "その週末の公開イベント",
    "zh": "那个周末的公开活动",
    "en": "Public events that weekend"
  },
  "weekEvents": {
    "ja": "その週の公開イベント",
    "zh": "本周公开活动",
    "en": "Public events this week"
  },
  "monthEvents": {
    "ja": "その月の残りの公開イベント",
    "zh": "本月剩余的公开活动",
    "en": "Public events in the rest of the month"
  },
  "upcomingEvents": {
    "ja": "その後7日間の公開イベント",
    "zh": "未来 7 天的公开活动",
    "en": "Public events in the next 7 days"
  },
  "quietContacts": {
    "ja": "しばらく連絡していない連絡先",
    "zh": "好久没联系的联系人",
    "en": "Contacts you have not spoken with recently"
  },
  "overdueTasks": {
    "ja": "予定日を過ぎた未完了のタスク",
    "zh": "已过计划日期且未完成的任务",
    "en": "Unfinished tasks past their planned date"
  },
  "pickFrom": {
    "ja": "どこから選ぶか",
    "zh": "从哪里挑",
    "en": "Picks from"
  },
  "pickBy": {
    "ja": "何で選ぶか",
    "zh": "按什么挑",
    "en": "Picks by"
  },
  "quietFirst": {
    "ja": "連絡していない順",
    "zh": "最久没联系的在前",
    "en": "Least recently contacted first"
  },
  "plannedFirst": {
    "ja": "予定日が早い順",
    "zh": "计划日期早的在前",
    "en": "Earliest planned date first"
  },
  "earliestFirst": {
    "ja": "開始が早い順",
    "zh": "开始早的在前",
    "en": "Earliest start first"
  },
  "relatedWords": {
    "ja": "この言葉に関連",
    "zh": "与这些词相关",
    "en": "Related to these words"
  },
  "howMany": {
    "ja": "何件",
    "zh": "数量",
    "en": "How many"
  },
  "until": {
    "ja": "いつまで",
    "zh": "截止",
    "en": "Runs until"
  },
  "name": {
    "ja": "名前",
    "zh": "名字",
    "en": "Name"
  },
  "taskNamePlaceholder": {
    "ja": "名前は内容から付けます",
    "zh": "根据内容命名",
    "en": "Name it from the details"
  },
  "whatToDo": {
    "ja": "何をするか",
    "zh": "做什么",
    "en": "What it does"
  },
  "whenToCheck": {
    "ja": "いつ確認するか",
    "zh": "什么时候查",
    "en": "When it checks"
  },
  "howToPick": {
    "ja": "どう選ぶか",
    "zh": "怎么挑",
    "en": "How it picks"
  },
  "repeat": {
    "ja": "くり返し",
    "zh": "重复",
    "en": "Repeat"
  },
  "externalAi": {
    "ja": "外部 AI アシスタント",
    "zh": "外部 AI 助手",
    "en": "External AI assistants"
  },
  "externalAiDesc": {
    "ja": "自分の Claude を Orbit につないだあと、何を見られて何を提案できるかはここにあります。",
    "zh": "把你自己的 Claude 接入 Orbit 后，它能看到什么、能提议什么，都在这里。",
    "en": "Once your own Claude is connected to Orbit, this is what it can see and suggest."
  },
  "contacts": {
    "ja": "連絡先",
    "zh": "联系方式",
    "en": "Contact info"
  },
  "events": {
    "ja": "イベント",
    "zh": "活动",
    "en": "Events"
  },
  "attendance": {
    "ja": "参加記録",
    "zh": "我去过",
    "en": "Events I attended"
  },
  "task": {
    "ja": "タスク",
    "zh": "任务",
    "en": "Task"
  },
  "contactsAccess": {
    "ja": "名前・会社・役職・自分で付けたタグと進み具合。電話番号とメールは含みません",
    "zh": "姓名、公司、职位、你加的标签和跟进阶段。不含电话和邮箱",
    "en": "Name, company, role, your own tags and stage. No phone numbers or emails"
  },
  "eventsAccess": {
    "ja": "申し込んだ・保存した・自分で追加したイベントの名前・日時・場所",
    "zh": "你报名、收藏和自己加的活动：名称、时间和地点",
    "en": "Events you signed up for, saved or added yourself: name, time and place"
  },
  "attendanceAccess": {
    "ja": "自分で付けた参加記録",
    "zh": "你自己记的参加记录",
    "en": "The attendance notes you wrote"
  },
  "tasksAccess": {
    "ja": "タイトル・メモ・予定日と期限・終わったかどうか",
    "zh": "标题、备注、计划日和截止时间、做完没有",
    "en": "Title, notes, planned day and due time, done or not"
  },
  "memosAccess": {
    "ja": "タイトル・本文・日付",
    "zh": "标题、正文和日期",
    "en": "Title, text and date"
  },
  "scheduleAccess": {
    "ja": "タイトル・日時・場所・メモ",
    "zh": "标题、时间、地点和备注",
    "en": "Title, time, place and notes"
  },
  "hidden": {
    "ja": "見せない",
    "zh": "不给看",
    "en": "Not shown"
  },
  "readOnly": {
    "ja": "見るだけ",
    "zh": "只读",
    "en": "Read only"
  },
  "propose": {
    "ja": "変更を提案できる",
    "zh": "可以提修改",
    "en": "Can suggest"
  },
  "canSee": {
    "ja": "見られるもの",
    "zh": "能看",
    "en": "Can see"
  },
  "neverShare": {
    "ja": "この 3 つは決して渡しません",
    "zh": "这三样永远不给",
    "en": "These three are never given"
  },
  "cannotChange": {
    "ja": "勝手には変えられません",
    "zh": "它改不了你的东西",
    "en": "It can’t change your things"
  },
  "d144": {
    "ja": "件名・相手・日時のみ。本文や添付ファイルは読まず、下書きも保存しません。",
    "zh": "只读主题、对方和时间；不读正文和附件，也不保存草稿。",
    "en": "Subjects, people and dates only; no bodies, attachments or saved drafts."
  },
  "d145": {
    "ja": "Google カレンダー",
    "zh": "Google 日历",
    "en": "Google Cal"
  },
  "d146": {
    "ja": "予定のタイトル・時間・参加者のみ読み取ります。予定の作成には確認が必要です。",
    "zh": "仅读取日程标题、时间和参加者；创建日程须由你确认。",
    "en": "Reads event titles, times and attendees; creating an event requires your confirmation."
  },
  "d147": {
    "ja": "Google 連絡先",
    "zh": "Google 通讯录",
    "en": "Google Contacts"
  },
  "d148": {
    "ja": "連絡先からの一括取り込み（近日対応）",
    "zh": "从通讯录批量导入（即将支持）",
    "en": "Bulk import from contacts (coming soon)"
  },
  "d149": {
    "ja": "接続済み",
    "zh": "已连接",
    "en": "Connected"
  },
  "d150": {
    "ja": "準備中",
    "zh": "准备中",
    "en": "Coming soon"
  },
  "d151": {
    "ja": "未接続",
    "zh": "未连接",
    "en": "Not connected"
  },
  "d152": {
    "ja": "連携を解除",
    "zh": "断开连接",
    "en": "Disconnect"
  },
  "d153": {
    "ja": "接続",
    "zh": "连接",
    "en": "Connect"
  },
  "d154": {
    "ja": "再接続",
    "zh": "重新连接",
    "en": "Reconnect"
  },
  "d155": {
    "ja": "接続を確認",
    "zh": "检查连接",
    "en": "Check connection"
  },
  "d156": {
    "ja": "接続の期限が切れました",
    "zh": "连接已过期",
    "en": "Connection expired"
  },
  "d157": {
    "ja": "読むもの",
    "zh": "读取的",
    "en": "Reads"
  },
  "d158": {
    "ja": "読まないもの",
    "zh": "不读取的",
    "en": "Doesn't read"
  },
  "d159": {
    "ja": "キャンセル",
    "zh": "取消",
    "en": "Cancel"
  },
  "d160": {
    "ja": "読み込めませんでした。接続を確認してもう一度お試しください。",
    "zh": "加载失败，请检查网络后重试。",
    "en": "Could not load this. Check your connection and try again."
  },
  "d161": {
    "ja": "設定を更新",
    "zh": "刷新设置",
    "en": "Refresh"
  },
  "d162": {
    "ja": "この連携を解除しますか？",
    "zh": "断开此连接？",
    "en": "Disconnect this service?"
  },
  "d163": {
    "ja": "Orbit はこのサービスの新しい情報を読み取らなくなります。",
    "zh": "Orbit 将不再读取此服务的新信息。",
    "en": "Orbit will stop reading new information from this service."
  },
  "d164": {
    "ja": "保存しました",
    "zh": "已保存",
    "en": "Saved"
  },
  "d165": {
    "ja": "切断",
    "zh": "断开",
    "en": "Disconnect"
  },
  "d166": {
    "ja": "接続中",
    "zh": "已连接",
    "en": "Connected"
  },
  "d167": {
    "ja": "種類",
    "zh": "类",
    "en": " types"
  },
  "d168": {
    "ja": "iOrbit が覚えていること、iOrbit との会話の全文、誰の電話番号やメールアドレスも。",
    "zh": "iOrbit 记住的事、你和 iOrbit 的完整对话、任何人的电话和邮箱。",
    "en": "What iOrbit remembers, your full conversations with iOrbit, and anyone’s phone number or email."
  },
  "d169": {
    "ja": "提案された変更はどれも、Orbit に戻って「確認」を押すまで変わりません。",
    "zh": "它提的每一项修改，都要你回到 Orbit 点「确认」才会改。",
    "en": "Every change it proposes happens only when you come back to Orbit and press “Confirm”."
  },
  "d170": {
    "ja": "AI の提案・下書きの言語も切り替わります",
    "zh": "AI 的建议和草稿语言也会一起切换",
    "en": "AI suggestions and drafts switch language too"
  },
  "d171": {
    "ja": "OS に合わせる",
    "zh": "跟随系统",
    "en": "Match system"
  },
  "d172": {
    "ja": "OS の設定に合わせる",
    "zh": "跟随系统设置",
    "en": "Follows your OS"
  },
  "d173": {
    "ja": "ボタン・選択中の項目・状態の印に使います",
    "zh": "用于按钮、选中项和状态标记",
    "en": "Used for buttons, selected items and status marks"
  },
  "d174": {
    "ja": "保存できませんでした。もう一度お試しください。",
    "zh": "保存失败，请重试。",
    "en": "Could not save. Please try again."
  },
  "d175": {
    "ja": "連携を管理",
    "zh": "管理连接",
    "en": "Manage"
  },
  "d176": {
    "ja": "1週間",
    "zh": "1 周",
    "en": "1 week"
  },
  "d177": {
    "ja": "時間 / 週",
    "zh": "小时 / 周",
    "en": "hrs / week"
  },
  "d178": {
    "ja": "提案できる",
    "zh": "可约",
    "en": "Available"
  },
  "d179": {
    "ja": "提案しない",
    "zh": "不可约",
    "en": "Unavailable"
  },
  "d180": {
    "ja": "設定を保存できませんでした。時間帯を確認してもう一度お試しください。",
    "zh": "设置未能保存，请检查时间后重试。",
    "en": "Could not save settings. Check the hours and try again."
  },
  "d181": {
    "ja": "この間の通知はまとめて届きます。",
    "zh": "这段时间的通知会汇总后再发。",
    "en": "Notifications in this window arrive together afterwards."
  },
  "d182": {
    "ja": "確認済みの面談だけ、静かな時間帯にも通知します。",
    "zh": "只有已确认的会面，在免打扰时段也会通知。",
    "en": "Only confirmed meetings notify you during quiet hours."
  },
  "d183": {
    "ja": "期限とイベントのおすすめはアプリで設定できます。",
    "zh": "截止提醒和活动推荐可在 App 中设置。",
    "en": "Due dates and event recommendations can be set in the app."
  },
  "d184": {
    "ja": "これからの7日間",
    "zh": "未来 7 天",
    "en": "Next 7 days"
  },
  "d185": {
    "ja": "自動で実行するのは ",
    "zh": "自动运行次数为 ",
    "en": "Automatically runs "
  },
  "d186": {
    "ja": "iOrbit に話す",
    "zh": "告诉 iOrbit",
    "en": "Tell iOrbit"
  },
  "d187": {
    "ja": "新規",
    "zh": "新建",
    "en": "New"
  },
  "d188": {
    "ja": "フォームで作る",
    "zh": "用表单新建",
    "en": "Use the form"
  },
  "d189": {
    "ja": "サンプル",
    "zh": "示例",
    "en": "Sample"
  },
  "d190": {
    "ja": "定期タスクはまだありません",
    "zh": "还没有定时任务",
    "en": "No scheduled tasks yet"
  },
  "d191": {
    "ja": "iOrbit にひと言どうぞ。たとえば「毎週金曜の朝9時に、週末のイベントを3つ選んで」。",
    "zh": "在 iOrbit 里说一句就行，比如「每周五上午 9 点，帮我挑 3 场周末活动」。",
    "en": "Just tell iOrbit, for example: \"Every Friday at 9am, pick 3 weekend events for me.\""
  },
  "d192": {
    "ja": "次回の実行",
    "zh": "下次运行",
    "en": "Next run"
  },
  "d193": {
    "ja": "状態",
    "zh": "状态",
    "en": "Status"
  },
  "d194": {
    "ja": "ずっと",
    "zh": "一直",
    "en": "No end"
  },
  "d195": {
    "ja": "この日まで",
    "zh": "到这天",
    "en": "Until a date"
  },
  "d196": {
    "ja": "空欄なら下の内容から名前を付けます",
    "zh": "不填就按下面的内容自动命名",
    "en": "Leave empty to name it from the choices below"
  },
  "d197": {
    "ja": "定期タスクの一覧での表示",
    "zh": "在定时任务列表中的样子",
    "en": "How it shows in the list"
  },
  "d198": {
    "ja": "入力するとすぐ反映",
    "zh": "输入后立即更新",
    "en": "Updates as you type"
  },
  "d199": {
    "ja": "保存",
    "zh": "保存",
    "en": "Save"
  },
  "d200": {
    "ja": "保存できませんでした。入力内容を確認してもう一度お試しください。",
    "zh": "保存失败，请检查输入后重试。",
    "en": "Could not save. Check your entries and try again."
  },
  "d201": {
    "ja": "登録時の目標 · プランはまだありません",
    "zh": "注册时的目标 · 还没有计划",
    "en": "Goal from sign-up · No Plan yet"
  },
  "d202": {
    "ja": "自己紹介の下書き",
    "zh": "自我介绍草稿",
    "en": "Introduction draft"
  },
  "d203": {
    "ja": "名刺・メモ・プロフィールから、自己紹介の下書きを作ります。",
    "zh": "根据名片、笔记和个人资料生成自我介绍草稿。",
    "en": "Drafts an introduction from your card, notes and profile."
  },
  "d204": {
    "ja": "下書きを生成",
    "zh": "生成草稿",
    "en": "Generate draft"
  },
  "d205": {
    "ja": "AI で整える",
    "zh": "用 AI 整理",
    "en": "Polish with AI"
  },
  "d206": {
    "ja": "編集",
    "zh": "编辑",
    "en": "Edit"
  },
  "d207": {
    "ja": "メモリーはまだありません。メモ・iOrbit との会話から抽出します",
    "zh": "还没有记忆。会从笔记和与 iOrbit 的对话中提取",
    "en": "No memories yet. They come from your notes and chats with iOrbit"
  },
  "d208": {
    "ja": "「求めていること」と相手の「提供できること」、業界が近い人",
    "zh": "你的「在寻找」与对方「能提供」相符、行业相近的人",
    "en": "People whose \"I can offer\" matches your \"Looking for\", in nearby industries"
  },
  "d209": {
    "ja": "言葉の意味が近い人・イベントも探します · この端末だけの設定です",
    "zh": "也会找到意思相近的人和活动 · 只在这台设备生效",
    "en": "Also finds people and events with a similar meaning · this device only"
  },
  "d210": {
    "ja": "プロフィールで編集",
    "zh": "前往个人资料修改",
    "en": "Edit in profile"
  },
  "d211": {
    "ja": "このメモリーを削除しますか？",
    "zh": "删除这条记忆？",
    "en": "Delete this memory?"
  },
  "d212": {
    "ja": "削除すると、以後の提案に使いません",
    "zh": "删除后，之后的建议不再使用",
    "en": "Once deleted, later suggestions won't use it"
  },
  hoursCount: {ja:"{n}時間",zh:"{n} 小时",en:"{n} hours"}
} satisfies Record<string, NsText>;

// G1e: real iOrbit reads/mutations (append-only during T1 translation work).
export const ST_G1E = {
 manualMemory: {ja:"自分で追加",zh:"自行添加",en:"Added by you"},
 loading: {ja:"読み込み中",zh:"加载中",en:"Loading"},
 loadFailed: {ja:"読み込めませんでした。接続を確認してもう一度お試しください。",zh:"加载失败，请检查网络后重试。",en:"Could not load this. Check your connection and try again."},
 saveFailed: {ja:"保存できませんでした。最新の設定を確認して、もう一度お試しください。",zh:"保存未确认，请检查最新设置后重试。",en:"Save unconfirmed. Review the latest settings and try again."},
 retry: {ja:"もう一度試す",zh:"重试",en:"Retry"},
} as const;

// G1g: settings export and help boards.
export const ST_G1G = {
  noticeStep: {ja:"メールと通知でお知らせ",zh:"邮件和通知告知",en:"Email and alert"},
  "exports": {
    "ja": "データの書き出し",
    "zh": "导出数据",
    "en": "Export data"
  },
  "exportSub": {
    "ja": "人脈・メモ・プランを、いつでも手元に保存できます",
    "zh": "随时把人脉、笔记和计划保存到本地",
    "en": "Save your network, notes and plans anytime"
  },
  "scope": {
    "ja": "書き出す範囲",
    "zh": "导出范围",
    "en": "What to export"
  },
  "contacts": {
    "ja": "人脈",
    "zh": "人脉",
    "en": "Network"
  },
  "notes": {
    "ja": "メモ",
    "zh": "笔记",
    "en": "Notes"
  },
  "plans": {
    "ja": "プラン・ログ",
    "zh": "计划 · 记录",
    "en": "Plans and logs"
  },
  "events": {
    "ja": "イベント履歴",
    "zh": "活动记录",
    "en": "Event history"
  },
  "all": {
    "ja": "すべて（JSON）",
    "zh": "全部（JSON）",
    "en": "Everything (JSON)"
  },
  "allSub": {
    "ja": "これだけを選ぶと、全項目と名刺画像を ZIP にまとめます",
    "zh": "只选这一项时，会把全部内容和名片图片打包成 ZIP",
    "en": "Choose this alone to zip everything with card images"
  },
  "prepare": {
    "ja": "書き出しを準備",
    "zh": "准备导出",
    "en": "Prepare export"
  },
  "again": {
    "ja": "もう一度書き出す",
    "zh": "重新导出",
    "en": "Export again"
  },
  "flow": {
    "ja": "書き出しの流れ",
    "zh": "导出流程",
    "en": "How export works"
  },
  "selectSub": {
    "ja": "範囲を選んで、書き出しを準備します",
    "zh": "选好范围，然后准备导出",
    "en": "Choose what to include, then prepare the export"
  },
  "runSub": {
    "ja": "この画面を閉じても大丈夫です",
    "zh": "可以关闭此页面",
    "en": "You can close this page"
  },
  "readySub": {
    "ja": "準備したファイルを保存できます",
    "zh": "可以保存准备好的文件",
    "en": "Your file is ready to save"
  },
  "quota": {
    "ja": "1日3回まで",
    "zh": "每天最多 3 次",
    "en": "Up to 3 a day"
  },
  "notice": {
    "ja": "準備ができたら、メールと通知でお知らせします",
    "zh": "准备好后会通过邮件和通知告诉你",
    "en": "We'll tell you by email and notification when it's ready"
  },
  "retention": {
    "ja": "準備ができたファイルは7日間保存されます",
    "zh": "准备好的文件保留 7 天",
    "en": "Ready files are kept for 7 days"
  },
  "select": {
    "ja": "範囲を選ぶ",
    "zh": "选择范围",
    "en": "Choose"
  },
  "now": {
    "ja": "いま",
    "zh": "现在",
    "en": "Now"
  },
  "preparing": {
    "ja": "準備",
    "zh": "准备",
    "en": "Prepare"
  },
  "download": {
    "ja": "ダウンロード",
    "zh": "下载",
    "en": "Download"
  },
  "sevenDays": {
    "ja": "7日間",
    "zh": "7 天",
    "en": "7 days"
  },
  "formats": {
    "ja": "形式について",
    "zh": "关于格式",
    "en": "About the formats"
  },
  "csvSub": {
    "ja": "Excel・スプレッドシートで開けます",
    "zh": "可用 Excel 或表格软件打开",
    "en": "Opens in Excel or any spreadsheet"
  },
  "vcardSub": {
    "ja": "iPhone・Google 連絡先に取り込めます",
    "zh": "可导入 iPhone 或 Google 通讯录",
    "en": "Imports into iPhone or Google Contacts"
  },
  "jsonSub": {
    "ja": "すべてのデータと名刺画像（ZIP）",
    "zh": "全部数据和名片图片（ZIP）",
    "en": "All data and card images (ZIP)"
  },
  "history": {
    "ja": "履歴",
    "zh": "记录",
    "en": "History"
  },
  "expired": {
    "ja": "期限切れ",
    "zh": "已过期",
    "en": "Expired"
  },
  "running": {
    "ja": "準備中",
    "zh": "准备中",
    "en": "Coming soon"
  },
  "complete": {
    "ja": "完了",
    "zh": "已完成",
    "en": "Done"
  },
  "ready": {
    "ja": "準備ができました",
    "zh": "已准备好",
    "en": "Ready"
  },
  "failed": {
    "ja": "書き出しに失敗しました",
    "zh": "导出失败",
    "en": "Export failed"
  },
  "active": {
    "ja": "別の書き出しが進行中です。完了後にもう一度お試しください。",
    "zh": "另一个导出正在进行，请完成后重试。",
    "en": "Another export is in progress. Try again when it finishes."
  },
  "fresh": {
    "ja": "書き出しには最近のログインが必要です。ログインし直してください。",
    "zh": "导出需要重新登录。",
    "en": "Sign in again to export your data."
  },
  "login": {
    "ja": "ログインし直す",
    "zh": "重新登录",
    "en": "Sign in again"
  },
  "file": {
    "ja": "ファイル",
    "zh": "文件",
    "en": "File"
  },
  "downloadZip": {
    "ja": "ZIP をダウンロード",
    "zh": "下载 ZIP",
    "en": "Download ZIP"
  },
  "errorNote": {
    "ja": "1日3回まで。準備ができたファイルは7日間保存されます。",
    "zh": "每天最多 3 次。准备好的文件保留 7 天。",
    "en": "Up to 3 a day. Ready files are kept for 7 days."
  },
  "help": {
    "ja": "ヘルプセンター",
    "zh": "帮助中心",
    "en": "Help center"
  },
  "helpSub": {
    "ja": "使い方で困ったときに",
    "zh": "使用中遇到问题？",
    "en": "Help with using Orbit"
  },
  "search": {
    "ja": "質問を入力（例：名刺）",
    "zh": "搜索问题（例如：名片）",
    "en": "Search questions (e.g. business cards)"
  },
  "faq": {
    "ja": "よくある質問",
    "zh": "常见问题",
    "en": "FAQ"
  },
  "contact": {
    "ja": "お問い合わせ",
    "zh": "联系我们",
    "en": "Contact us"
  },
  "mail": {
    "ja": "メールアプリを開く",
    "zh": "打开邮件应用",
    "en": "Open mail app"
  },
  "contactSub": {
    "ja": "準備中 · 今はこの画面から送信できません。",
    "zh": "正在准备 · 暂时无法从此页面发送消息。",
    "en": "Coming soon · You cannot send a message from this page yet."
  },
  "terms": {
    "ja": "利用規約",
    "zh": "使用条款",
    "en": "Terms"
  },
  "privacy": {
    "ja": "プライバシー",
    "zh": "隐私",
    "en": "Privacy"
  },
  "open": {
    "ja": "開く",
    "zh": "打开",
    "en": "Open"
  },
  "sendQ": {
    "ja": "メールは自動で送信されますか？",
    "zh": "邮件会自动发送吗？",
    "en": "Does Orbit send emails automatically?"
  },
  "sendA": {
    "ja": "いいえ。メール・メッセージは下書きまで。送信はあなたが行います。",
    "zh": "不会。Orbit 只准备邮件或消息草稿，发送由你决定。",
    "en": "No. Orbit prepares a draft; you choose when to send it."
  },
  "gmailQ": {
    "ja": "Gmail 連携で読むのはどの範囲？",
    "zh": "连接 Gmail 后会读取哪些信息？",
    "en": "What does the Gmail connection read?"
  },
  "gmailA": {
    "ja": "件名・相手・日時のみです。本文は読みません。",
    "zh": "只读主题、对方和时间，不读正文。",
    "en": "Only subjects, people and dates. Never the body."
  },
  "cardQ": {
    "ja": "名刺の読み取りが間違っているときは？",
    "zh": "名片识别有误怎么办？",
    "en": "What if a business card was read incorrectly?"
  },
  "cardA": {
    "ja": "確認画面で修正できます。すでに追加された名刺は、人脈から編集できます。",
    "zh": "可以在确认时修改；已经添加的名片也可以在人脉中编辑。",
    "en": "You can correct it during review. For an added card, edit it in your network."
  },
  "selectedCount": {
    "ja": "{n} / 5 項目",
    "zh": "{n} / 5 项",
    "en": "{n} / 5 items"
  },
  "faqCount": {
    "ja": "{n}件",
    "zh": "{n}项",
    "en": "{n} items"
  }
} satisfies Record<string, NsText>;

export const ST_G1G_MEETING = {
  "m1": {
    "ja": "カレンダー",
    "zh": "日历",
    "en": "Calendar"
  },
  "m2": {
    "ja": "確認済み",
    "zh": "已确认",
    "en": "Confirmed"
  },
  "m3": {
    "ja": "面談をキャンセル",
    "zh": "取消会面",
    "en": "Cancel meeting"
  },
  "m4": {
    "ja": "編集",
    "zh": "编辑",
    "en": "Edit"
  },
  "m5": {
    "ja": "日付",
    "zh": "日期",
    "en": "Date"
  },
  "m6": {
    "ja": "時間",
    "zh": "时间",
    "en": "Time"
  },
  "m7": {
    "ja": "場所",
    "zh": "地点",
    "en": "Place"
  },
  "m8": {
    "ja": "オンライン",
    "zh": "线上",
    "en": "Online"
  },
  "m9": {
    "ja": "開始まで",
    "zh": "距离开始",
    "en": "Starts in"
  },
  "m10": {
    "ja": "日",
    "zh": "日",
    "en": "Sun"
  },
  "m11": {
    "ja": "Google カレンダー",
    "zh": "Google 日历",
    "en": "Google Cal"
  },
  "m12": {
    "ja": "このままにする",
    "zh": "保持原样",
    "en": "Keep as it is"
  },
  "m13": {
    "ja": "動かす",
    "zh": "改时间",
    "en": "Move"
  },
  "m14": {
    "ja": "当日の予定",
    "zh": "当天日程",
    "en": "That day"
  },
  "m15": {
    "ja": "面談",
    "zh": "会面",
    "en": "Meeting"
  },
  "m16": {
    "ja": "コピー",
    "zh": "复制",
    "en": "Copy"
  },
  "m17": {
    "ja": "参加",
    "zh": "加入",
    "en": "Join"
  },
  "m18": {
    "ja": "話すこと",
    "zh": "要谈的事",
    "en": "To discuss"
  },
  "m19": {
    "ja": "iOrbit が準備",
    "zh": "iOrbit 已准备",
    "en": "Prepared by iOrbit"
  },
  "m20": {
    "ja": "作り直す",
    "zh": "重新生成",
    "en": "Redo"
  },
  "m21": {
    "ja": "メモ",
    "zh": "笔记",
    "en": "Notes"
  },
  "m22": {
    "ja": "自分だけに表示",
    "zh": "仅自己可见",
    "en": "Only you"
  },
  "m23": {
    "ja": "関連イベント",
    "zh": "相关活动",
    "en": "Related events"
  },
  "m24": {
    "ja": "面談を動かす · 候補を選ぶ",
    "zh": "改会面时间 · 选候选时段",
    "en": "Move meeting · pick times"
  },
  "m25": {
    "ja": "Google カレンダーの空き時間から選びました。高橋さんの予定は見ていません。3〜5 枠を選んで日程変更を提案します。",
    "zh": "从 Google 日历的空闲时间里挑出，没有看 高橋 的日程。选 3–5 个时段来提议改期。",
    "en": "Picked from free time in your Google Calendar; 高橋's calendar wasn't checked. Choose 3–5 slots to propose a new time."
  },
  "m26": {
    "ja": "同じ日・午後",
    "zh": "同一天 · 下午",
    "en": "Same day · afternoon"
  },
  "m27": {
    "ja": "翌日・同じ時間帯",
    "zh": "第二天 · 同一时段",
    "en": "Next day · same time"
  },
  "m28": {
    "ja": "同じ週",
    "zh": "同一周",
    "en": "Same week"
  },
  "m29": {
    "ja": "3 / 5 枠を選択",
    "zh": "已选 3 / 5 个时段",
    "en": "3 / 5 slots chosen"
  },
  "m30": {
    "ja": "候補を追加",
    "zh": "添加候选",
    "en": "Add slot"
  },
  "m31": {
    "ja": "3 枠の変更提案と連絡文を下書きします。面談は先方の了承まで変更しません。",
    "zh": "会起草 3 个时段的改期提议和联系文字。对方同意前，会面不会改动。",
    "en": "Drafts a reschedule request with 3 slots. The meeting stays as is until they agree."
  },
  "m32": {
    "ja": "閉じる",
    "zh": "关闭",
    "en": "Close"
  },
  "m33": {
    "ja": "日程変更を提案",
    "zh": "提议改期",
    "en": "Propose new time"
  },
  "m34": {
    "ja": "Orbit の予定と Google カレンダーの予定を削除します（Meet の招待は先方にも残ります）",
    "zh": "会删除 Orbit 和 Google 日历中的日程（Meet 邀请在对方那边仍会保留）",
    "en": "Deletes it from Orbit and Google Calendar (the Meet invite stays on their side)"
  },
  "m35": {
    "ja": "お詫びとご連絡は下書きを作ります",
    "zh": "会起草致歉和说明",
    "en": "An apology note is drafted"
  },
  "m36": {
    "ja": "メモと話すことは残ります",
    "zh": "笔记和要谈的事会保留",
    "en": "Notes and talking points are kept"
  },
  "m37": {
    "ja": "戻る",
    "zh": "返回",
    "en": "Back"
  },
  "m38": {
    "ja": "キャンセルのみ",
    "zh": "仅取消",
    "en": "Cancel only"
  },
  "m39": {
    "ja": "キャンセルして下書きを作成",
    "zh": "取消并起草",
    "en": "Cancel and draft"
  },
  "m40": {
    "ja": "月",
    "zh": "一",
    "en": "Mon"
  },
  "m41": {
    "ja": "火",
    "zh": "二",
    "en": "Tue"
  },
  "m42": {
    "ja": "水",
    "zh": "三",
    "en": "Wed"
  },
  "m43": {
    "ja": "木",
    "zh": "周四",
    "en": "Thu"
  },
  "m44": {
    "ja": "金",
    "zh": "五",
    "en": "Fri"
  },
  "m45": {
    "ja": "土",
    "zh": "六",
    "en": "Sat"
  },
  "m46": {
    "ja": "面談を動かす",
    "zh": "调整面谈",
    "en": "Reschedule meeting"
  },
  "m47": {
    "ja": "候補を選ぶ",
    "zh": "选择候选时间",
    "en": "Choose times"
  },
  "m48": {
    "ja": "面談をキャンセルしますか？",
    "zh": "要取消这次会面吗？",
    "en": "Cancel this meeting?"
  }
} satisfies Record<string,NsText>;
