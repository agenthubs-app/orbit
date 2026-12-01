import type { NsText } from "../ns-text";

export const GLOBAL_STATE = {
  "close": {
    "ja": "閉じる",
    "zh": "关闭",
    "en": "Close"
  },
  "retry": {
    "ja": "再試行",
    "zh": "重试",
    "en": "Retry"
  },
  "undo": {
    "ja": "元に戻す",
    "zh": "撤销",
    "en": "Undo"
  },
  "open": {
    "ja": "開く",
    "zh": "打开",
    "en": "Open"
  },
  "home": {
    "ja": "ホームへ戻る",
    "zh": "返回首页",
    "en": "Back to home"
  },
  "failureTitle": {
    "ja": "通知を読み込めませんでした",
    "zh": "未能加载通知",
    "en": "Couldn't load notifications"
  },
  "failureBody": {
    "ja": "通信状況を確認して、もう一度お試しください。",
    "zh": "请检查网络后重试。",
    "en": "Check your connection and try again."
  },
  "notFoundTitle": {
    "ja": "このページは見つかりません",
    "zh": "找不到这个页面",
    "en": "This page can't be found"
  },
  "notFoundBody": {
    "ja": "リンクが古いか、URL が間違っている可能性があります。",
    "zh": "链接可能已过期，或网址有误。",
    "en": "The link may be old, or the URL may be incorrect."
  },
  "errorTitle": {
    "ja": "この画面を表示できませんでした",
    "zh": "无法显示此页面",
    "en": "This screen couldn't be shown"
  },
  "errorBody": {
    "ja": "データは失われていません。もう一度お試しください。",
    "zh": "数据没有丢失，请重试。",
    "en": "No data was lost. Please try again."
  },
  "offline": {
    "ja": "オフライン · 変更は接続後に同期されます",
    "zh": "离线 · 联网后同步修改",
    "en": "Offline · changes sync when you reconnect"
  },
  "synced": {
    "ja": "同期しました",
    "zh": "已同步",
    "en": "Synced"
  },
  "version": {
    "ja": "新しいバージョンがあります",
    "zh": "有新版本可用",
    "en": "A new version is available"
  },
  "versionBody": {
    "ja": "入力中なら、内容を確認してから再読み込み。",
    "zh": "如果正在输入，请先确认内容再重新加载。",
    "en": "If you're typing, check your text before reloading."
  },
  "reload": {
    "ja": "再読み込み",
    "zh": "重新加载",
    "en": "Reload"
  },
  "pending": {
    "ja": "同期待ち {n}",
    "zh": "等待同步 {n}",
    "en": "{n} waiting to sync"
  },
  "addedTask": {
    "ja": "タスクに追加しました",
    "zh": "已加入 Task",
    "en": "Added to Task"
  },
  "deletedConversation": {
    "ja": "会話を削除しました",
    "zh": "对话已删除",
    "en": "Conversation deleted"
  },
  "saveFailed": {
    "ja": "保存できませんでした",
    "zh": "未能保存",
    "en": "Couldn't save"
  }
} satisfies Record<string, NsText>;
