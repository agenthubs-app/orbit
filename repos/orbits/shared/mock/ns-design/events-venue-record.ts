// V1: finalized venue-record sample data; only mounted by the existing non-production venue fixture.
import type { RecordVM, RecordPerson, RecordDetail } from "../../../app/(app)/app/orbit-ns/events/venue/record-vm";
import { RX } from "../../../app/(app)/app/orbit-ns/events/venue/record-copy";
const SAMPLE = {
 "REC_TL": [
  [
   "18:30",
   "受付",
   30
  ],
  [
   "19:00",
   "開会",
   15
  ],
  [
   "19:15",
   "登壇",
   30
  ],
  [
   "19:45",
   "Round 1 · テーブル C",
   40,
   1
  ],
  [
   "20:25",
   "Round 2 · テーブル G",
   35,
   1
  ],
  [
   "21:00",
   "フリー交流",
   30
  ]
 ],
 "R1M": [
  [
   "張",
   "張 雨涵",
   "ハルモニア · CEO",
   [
    [
     "goal",
     "会いたい人"
    ]
   ],
   "シリーズA 調達済み。エンジニア採用の進め方を聞きたい",
   "add"
  ],
  [
   "林",
   "林 美和",
   "不動産ファンド · VP",
   [
    [
     "plain",
     "おすすめ"
    ]
   ],
   "クロスボーダー案件に投資しています",
   "<span class=\"ev5-acts\">added<span class=\"btn3 xs\">連絡する</span></span>"
  ],
  [
   "王",
   "王 磊",
   "華信キャピタル · アソシエイト",
   [],
   "シード〜シリーズA の中日案件",
   "<span class=\"ev5-acts\">in<span class=\"btn3 xs\">連絡する</span></span>"
  ],
  [
   "高",
   "高橋 誠",
   "M&A アドバイザー",
   [],
   "事業承継・M&A の相談に乗れます",
   "add"
  ]
 ],
 "R2M": [
  [
   "陳",
   "陳 思遠",
   "越境 EC · 創業者",
   [
    [
     "goal",
     "会いたい人"
    ],
    [
     "plain",
     "おすすめ"
    ]
   ],
   "日本の物流パートナーを探しています",
   "<span class=\"ev5-acts\">added<span class=\"btn3 xs\">連絡する</span></span>"
  ],
  [
   "伊",
   "伊藤 直子",
   "東都ベンチャーズ · パートナー",
   [
    [
     "goal",
     "会いたい人"
    ],
    [
     "plain",
     "おすすめ"
    ]
   ],
   "SaaS・製造業 DX に投資しています",
   "<span class=\"ev5-acts\">in<span class=\"btn3 xs\">連絡する</span></span>"
  ],
  [
   "林",
   "林 美和",
   "不動産ファンド · VP · Round 1 から同じ席",
   [
    [
     "plain",
     "おすすめ"
    ]
   ],
   "",
   "<span class=\"ev5-acts\">added<span class=\"btn3 xs\">連絡する</span></span>"
  ]
 ],
 "RRECS": [
  [
   "陳",
   "陳 思遠",
   "越境 EC · 創業者",
   "goal",
   "会いたい人",
   "日本の物流パートナーを探しています。あなたの「製造業の PoC 支援」と重なります",
   "Round 2 · テーブル G で同席",
   "added"
  ],
  [
   "伊",
   "伊藤 直子",
   "東都ベンチャーズ · パートナー",
   "goal",
   "会いたい人",
   "SaaS・製造業 DX に投資。あなたの目標「VC・投資家」に当てはまります",
   "Round 2 · テーブル G で同席",
   "in"
  ],
  [
   "林",
   "林 美和",
   "不動産ファンド · VP",
   "",
   "",
   "クロスボーダー案件に投資。シード〜シリーズA を見ています",
   "Round 1・2 で同席",
   "added"
  ],
  [
   "劉",
   "劉 洋",
   "深圳ハードウェア · 日本代表",
   "goal",
   "会いたい人",
   "日本法人を立ち上げたばかり。法人設立の経験が役に立ちます",
   "テーブル E",
   "add"
  ],
  [
   "清",
   "清水 玲奈",
   "日新商事 · 新規事業",
   "",
   "",
   "中国市場との協業先を探しています",
   "テーブル D",
   "add"
  ],
  [
   "佐",
   "佐藤 健",
   "ブルーム証券 · 法人営業",
   "",
   "",
   "10/14 にメール。IPO 準備の相談に乗れます",
   "テーブル B",
   "in"
  ]
 ],
 "RALL": [
  [
   "陳",
   "陳 思遠",
   "越境 EC · 創業者",
   [
    [
     "goal",
     "会いたい人"
    ]
   ],
   "日本の物流パートナーを探しています",
   "テーブル D · G",
   "Round 1 · 2",
   "added"
  ],
  [
   "伊",
   "伊藤 直子",
   "東都ベンチャーズ · パートナー",
   [
    [
     "goal",
     "会いたい人"
    ]
   ],
   "SaaS・製造業 DX に投資",
   "テーブル F · G",
   "Round 1 · 2",
   "in"
  ],
  [
   "張",
   "張 雨涵",
   "ハルモニア · CEO",
   [
    [
     "goal",
     "会いたい人"
    ]
   ],
   "シリーズA 調達済み。採用の話がしたい",
   "テーブル C · E",
   "Round 1 · 2",
   "add"
  ],
  [
   "劉",
   "劉 洋",
   "深圳ハードウェア · 日本代表",
   [
    [
     "goal",
     "会いたい人"
    ]
   ],
   "日本法人を立ち上げたばかり",
   "テーブル E · H",
   "Round 1 · 2",
   "add"
  ],
  [
   "小",
   "小林 誠",
   "クロスリンク · COO",
   [
    [
     "goal",
     "会いたい人"
    ]
   ],
   "中国向け SaaS の販売",
   "テーブル A · B",
   "Round 1 · 2",
   "add"
  ],
  [
   "周",
   "周 婷",
   "杭州デザイン · 代表",
   [
    [
     "goal",
     "会いたい人"
    ]
   ],
   "ブランドの日本展開",
   "席なし",
   "Round 1 · 2",
   "add"
  ],
  [
   "林",
   "林 美和",
   "不動産ファンド · VP",
   [],
   "クロスボーダー案件に投資しています",
   "テーブル C · G",
   "Round 1 · 2",
   "added"
  ],
  [
   "王",
   "王 磊",
   "華信キャピタル · アソシエイト",
   [],
   "シード〜シリーズA の中日案件",
   "テーブル C · A",
   "Round 1 · 2",
   "in"
  ],
  [
   "佐",
   "佐藤 健",
   "ブルーム証券 · 法人営業",
   [],
   "IPO 準備の相談に乗れます",
   "テーブル B",
   "Round 1・2 同じ",
   "in"
  ],
  [
   "高",
   "高橋 誠",
   "M&A アドバイザー",
   [],
   "事業承継・M&A の相談",
   "テーブル C · F",
   "Round 1 · 2",
   "add"
  ]
 ],
 "OTHER1": [
  [
   "A",
   "テーマ「越境 EC」",
   7,
   [
    "小",
    "周",
    "山"
   ],
   "<b>小林 誠</b> 会いたい人 · 周 婷・山本 彩 ほか"
  ],
  [
   "B",
   "テーマ「IPO 準備」",
   6,
   [
    "佐",
    "岡",
    "吉"
   ],
   "<b>佐藤 健</b> 知り合い · 岡田 遥 ほか"
  ],
  [
   "D",
   "テーマ「協業・提携」",
   7,
   [
    "清",
    "藤",
    "黄"
   ],
   "清水 玲奈・藤井 翔・黄 敏 ほか"
  ],
  [
   "E",
   "テーマ「ハードウェア」",
   6,
   [
    "劉",
    "李",
    "森"
   ],
   "<b>劉 洋</b> 会いたい人 · 李 娜 ほか"
  ],
  [
   "F",
   "テーマ「採用」",
   7,
   [
    "松",
    "鄭",
    "石"
   ],
   "松本 葵・鄭 浩・石川 陸 ほか"
  ],
  [
   "H",
   "テーマ「事業承継」",
   6,
   [
    "近",
    "孫",
    "橋"
   ],
   "近藤 恵・孫 偉・橋本 涼 ほか"
  ]
 ]
} as const;
export function nsVenueRecordFixture(empty = false): RecordVM {
 const people: RecordPerson[] = SAMPLE.RALL.map(([a,name,sub,tags,quote,table,,act]) => ({id:name,a,name,org:sub.split(" · ")[0]!,sub,wanted:tags.length>0,recommended:SAMPLE.RRECS.some(r=>r[1]===name),known:act!=="add",addedHere:act==="added",contactId:act!=="add"?`fx-${name}`:null,quote,why:SAMPLE.RRECS.find(r=>r[1]===name)?.[5]??"",tables:table==="席なし"?[]:table.replace("テーブル ","").split(" · ").map((table,i)=>({round:i+1,table})),checkedIn:true}));
 for (const [a,name,sub,,tags,why,table,act] of SAMPLE.RRECS) if(!people.some(p=>p.name===name)) people.push({id:name,a,name,org:sub.split(" · ")[0]!,sub,wanted:tags==="会いたい人",recommended:true,known:act!=="add",addedHere:act==="added",contactId:act!=="add"?`fx-${name}`:null,quote:why,why,tables:[{round:1,table:table.replace("テーブル ","")}],checkedIn:true});
 const of=(name:string)=>people.find(p=>p.name===name)!;
 const group=(rows:readonly (readonly unknown[])[])=>rows.map(row=>({...of(String(row[1])),sub:String(row[2]),quote:String(row[4])}));
 const same=people.find(p=>p.name==="佐藤 健"); if(same)same.tables=[{round:1,table:"B"},{round:2,table:"B"}];
 const rounds=[{round:1,table:"C",seat:"1",range:"19:45–20:25",theme:"資金調達",why:"資金調達を考えている起業家と、シード〜シリーズA の投資家を同じ席にしました",people:group(SAMPLE.R1M)}, {round:2,table:"G",seat:"3",range:"20:25–21:00",theme:"日本進出",why:"",people:group(SAMPLE.R2M)}];
 const mquotes=[["採用の話がしたい","クロスボーダー案件に投資","シード〜シリーズA の中日案件","事業承継・M&A の相談"],["日本の物流パートナーを探す","SaaS・製造業 DX に投資","Round 1 から同じ席"]];
 rounds.forEach((r,i)=>{r.people.forEach((p,j)=>p.mobileQuote=mquotes[i]![j]);});
 const whyM=["物流パートナー探し · 製造業の PoC 支援と重なる","SaaS・製造業 DX に投資","シード〜シリーズA を見ている投資家","日本法人の立ち上げ · 法人設立の経験が役立つ","中国市場との協業先を探している","IPO 準備の相談に乗れる"];
 const recs=SAMPLE.RRECS.map((r,i)=>({...of(r[1]),why:r[5],mobileWhy:whyM[i]}));
 const others=[{round:1,tables:SAMPLE.OTHER1.map(([table,theme,count,avs,preview])=>({table,theme:theme.replace(/^テーマ「|」$/g,""),count,members:avs.map(a=>people.find(p=>p.a===a)??({id:a,a,name:a,org:"",sub:"",wanted:false,recommended:false,known:false,addedHere:false,contactId:null,quote:"",why:"",tables:[]})),preview:preview.replace(/<[^>]+>/g,""),mobilePreview:({A:"小林 誠（会いたい人）· 周 婷 ほか",B:"佐藤 健（知り合い）· 岡田 遥 ほか",D:"清水 玲奈・藤井 翔 ほか",E:"劉 洋（会いたい人）· 李 娜 ほか",F:"松本 葵・鄭 浩 ほか",H:"近藤 恵・孫 偉 ほか"})[table]}))},{round:2,tables:[]}];
 const answers=(vals:string[])=>[RX.purpose,RX.wanted,RX.offer,RX.topics].map((label,i)=>({label,value:vals[i]!,icon:["flag","users","hand","msg"][i]!}));
 const details:Record<string,RecordDetail>={
 "陳 思遠":{answers:answers(["物流パートナー探し","物流・倉庫の事業会社","中国 EC の販路","越境 EC · 日本進出"]),contacts:[{label:RX.email,value:"chen.siyuan@example.com",icon:"mail"},{label:RX.wechat,value:"chen_siyuan",icon:"wechat"}]},
 "張 雨涵":{answers:answers(["エンジニア採用の進め方を聞きたい","採用に強い起業家・人材会社","シリーズA 調達の経験","採用 · 資金調達"]),contacts:[{label:RX.email,value:"zhang.yuhan@harmonia.example",icon:"mail"}]}
 };
 const wanted=(empty?["張 雨涵","劉 洋","周 婷"]:["陳 思遠","伊藤 直子","張 雨涵","劉 洋","小林 誠","周 婷"]).map(of);
 return {eventId:"fx-event",title:"日中創業交流会 Vol.5 · 東京",short:"日中創業交流会 Vol.5",date:"12/6（土）",range:"18:30–21:30",venue:"勝どきビュータワー 2F ラウンジ",cover:"https://images.pexels.com/photos/31558042/pexels-photo-31558042.jpeg?auto=compress&cs=tinysrgb&w=800",total:48,checkedIn:!empty,people,recs:empty?[]:recs,rounds:empty?[]:rounds,others:empty?[]:others,wanted,acquaintances:(empty?["王 磊","佐藤 健"]:["佐藤 健"]).map(of),
 flow:SAMPLE.REC_TL.map(([at,label,flex,...rest],i)=>({at,label:rest.length?`Round ${i-2}`:label,flex,round:rest.length?i-2:null,table:empty?null:i===3?"C":i===4?"G":null})),
 counts:{met:empty?0:6,known:empty?2:5,wanted:empty?0:2,wantedTotal:empty?3:6},fixture:{details,mobileSkeletons:2,totalPages:5}};
}
