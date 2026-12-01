// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
/** Fictional judge-demo fixtures. COMMON.md is the scope authority. */
export const DEMO_DB_NAME = "orbit_demo_judge_20261202";
export const DEMO_PASSWORD_ENV = "ORBIT_DEMO_JUDGE_PASSWORD";
export function assertDemoDatabase(value: string): void {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("DEMO_DATABASE_URL_INVALID"); }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !["localhost", "127.0.0.1"].includes(url.hostname) || decodeURIComponent(url.pathname) !== `/${DEMO_DB_NAME}` || (url.port && url.port !== "5432") || [...url.searchParams.keys()].some(key => /host|service/i.test(key))) throw new Error("DEMO_DATABASE_TARGET_REFUSED");
}
export function demoEmail(key: string): string {
  if (!/^U\d{3}$/.test(key)) throw new Error("DEMO_PERSON_KEY_INVALID");
  return `${key.toLowerCase()}@orbit-demo.invalid`;
}
export type DemoPerson = { key: string; nameZh: string; nameJa: string; org: string; title: string; city: string; langs: string[]; bio: string; offer: string; need: string; tags: string[]; hasAccount: boolean; attendsE004: boolean };
export const DEMO_PEOPLE: DemoPerson[] = [
  {
    "key": "U001",
    "nameZh": "林浩然",
    "nameJa": "林 浩然",
    "org": "NexaFlow AI",
    "title": "联合创始人",
    "city": "东京",
    "langs": [
      "zh",
      "ja",
      "en"
    ],
    "bio": "NexaFlow AI 联合创始人、日本市场负责人，拥有成熟 AI Agent 文档处理与业务自动化产品，以及可定制部署、培训和系统集成的技术交付团队。产品已在中国市场商业化，正在进入日本市场，首要寻找本地销售代理和 SI，次要探索企业 PoC 与融资机会。希望以渠道代理、联合销售和技术合作拓展制造业 DX，当前仍缺本地销售资源并需了解采购流程。",
    "offer": "文档自动化",
    "need": "日本销售代理、SI、PoC",
    "tags": [
      "文档自动化",
      "日本销售代理、SI、PoC"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U002",
    "nameZh": "田中健一",
    "nameJa": "田中 健一",
    "org": "Mirai Digital Partners",
    "title": "事业开发部长",
    "city": "东京",
    "langs": [
      "ja",
      "en"
    ],
    "bio": "Mirai Digital Partners 事业开发部长，面向日本制造业和中小企业，服务约 30 家制造业客户，提供本地销售、导入咨询与系统集成。正在寻找成熟企业级 AI 文档处理及业务自动化产品，探索代理销售与联合方案。关心日语资料、渠道价格、客户案例、数据安全、私有化部署和日语技术支持。",
    "offer": "制造业客户与SI",
    "need": "企业AI文档工具",
    "tags": [
      "制造业客户与SI",
      "企业AI文档工具"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U003",
    "nameZh": "佐藤美咲",
    "nameJa": "佐藤 美咲",
    "org": "Seiwa Manufacturing",
    "title": "DX负责人",
    "city": "横滨",
    "langs": [
      "ja",
      "en"
    ],
    "bio": "Seiwa Manufacturing 的 DX 推进负责人，希望降低检查报告、发票和采购文档的处理成本。可以推动内部 PoC 审查，提供试点场景、匿名样本与评估反馈，重点评估日语识别、权限控制、隔离部署可行性与成本。目前在评估供应商、预算及数据安全要求。",
    "offer": "业务场景、试点评估",
    "need": "文档处理PoC",
    "tags": [
      "业务场景、试点评估",
      "文档处理PoC"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U004",
    "nameZh": "周明远",
    "nameJa": "周 明遠",
    "org": "BridgeEast Capital",
    "title": "投资合伙人",
    "city": "东京",
    "langs": [
      "zh",
      "ja",
      "en"
    ],
    "bio": "BridgeEast Capital 投资合伙人，在东京和上海开展跨境科技产业投资，提供市场资源与战略合作建议。关注已有商业化能力、能在日本市场验证的 AI 企业，重点了解销售路径、客户验证和可持续商业模式。期待先了解团队和业务进展。",
    "offer": "战略投资、产业资源",
    "need": "商业化AI项目",
    "tags": [
      "战略投资、产业资源",
      "商业化AI项目"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U005",
    "nameZh": "山本直树",
    "nameJa": "山本 直樹",
    "org": "CrossBridge Consulting",
    "title": "代表",
    "city": "东京",
    "langs": [
      "ja",
      "en",
      "zh"
    ],
    "bio": "CrossBridge Consulting 代表，熟悉日本企业采购流程、代理政策与海外产品本地化，提供市场进入咨询与渠道筛选。希望与 AI 技术企业探索长期合作，先了解产品和市场进入的具体困难。",
    "offer": "采购渠道、本地化",
    "need": "AI合作伙伴",
    "tags": [
      "采购渠道、本地化",
      "AI合作伙伴"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U006",
    "nameZh": "陈雨桐",
    "nameJa": "陳 雨桐",
    "org": "VisionPilot AI",
    "title": "CEO",
    "city": "深圳",
    "langs": [
      "zh",
      "ja"
    ],
    "bio": "VisionPilot AI CEO，提供成熟工业视觉检测产品，覆盖缺陷识别与质量追溯，具备技术交付及集成团队。希望进入日本制造业市场，寻找本地代理和售后伙伴，愿意参与定向渠道对接。",
    "offer": "工业视觉",
    "need": "日本代理及售后",
    "tags": [
      "工业视觉",
      "日本代理及售后"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U007",
    "nameZh": "铃木大辅",
    "nameJa": "鈴木 大輔",
    "org": "Tokyo Tech Solutions",
    "title": "营业本部长",
    "city": "东京",
    "langs": [
      "ja",
      "en"
    ],
    "bio": "Tokyo Tech Solutions 营业本部长，拥有工厂与物流客户资源，提供本地导入及系统集成。希望引入成熟工业视觉和物流 AI 产品，重视日语支持、本地售后和可靠性验证。也愿意了解文档处理在工厂和物流场景中的应用。",
    "offer": "工厂物流客户",
    "need": "成熟工业AI",
    "tags": [
      "工厂物流客户",
      "成熟工业AI"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U008",
    "nameZh": "王子杰",
    "nameJa": "王 子傑",
    "org": "Asia Innovation Network",
    "title": "运营负责人",
    "city": "东京",
    "langs": [
      "zh",
      "ja",
      "en"
    ],
    "bio": "Asia Innovation Network 运营负责人，定期组织中日跨境商务交流。希望提高活动满意度与参与质量，希望了解参会者关注的话题，为下一场活动设计更有价值的交流环节。",
    "offer": "跨境活动组织",
    "need": "高价值活动主题",
    "tags": [
      "跨境活动组织",
      "高价值活动主题"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U009",
    "nameZh": "高桥裕介",
    "nameJa": "高橋 裕介",
    "org": "Kumo Manufacturing Advisory",
    "title": "IT顾问",
    "city": "名古屋",
    "langs": [
      "ja",
      "en"
    ],
    "bio": "Kumo Manufacturing Advisory 制造业 IT 顾问，了解工厂 DX 部门、文件数字化痛点与采购流程，正在为多家日本工厂评估文档自动化。愿意寻找可靠 AI 工具并协助引荐，目前在寻找适合合作的产品和团队。",
    "offer": "工厂DX咨询、引荐",
    "need": "可靠文档AI",
    "tags": [
      "工厂DX咨询、引荐",
      "可靠文档AI"
    ],
    "hasAccount": false,
    "attendsE004": false
  },
  {
    "key": "U010",
    "nameZh": "刘佳宁",
    "nameJa": "劉 佳寧",
    "org": "SakuraLink AI",
    "title": "商务负责人",
    "city": "东京",
    "langs": [
      "zh",
      "ja"
    ],
    "bio": "SakuraLink AI 商务负责人，提供企业知识库与问答产品，有日本本地销售经验和行业活动资源。希望扩大日本销售及合作伙伴网络，可以探索互补产品联合参展与渠道线索协作，但需先确认合作边界。",
    "offer": "知识库、联合参展",
    "need": "日本销售渠道",
    "tags": [
      "知识库、联合参展",
      "日本销售渠道"
    ],
    "hasAccount": false,
    "attendsE004": false
  },
  {
    "key": "U011",
    "nameZh": "赵启航",
    "nameJa": "赵启航",
    "org": "ForgeNote AI",
    "title": "产品总监",
    "city": "杭州",
    "langs": [
      "zh"
    ],
    "bio": "赵启航在杭州的ForgeNote AI担任产品总监，提供工业工单摘要。希望寻找日本制造业SI，先交流具体场景与合作边界。",
    "offer": "工业工单摘要",
    "need": "日本制造业SI",
    "tags": [
      "工业工单摘要",
      "日本制造业SI"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U012",
    "nameZh": "韩若溪",
    "nameJa": "韩若溪",
    "org": "DocSpring Automation",
    "title": "海外事业经理",
    "city": "上海",
    "langs": [
      "zh"
    ],
    "bio": "韩若溪在上海的DocSpring Automation担任海外事业经理，提供合同与票据识别。希望寻找日本代理，先交流具体场景与合作边界。",
    "offer": "合同与票据识别",
    "need": "日本代理",
    "tags": [
      "合同与票据识别",
      "日本代理"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U013",
    "nameZh": "陈亦辰",
    "nameJa": "陈亦辰",
    "org": "ProcessWeave AI",
    "title": "CEO",
    "city": "苏州",
    "langs": [
      "zh"
    ],
    "bio": "陈亦辰在苏州的ProcessWeave AI担任CEO，提供企业流程Agent。希望寻找日本渠道及集成，先交流具体场景与合作边界。",
    "offer": "企业流程Agent",
    "need": "日本渠道及集成",
    "tags": [
      "企业流程Agent",
      "日本渠道及集成"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U014",
    "nameZh": "吴思远",
    "nameJa": "吴思远",
    "org": "LinguaGrid AI",
    "title": "商务总监",
    "city": "北京",
    "langs": [
      "zh"
    ],
    "bio": "吴思远在北京的LinguaGrid AI担任商务总监，提供多语客服。希望寻找日本本地销售伙伴，先交流具体场景与合作边界。",
    "offer": "多语客服",
    "need": "日本本地销售伙伴",
    "tags": [
      "多语客服",
      "日本本地销售伙伴"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U015",
    "nameZh": "郑琳",
    "nameJa": "郑琳",
    "org": "SafetyLens AI",
    "title": "联合创始人",
    "city": "广州",
    "langs": [
      "zh"
    ],
    "bio": "郑琳在广州的SafetyLens AI担任联合创始人，提供工业安全视觉检测。希望寻找日本渠道及验证，先交流具体场景与合作边界。",
    "offer": "工业安全视觉检测",
    "need": "日本渠道及验证",
    "tags": [
      "工业安全视觉检测",
      "日本渠道及验证"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U016",
    "nameZh": "许知行",
    "nameJa": "许知行",
    "org": "StockPilot Intelligence",
    "title": "CEO",
    "city": "南京",
    "langs": [
      "zh"
    ],
    "bio": "许知行在南京的StockPilot Intelligence担任CEO，提供库存预测。希望寻找日本物流渠道，先交流具体场景与合作边界。",
    "offer": "库存预测",
    "need": "日本物流渠道",
    "tags": [
      "库存预测",
      "日本物流渠道"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U017",
    "nameZh": "松本悠太",
    "nameJa": "松本悠太",
    "org": "Hikari Analytics Lab",
    "title": "产品经理",
    "city": "东京",
    "langs": [
      "ja"
    ],
    "bio": "松本悠太在东京的Hikari Analytics Lab担任产品经理，提供数据分析工具。希望寻找研究合作，先交流具体场景与合作边界。",
    "offer": "数据分析工具",
    "need": "研究合作",
    "tags": [
      "数据分析工具",
      "研究合作"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U018",
    "nameZh": "李若楠",
    "nameJa": "李若楠",
    "org": "云阶数据工坊",
    "title": "CTO",
    "city": "上海",
    "langs": [
      "zh"
    ],
    "bio": "李若楠在上海的云阶数据工坊担任CTO，提供数据治理工具。希望寻找技术合作，先交流具体场景与合作边界。",
    "offer": "数据治理工具",
    "need": "技术合作",
    "tags": [
      "数据治理工具",
      "技术合作"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U019",
    "nameZh": "井上晴子",
    "nameJa": "井上晴子",
    "org": "Aozora Robotics Lab",
    "title": "研发主管",
    "city": "大阪",
    "langs": [
      "ja"
    ],
    "bio": "井上晴子在大阪的Aozora Robotics Lab担任研发主管，提供工业机器人研发。希望寻找控制组件厂商，先交流具体场景与合作边界。",
    "offer": "工业机器人研发",
    "need": "控制组件厂商",
    "tags": [
      "工业机器人研发",
      "控制组件厂商"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U020",
    "nameZh": "王沐晨",
    "nameJa": "王沐晨",
    "org": "PocketMuse AI",
    "title": "创始人",
    "city": "成都",
    "langs": [
      "zh"
    ],
    "bio": "王沐晨在成都的PocketMuse AI担任创始人，提供个人影像应用。希望寻找消费娱乐流量渠道，先交流具体场景与合作边界。",
    "offer": "个人影像应用",
    "need": "消费娱乐流量渠道",
    "tags": [
      "个人影像应用",
      "消费娱乐流量渠道"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U021",
    "nameZh": "伊藤圭介",
    "nameJa": "伊藤圭介",
    "org": "Kanto DX Link",
    "title": "事业部长",
    "city": "埼玉",
    "langs": [
      "ja"
    ],
    "bio": "伊藤圭介在埼玉的Kanto DX Link担任事业部长，提供制造业客户。希望寻找日语文档AI，先交流具体场景与合作边界。",
    "offer": "制造业客户",
    "need": "日语文档AI",
    "tags": [
      "制造业客户",
      "日语文档AI"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U022",
    "nameZh": "中村拓也",
    "nameJa": "中村拓也",
    "org": "Osaka Integrate Works",
    "title": "销售总监",
    "city": "大阪",
    "langs": [
      "ja"
    ],
    "bio": "中村拓也在大阪的Osaka Integrate Works担任销售总监，提供企业SI、现地部署。希望寻找成熟业务自动化AI，先交流具体场景与合作边界。",
    "offer": "企业SI、现地部署",
    "need": "成熟业务自动化AI",
    "tags": [
      "企业SI、现地部署",
      "成熟业务自动化AI"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U023",
    "nameZh": "小林彩香",
    "nameJa": "小林彩香",
    "org": "NishiBridge Solutions",
    "title": "事业开发",
    "city": "神户",
    "langs": [
      "ja"
    ],
    "bio": "小林彩香在神户的NishiBridge Solutions担任事业开发，提供中型企业客户。希望寻找工业视觉/流程AI，先交流具体场景与合作边界。",
    "offer": "中型企业客户",
    "need": "工业视觉/流程AI",
    "tags": [
      "中型企业客户",
      "工业视觉/流程AI"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U024",
    "nameZh": "加藤亮",
    "nameJa": "加藤亮",
    "org": "Koyo System Partners",
    "title": "营业经理",
    "city": "名古屋",
    "langs": [
      "ja"
    ],
    "bio": "加藤亮在名古屋的Koyo System Partners担任营业经理，提供工厂系统和MES集成。希望寻找质检AI，先交流具体场景与合作边界。",
    "offer": "工厂系统和MES集成",
    "need": "质检AI",
    "tags": [
      "工厂系统和MES集成",
      "质检AI"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U025",
    "nameZh": "渡边梨沙",
    "nameJa": "渡边梨沙",
    "org": "NorthStar DX Sales",
    "title": "合伙人",
    "city": "仙台",
    "langs": [
      "ja"
    ],
    "bio": "渡边梨沙在仙台的NorthStar DX Sales担任合伙人，提供制造业本地销售。希望寻找成熟企业AI及支持，先交流具体场景与合作边界。",
    "offer": "制造业本地销售",
    "need": "成熟企业AI及支持",
    "tags": [
      "制造业本地销售",
      "成熟企业AI及支持"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U026",
    "nameZh": "斋藤诚",
    "nameJa": "斋藤诚",
    "org": "SecureField Integrations",
    "title": "销售负责人",
    "city": "东京",
    "langs": [
      "ja"
    ],
    "bio": "斋藤诚在东京的SecureField Integrations担任销售负责人，提供网络与数据合规咨询。希望寻找安全审计服务，先交流具体场景与合作边界。",
    "offer": "网络与数据合规咨询",
    "need": "安全审计服务",
    "tags": [
      "网络与数据合规咨询",
      "安全审计服务"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U027",
    "nameZh": "山口直人",
    "nameJa": "山口直人",
    "org": "MediAxis SI",
    "title": "业务部长",
    "city": "横滨",
    "langs": [
      "ja"
    ],
    "bio": "山口直人在横滨的MediAxis SI担任业务部长，提供医疗信息系统。希望寻找医疗专用合规方案，先交流具体场景与合作边界。",
    "offer": "医疗信息系统",
    "need": "医疗专用合规方案",
    "tags": [
      "医疗信息系统",
      "医疗专用合规方案"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U028",
    "nameZh": "远藤健",
    "nameJa": "远藤健",
    "org": "TableRoute Partners",
    "title": "代表",
    "city": "东京",
    "langs": [
      "ja"
    ],
    "bio": "远藤健在东京的TableRoute Partners担任代表，提供餐厅网络。希望寻找餐饮POS硬件，先交流具体场景与合作边界。",
    "offer": "餐厅网络",
    "need": "餐饮POS硬件",
    "tags": [
      "餐厅网络",
      "餐饮POS硬件"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U029",
    "nameZh": "木村真理",
    "nameJa": "木村真理",
    "org": "Mizuho Alloy Works",
    "title": "总务DX经理",
    "city": "名古屋",
    "langs": [
      "ja"
    ],
    "bio": "木村真理在名古屋的Mizuho Alloy Works担任总务DX经理，提供制造文档场景。希望寻找日语报告自动化PoC，先交流具体场景与合作边界。",
    "offer": "制造文档场景",
    "need": "日语报告自动化PoC",
    "tags": [
      "制造文档场景",
      "日语报告自动化PoC"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U030",
    "nameZh": "大野雄介",
    "nameJa": "大野雄介",
    "org": "Shinsei Components Studio",
    "title": "生产企划",
    "city": "横滨",
    "langs": [
      "ja"
    ],
    "bio": "大野雄介在横滨的Shinsei Components Studio担任生产企划，提供质量流程、匿名样本。希望寻找质检文档系统，先交流具体场景与合作边界。",
    "offer": "质量流程、匿名样本",
    "need": "质检文档系统",
    "tags": [
      "质量流程、匿名样本",
      "质检文档系统"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U031",
    "nameZh": "藤田惠",
    "nameJa": "藤田惠",
    "org": "Nami Precision Devices",
    "title": "企划部",
    "city": "川崎",
    "langs": [
      "ja"
    ],
    "bio": "藤田惠在川崎的Nami Precision Devices担任企划部，提供采购与品质场景。希望寻找文档分类，先交流具体场景与合作边界。",
    "offer": "采购与品质场景",
    "need": "文档分类",
    "tags": [
      "采购与品质场景",
      "文档分类"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U032",
    "nameZh": "森田航平",
    "nameJa": "森田航平",
    "org": "Kiri Industrial Systems",
    "title": "厂务经理",
    "city": "大阪",
    "langs": [
      "ja"
    ],
    "bio": "森田航平在大阪的Kiri Industrial Systems担任厂务经理，提供维修工单。希望寻找工单数字化，先交流具体场景与合作边界。",
    "offer": "维修工单",
    "need": "工单数字化",
    "tags": [
      "维修工单",
      "工单数字化"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U033",
    "nameZh": "石川明子",
    "nameJa": "石川明子",
    "org": "Maple Gear Works",
    "title": "DX主管",
    "city": "丰田",
    "langs": [
      "ja"
    ],
    "bio": "石川明子在丰田的Maple Gear Works担任DX主管，提供工厂管理场景。希望寻找视觉检测与记录，先交流具体场景与合作边界。",
    "offer": "工厂管理场景",
    "need": "视觉检测与记录",
    "tags": [
      "工厂管理场景",
      "视觉检测与记录"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U034",
    "nameZh": "桥本悠",
    "nameJa": "桥本悠",
    "org": "Sora Logistics Network",
    "title": "物流主管",
    "city": "东京",
    "langs": [
      "ja"
    ],
    "bio": "桥本悠在东京的Sora Logistics Network担任物流主管，提供仓储客户、运营反馈。希望寻找库存预测，先交流具体场景与合作边界。",
    "offer": "仓储客户、运营反馈",
    "need": "库存预测",
    "tags": [
      "仓储客户、运营反馈",
      "库存预测"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U035",
    "nameZh": "林直子",
    "nameJa": "林直子",
    "org": "Tsubasa Materials Lab",
    "title": "采购负责人",
    "city": "千叶",
    "langs": [
      "ja"
    ],
    "bio": "林直子在千叶的Tsubasa Materials Lab担任采购负责人，提供采购需求。希望寻找合同自动整理，先交流具体场景与合作边界。",
    "offer": "采购需求",
    "need": "合同自动整理",
    "tags": [
      "采购需求",
      "合同自动整理"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U036",
    "nameZh": "阿部雅也",
    "nameJa": "阿部雅也",
    "org": "FieldRail Parts",
    "title": "IT经理",
    "city": "东京",
    "langs": [
      "ja"
    ],
    "bio": "阿部雅也在东京的FieldRail Parts担任IT经理，提供工单试点。希望寻找权限管理、文件检索，先交流具体场景与合作边界。",
    "offer": "工单试点",
    "need": "权限管理、文件检索",
    "tags": [
      "工单试点",
      "权限管理、文件检索"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U037",
    "nameZh": "近藤遥",
    "nameJa": "近藤遥",
    "org": "Harbor Pack Industries",
    "title": "业务企划",
    "city": "横滨",
    "langs": [
      "ja"
    ],
    "bio": "近藤遥在横滨的Harbor Pack Industries担任业务企划，提供生产管理场景。希望寻找业务自动化，先交流具体场景与合作边界。",
    "offer": "生产管理场景",
    "need": "业务自动化",
    "tags": [
      "生产管理场景",
      "业务自动化"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U038",
    "nameZh": "何晓峰",
    "nameJa": "何晓峰",
    "org": "EastGate Ventures Lab",
    "title": "投资经理",
    "city": "东京",
    "langs": [
      "zh"
    ],
    "bio": "何晓峰在东京的EastGate Ventures Lab担任投资经理，提供创业辅导。希望寻找B2B AI项目，先交流具体场景与合作边界。",
    "offer": "创业辅导",
    "need": "B2B AI项目",
    "tags": [
      "创业辅导",
      "B2B AI项目"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U039",
    "nameZh": "吉田智子",
    "nameJa": "吉田智子",
    "org": "J-Frontier Capital Studio",
    "title": "投资总监",
    "city": "东京",
    "langs": [
      "ja"
    ],
    "bio": "吉田智子在东京的J-Frontier Capital Studio担任投资总监，提供产业投资资源。希望寻找日本市场明确的科技企业，先交流具体场景与合作边界。",
    "offer": "产业投资资源",
    "need": "日本市场明确的科技企业",
    "tags": [
      "产业投资资源",
      "日本市场明确的科技企业"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U040",
    "nameZh": "田村修",
    "nameJa": "田村修",
    "org": "MedBloom Ventures",
    "title": "投资经理",
    "city": "大阪",
    "langs": [
      "ja"
    ],
    "bio": "田村修在大阪的MedBloom Ventures担任投资经理，提供医疗产业投资。希望寻找医疗器械，先交流具体场景与合作边界。",
    "offer": "医疗产业投资",
    "need": "医疗器械",
    "tags": [
      "医疗产业投资",
      "医疗器械"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U041",
    "nameZh": "徐梦洁",
    "nameJa": "徐梦洁",
    "org": "Horizon Seed Bridge",
    "title": "投资合伙人",
    "city": "上海",
    "langs": [
      "zh"
    ],
    "bio": "徐梦洁在上海的Horizon Seed Bridge担任投资合伙人，提供早期项目支持。希望寻找软件商业化团队，先交流具体场景与合作边界。",
    "offer": "早期项目支持",
    "need": "软件商业化团队",
    "tags": [
      "早期项目支持",
      "软件商业化团队"
    ],
    "hasAccount": false,
    "attendsE004": false
  },
  {
    "key": "U042",
    "nameZh": "池田亮太",
    "nameJa": "池田亮太",
    "org": "GreenArc Industry Capital",
    "title": "分析师",
    "city": "东京",
    "langs": [
      "ja"
    ],
    "bio": "池田亮太在东京的GreenArc Industry Capital担任分析师，提供新能源产业研究。希望寻找储能项目，先交流具体场景与合作边界。",
    "offer": "新能源产业研究",
    "need": "储能项目",
    "tags": [
      "新能源产业研究",
      "储能项目"
    ],
    "hasAccount": false,
    "attendsE004": false
  },
  {
    "key": "U049",
    "nameZh": "西村佳代",
    "nameJa": "西村佳代",
    "org": "Kotoba Business Studio",
    "title": "本地化顾问",
    "city": "东京",
    "langs": [
      "ja"
    ],
    "bio": "西村佳代在东京的Kotoba Business Studio担任本地化顾问，提供日语产品资料、市场适配。希望寻找本地化项目，先交流具体场景与合作边界。",
    "offer": "日语产品资料、市场适配",
    "need": "本地化项目",
    "tags": [
      "日语产品资料、市场适配",
      "本地化项目"
    ],
    "hasAccount": false,
    "attendsE004": false
  },
  {
    "key": "U050",
    "nameZh": "罗诗雨",
    "nameJa": "罗诗雨",
    "org": "BridgeShelf Advisory",
    "title": "合伙人",
    "city": "东京",
    "langs": [
      "zh"
    ],
    "bio": "罗诗雨在东京的BridgeShelf Advisory担任合伙人，提供跨境销售策略。希望寻找海外企业咨询合作，先交流具体场景与合作边界。",
    "offer": "跨境销售策略",
    "need": "海外企业咨询合作",
    "tags": [
      "跨境销售策略",
      "海外企业咨询合作"
    ],
    "hasAccount": false,
    "attendsE004": false
  },
  {
    "key": "U051",
    "nameZh": "长谷川彻",
    "nameJa": "长谷川彻",
    "org": "Cedar Procurement Office",
    "title": "顾问",
    "city": "名古屋",
    "langs": [
      "ja"
    ],
    "bio": "长谷川彻在名古屋的Cedar Procurement Office担任顾问，提供日本采购流程顾问。希望寻找工业客户咨询，先交流具体场景与合作边界。",
    "offer": "日本采购流程顾问",
    "need": "工业客户咨询",
    "tags": [
      "日本采购流程顾问",
      "工业客户咨询"
    ],
    "hasAccount": false,
    "attendsE004": false
  },
  {
    "key": "U052",
    "nameZh": "谷口美穗",
    "nameJa": "谷口美穗",
    "org": "ClearGate Compliance Studio",
    "title": "法务顾问",
    "city": "东京",
    "langs": [
      "ja"
    ],
    "bio": "谷口美穗在东京的ClearGate Compliance Studio担任法务顾问，提供合同合规咨询。希望寻找跨境咨询项目，先交流具体场景与合作边界。",
    "offer": "合同合规咨询",
    "need": "跨境咨询项目",
    "tags": [
      "合同合规咨询",
      "跨境咨询项目"
    ],
    "hasAccount": false,
    "attendsE004": false
  },
  {
    "key": "U054",
    "nameZh": "郭子昂",
    "nameJa": "郭子昂",
    "org": "Tokyo DX Circle",
    "title": "活动负责人",
    "city": "东京",
    "langs": [
      "zh"
    ],
    "bio": "郭子昂在东京的Tokyo DX Circle担任活动负责人，提供DX活动。希望寻找制造议题演讲者，先交流具体场景与合作边界。",
    "offer": "DX活动",
    "need": "制造议题演讲者",
    "tags": [
      "DX活动",
      "制造议题演讲者"
    ],
    "hasAccount": false,
    "attendsE004": false
  },
  {
    "key": "U055",
    "nameZh": "小川礼奈",
    "nameJa": "小川礼奈",
    "org": "Kansai Enterprise Salon",
    "title": "社区经理",
    "city": "大阪",
    "langs": [
      "ja"
    ],
    "bio": "小川礼奈在大阪的Kansai Enterprise Salon担任社区经理，提供企业交流。希望寻找工业合作案例，先交流具体场景与合作边界。",
    "offer": "企业交流",
    "need": "工业合作案例",
    "tags": [
      "企业交流",
      "工业合作案例"
    ],
    "hasAccount": false,
    "attendsE004": false
  },
  {
    "key": "U056",
    "nameZh": "马亦宁",
    "nameJa": "马亦宁",
    "org": "Pacific Startup Exchange",
    "title": "运营经理",
    "city": "东京",
    "langs": [
      "zh"
    ],
    "bio": "马亦宁在东京的Pacific Startup Exchange担任运营经理，提供创业者社群。希望寻找跨境商务主题，先交流具体场景与合作边界。",
    "offer": "创业者社群",
    "need": "跨境商务主题",
    "tags": [
      "创业者社群",
      "跨境商务主题"
    ],
    "hasAccount": false,
    "attendsE004": false
  },
  {
    "key": "U066",
    "nameZh": "宋嘉树",
    "nameJa": "宋 嘉樹",
    "org": "NexaFlow AI",
    "title": "技术负责人",
    "city": "东京",
    "langs": [
      "zh"
    ],
    "bio": "NexaFlow AI 技术负责人，提供文档 AI 产品的技术交付与系统集成。希望寻找日语 SI 与本地技术协作伙伴。",
    "offer": "技术交付、API系统集成",
    "need": "日语SI及本地技术协作",
    "tags": [
      "技术交付",
      "系统集成"
    ],
    "hasAccount": true,
    "attendsE004": true
  },
  {
    "key": "U067",
    "nameZh": "三浦沙织",
    "nameJa": "三浦 沙織",
    "org": "Mirai Digital Partners",
    "title": "解决方案经理",
    "city": "东京",
    "langs": [
      "ja"
    ],
    "bio": "Mirai Digital Partners 解决方案经理，负责日本客户实施。希望寻找日语文档 AI 产品，并验证私有部署的实施条件。",
    "offer": "日本客户实施、系统集成",
    "need": "日语文档AI及私有部署",
    "tags": [
      "客户实施",
      "文档AI"
    ],
    "hasAccount": true,
    "attendsE004": true
  }
];
export const DEMO_EVENTS: { key: "E001"|"E002"|"E003"|"E004"; title: string; startsAt: string; endsAt: string; venue: string }[] = [
 { key: "E001", title: "中日企业数字化小型交流会", startsAt: "2026-07-16T14:00:00+09:00", endsAt: "2026-07-16T17:00:00+09:00", venue: "东京" },
 { key: "E002", title: "日本制造业 DX 商务交流会", startsAt: "2026-09-10T13:00:00+09:00", endsAt: "2026-09-10T17:00:00+09:00", venue: "东京" },
 { key: "E003", title: "跨境 AI 创业者合作沙龙", startsAt: "2026-10-22T14:00:00+09:00", endsAt: "2026-10-22T18:00:00+09:00", venue: "东京" },
 { key: "E004", title: "2026 中日 AI 产业合作交流会", startsAt: "2026-11-25T13:00:00+09:00", endsAt: "2026-11-25T17:30:00+09:00", venue: "东京" },
];
