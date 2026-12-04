import type { CheckInRow, CheckInViewModel } from "../src/ns/pages/host-checkin/NsHostCheckInView";

export const hostCheckInFixtureTitle = "日中創業交流会 Vol.5";
const rows: Record<65 | 66 | 67, (Omit<CheckInRow, "action"> & { action?: Omit<NonNullable<CheckInRow["action"]>, "run"> })[]> = {
  65: [
    {
      "id": "1",
      "initial": "王",
      "name": "王 浩然",
      "org": "星海資本 · 投資",
      "detail": "未到着 · 受付番号 01"
    },
    {
      "id": "2",
      "initial": "陳",
      "name": "陳 婷",
      "org": "Kitchen Lab · 創業者",
      "detail": "未到着 · 受付番号 02"
    },
    {
      "id": "3",
      "initial": "高",
      "name": "高橋 美咲",
      "org": "青葉ベンチャーズ · VC",
      "detail": "未到着 · 受付番号 03"
    },
    {
      "id": "4",
      "initial": "佐",
      "name": "佐藤 健",
      "org": "ミナトリンク · CTO",
      "detail": "未到着 · 受付番号 04"
    },
    {
      "id": "5",
      "initial": "伊",
      "name": "伊藤 直子",
      "org": "ハルモニア · 事業開発",
      "detail": "未到着 · 受付番号 05"
    },
    {
      "id": "6",
      "initial": "李",
      "name": "李 明",
      "org": "杭州雲帆 · 代表",
      "detail": "未到着 · 受付番号 06"
    },
    {
      "id": "7",
      "initial": "張",
      "name": "張 亮",
      "org": "深圳智造 · 海外事業",
      "detail": "未到着 · 受付番号 07"
    },
    {
      "id": "8",
      "initial": "松",
      "name": "松井 遥",
      "org": "ソラノテ · 代表",
      "detail": "未到着 · 受付番号 08"
    }
  ],
  66: [
    {
      "id": "1",
      "initial": "石",
      "name": "石川 大地",
      "org": "Tsunagu Capital · パートナー",
      "detail": "受付済み 18:52 · テーブル 3（自動） · 18:41 申込",
      "action": {
        "label": "移動",
        "primary": false
      }
    },
    {
      "id": "2",
      "initial": "范",
      "name": "范 磊",
      "org": "寧波貿易 · 日本担当",
      "detail": "未到着 · 席はまだ · 18:50 申込",
      "action": {
        "label": "到着にする",
        "primary": false
      }
    },
    {
      "id": "3",
      "initial": "金",
      "name": "金子 葵",
      "org": "Hikari Bio · 研究開発",
      "detail": "未到着 · 席はまだ · 18:56 申込",
      "action": {
        "label": "到着にする",
        "primary": false
      }
    },
    {
      "id": "4",
      "initial": "王",
      "name": "王 浩然",
      "org": "星海資本 · 投資",
      "detail": "受付済み 18:40 · テーブル 1 · 受付番号 01",
      "action": {
        "label": "取り消す",
        "primary": false
      }
    },
    {
      "id": "5",
      "initial": "陳",
      "name": "陳 婷",
      "org": "Kitchen Lab · 創業者",
      "detail": "未到着 · 受付番号 02",
      "action": {
        "label": "到着にする",
        "primary": true
      }
    },
    {
      "id": "6",
      "initial": "高",
      "name": "高橋 美咲",
      "org": "青葉ベンチャーズ · VC",
      "detail": "未到着 · 受付番号 03",
      "action": {
        "label": "到着にする",
        "primary": true
      }
    },
    {
      "id": "7",
      "initial": "佐",
      "name": "佐藤 健",
      "org": "ミナトリンク · CTO",
      "detail": "受付済み 18:43 · テーブル 4 · 受付番号 04",
      "action": {
        "label": "取り消す",
        "primary": false
      }
    },
    {
      "id": "8",
      "initial": "伊",
      "name": "伊藤 直子",
      "org": "ハルモニア · 事業開発",
      "detail": "未到着 · 受付番号 05",
      "action": {
        "label": "到着にする",
        "primary": true
      }
    },
    {
      "id": "9",
      "initial": "李",
      "name": "李 明",
      "org": "杭州雲帆 · 代表",
      "detail": "受付済み 18:45 · テーブル 6 · 受付番号 06",
      "action": {
        "label": "取り消す",
        "primary": false
      }
    },
    {
      "id": "10",
      "initial": "張",
      "name": "張 亮",
      "org": "深圳智造 · 海外事業",
      "detail": "未到着 · 受付番号 07",
      "action": {
        "label": "到着にする",
        "primary": true
      }
    },
    {
      "id": "11",
      "initial": "松",
      "name": "松井 遥",
      "org": "ソラノテ · 代表",
      "detail": "受付済み 18:47 · テーブル 2 · 受付番号 08",
      "action": {
        "label": "取り消す",
        "primary": false
      }
    },
    {
      "id": "12",
      "initial": "木",
      "name": "木村 洋平",
      "detail": "テーブル 5",
      "at": "18:58"
    },
    {
      "id": "13",
      "initial": "許",
      "name": "許 晴",
      "detail": "テーブル 4",
      "at": "18:57"
    },
    {
      "id": "14",
      "initial": "林",
      "name": "林 美穂",
      "detail": "テーブル 1",
      "at": "18:55"
    },
    {
      "id": "15",
      "initial": "清",
      "name": "清水 健",
      "detail": "テーブル 3",
      "at": "18:54"
    },
    {
      "id": "16",
      "initial": "石",
      "name": "石川 大地",
      "detail": "新しく来た人 · 席はまだ",
      "at": "18:52"
    }
  ],
  67: [
    {
      "id": "1",
      "initial": "石",
      "name": "石川 大地",
      "org": "Tsunagu Capital · パートナー",
      "detail": "受付済み 18:52 · テーブル 3（自動） · 18:41 申込",
      "action": {
        "label": "移動",
        "primary": false
      }
    },
    {
      "id": "2",
      "initial": "范",
      "name": "范 磊",
      "org": "寧波貿易 · 日本担当",
      "detail": "未到着 · 席はまだ · 18:50 申込",
      "action": {
        "label": "到着にする",
        "primary": false
      }
    },
    {
      "id": "3",
      "initial": "金",
      "name": "金子 葵",
      "org": "Hikari Bio · 研究開発",
      "detail": "未到着 · 席はまだ · 18:56 申込",
      "action": {
        "label": "到着にする",
        "primary": false
      }
    },
    {
      "id": "4",
      "initial": "王",
      "name": "王 浩然",
      "org": "星海資本 · 投資",
      "detail": "受付済み 18:40 · テーブル 1 · 受付番号 01",
      "action": {
        "label": "取り消す",
        "primary": false
      }
    },
    {
      "id": "5",
      "initial": "陳",
      "name": "陳 婷",
      "org": "Kitchen Lab · 創業者",
      "detail": "受付番号 02",
      "pending": "未送信",
      "action": {
        "label": "再送信",
        "primary": false
      }
    },
    {
      "id": "6",
      "initial": "高",
      "name": "高橋 美咲",
      "org": "青葉ベンチャーズ · VC",
      "detail": "未到着 · 受付番号 03",
      "action": {
        "label": "到着にする",
        "primary": true
      }
    },
    {
      "id": "7",
      "initial": "佐",
      "name": "佐藤 健",
      "org": "ミナトリンク · CTO",
      "detail": "受付済み 18:43 · テーブル 4 · 受付番号 04",
      "action": {
        "label": "取り消す",
        "primary": false
      }
    },
    {
      "id": "8",
      "initial": "伊",
      "name": "伊藤 直子",
      "org": "ハルモニア · 事業開発",
      "detail": "受付番号 05",
      "pending": "未送信",
      "action": {
        "label": "再送信",
        "primary": false
      }
    },
    {
      "id": "9",
      "initial": "李",
      "name": "李 明",
      "org": "杭州雲帆 · 代表",
      "detail": "受付済み 18:45 · テーブル 6 · 受付番号 06",
      "action": {
        "label": "取り消す",
        "primary": false
      }
    },
    {
      "id": "10",
      "initial": "張",
      "name": "張 亮",
      "org": "深圳智造 · 海外事業",
      "detail": "受付番号 07",
      "pending": "未送信",
      "action": {
        "label": "再送信",
        "primary": false
      }
    },
    {
      "id": "11",
      "initial": "松",
      "name": "松井 遥",
      "org": "ソラノテ · 代表",
      "detail": "受付済み 18:47 · テーブル 2 · 受付番号 08",
      "action": {
        "label": "取り消す",
        "primary": false
      }
    },
    {
      "id": "12",
      "initial": "木",
      "name": "木村 洋平",
      "detail": "未送信 · テーブル 5",
      "at": "18:58"
    },
    {
      "id": "13",
      "initial": "許",
      "name": "許 晴",
      "detail": "未送信 · テーブル 4",
      "at": "18:57"
    },
    {
      "id": "14",
      "initial": "林",
      "name": "林 美穂",
      "detail": "テーブル 1",
      "at": "18:55"
    },
    {
      "id": "15",
      "initial": "清",
      "name": "清水 健",
      "detail": "テーブル 3",
      "at": "18:54"
    },
    {
      "id": "16",
      "initial": "石",
      "name": "石川 大地",
      "detail": "新しく来た人 · 席はまだ",
      "at": "18:52"
    }
  ]
};
const noop = () => undefined;
const models = {
  65: {
  "label": "受付",
  "title": "開場まで、まだ誰も受付していません",
  "detail": "参加予定の全員が未到着です · QR か名前で受付します",
  "total": 48,
  "filled": 0,
  "pending": 0
},
  66: {
  "label": "受付",
  "title": "未到着は 22名です",
  "detail": "2台で受付中 · 自動更新",
  "total": 54,
  "filled": 32,
  "pending": 0
},
  67: {
  "label": "受付 · オフライン",
  "title": "未到着は 22名です",
  "detail": "未送信の受付は、復帰後に自動で送信します",
  "total": 54,
  "filled": 28,
  "pending": 4
}
};

export function checkInFixture(board: 65 | 66 | 67): CheckInViewModel {
  const list: CheckInRow[] = rows[board].map(({ action, ...row }) =>
    ({ ...row, ...(action ? { action: { ...action, run: noop } } : {}) }));
  const before = board === 65;
  return {
    subtitle: "本日 18:30 開場 · 勝どきサンスクエア 3F", band: models[board],
    online: board !== 67, staff: "担当 林 誠（管理者）· 勝どきサンスクエア 3F", skeleton: true,
    groups: before ? [{ rows: list }] : [{ label: "新しく来た人 · 自動で席に入りました", rows: list.slice(0, 3) },
      { label: "参加予定", rows: list.slice(3, 11) }],
    recent: before ? [] : list.slice(11), ...(before ? {} : { updated: "更新 18:58" }),
    onsite: "申込していない来場者は、申込ページの QR から申し込めます。申し込むと、この一覧の「新しく来た人」に並びます。",
  };
}

export const checkInFixtureHeadline = ["未到着は", "22名", "です"] as const;
