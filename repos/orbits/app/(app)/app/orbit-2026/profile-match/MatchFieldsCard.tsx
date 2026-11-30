"use client";

/**
 * 设置 › 个人资料 的「匹配资料」卡（match-fields-proposal C1–C3）：名片卡下面一张卡；
 * 查看态每行 标签 · 值（+ 依据）·「推断」靠右；「编辑」把整张卡原位换成编辑控件（同引导第①步），底部 取消 + 保存。
 * 保存 = 本人确认：所有「推断」和依据一起去掉（没改过的值也一样）。不公开。
 */
import { useState } from "react";

import type { ProfilePayload } from "../../../../../features/profile/contract";
import type { ManualProfileContract } from "../../../../../shared/contract/profile";
import { Button } from "../ui";
import { FIELD_LABEL, MatchFieldsEditor, matchFieldTarget, type MatchT } from "./MatchFieldsEditor";
import { fill, matchCopy } from "./match-fields-copy";
import { saveMatchFields } from "./match-fields-client";
import {
  STORED_FIELD,
  editMatch,
  fieldValueText,
  inferredOf,
  matchDraftOf,
  matchUpdateOf,
  missingMatchFields,
  visibleMatchFields,
  type MatchLang,
} from "./match-fields-model";
import s from "./MatchFields.module.css";

export function MatchFieldsCard({ lang, onSaved, profile, t }: { lang: MatchLang; onSaved: (payload: ProfilePayload) => void; profile: ManualProfileContract; t: MatchT }) {
  const [editing, setEditing] = useState<{ draft: ReturnType<typeof matchDraftOf>; inferred: ReturnType<typeof inferredOf> } | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const view = matchDraftOf(profile.matchFields);
  const viewInferred = inferredOf(profile.matchFields);

  async function save() {
    if (!editing || saving) return;
    const missing = missingMatchFields(editing.draft);
    if (missing.length) {
      setAttempted(true);
      requestAnimationFrame(() => document.getElementById(matchFieldTarget("set", missing[0]!))?.focus());
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      onSaved(await saveMatchFields(matchUpdateOf(editing.draft), profile.updatedAt ?? null));
      setEditing(null);
      setAttempted(false);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <section className={s.mcard} aria-labelledby="set-mcard-h" data-match-card="edit">
        <h2 className={s.gh} id="set-mcard-h">{t(matchCopy.group)}</h2>
        <MatchFieldsEditor draft={editing.draft} inferred={editing.inferred} lang={lang} t={t} idPrefix="set" disabled={saving}
          errors={attempted ? missingMatchFields(editing.draft) : []} onChange={(patch) => setEditing(editMatch(editing.draft, editing.inferred, patch))} />
        {failed ? <p className={s.saveErr} role="alert">{t(matchCopy.saveError)}</p> : null}
        <div className={s.cardfoot}>
          <Button label={t(matchCopy.cancel)} disabled={saving} onClick={() => { setEditing(null); setAttempted(false); setFailed(false); }} />
          <Button label={t(matchCopy.save)} variant="primary" loading={saving} onClick={() => void save()} data-match-save="" />
        </div>
      </section>
    );
  }
  return (
    <section className={s.mcard} aria-labelledby="set-mcard-h" data-match-card="view">
      <div className={s.mhead}>
        <h2 className={s.gh} id="set-mcard-h">{t(matchCopy.group)}</h2>
        <Button label={t(matchCopy.edit)} size="sm" icon="pen" onClick={() => setEditing({ draft: view, inferred: viewInferred })} data-match-edit="" />
      </div>
      {visibleMatchFields(view).map((key) => {
        const value = fieldValueText(key, view, lang);
        const why = viewInferred[STORED_FIELD[key]];
        return (
          <div key={key} className={s.mv} data-match-value={key}>
            <div className={s.mvL}>{t(FIELD_LABEL[key])}</div>
            <div className={s.grow}>
              {value ? <b>{value}</b> : <b className={s.ph}>{t(matchCopy.empty)}</b>}
              {why ? <div className={s.basis}>{fill(t(matchCopy.basis), { t: why })}</div> : null}
            </div>
            {why !== undefined ? <span className={s.inf}>{t(matchCopy.inferred)}</span> : <span />}
          </div>
        );
      })}
    </section>
  );
}
