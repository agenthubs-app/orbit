// マッチング情報の確認 · 新风格面板（overlays-settings-mobile.html 画板 82–85）。不能跳过：没有抓手和 ×，点背景 / 下拉都不关。
// 一项点开 = 行内编辑（.mwg-mfe）；状态与保存在调用方（MatchFieldsConfirmSheet / showcase）。
import { View } from "react-native";

import type { ProfileMatchFieldCode } from "../../../api/contract/profile";
import type { NsAvatarChoice } from "../../human";
import { MfChoices, MfConfirm, MfEditor, MfHead, MfNotice, MfObj, MfPicked, MfResults, MfRow, MfSearch, MfSheet } from "../../match-fields-components";
import { ObText } from "../../onboarding-components";
import type { McEditorVm, McVm } from "./match-confirm-model";

export interface McPerson { initial: string; seed: string | null; name: string; sub: string; choice?: NsAvatarChoice | null }
export interface McActs {
  toggle: (field: ProfileMatchFieldCode) => void;
  choice: (field: ProfileMatchFieldCode, id: string) => void;
  remove: (field: ProfileMatchFieldCode, id: string) => void;
  pick: (field: ProfileMatchFieldCode, id: string) => void;
  query: (value: string) => void;
  focus: (on: boolean) => void;
  browse: () => void;
  confirm: () => void;
}
export const MC_NOOP: McActs = { toggle: () => {}, choice: () => {}, remove: () => {}, pick: () => {}, query: () => {}, focus: () => {}, browse: () => {}, confirm: () => {} };

export function NsMatchConfirmView({ vm, person, acts, focus = false, saving = false, removeLabel, fixture = false }: {
  vm: McVm; person: McPerson; acts: McActs; focus?: boolean; saving?: boolean; removeLabel: (label: string) => string; /** showcase：搜索框不接输入法。 */ fixture?: boolean;
}) {
  return (
    <MfSheet label={vm.title} testID="match-confirm-sheet">
      <MfHead title={vm.title} sub={vm.sub} />
      <MfObj initial={person.initial} seed={person.seed} name={person.name} sub={person.sub} choice={person.choice ?? null} />
      <View>
        {vm.rows.map((row) => (
          <View key={row.field}>
            <MfRow label={row.label} tag={row.tag} value={row.value} placeholder={row.placeholder} basis={row.basis} error={row.error} err={row.err} open={row.open}
              disabled={saving} onPress={() => acts.toggle(row.field)} testID={`match-confirm-row-${row.field}`} />
            {row.open && vm.editor ? <Editor field={row.field} ed={vm.editor} acts={acts} focus={focus} saving={saving} removeLabel={removeLabel} fixture={fixture} /> : null}
          </View>
        ))}
      </View>
      {vm.notice ? <MfNotice text={vm.notice.text} err={vm.notice.err} /> : null}
      <MfConfirm label={vm.confirm} busy={saving} onPress={acts.confirm} testID="match-confirm-ok" />
    </MfSheet>
  );
}

function Editor({ field, ed, acts, focus, saving, removeLabel, fixture }: { field: ProfileMatchFieldCode; ed: McEditorVm; acts: McActs; focus: boolean; saving: boolean; removeLabel: (label: string) => string; fixture: boolean }) {
  if (ed.kind === "choices") {
    return <MfEditor><MfChoices label={ed.label} radio={ed.radio} disabled={saving} items={ed.items.map((x) => ({ ...x, onPress: () => acts.choice(field, x.id) }))} /></MfEditor>;
  }
  const rows = [...ed.rows.map((r) => ({ id: r.id, label: r.label, hit: r.hit ?? undefined, sub: r.sub ?? undefined, icon: r.icon, disabled: r.disabled || saving })),
    ...ed.cands.map((x) => ({ id: x.id, label: x.label, icon: "plus" as const, disabled: saving }))];
  return (
    <MfEditor>
      <MfPicked items={ed.picked} removeLabel={removeLabel} disabled={saving} onRemove={(id) => acts.remove(field, id)} />
      {ed.full ? null : (
        <>
          <MfSearch value={ed.query} placeholder={ed.placeholder} label={ed.label} focus={focus} disabled={saving} testID={`match-confirm-search-${field}`}
            {...(fixture ? {} : { onChangeText: acts.query, onFocus: () => acts.focus(true), onBlur: () => acts.focus(false) })} />
          <MfResults label={ed.label} cap={ed.cap} rows={rows} onPick={(id) => acts.pick(field, id)}
            {...(ed.browse ? { browse: [{ icon: "grid" as const, label: ed.browse.label, n: ed.browse.n, onPress: acts.browse }] } : {})} />
        </>
      )}
      {ed.derived ? <ObText size={12} line={18} tone="ink2">{ed.derived}</ObText> : null}
    </MfEditor>
  );
}
