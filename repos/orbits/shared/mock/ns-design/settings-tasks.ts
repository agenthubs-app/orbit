import type { NsTasksFixture } from '../../../app/(app)/app/orbit-ns/settings/tasks/tasks-vm';
const me = {
  "name": "佐藤 健",
  "email": "k.sato@minatolink.example",
  "seed": null,
  "tier": "Free"
} as const;
const rows: NsTasksFixture['rows'] = [
  {
    "id": "ns-task-0",
    "title": "週末のイベントを 3 つ選ぶ",
    "summary": "毎週金曜 9:00 · その週末の公開イベント · 開始が早い順",
    "next": "12/5（金）9:00",
    "status": "active",
    "attention": false
  },
  {
    "id": "ns-task-1",
    "title": "しばらく連絡していない人を 5 人",
    "summary": "毎週月曜 8:30 · しばらく連絡していない連絡先",
    "next": "12/1（月）8:30",
    "status": "active",
    "attention": false
  },
  {
    "id": "ns-task-2",
    "title": "期限を過ぎたタスクのまとめ",
    "summary": "毎日 18:00 · 予定日を過ぎた未完了のタスク",
    "next": "今日 18:00",
    "status": "active",
    "attention": false
  },
  {
    "id": "ns-task-3",
    "title": "「写真、ZINE」に関連するメモ",
    "summary": "毎週日曜 20:00 · メモ · この言葉に関連",
    "next": "11/30（日）20:00",
    "status": "active",
    "attention": true
  },
  {
    "id": "ns-task-4",
    "title": "月末のイベントをチェック",
    "summary": "毎週月曜 9:00 · その月の残りの公開イベント",
    "next": null,
    "status": "paused",
    "attention": false
  },
  {
    "id": "ns-task-5",
    "title": "年末の交流会を探す",
    "summary": "毎日 9:00 · その後7日間の公開イベント · 11/25 まで",
    "next": null,
    "status": "completed",
    "attention": false
  }
];
const week: NsTasksFixture['week'] = [
  {
    "desktop": "今日",
    "mobile": "今日",
    "times": [
      {
        "clock": "18:00",
        "attention": false
      }
    ]
  },
  {
    "desktop": "11/30 日",
    "mobile": "日",
    "times": [
      {
        "clock": "18:00",
        "attention": false
      },
      {
        "clock": "20:00",
        "attention": true
      }
    ]
  },
  {
    "desktop": "12/1 月",
    "mobile": "月",
    "times": [
      {
        "clock": "8:30",
        "attention": false
      },
      {
        "clock": "18:00",
        "attention": false
      }
    ]
  },
  {
    "desktop": "12/2 火",
    "mobile": "火",
    "times": [
      {
        "clock": "18:00",
        "attention": false
      }
    ]
  },
  {
    "desktop": "12/3 水",
    "mobile": "水",
    "times": [
      {
        "clock": "18:00",
        "attention": false
      }
    ]
  },
  {
    "desktop": "12/4 木",
    "mobile": "木",
    "times": [
      {
        "clock": "18:00",
        "attention": false
      }
    ]
  },
  {
    "desktop": "12/5 金",
    "mobile": "金",
    "times": [
      {
        "clock": "9:00",
        "attention": false
      },
      {
        "clock": "18:00",
        "attention": false
      }
    ]
  }
];
export function nsSettingsTasksFixture(state?:string): NsTasksFixture {return {me,rows:state==='empty'?[]:rows,samples:rows.slice(0,3),week,create:state==='create',empty:state==='empty',stats:'実行中 3件 · 対応が必要 1件（日曜 20:00 の回）'};}
