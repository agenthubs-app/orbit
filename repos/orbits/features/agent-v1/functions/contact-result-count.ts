/** ALG-B3: membership (when/how we met) and a generic goal do not narrow the kind of person sought.
 * Use the understanding layer's grounded basis/within/read text, plus the ranking's actual hard conditions.
 * Unrecognized nonempty criteria stay specific; never infer a location requirement from a target market.
 */
export function broadContactQuery(input: { basis?: string | null; within?: string | null; text?: string | null; hard: boolean }): boolean {
  if (input.hard) return false;
  const membershipOnly = (words: string) => {
    const value = words.trim().replace(/[，,。.!！?？\s]+$/gu, "");
    return !value || /^(?:(?:活动|活動|イベント)(?:前|之前)(?:就|から)?(?:已经|已|已經)?(?:认识|認識|知り合った)(?:的)?(?:人|联系人)?|(?:最近|以前|之前|近期)(?:就|已|已经)?(?:认识|交流过)(?:的)?(?:人|人脉)?|(?:在|于|从|從)?.{0,60}(?:活动|活動)(?:上|中|里)(?:认识|認識)(?:的)?人?|イベントで知り合った人|(?:recently met|met (?:at|during) .+event|(?:contacts|people) (?:I knew )?before (?:the )?event)|知り合い|认识的人|联系人|contacts|people I know)$/iu.test(value);
  };
  const genericGoal = (words: string) => {
    const value = words.trim().replace(/^[「"“]|[」"”]$/gu, "").replace(/[，,。.!！?？]+$/gu, "");
    return !value || /^(?:(?:谁|誰|who)?(?:能|可以)?(?:帮我|帮助我|协助我)?(?:拓展|开拓|进入)(?:日本|中国|美国|新加坡|海外|国际|本地)?市场|(?:拓展人脉|发展业务|业务发展)|(?:日本|中国|米国|海外)?市場(?:を|の)?(?:開拓|拡大|進出)(?:する)?(?:のを)?(?:手伝える|支援できる)?|(?:can )?(?:help (?:me|us) )?(?:expand|grow|enter|develop)(?: into| in)? (?:the )?(?:Japanese|Japan|Chinese|US|overseas|international|local)?\s*market|(?:grow (?:my|our) business|expand (?:my|our) network))$/iu.test(value);
  };
  return genericGoal(input.basis ?? "") && membershipOnly(input.within ?? "") && (genericGoal(input.text ?? "") || membershipOnly(input.text ?? ""));
}

/** Preserve explicit compound counts when replacing an ungrounded model default.
 * The shared parser handles digits and one–ten; 十五位 must not become its trailing 五位.
 */
export function contactCountSaidIn(words: string, ordinary: number | null): number | null {
  const cjk = words.match(/([一二两三四五六七八九]?十[一二两三四五六七八九]?)\s*(?:个|位|人|名)/u);
  if (cjk) {
    const digits: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
    const [tens, ones] = cjk[1].split("十");
    return (digits[tens] ?? 1) * 10 + (digits[ones] ?? 0);
  }
  const values: Record<string, number> = { eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, dozen: 12, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
  const english = words.match(/\b(eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|dozen)(?:[ -](one|two|three|four|five|six|seven|eight|nine))?\s+(?:contacts?|people|persons?)\b/iu);
  return english ? values[english[1].toLowerCase()] + (values[english[2]?.toLowerCase()] ?? 0) : ordinary;
}
