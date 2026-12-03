import type { HostQuestionKind } from "../../../api/contract/host-console";
import type { HostLanguage } from "../host-center/host-copy";

export type TemplateId = "mixer" | "study" | "roundtable";
type Tri = readonly [ja: string, zh: string, en: string];

const OTHER: Tri = ["その他", "其他", "Other"];
const NA: Tri = ["該当しない", "不适用", "Not applicable"];
const NOTHING: Tri = ["特にない", "暂时没有", "Nothing in particular"];
const e = (id: string, kind: HostQuestionKind, required: boolean, prompt: Tri, options: readonly Tri[] = []) =>
  ({ id, kind, required, prompt, options });

// The three creation templates from Web shared/domain/host-question-library.ts.
const questions = [
  e("lib-role", "single", true, ["あなたの立場に近いものを選んでください", "请选择最接近你身份的一项", "Which best describes you?"], [
    ["起業家・経営者", "创业者、经营者", "Founder or executive"],
    ["会社員（事業会社）", "企业员工", "Employee at a company"],
    ["投資家（VC・CVC・エンジェル）", "投资人（VC、CVC、天使）", "Investor (VC, CVC, angel)"],
    ["フリーランス・個人事業主", "自由职业者、个体经营者", "Freelancer or sole proprietor"],
    ["士業・コンサルタント", "专业服务、顾问", "Advisor or consultant"],
    ["支援機関・自治体", "支援机构、政府部门", "Support organization or government"],
    ["研究者・教員", "研究人员、教师", "Researcher or educator"],
    ["学生", "学生", "Student"],
    ["求職中", "正在求职", "Between jobs"],
    OTHER,
  ]),
  e("lib-industry", "single", true, ["お仕事の業界を選んでください", "你所在的行业是？", "Which industry are you in?"], [
    ["IT・ソフトウェア", "IT、软件", "IT or software"],
    ["製造業", "制造业", "Manufacturing"],
    ["金融・保険", "金融、保险", "Finance or insurance"],
    ["商社・貿易", "商社、贸易", "Trading"],
    ["小売・EC", "零售、电商", "Retail or e-commerce"],
    ["不動産・建設", "房地产、建筑", "Real estate or construction"],
    ["医療・ヘルスケア", "医疗、健康", "Healthcare"],
    ["教育", "教育", "Education"],
    ["メディア・広告", "媒体、广告", "Media or advertising"],
    ["観光・飲食", "旅游、餐饮", "Travel or food service"],
    ["コンサルティング・専門サービス", "咨询、专业服务", "Consulting or professional services"],
    OTHER,
  ]),
  e("lib-topic", "multiple", true, ["今回話したいテーマを選んでください（複数可）", "这次想聊哪些话题？（可多选）", "What would you like to talk about? (choose any)"], [
    ["資金調達", "融资", "Fundraising"],
    ["採用・組織づくり", "招聘、团队建设", "Hiring and team building"],
    ["事業提携・協業", "业务合作", "Partnerships"],
    ["新規事業", "新业务", "New ventures"],
    ["営業・販路開拓", "销售、渠道拓展", "Sales and new channels"],
    ["マーケティング", "市场营销", "Marketing"],
    ["海外展開", "海外拓展", "Going overseas"],
    ["AI・DX", "AI、数字化转型", "AI and digital transformation"],
    ["プロダクト開発", "产品开发", "Product development"],
    ["キャリア", "职业发展", "Career"],
    ["情報交換", "信息交流", "Swapping notes"],
    OTHER,
  ]),
  e("lib-meet", "multiple", true, ["会いたい人を選んでください（複数可）", "你想认识什么样的人？（可多选）", "Who would you like to meet? (choose any)"], [
    ["起業家・経営者", "创业者、经营者", "Founders and executives"],
    ["投資家", "投资人", "Investors"],
    ["事業会社の担当者", "企业业务负责人", "People at established companies"],
    ["エンジニア", "工程师", "Engineers"],
    ["デザイナー", "设计师", "Designers"],
    ["営業・事業開発", "销售、业务拓展人员", "Sales and BD people"],
    ["マーケター", "市场人员", "Marketers"],
    ["専門家（士業・コンサル）", "专业人士（律师、顾问等）", "Advisors and consultants"],
    ["研究者", "研究人员", "Researchers"],
    ["同じ業界の人", "同行业的人", "People in my industry"],
    ["異業種の人", "不同行业的人", "People outside my industry"],
    OTHER,
  ]),
  e("lib-challenge", "single", false, ["いまの課題にいちばん近いものを選んでください", "你目前最大的课题是？", "What's your biggest challenge right now?"], [
    ["顧客・売上を増やす", "增加客户和收入", "Growing customers and revenue"],
    ["資金を確保する", "筹措资金", "Securing funding"],
    ["人材を採用する", "招到合适的人", "Hiring the right people"],
    ["組織・チームを整える", "理顺组织和团队", "Getting the team in shape"],
    ["プロダクトを磨く", "打磨产品", "Improving the product"],
    ["海外に出る", "走向海外", "Expanding abroad"],
    ["業務を効率化する", "提高工作效率", "Working more efficiently"],
    ["次のキャリアを決める", "决定下一步职业方向", "Deciding my next career step"],
    NOTHING,
    OTHER,
  ]),
  e("lib-company-stage", "single", false, ["会社（事業）のフェーズを教えてください", "你的公司（业务）处于哪个阶段？", "What stage is your company at?"], [
    ["構想中・起業準備", "构思中、准备创业", "Idea or pre-founding"],
    ["シード", "种子期", "Seed"],
    ["アーリー（シリーズA前後）", "早期（A轮前后）", "Early (around Series A)"],
    ["ミドル（シリーズB〜C）", "成长期（B轮至C轮）", "Growth (Series B to C)"],
    ["レイター・上場準備", "后期、准备上市", "Late stage or pre-IPO"],
    ["上場企業", "上市公司", "Public company"],
    ["中小企業", "中小企业", "Small or mid-sized business"],
    ["大企業", "大型企业", "Large enterprise"],
    NA,
  ]),
  e("lib-share", "free", false, ["事前に共有したい課題や話題があれば教えてください", "如果有想提前分享的课题或话题，请写在这里", "Anything you'd like to raise beforehand?"]),
  e("lib-level", "single", true, ["このテーマの経験はどのくらいですか？", "你对这个主题有多少经验？", "How familiar are you with this topic?"], [
    ["これから学びたい", "想从头学起", "New to it"],
    ["少し調べたことがある", "了解过一些", "I've read up on it"],
    ["業務で使い始めた", "刚开始在工作中使用", "Starting to use it at work"],
    ["業務で日常的に使っている", "工作中经常使用", "I use it regularly at work"],
    ["人に教えられる", "可以教别人", "I could teach it"],
    ["専門家として携わっている", "是这方面的专家", "It's my specialty"],
  ]),
];
const byId = new Map(questions.map(question => [question.id, question]));
const templates: Record<TemplateId, readonly string[]> = {
  mixer: ["lib-role", "lib-industry", "lib-topic", "lib-meet"],
  study: ["lib-role", "lib-level", "lib-topic", "lib-share"],
  roundtable: ["lib-role", "lib-challenge", "lib-company-stage", "lib-share"],
};
const languageIndex = { ja: 0, zh: 1, en: 2 } as const;

export function templateQuestions(template: TemplateId | null, language: HostLanguage) {
  if (!template) return [];
  const index = languageIndex[language];
  return templates[template].map(id => {
    const entry = byId.get(id)!;
    return { id, kind: entry.kind, required: entry.required, prompt: entry.prompt[index], options: entry.options.map(option => option[index]) };
  });
}
