// B3 design examples only. Runtime never imports Web code.
import type { RecordDetail, RecordVM } from '../src/ns/pages/events-venue-record/record-types';
const fixtures={
  "full": {
    "eventId": "fx-event",
    "title": "日中創業交流会 Vol.5 · 東京",
    "short": "日中創業交流会 Vol.5",
    "date": "12/6（土）",
    "range": "18:30–21:30",
    "venue": "勝どきビュータワー 2F ラウンジ",
    "cover": "https://images.pexels.com/photos/31558042/pexels-photo-31558042.jpeg?auto=compress&cs=tinysrgb&w=200",
    "total": 48,
    "checkedIn": true,
    "people": [
      {
        "id": "陳 思遠",
        "a": "陳",
        "name": "陳 思遠",
        "org": "越境 EC",
        "sub": "越境 EC · 創業者",
        "wanted": true,
        "recommended": true,
        "known": true,
        "addedHere": true,
        "contactId": "fx-陳 思遠",
        "quote": "日本の物流パートナーを探しています",
        "why": "日本の物流パートナーを探しています。あなたの「製造業の PoC 支援」と重なります",
        "tables": [
          {
            "round": 1,
            "table": "D"
          },
          {
            "round": 2,
            "table": "G"
          }
        ],
        "checkedIn": true,
        "mobileWhy": "物流パートナー探し · 製造業の PoC 支援と重なる"
      },
      {
        "id": "伊藤 直子",
        "a": "伊",
        "name": "伊藤 直子",
        "org": "東都ベンチャーズ",
        "sub": "東都ベンチャーズ · パートナー",
        "wanted": true,
        "recommended": true,
        "known": true,
        "addedHere": false,
        "contactId": "fx-伊藤 直子",
        "quote": "SaaS・製造業 DX に投資",
        "why": "SaaS・製造業 DX に投資。あなたの目標「VC・投資家」に当てはまります",
        "tables": [
          {
            "round": 1,
            "table": "F"
          },
          {
            "round": 2,
            "table": "G"
          }
        ],
        "checkedIn": true,
        "mobileWhy": "SaaS・製造業 DX に投資"
      },
      {
        "id": "張 雨涵",
        "a": "張",
        "name": "張 雨涵",
        "org": "ハルモニア",
        "sub": "ハルモニア · CEO",
        "wanted": true,
        "recommended": false,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "シリーズA 調達済み。採用の話がしたい",
        "why": "",
        "tables": [
          {
            "round": 1,
            "table": "C"
          },
          {
            "round": 2,
            "table": "E"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "劉 洋",
        "a": "劉",
        "name": "劉 洋",
        "org": "深圳ハードウェア",
        "sub": "深圳ハードウェア · 日本代表",
        "wanted": true,
        "recommended": true,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "日本法人を立ち上げたばかり",
        "why": "日本法人を立ち上げたばかり。法人設立の経験が役に立ちます",
        "tables": [
          {
            "round": 1,
            "table": "E"
          },
          {
            "round": 2,
            "table": "H"
          }
        ],
        "checkedIn": true,
        "mobileWhy": "日本法人の立ち上げ · 法人設立の経験が役立つ"
      },
      {
        "id": "小林 誠",
        "a": "小",
        "name": "小林 誠",
        "org": "クロスリンク",
        "sub": "クロスリンク · COO",
        "wanted": true,
        "recommended": false,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "中国向け SaaS の販売",
        "why": "",
        "tables": [
          {
            "round": 1,
            "table": "A"
          },
          {
            "round": 2,
            "table": "B"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "周 婷",
        "a": "周",
        "name": "周 婷",
        "org": "杭州デザイン",
        "sub": "杭州デザイン · 代表",
        "wanted": true,
        "recommended": false,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "ブランドの日本展開",
        "why": "",
        "tables": [],
        "checkedIn": true
      },
      {
        "id": "林 美和",
        "a": "林",
        "name": "林 美和",
        "org": "不動産ファンド",
        "sub": "不動産ファンド · VP",
        "wanted": false,
        "recommended": true,
        "known": true,
        "addedHere": true,
        "contactId": "fx-林 美和",
        "quote": "クロスボーダー案件に投資しています",
        "why": "クロスボーダー案件に投資。シード〜シリーズA を見ています",
        "tables": [
          {
            "round": 1,
            "table": "C"
          },
          {
            "round": 2,
            "table": "G"
          }
        ],
        "checkedIn": true,
        "mobileWhy": "シード〜シリーズA を見ている投資家"
      },
      {
        "id": "王 磊",
        "a": "王",
        "name": "王 磊",
        "org": "華信キャピタル",
        "sub": "華信キャピタル · アソシエイト",
        "wanted": false,
        "recommended": false,
        "known": true,
        "addedHere": false,
        "contactId": "fx-王 磊",
        "quote": "シード〜シリーズA の中日案件",
        "why": "",
        "tables": [
          {
            "round": 1,
            "table": "C"
          },
          {
            "round": 2,
            "table": "A"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "佐藤 健",
        "a": "佐",
        "name": "佐藤 健",
        "org": "ブルーム証券",
        "sub": "ブルーム証券 · テーブル B",
        "wanted": false,
        "recommended": true,
        "known": true,
        "addedHere": false,
        "contactId": "fx-佐藤 健",
        "quote": "IPO 準備の相談に乗れます",
        "why": "10/14 にメール。IPO 準備の相談に乗れます",
        "tables": [
          {
            "round": 1,
            "table": "B"
          },
          {
            "round": 2,
            "table": "B"
          }
        ],
        "checkedIn": true,
        "mobileWhy": "IPO 準備の相談に乗れる"
      }
    ],
    "recs": [
      {
        "id": "陳 思遠",
        "a": "陳",
        "name": "陳 思遠",
        "org": "越境 EC",
        "sub": "越境 EC · 創業者",
        "wanted": true,
        "recommended": true,
        "known": true,
        "addedHere": true,
        "contactId": "fx-陳 思遠",
        "quote": "日本の物流パートナーを探しています",
        "why": "物流パートナー探し · 製造業の PoC 支援と重なる",
        "tables": [
          {
            "round": 1,
            "table": "D"
          },
          {
            "round": 2,
            "table": "G"
          }
        ],
        "checkedIn": true,
        "mobileWhy": "物流パートナー探し · 製造業の PoC 支援と重なる"
      },
      {
        "id": "伊藤 直子",
        "a": "伊",
        "name": "伊藤 直子",
        "org": "東都ベンチャーズ",
        "sub": "東都ベンチャーズ · パートナー",
        "wanted": true,
        "recommended": true,
        "known": true,
        "addedHere": false,
        "contactId": "fx-伊藤 直子",
        "quote": "SaaS・製造業 DX に投資",
        "why": "SaaS・製造業 DX に投資",
        "tables": [
          {
            "round": 1,
            "table": "F"
          },
          {
            "round": 2,
            "table": "G"
          }
        ],
        "checkedIn": true,
        "mobileWhy": "SaaS・製造業 DX に投資"
      },
      {
        "id": "林 美和",
        "a": "林",
        "name": "林 美和",
        "org": "不動産ファンド",
        "sub": "不動産ファンド · VP",
        "wanted": false,
        "recommended": true,
        "known": true,
        "addedHere": true,
        "contactId": "fx-林 美和",
        "quote": "クロスボーダー案件に投資しています",
        "why": "シード〜シリーズA を見ている投資家",
        "tables": [
          {
            "round": 1,
            "table": "C"
          },
          {
            "round": 2,
            "table": "G"
          }
        ],
        "checkedIn": true,
        "mobileWhy": "シード〜シリーズA を見ている投資家"
      },
      {
        "id": "劉 洋",
        "a": "劉",
        "name": "劉 洋",
        "org": "深圳ハードウェア",
        "sub": "深圳ハードウェア · 日本代表",
        "wanted": true,
        "recommended": true,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "日本法人を立ち上げたばかり",
        "why": "日本法人の立ち上げ · 法人設立の経験が役立つ",
        "tables": [
          {
            "round": 1,
            "table": "E"
          },
          {
            "round": 2,
            "table": "H"
          }
        ],
        "checkedIn": true,
        "mobileWhy": "日本法人の立ち上げ · 法人設立の経験が役立つ"
      },
      {
        "id": "清水 玲奈",
        "a": "清",
        "name": "清水 玲奈",
        "org": "日新商事",
        "sub": "日新商事 · 新規事業",
        "wanted": false,
        "recommended": true,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "中国市場との協業先を探しています",
        "why": "中国市場との協業先を探している",
        "tables": [
          {
            "round": 1,
            "table": "D"
          }
        ],
        "checkedIn": true,
        "mobileWhy": "中国市場との協業先を探している"
      },
      {
        "id": "佐藤 健",
        "a": "佐",
        "name": "佐藤 健",
        "org": "ブルーム証券",
        "sub": "ブルーム証券 · 法人営業",
        "wanted": false,
        "recommended": true,
        "known": true,
        "addedHere": false,
        "contactId": "fx-佐藤 健",
        "quote": "IPO 準備の相談に乗れます",
        "why": "IPO 準備の相談に乗れる",
        "tables": [
          {
            "round": 1,
            "table": "B"
          },
          {
            "round": 2,
            "table": "B"
          }
        ],
        "checkedIn": true,
        "mobileWhy": "IPO 準備の相談に乗れる"
      }
    ],
    "rounds": [
      {
        "round": 1,
        "table": "C",
        "seat": "1",
        "range": "19:45–20:25",
        "theme": "資金調達",
        "why": "資金調達を考えている起業家と、シード〜シリーズA の投資家を同じ席にしました",
        "people": [
          {
            "id": "張 雨涵",
            "a": "張",
            "name": "張 雨涵",
            "org": "ハルモニア",
            "sub": "ハルモニア · CEO",
            "wanted": true,
            "recommended": false,
            "known": false,
            "addedHere": false,
            "contactId": null,
            "quote": "採用の話がしたい",
            "why": "",
            "tables": [
              {
                "round": 1,
                "table": "C"
              },
              {
                "round": 2,
                "table": "E"
              }
            ],
            "checkedIn": true,
            "mobileQuote": "採用の話がしたい",
            "showRecommendation": false
          },
          {
            "id": "林 美和",
            "a": "林",
            "name": "林 美和",
            "org": "不動産ファンド",
            "sub": "不動産ファンド · VP",
            "wanted": false,
            "recommended": true,
            "known": true,
            "addedHere": true,
            "contactId": "fx-林 美和",
            "quote": "クロスボーダー案件に投資",
            "why": "クロスボーダー案件に投資。シード〜シリーズA を見ています",
            "tables": [
              {
                "round": 1,
                "table": "C"
              },
              {
                "round": 2,
                "table": "G"
              }
            ],
            "checkedIn": true,
            "mobileQuote": "クロスボーダー案件に投資",
            "showRecommendation": true
          },
          {
            "id": "王 磊",
            "a": "王",
            "name": "王 磊",
            "org": "華信キャピタル",
            "sub": "華信キャピタル · アソシエイト",
            "wanted": false,
            "recommended": false,
            "known": true,
            "addedHere": false,
            "contactId": "fx-王 磊",
            "quote": "シード〜シリーズA の中日案件",
            "why": "",
            "tables": [
              {
                "round": 1,
                "table": "C"
              },
              {
                "round": 2,
                "table": "A"
              }
            ],
            "checkedIn": true,
            "mobileQuote": "シード〜シリーズA の中日案件",
            "showRecommendation": false
          },
          {
            "id": "高橋 誠",
            "a": "高",
            "name": "高橋 誠",
            "org": "M&A アドバイザー",
            "sub": "M&A アドバイザー",
            "wanted": false,
            "recommended": false,
            "known": false,
            "addedHere": false,
            "contactId": null,
            "quote": "事業承継・M&A の相談",
            "why": "",
            "tables": [
              {
                "round": 1,
                "table": "C"
              },
              {
                "round": 2,
                "table": "F"
              }
            ],
            "checkedIn": true,
            "mobileQuote": "事業承継・M&A の相談",
            "showRecommendation": false
          }
        ]
      },
      {
        "round": 2,
        "table": "G",
        "seat": "3",
        "range": "20:25–21:00",
        "theme": "日本進出",
        "why": "",
        "people": [
          {
            "id": "陳 思遠",
            "a": "陳",
            "name": "陳 思遠",
            "org": "越境 EC",
            "sub": "越境 EC · 創業者",
            "wanted": true,
            "recommended": true,
            "known": true,
            "addedHere": true,
            "contactId": "fx-陳 思遠",
            "quote": "日本の物流パートナーを探す",
            "why": "日本の物流パートナーを探しています。あなたの「製造業の PoC 支援」と重なります",
            "tables": [
              {
                "round": 1,
                "table": "D"
              },
              {
                "round": 2,
                "table": "G"
              }
            ],
            "checkedIn": true,
            "mobileQuote": "日本の物流パートナーを探す",
            "showRecommendation": false
          },
          {
            "id": "伊藤 直子",
            "a": "伊",
            "name": "伊藤 直子",
            "org": "東都ベンチャーズ",
            "sub": "東都ベンチャーズ · パートナー",
            "wanted": true,
            "recommended": true,
            "known": true,
            "addedHere": false,
            "contactId": "fx-伊藤 直子",
            "quote": "SaaS・製造業 DX に投資",
            "why": "SaaS・製造業 DX に投資。あなたの目標「VC・投資家」に当てはまります",
            "tables": [
              {
                "round": 1,
                "table": "F"
              },
              {
                "round": 2,
                "table": "G"
              }
            ],
            "checkedIn": true,
            "mobileQuote": "SaaS・製造業 DX に投資",
            "showRecommendation": false
          },
          {
            "id": "林 美和",
            "a": "林",
            "name": "林 美和",
            "org": "不動産ファンド",
            "sub": "不動産ファンド · VP · Round 1 から同じ席",
            "wanted": false,
            "recommended": true,
            "known": true,
            "addedHere": true,
            "contactId": "fx-林 美和",
            "quote": "Round 1 から同じ席",
            "why": "クロスボーダー案件に投資。シード〜シリーズA を見ています",
            "tables": [
              {
                "round": 1,
                "table": "C"
              },
              {
                "round": 2,
                "table": "G"
              }
            ],
            "checkedIn": true,
            "mobileQuote": "Round 1 から同じ席",
            "showRecommendation": false
          }
        ]
      }
    ],
    "others": [
      {
        "round": 1,
        "tables": [
          {
            "table": "A",
            "theme": "越境 EC",
            "count": 7,
            "members": [
              {
                "id": "小林 誠",
                "a": "小",
                "name": "小林 誠",
                "org": "クロスリンク",
                "sub": "クロスリンク · COO",
                "wanted": true,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "中国向け SaaS の販売",
                "why": "",
                "tables": [
                  {
                    "round": 1,
                    "table": "A"
                  },
                  {
                    "round": 2,
                    "table": "B"
                  }
                ],
                "checkedIn": true
              },
              {
                "id": "周 婷",
                "a": "周",
                "name": "周 婷",
                "org": "杭州デザイン",
                "sub": "杭州デザイン · 代表",
                "wanted": true,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "ブランドの日本展開",
                "why": "",
                "tables": [],
                "checkedIn": true
              },
              {
                "id": "山",
                "a": "山",
                "name": "山",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              }
            ],
            "preview": "小林 誠 会いたい人 · 周 婷・山本 彩 ほか",
            "mobilePreview": "小林 誠（会いたい人）· 周 婷 ほか"
          },
          {
            "table": "B",
            "theme": "IPO 準備",
            "count": 6,
            "members": [
              {
                "id": "佐藤 健",
                "a": "佐",
                "name": "佐藤 健",
                "org": "ブルーム証券",
                "sub": "ブルーム証券 · テーブル B",
                "wanted": false,
                "recommended": true,
                "known": true,
                "addedHere": false,
                "contactId": "fx-佐藤 健",
                "quote": "IPO 準備の相談に乗れます",
                "why": "10/14 にメール。IPO 準備の相談に乗れます",
                "tables": [
                  {
                    "round": 1,
                    "table": "B"
                  },
                  {
                    "round": 2,
                    "table": "B"
                  }
                ],
                "checkedIn": true
              },
              {
                "id": "岡",
                "a": "岡",
                "name": "岡",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              },
              {
                "id": "吉",
                "a": "吉",
                "name": "吉",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              }
            ],
            "preview": "佐藤 健 知り合い · 岡田 遥 ほか",
            "mobilePreview": "佐藤 健（知り合い）· 岡田 遥 ほか"
          },
          {
            "table": "D",
            "theme": "協業・提携",
            "count": 7,
            "members": [
              {
                "id": "清水 玲奈",
                "a": "清",
                "name": "清水 玲奈",
                "org": "日新商事",
                "sub": "日新商事 · 新規事業",
                "wanted": false,
                "recommended": true,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "中国市場との協業先を探しています",
                "why": "中国市場との協業先を探しています",
                "tables": [
                  {
                    "round": 1,
                    "table": "D"
                  }
                ],
                "checkedIn": true
              },
              {
                "id": "藤",
                "a": "藤",
                "name": "藤",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              },
              {
                "id": "黄",
                "a": "黄",
                "name": "黄",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              }
            ],
            "preview": "清水 玲奈・藤井 翔・黄 敏 ほか",
            "mobilePreview": "清水 玲奈・藤井 翔 ほか"
          },
          {
            "table": "E",
            "theme": "ハードウェア",
            "count": 6,
            "members": [
              {
                "id": "劉 洋",
                "a": "劉",
                "name": "劉 洋",
                "org": "深圳ハードウェア",
                "sub": "深圳ハードウェア · 日本代表",
                "wanted": true,
                "recommended": true,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "日本法人を立ち上げたばかり",
                "why": "日本法人を立ち上げたばかり。法人設立の経験が役に立ちます",
                "tables": [
                  {
                    "round": 1,
                    "table": "E"
                  },
                  {
                    "round": 2,
                    "table": "H"
                  }
                ],
                "checkedIn": true
              },
              {
                "id": "李",
                "a": "李",
                "name": "李",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              },
              {
                "id": "森",
                "a": "森",
                "name": "森",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              }
            ],
            "preview": "劉 洋 会いたい人 · 李 娜 ほか",
            "mobilePreview": "劉 洋（会いたい人）· 李 娜 ほか"
          },
          {
            "table": "F",
            "theme": "採用",
            "count": 7,
            "members": [
              {
                "id": "松",
                "a": "松",
                "name": "松",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              },
              {
                "id": "鄭",
                "a": "鄭",
                "name": "鄭",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              },
              {
                "id": "石",
                "a": "石",
                "name": "石",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              }
            ],
            "preview": "松本 葵・鄭 浩・石川 陸 ほか",
            "mobilePreview": "松本 葵・鄭 浩 ほか"
          },
          {
            "table": "H",
            "theme": "事業承継",
            "count": 6,
            "members": [
              {
                "id": "近",
                "a": "近",
                "name": "近",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              },
              {
                "id": "孫",
                "a": "孫",
                "name": "孫",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              },
              {
                "id": "橋",
                "a": "橋",
                "name": "橋",
                "org": "",
                "sub": "",
                "wanted": false,
                "recommended": false,
                "known": false,
                "addedHere": false,
                "contactId": null,
                "quote": "",
                "why": "",
                "tables": []
              }
            ],
            "preview": "近藤 恵・孫 偉・橋本 涼 ほか",
            "mobilePreview": "近藤 恵・孫 偉 ほか"
          }
        ]
      },
      {
        "round": 2,
        "tables": []
      }
    ],
    "wanted": [
      {
        "id": "陳 思遠",
        "a": "陳",
        "name": "陳 思遠",
        "org": "越境 EC",
        "sub": "越境 EC · 創業者",
        "wanted": true,
        "recommended": true,
        "known": true,
        "addedHere": true,
        "contactId": "fx-陳 思遠",
        "quote": "",
        "why": "日本の物流パートナーを探しています。あなたの「製造業の PoC 支援」と重なります",
        "tables": [
          {
            "round": 1,
            "table": "D"
          },
          {
            "round": 2,
            "table": "G"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "伊藤 直子",
        "a": "伊",
        "name": "伊藤 直子",
        "org": "東都ベンチャーズ",
        "sub": "東都ベンチャーズ · パートナー",
        "wanted": true,
        "recommended": true,
        "known": true,
        "addedHere": false,
        "contactId": "fx-伊藤 直子",
        "quote": "",
        "why": "SaaS・製造業 DX に投資。あなたの目標「VC・投資家」に当てはまります",
        "tables": [
          {
            "round": 1,
            "table": "F"
          },
          {
            "round": 2,
            "table": "G"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "張 雨涵",
        "a": "張",
        "name": "張 雨涵",
        "org": "ハルモニア",
        "sub": "ハルモニア · CEO",
        "wanted": true,
        "recommended": false,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "",
        "why": "",
        "tables": [
          {
            "round": 1,
            "table": "C"
          },
          {
            "round": 2,
            "table": "E"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "劉 洋",
        "a": "劉",
        "name": "劉 洋",
        "org": "深圳ハードウェア",
        "sub": "深圳ハードウェア · 日本代表",
        "wanted": true,
        "recommended": true,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "",
        "why": "日本法人を立ち上げたばかり。法人設立の経験が役に立ちます",
        "tables": [
          {
            "round": 1,
            "table": "E"
          },
          {
            "round": 2,
            "table": "H"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "小林 誠",
        "a": "小",
        "name": "小林 誠",
        "org": "クロスリンク",
        "sub": "クロスリンク · COO",
        "wanted": true,
        "recommended": false,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "",
        "why": "",
        "tables": [
          {
            "round": 1,
            "table": "A"
          },
          {
            "round": 2,
            "table": "B"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "周 婷",
        "a": "周",
        "name": "周 婷",
        "org": "杭州デザイン",
        "sub": "杭州デザイン · 代表",
        "wanted": true,
        "recommended": false,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "",
        "why": "",
        "tables": [],
        "checkedIn": true
      }
    ],
    "acquaintances": [
      {
        "id": "佐藤 健",
        "a": "佐",
        "name": "佐藤 健",
        "org": "ブルーム証券",
        "sub": "ブルーム証券 · テーブル B",
        "wanted": false,
        "recommended": true,
        "known": true,
        "addedHere": false,
        "contactId": "fx-佐藤 健",
        "quote": "IPO 準備の相談に乗れます",
        "why": "10/14 にメール。IPO 準備の相談に乗れます",
        "tables": [
          {
            "round": 1,
            "table": "B"
          },
          {
            "round": 2,
            "table": "B"
          }
        ],
        "checkedIn": true
      }
    ],
    "flow": [
      {
        "at": "18:30",
        "label": "受付",
        "flex": 30,
        "round": null,
        "table": null
      },
      {
        "at": "19:00",
        "label": "開会",
        "flex": 15,
        "round": null,
        "table": null
      },
      {
        "at": "19:15",
        "label": "登壇",
        "flex": 30,
        "round": null,
        "table": null
      },
      {
        "at": "19:45",
        "label": "Round 1",
        "flex": 40,
        "round": 1,
        "table": "C"
      },
      {
        "at": "20:25",
        "label": "Round 2",
        "flex": 35,
        "round": 2,
        "table": "G"
      },
      {
        "at": "21:00",
        "label": "フリー交流",
        "flex": 30,
        "round": null,
        "table": null
      }
    ],
    "counts": {
      "met": 6,
      "known": 5,
      "wanted": 2,
      "wantedTotal": 6
    },
    "fixture": {
      "details": {
        "陳 思遠": {
          "answers": [
            {
              "label": "参加目的",
              "value": "物流パートナー探し",
              "icon": "flag"
            },
            {
              "label": "会いたい人",
              "value": "物流・倉庫の事業会社",
              "icon": "users"
            },
            {
              "label": "提供できること",
              "value": "中国 EC の販路",
              "icon": "hand"
            },
            {
              "label": "話したいテーマ",
              "value": "越境 EC · 日本進出",
              "icon": "msg"
            }
          ],
          "contacts": [
            {
              "label": "メール",
              "value": "chen.siyuan@example.com",
              "icon": "mail"
            },
            {
              "label": "WeChat",
              "value": "chen_siyuan",
              "icon": "wechat"
            }
          ]
        },
        "張 雨涵": {
          "answers": [
            {
              "label": "参加目的",
              "value": "エンジニア採用の進め方を聞きたい",
              "icon": "flag"
            },
            {
              "label": "会いたい人",
              "value": "採用に強い起業家・人材会社",
              "icon": "users"
            },
            {
              "label": "提供できること",
              "value": "シリーズA 調達の経験",
              "icon": "hand"
            },
            {
              "label": "話したいテーマ",
              "value": "採用 · 資金調達",
              "icon": "msg"
            }
          ],
          "contacts": [
            {
              "label": "メール",
              "value": "zhang.yuhan@harmonia.example",
              "icon": "mail"
            }
          ]
        }
      },
      "mobileSkeletons": 2,
      "totalPages": 5,
      "avatars": [
        {
          "id": "張 雨涵",
          "a": "張",
          "name": "張 雨涵",
          "org": "ハルモニア",
          "sub": "ハルモニア · CEO",
          "wanted": true,
          "recommended": false,
          "known": false,
          "addedHere": false,
          "contactId": null,
          "quote": "シリーズA 調達済み。採用の話がしたい",
          "why": "",
          "tables": [
            {
              "round": 1,
              "table": "C"
            },
            {
              "round": 2,
              "table": "E"
            }
          ],
          "checkedIn": true
        },
        {
          "id": "林 美和",
          "a": "林",
          "name": "林 美和",
          "org": "不動産ファンド",
          "sub": "不動産ファンド · VP",
          "wanted": false,
          "recommended": true,
          "known": true,
          "addedHere": true,
          "contactId": "fx-林 美和",
          "quote": "クロスボーダー案件に投資しています",
          "why": "クロスボーダー案件に投資。シード〜シリーズA を見ています",
          "tables": [
            {
              "round": 1,
              "table": "C"
            },
            {
              "round": 2,
              "table": "G"
            }
          ],
          "checkedIn": true,
          "mobileWhy": "シード〜シリーズA を見ている投資家"
        },
        {
          "id": "王 磊",
          "a": "王",
          "name": "王 磊",
          "org": "華信キャピタル",
          "sub": "華信キャピタル · アソシエイト",
          "wanted": false,
          "recommended": false,
          "known": true,
          "addedHere": false,
          "contactId": "fx-王 磊",
          "quote": "シード〜シリーズA の中日案件",
          "why": "",
          "tables": [
            {
              "round": 1,
              "table": "C"
            },
            {
              "round": 2,
              "table": "A"
            }
          ],
          "checkedIn": true
        },
        {
          "id": "陳 思遠",
          "a": "陳",
          "name": "陳 思遠",
          "org": "越境 EC",
          "sub": "越境 EC · 創業者",
          "wanted": true,
          "recommended": true,
          "known": true,
          "addedHere": true,
          "contactId": "fx-陳 思遠",
          "quote": "日本の物流パートナーを探しています",
          "why": "日本の物流パートナーを探しています。あなたの「製造業の PoC 支援」と重なります",
          "tables": [
            {
              "round": 1,
              "table": "D"
            },
            {
              "round": 2,
              "table": "G"
            }
          ],
          "checkedIn": true,
          "mobileWhy": "物流パートナー探し · 製造業の PoC 支援と重なる"
        }
      ]
    }
  },
  "empty": {
    "eventId": "fx-event",
    "title": "日中創業交流会 Vol.5 · 東京",
    "short": "日中創業交流会 Vol.5",
    "date": "12/6（土）",
    "range": "18:30–21:30",
    "venue": "勝どきビュータワー 2F ラウンジ",
    "cover": "https://images.pexels.com/photos/31558042/pexels-photo-31558042.jpeg?auto=compress&cs=tinysrgb&w=200",
    "total": 48,
    "checkedIn": false,
    "people": [
      {
        "id": "陳 思遠",
        "a": "陳",
        "name": "陳 思遠",
        "org": "越境 EC",
        "sub": "越境 EC · 創業者",
        "wanted": true,
        "recommended": true,
        "known": true,
        "addedHere": true,
        "contactId": "fx-陳 思遠",
        "quote": "日本の物流パートナーを探しています",
        "why": "日本の物流パートナーを探しています。あなたの「製造業の PoC 支援」と重なります",
        "tables": [
          {
            "round": 1,
            "table": "D"
          },
          {
            "round": 2,
            "table": "G"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "伊藤 直子",
        "a": "伊",
        "name": "伊藤 直子",
        "org": "東都ベンチャーズ",
        "sub": "東都ベンチャーズ · パートナー",
        "wanted": true,
        "recommended": true,
        "known": true,
        "addedHere": false,
        "contactId": "fx-伊藤 直子",
        "quote": "SaaS・製造業 DX に投資",
        "why": "SaaS・製造業 DX に投資。あなたの目標「VC・投資家」に当てはまります",
        "tables": [
          {
            "round": 1,
            "table": "F"
          },
          {
            "round": 2,
            "table": "G"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "張 雨涵",
        "a": "張",
        "name": "張 雨涵",
        "org": "ハルモニア",
        "sub": "ハルモニア · CEO",
        "wanted": true,
        "recommended": false,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "シリーズA 調達済み。採用の話がしたい",
        "why": "",
        "tables": [
          {
            "round": 1,
            "table": "C"
          },
          {
            "round": 2,
            "table": "E"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "劉 洋",
        "a": "劉",
        "name": "劉 洋",
        "org": "深圳ハードウェア",
        "sub": "深圳ハードウェア · 日本代表",
        "wanted": true,
        "recommended": true,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "日本法人を立ち上げたばかり",
        "why": "日本法人を立ち上げたばかり。法人設立の経験が役に立ちます",
        "tables": [
          {
            "round": 1,
            "table": "E"
          },
          {
            "round": 2,
            "table": "H"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "小林 誠",
        "a": "小",
        "name": "小林 誠",
        "org": "クロスリンク",
        "sub": "クロスリンク · COO",
        "wanted": true,
        "recommended": false,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "中国向け SaaS の販売",
        "why": "",
        "tables": [
          {
            "round": 1,
            "table": "A"
          },
          {
            "round": 2,
            "table": "B"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "周 婷",
        "a": "周",
        "name": "周 婷",
        "org": "杭州デザイン",
        "sub": "杭州デザイン · 代表",
        "wanted": true,
        "recommended": false,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "ブランドの日本展開",
        "why": "",
        "tables": [],
        "checkedIn": true
      },
      {
        "id": "林 美和",
        "a": "林",
        "name": "林 美和",
        "org": "不動産ファンド",
        "sub": "不動産ファンド · VP",
        "wanted": false,
        "recommended": true,
        "known": true,
        "addedHere": true,
        "contactId": "fx-林 美和",
        "quote": "クロスボーダー案件に投資しています",
        "why": "クロスボーダー案件に投資。シード〜シリーズA を見ています",
        "tables": [
          {
            "round": 1,
            "table": "C"
          },
          {
            "round": 2,
            "table": "G"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "王 磊",
        "a": "王",
        "name": "王 磊",
        "org": "華信キャピタル",
        "sub": "華信キャピタル · テーブル C",
        "wanted": false,
        "recommended": false,
        "known": true,
        "addedHere": false,
        "contactId": "fx-王 磊",
        "quote": "シード〜シリーズA の中日案件",
        "why": "",
        "tables": [
          {
            "round": 1,
            "table": "C"
          },
          {
            "round": 2,
            "table": "A"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "佐藤 健",
        "a": "佐",
        "name": "佐藤 健",
        "org": "ブルーム証券",
        "sub": "ブルーム証券 · テーブル B",
        "wanted": false,
        "recommended": true,
        "known": true,
        "addedHere": false,
        "contactId": "fx-佐藤 健",
        "quote": "IPO 準備の相談に乗れます",
        "why": "10/14 にメール。IPO 準備の相談に乗れます",
        "tables": [
          {
            "round": 1,
            "table": "B"
          },
          {
            "round": 2,
            "table": "B"
          }
        ],
        "checkedIn": true
      }
    ],
    "recs": [],
    "rounds": [],
    "others": [],
    "wanted": [
      {
        "id": "張 雨涵",
        "a": "張",
        "name": "張 雨涵",
        "org": "ハルモニア",
        "sub": "ハルモニア · CEO",
        "wanted": true,
        "recommended": false,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "",
        "why": "",
        "tables": [
          {
            "round": 1,
            "table": "C"
          },
          {
            "round": 2,
            "table": "E"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "劉 洋",
        "a": "劉",
        "name": "劉 洋",
        "org": "深圳ハードウェア",
        "sub": "深圳ハードウェア · 日本代表",
        "wanted": true,
        "recommended": true,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "",
        "why": "日本法人を立ち上げたばかり。法人設立の経験が役に立ちます",
        "tables": [
          {
            "round": 1,
            "table": "E"
          },
          {
            "round": 2,
            "table": "H"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "周 婷",
        "a": "周",
        "name": "周 婷",
        "org": "杭州デザイン",
        "sub": "杭州デザイン · 代表",
        "wanted": true,
        "recommended": false,
        "known": false,
        "addedHere": false,
        "contactId": null,
        "quote": "",
        "why": "",
        "tables": [],
        "checkedIn": true
      }
    ],
    "acquaintances": [
      {
        "id": "王 磊",
        "a": "王",
        "name": "王 磊",
        "org": "華信キャピタル",
        "sub": "華信キャピタル · テーブル C",
        "wanted": false,
        "recommended": false,
        "known": true,
        "addedHere": false,
        "contactId": "fx-王 磊",
        "quote": "シード〜シリーズA の中日案件",
        "why": "",
        "tables": [
          {
            "round": 1,
            "table": "C"
          },
          {
            "round": 2,
            "table": "A"
          }
        ],
        "checkedIn": true
      },
      {
        "id": "佐藤 健",
        "a": "佐",
        "name": "佐藤 健",
        "org": "ブルーム証券",
        "sub": "ブルーム証券 · テーブル B",
        "wanted": false,
        "recommended": true,
        "known": true,
        "addedHere": false,
        "contactId": "fx-佐藤 健",
        "quote": "IPO 準備の相談に乗れます",
        "why": "10/14 にメール。IPO 準備の相談に乗れます",
        "tables": [
          {
            "round": 1,
            "table": "B"
          },
          {
            "round": 2,
            "table": "B"
          }
        ],
        "checkedIn": true
      }
    ],
    "flow": [
      {
        "at": "18:30",
        "label": "受付",
        "flex": 30,
        "round": null,
        "table": null
      },
      {
        "at": "19:00",
        "label": "開会",
        "flex": 15,
        "round": null,
        "table": null
      },
      {
        "at": "19:15",
        "label": "登壇",
        "flex": 30,
        "round": null,
        "table": null
      },
      {
        "at": "19:45",
        "label": "Round 1",
        "flex": 40,
        "round": 1,
        "table": null
      },
      {
        "at": "20:25",
        "label": "Round 2",
        "flex": 35,
        "round": 2,
        "table": null
      },
      {
        "at": "21:00",
        "label": "フリー交流",
        "flex": 30,
        "round": null,
        "table": null
      }
    ],
    "counts": {
      "met": 0,
      "known": 2,
      "wanted": 0,
      "wantedTotal": 3
    },
    "fixture": {
      "details": {
        "陳 思遠": {
          "answers": [
            {
              "label": "参加目的",
              "value": "物流パートナー探し",
              "icon": "flag"
            },
            {
              "label": "会いたい人",
              "value": "物流・倉庫の事業会社",
              "icon": "users"
            },
            {
              "label": "提供できること",
              "value": "中国 EC の販路",
              "icon": "hand"
            },
            {
              "label": "話したいテーマ",
              "value": "越境 EC · 日本進出",
              "icon": "msg"
            }
          ],
          "contacts": [
            {
              "label": "メール",
              "value": "chen.siyuan@example.com",
              "icon": "mail"
            },
            {
              "label": "WeChat",
              "value": "chen_siyuan",
              "icon": "wechat"
            }
          ]
        },
        "張 雨涵": {
          "answers": [
            {
              "label": "参加目的",
              "value": "エンジニア採用の進め方を聞きたい",
              "icon": "flag"
            },
            {
              "label": "会いたい人",
              "value": "採用に強い起業家・人材会社",
              "icon": "users"
            },
            {
              "label": "提供できること",
              "value": "シリーズA 調達の経験",
              "icon": "hand"
            },
            {
              "label": "話したいテーマ",
              "value": "採用 · 資金調達",
              "icon": "msg"
            }
          ],
          "contacts": [
            {
              "label": "メール",
              "value": "zhang.yuhan@harmonia.example",
              "icon": "mail"
            }
          ]
        }
      },
      "mobileSkeletons": 2,
      "totalPages": 5,
      "avatars": []
    }
  }
} as unknown as Record<string,RecordVM>;
export function recordFixture(empty=false):RecordVM{return fixtures[empty?'empty':'full']!;}

export function recordFixturePersonId(board:number):string|null{return board===44?'陳 思遠':board===45?'張 雨涵':null;}

export const recordMemoFixture = "倉庫選びのチェックリストを送る · 来週 30 分話す";

export function recordMemoFixtureDetail(): RecordDetail {
  const detail = recordFixture().fixture!.details["陳 思遠"]!;
  return { answers: detail.answers.slice(0, 2), contacts: detail.contacts.slice(0, 1) };
}
/** #58 多选模式里预先勾上的人（会場の記録 参加者 页签）。 */
export const recordSelectFixture = ['張 雨涵', '劉 洋', '小林 誠'];
