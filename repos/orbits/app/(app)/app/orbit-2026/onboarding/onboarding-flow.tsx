/**
 * 新用户引导（三步版，docs/designs/redesign-2026-10/onboarding-3step-proposal.html）。首次登录资料未完成时由门禁带到这里；没有壳、不能跳过。
 *
 * ① 名刺・基本情報 → ② 目標と強み → ③ 自己紹介。扫自己的名片填大部分（名刺から / AI 推定 分开标，用户一改就去掉标记）。
 * 「次へ」始终可点：缺项时滚到第一个缺项、标红、写清缺什么。每步经 PUT /api/profile 保存并复读核验，再推进 actor 级进度
 * （/api/profile/onboarding-progress，仍是五屏：①=1，②=2、3，③=4、5 后 finish）。未提交的输入写本地草稿（「自動保存済み」）；
 * 「ログアウト」先把这一步能存的存到服务端，下次登录回到同一步。
 * 2026-11-30（NSW4-auth）：状态与读写抽到 use-onboarding-flow.ts（新风格 NsOnboarding 共用），这里只剩画面。
 */
"use client";

import type { ChangeEvent } from "react";

import { InviteQr } from "../add/invite/InviteQr";
import { Icon, Modal, Orbit2026Scope } from "../ui";
import { INTRO_REGENERATE_LIMIT, ONBOARDING_STEPS } from "./onboarding-model";
import { ONBOARDING_STEP_LABELS, OnboardingStepper } from "./OnboardingGuide";
import {
  GoalsStep,
  IntroAside,
  IntroStep,
  OnceNote,
  ProfileAside,
  ProfileStep,
  RepairAside,
  RepairNote,
  StrengthGroups,
  missingSummary,
} from "./onboarding-steps";
import { LEGACY_REPAIR_COPY, ONBOARDING_COPY } from "../copy/onboarding";
import { invalidProfileContactMethods } from "../../../../../shared/compute/profile-contact-methods";
import { useOnboardingFlow, type OnboardingFlowProps, type OnboardingFlowState } from "./use-onboarding-flow";
import styles from "./OnboardingFlow.module.css";

export type { OnboardingFlowProps } from "./use-onboarding-flow";

export function OnboardingFlow(props: OnboardingFlowProps) {
  const flow = useOnboardingFlow(props);
  return <OnboardingFlowView flow={flow} cardScanAvailable={props.cardScanAvailable} next={props.next} todayIso={props.todayIso} />;
}

/** 旧界面（onboarding-3step-proposal）：只画 useOnboardingFlow 的状态。新风格页在修复模式（迁移账号补资料，设计稿未画）也用它。 */
export function OnboardingFlowView({ flow, cardScanAvailable, next, todayIso }: { flow: OnboardingFlowState; cardScanAvailable: boolean; next: string; todayIso: string }) {
  const {
    language, t, view, repair, loaded, loadError, confirmed, basic, origins, scan, match, matchInferred,
    goalText, setGoalText, goalChoices, setGoalChoices, offer, seek, setSeek, topics, offerFromAi, topicsFromAi, seekAi,
    bio, setBio, introStatus, introErrorCode, introLimitText, introRegenerations, introTone, editingIntro, setEditingIntro,
    saving, attempted, draftSaved, error, scanning, qrOpen, setQrOpen, fileRef, cameraRef,
    stepIndex, initial, bioCount, shown,
    onNext, onBack, logout, editBasic, editMatchFields, scanCard, chooseOffer, chooseTopics, generateIntro, switchTone,
  } = flow;
  // ── 渲染 ──
  const groups = { goals: goalChoices.length, offer, offerFromAi, seek, seekAi, setOffer: chooseOffer, setSeek, setTopics: chooseTopics, t, topics, topicsFromAi };
  const logoutButton = <button className={`btn ${styles.logout}`} data-onboarding-logout="" disabled={saving} onClick={() => void logout()} type="button">{t({ ja: "ログアウト", zh: "退出登录", en: "Log out" })}</button>;
  const back = t({ zh: "返回", en: "Back", ja: "戻る" });
  const eta = t({ ja: "約1分", zh: "约 1 分钟", en: "About 1 min" });
  const nextLabel = saving ? t(ONBOARDING_COPY.flow024) : repair ? t(LEGACY_REPAIR_COPY.save) : view === "intro" ? t({ ja: "この内容ではじめる", zh: "就用这份开始", en: "Start with this" }) : t({ zh: "下一步", en: "Next", ja: "次へ" });
  const stepLabel = t(ONBOARDING_STEP_LABELS[stepIndex]!);

  if (!loaded) {
    return (
      <Orbit2026Scope language={language} as="main" className={styles.page}>
        <header className={styles.head}>
          <span className={styles.brand}><span className={styles.logo} aria-hidden>O</span><b>Orbit</b></span>
          {logoutButton}
        </header>
        <div className={styles.body} data-onboarding-loading="">
          <div className={styles.phoneHead}>
            <div className={styles.phoneTop}><span className={styles.logo} aria-hidden>O</span><b>Orbit</b>{logoutButton}</div>
            <div className={styles.bar} aria-hidden>{ONBOARDING_STEPS.map(step => <i key={step} />)}</div>
            <div className={styles.barLabel}>{"\u00a0"}</div>
          </div>
          {loadError ? <div className={styles.notice} role="alert">{loadError}</div> : <>
            <div className={`${styles.once} ${styles.onceBone}`} aria-hidden />
            <div className={styles.grid} aria-busy="true" aria-label={t({ ja: "読み込み中", zh: "加载中", en: "Loading" })}>
              <section className={styles.card}>
                <div className={styles.bones} aria-hidden><i style={{ height: 24, width: "46%" }} /><i style={{ width: "62%" }} />{[0, 1, 2].map(row => <i className={styles.boneField} key={row} />)}</div>
              </section>
              <aside className={styles.aside} aria-hidden><div className={`${styles.asideCard} ${styles.boneAside}`} /></aside>
            </div>
          </>}
        </div>
      </Orbit2026Scope>
    );
  }

  return (
    <Orbit2026Scope language={language} as="main" className={styles.page}>
      <header className={styles.head}>
        <span className={styles.brand}><span className={styles.logo} aria-hidden>O</span><b>Orbit</b></span>
        {repair ? null : <div className={styles.steps}><OnboardingStepper current={stepIndex + 1} confirmed={stepIndex} /><span className={styles.eta}>{eta}</span></div>}
        {logoutButton}
      </header>

      <div className={repair ? `${styles.body} ${styles.repairBody}` : styles.body} data-onboarding-view={view}>
        <div className={styles.phoneHead}>
          <div className={styles.phoneTop}>
            {stepIndex > 0 ? <button aria-label={back} className={`btn ${styles.round}`} disabled={saving} onClick={onBack} type="button"><Icon name="left" size={20} /></button> : <span className={styles.logo} aria-hidden>O</span>}
            <b>Orbit</b>
            {logoutButton}
          </div>
          {repair ? null : <>
          <div className={styles.bar} aria-hidden>{ONBOARDING_STEPS.map((step, index) => <i className={index < stepIndex ? styles.barDone : index === stepIndex ? styles.barNow : ""} key={step} />)}</div>
          <div className={styles.barLabel}><span>{t({ ja: `ステップ ${stepIndex + 1} / 3 · ${stepLabel}`, zh: `第 ${stepIndex + 1} / 3 步 · ${stepLabel}`, en: `Step ${stepIndex + 1} / 3 · ${stepLabel}` })}</span><span>{eta}</span></div>
          </>}
        </div>
        {repair ? <RepairNote t={t} /> : <OnceNote t={t} withScan={view === "basics" && cardScanAvailable} />}
        <div className={repair ? `${styles.grid} ${styles.gridFit}` : styles.grid}>
          <section className={styles.card}>
            {view === "basics" ? <ProfileStep basic={basic} cameraRef={cameraRef} cardScanAvailable={cardScanAvailable} disabled={saving} fileRef={fileRef} language={language} missing={shown}
              onCardDrop={(file) => void scanCard(file)} onCardFile={(event: ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; event.target.value = ""; void scanCard(file); }} onQr={() => setQrOpen(true)}
              onUserEdit={editBasic} origins={origins} repair={repair} scan={scan} scanning={scanning} t={t} todayIso={todayIso}
              match={match} matchInferred={matchInferred} onMatchEdit={editMatchFields} /> : null}
            {view === "goals" ? <>
              <GoalsStep error={shown.includes("goal")} goals={goalChoices} setGoals={setGoalChoices} setGoalText={setGoalText} t={t} text={goalText} />
              <div className={styles.inline}><StrengthGroups {...groups} /></div>
            </> : null}
            {view === "intro" ? <IntroStep bio={bio} bioCount={bioCount} editing={editingIntro} errorCode={introErrorCode} limitText={introLimitText} goals={goalChoices.length || (goalText.trim() ? 1 : 0)} missing={shown}
              offer={offer.length} topics={topics.length} onEdit={() => setEditingIntro(value => !value)}
              onRegenerate={() => void generateIntro(introStatus === "error" ? "retry" : "regenerate")} onTone={switchTone}
              regenerationsLeft={INTRO_REGENERATE_LIMIT - introRegenerations} setBio={setBio} status={introStatus} t={t} tone={introTone} /> : null}

            {error ? <div className={styles.notice} role="alert">{error}</div> : null}

            <div className={styles.foot}>
              {stepIndex > 0 ? <button className={`btn ${styles.back}`} disabled={saving} onClick={onBack} type="button"><Icon name="left" size={16} />{back}</button> : null}
              {!repair && shown.length === 0 && (confirmed > 0 || draftSaved) ? <span className={styles.saved}><Icon name="check" size={16} /> {t({ zh: "已自动保存", en: "Saved automatically", ja: "自動保存済み" })}</span> : null}
              <span className={styles.spacer} />
              {shown.length && attempted === view ? <span className={styles.miss} role="alert"><Icon name="flag" size={16} />{missingSummary(shown, t, language, shown.includes("contact") ? invalidProfileContactMethods({ email: basic.email, lineId: basic.lineId ?? "", phone: basic.phone, wechatId: basic.wechatId ?? "" }) : [])}</span> : null}
              <button aria-busy={saving || undefined} className={`btn ${styles.primary} ${repair && saving ? styles.saving : ""}`} data-onboarding-next="" onClick={() => void onNext()} type="button">
                {nextLabel}{view === "goals" && goalChoices.length ? <span className={styles.goalCount}>{t({ ja: ` · 目標 ${goalChoices.length} / 2`, zh: ` · 目标 ${goalChoices.length} / 2`, en: ` · Goals ${goalChoices.length} / 2` })}</span> : null}{repair && saving ? null : <Icon name="right" size={16} />}
              </button>
            </div>
          </section>

          {repair ? <aside className={styles.aside}><RepairAside basic={basic} initial={initial} language={language} t={t} /></aside> : <aside className={styles.aside}>
            {view === "basics" ? <ProfileAside basic={basic} initial={initial} language={language} match={match} t={t} /> : null}
            {view === "goals" ? <div className={styles.sideCard}><StrengthGroups {...groups} /></div> : null}
            {view === "intro" ? <IntroAside bio={bio} t={t} /> : null}
          </aside>}
        </div>
      </div>
      <Modal open={qrOpen} onClose={() => setQrOpen(false)} title={t({ ja: "スマホで撮る", zh: "用手机拍", en: "Use your phone" })} size={380}>
        <div className={styles.qrBody}>
          {qrOpen ? <InviteQr label={t({ ja: "スマホで開く QR コード", zh: "用手机打开的二维码", en: "QR code to open on your phone" })} text={`${window.location.origin}/app/profile/onboarding?next=${encodeURIComponent(next)}`} /> : null}
          <div className={styles.sub}>{t({ ja: "スマホで読み取り、同じアカウントでログインすると、そこで名刺を撮れます。", zh: "用手机扫码，登录同一个账号后就能在手机上拍名片。", en: "Scan this with your phone and sign in to the same account to photograph your card there." })}</div>
        </div>
      </Modal>
    </Orbit2026Scope>
  );
}
