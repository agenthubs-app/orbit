import type { NsText } from "../ns-text";

export const N2B = {
  sourceTitle:{"ja":"通知の参照元","zh":"通知来源","en":"Notification source"},
  note:{"ja":"メモ","zh":"笔记","en":"Notes"},
  openNote:{"ja":"メモを開く","zh":"打开笔记","en":"Open note"},
  arrived:{"ja":"届いた","zh":"收到","en":"Received"},
  matched:{"ja":"一致した言葉","zh":"匹配的词","en":"Matched terms"},
  matchesUnit:{"ja":"か所","zh":" 处","en":" spots"},
  events:{"ja":"合うイベント","zh":"相符的活动","en":"Matching events"},
  items:{"ja":"件","zh":" 场","en":" event"},
  excerpt:{"ja":"原文の抜粋","zh":"原文摘录","en":"Excerpt"},
  thisNotification:{"ja":"この通知","zh":"这条通知","en":"This notification"},
  backNotification:{"ja":"通知に戻る","zh":"返回通知","en":"Back to notifications"},
  detail:{"ja":"通知の詳細","zh":"通知详情","en":"Notification details"},
  openEvent:{"ja":"イベントを開く","zh":"打开活动","en":"Open event"},
  original:{ja:"元の情報を開く",zh:"打开原始信息",en:"Open original source"},
  draft:{"ja":"下書き","zh":"草稿","en":"Draft"},
  notifications:{"ja":"通知","zh":"通知","en":"Notifications"},
  preferencesSub:{"ja":"プッシュは見逃すと困るものだけ。ほかは受信箱に残ります。","zh":"只推送不能错过的，其余留在收件箱。","en":"Only must-see items are pushed. Everything else stays in your inbox."},
  saved:{"ja":"変更はすぐに保存されます","zh":"修改会立即保存","en":"Changes save right away"},
} satisfies Record<string,NsText>;
