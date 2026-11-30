import type { NsMsg } from "../../ns-text";
import type { NsSettingsMe } from "../NsSettingsFrame";

export type ProfileSource = "self" | "card" | "ai" | null;
export interface NsProfileEvent { title: string; sub: string; href: string; status: NsMsg; icon: "ticket" | "brief" }
/** The read view preserves missing provenance instead of guessing it from a nonempty value. */
export interface NsProfileVM {
  me: NsSettingsMe;
  organization: string; role: string; offering: readonly string[]; seeking: readonly string[]; bio: string;
  contacts: { lineId: string; wechatId: string; email: string; phone: string };
  sources: Partial<Record<"name" | "organization" | "role" | "offering" | "seeking" | "bio" | "lineId" | "wechatId" | "email" | "phone", ProfileSource>>;
  suggestions: readonly string[];
  score: number; complete: readonly boolean[]; progress: NsMsg; suggestionNotice: NsMsg | null;
  visibility: { companyRole: boolean; offeringSeeking: boolean; intro: boolean };
  attending: readonly NsProfileEvent[]; hosted: readonly NsProfileEvent[]; hostedSummary: NsMsg | null;
}
