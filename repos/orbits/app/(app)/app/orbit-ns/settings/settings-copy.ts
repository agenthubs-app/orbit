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
