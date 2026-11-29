"use client";

// 人脈新风格页上会弹出来的东西，先挂现有组件（功能完整）：連絡 = ContactReachModal（R41 站内信 / 邮件草稿），
// 交換用 QR / 招待コード = InviteCodeModal（R15）。这两个浮层的新样式在 network-detail 稿里，属 NSW4，届时替换。
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../orbit-language-context";
import { InviteCodeModal } from "../../orbit-2026/add/invite/InviteCodeModal";
import { ContactReachModal } from "../../orbit-2026/network/ContactReachModal";
import { networkApi, type ReachEligibility } from "../../orbit-2026/network/network-api";
import { Orbit2026Scope, ToastProvider } from "../../orbit-2026/ui";

interface NsNetworkActionsApi { reach: (contactId: string, name: string) => void; invite: () => void }
const Ctx = createContext<NsNetworkActionsApi>({ reach: () => undefined, invite: () => undefined });
export const useNsNetworkActions = () => useContext(Ctx);

type Reach = { contactId: string; name: string; email: string; eligibility: ReachEligibility | null };

const emailOf = (detail: Record<string, unknown>): string => {
  const contact = (detail.contact && typeof detail.contact === "object" ? detail.contact : detail) as Record<string, unknown>;
  return typeof contact.primaryEmail === "string" ? contact.primaryEmail : "";
};

export function NsNetworkActions({ children }: { children: ReactNode }) {
  const { language } = useOrbitLanguage();
  const [reach, setReach] = useState<Reach | null>(null);
  const [invite, setInvite] = useState(false);
  // 連絡：和人物抽屉同一个判断——先读 eligibility（能不能站内发）与名刺上的邮箱，再打开。
  const openReach = useCallback((contactId: string, name: string) => {
    void Promise.all([networkApi.eligibility(contactId), networkApi.detail(contactId)]).then(([eligibility, detail]) => {
      setReach({ contactId, name, email: detail.ok ? emailOf(detail.data) : "", eligibility: eligibility.ok ? eligibility.data : null });
    });
  }, []);
  const api = useMemo(() => ({ reach: openReach, invite: () => setInvite(true) }), [openReach]);
  return (
    <Ctx.Provider value={api}>
      {children}
      <Orbit2026Scope language={language as OrbitLanguage}>
        <ToastProvider>
          {reach ? <ContactReachModal open contactId={reach.contactId} name={reach.name} email={reach.email} eligibility={reach.eligibility} onClose={() => setReach(null)} /> : null}
          <InviteCodeModal open={invite} onClose={() => setInvite(false)} language={language as OrbitLanguage} />
        </ToastProvider>
      </Orbit2026Scope>
    </Ctx.Provider>
  );
}
