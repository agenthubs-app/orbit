// 新风格外观（主色 + 背景）的账户级偏好：GET/PUT /api/account/appearance-preference。
// 常量数组在 features/account-appearance/contract.ts（ContractMatches 断言绑定）。

/** 主色预设（kit `--brand`）。标准主色 = indigo。 */
export type AccountAccentCode = "indigo" | "plum" | "teal" | "coral" | "graphite";

/** 背景：accent = 跟随主色（标准）；neutral = 中性灰（html `data-bg="neutral"`）。 */
export type AccountBackgroundCode = "accent" | "neutral";

export interface AccountAppearancePreferenceContract {
  accent: AccountAccentCode;
  background: AccountBackgroundCode;
  /** 账户从未保存过时为 null（此时 accent / background 是标准值）。 */
  updatedAt: string | null;
}

export interface AccountAppearancePreferenceSaveReceiptContract {
  accent: AccountAccentCode;
  background: AccountBackgroundCode;
  mutationId: string;
  updatedAt: string;
}
