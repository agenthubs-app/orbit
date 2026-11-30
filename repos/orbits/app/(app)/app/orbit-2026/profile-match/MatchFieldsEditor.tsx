"use client";

/**
 * 匹配资料五项的编辑控件（match-fields-proposal A1–A3 / C2 / B7 原位展开）：引导第①步、设置页、确认弹窗共用同一组件。
 * 只画与回调；草稿、「推断」与保存在调用方。身份决定出现哪几项（visibleMatchFields）。
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import type { ProfileIdentityCode, ProfileInvestStageCode, ProfileSellsToCode } from "../../../../../shared/contract/profile";
import { Icon } from "../ui";
import {
  CATEGORY_COUNT,
  MAX_BUSINESS_CATEGORIES,
  MAX_CUSTOMER_INDUSTRIES,
  PROFILE_IDENTITY_CODES,
  PROFILE_INVEST_STAGE_CODES,
  PROFILE_SELLS_TO_CODES,
  STORED_FIELD,
  anyIndustryLabel,
  categoriesByIndustry,
  categoryLabel,
  customerCandidates,
  derivedIndustryLabel,
  identityLabel,
  otherLanguageLabel,
  searchCategories,
  searchIndustries,
  sellsToLabel,
  splitHit,
  stageLabel,
  visibleMatchFields,
  type MatchDraft,
  type MatchFieldKey,
  type MatchInferred,
  type MatchLang,
} from "./match-fields-model";
import { fill, matchCopy, type MatchCopy } from "./match-fields-copy";
import s from "./MatchFields.module.css";

export type MatchT = (copy: MatchCopy) => string;

export const FIELD_LABEL: Record<MatchFieldKey, MatchCopy> = {
  business: matchCopy.business,
  customers: matchCopy.customers,
  identity: matchCopy.identity,
  investIndustries: matchCopy.investIndustries,
  investStages: matchCopy.investStages,
  sellsTo: matchCopy.sellsTo,
};
export const FIELD_ERROR: Record<Exclude<MatchFieldKey, "customers">, MatchCopy> = {
  business: matchCopy.errBusiness,
  identity: matchCopy.errIdentity,
  investIndustries: matchCopy.errInvestIndustries,
  investStages: matchCopy.errInvestStages,
  sellsTo: matchCopy.errSellsTo,
};
/** 缺项 → 滚到并聚焦的元素 id。 */
export const matchFieldTarget = (prefix: string, key: MatchFieldKey) => `${prefix}-mf-${key}`;

export interface MatchFieldsEditorProps {
  draft: MatchDraft;
  inferred: MatchInferred;
  lang: MatchLang;
  t: MatchT;
  onChange: (patch: Partial<MatchDraft>) => void;
  /** 点过保存但还空着的必填项：整项标红 + 一句要做什么。 */
  errors?: readonly MatchFieldKey[];
  disabled?: boolean;
  /** 元素 id 前缀（同页两处不撞）。 */
  idPrefix: string;
  /** 只画这一项（确认弹窗里点一行原位展开）。 */
  only?: MatchFieldKey;
}

/** 字段外框：标签行（+ 小字 +「推断」）、控件、依据、带出的一行、错误。 */
function Mf({ bare, children, error, id, inferred, label, line, small, t }: { bare?: boolean; children: ReactNode; error?: string; id: string; inferred?: string; label: string; line?: ReactNode; small?: string; t: MatchT }) {
  // bare：确认弹窗里点一行原位展开——标签、「推断」与依据已经在那一行上，这里只画控件（+ 小字提示）。
  return (
    <div className={`${s.mf} ${error ? s.err : ""}`} role="group" aria-labelledby={`${id}-l`} aria-describedby={error ? `${id}-msg` : undefined} aria-invalid={error ? true : undefined} data-match-field={id}>
      {bare ? <span className={s.srOnly} id={`${id}-l`}>{label}</span> : <div className={s.mfL} id={`${id}-l`}>{label}{small ? <small>{small}</small> : null}{inferred !== undefined ? <span className={s.inf}>{t(matchCopy.inferred)}</span> : null}</div>}
      {children}
      {inferred && !bare ? <div className={s.basis}>{fill(t(matchCopy.basis), { t: inferred })}</div> : null}
      {line ? <div className={s.basis}>{line}</div> : null}
      {error ? <div className={s.errline} id={`${id}-msg`}>{error}</div> : null}
    </div>
  );
}

function Hl({ text, query }: { text: string; query: string }) {
  const parts = splitHit(text, query);
  return parts ? <>{parts[0]}<span className={s.hl}>{parts[1]}</span>{parts[2]}</> : <>{text}</>;
}

/** 关掉：点外面、Esc。 */
function useDismiss(open: boolean, ref: React.RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const down = (event: MouseEvent) => { if (ref.current && !ref.current.contains(event.target as Node)) close(); };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [open, ref, close]);
}

/** 公司做什么：已选标签（第一个带「主营」）+ 原位变输入框的搜索下拉（A3）。 */
function BusinessBox({ disabled, id, ids, lang, onChange, t }: { disabled: boolean; id: string; ids: string[]; lang: MatchLang; onChange: (ids: string[]) => void; t: MatchT }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [browse, setBrowse] = useState<string | "all" | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const listId = useId();
  const close = useMemo(() => () => { setOpen(false); setQuery(""); setBrowse(null); setActive(0); }, []);
  useDismiss(open, box, close);
  const hits = useMemo(() => searchCategories(query, lang), [query, lang]);
  const groups = useMemo(() => categoriesByIndustry(lang), [lang]);
  const full = ids.length >= MAX_BUSINESS_CATEGORIES;
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  const pick = (categoryId: string) => {
    if (ids.includes(categoryId)) return;
    const next = [...ids, categoryId].slice(0, MAX_BUSINESS_CATEGORIES);
    onChange(next);
    setQuery("");
    setActive(0);
    setBrowse(null);
    if (next.length >= MAX_BUSINESS_CATEGORIES) setOpen(false);
  };
  const browseRows = browse && browse !== "all" ? groups.find((group) => group.id === browse)?.categories ?? [] : [];
  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    const count = query.trim() ? hits.length : browseRows.length;
    if (!count) return;
    if (event.key === "ArrowDown") { event.preventDefault(); setActive((active + 1) % count); }
    if (event.key === "ArrowUp") { event.preventDefault(); setActive((active - 1 + count) % count); }
    if (event.key === "Enter") {
      event.preventDefault();
      const chosen = query.trim() ? hits[active]?.category.id : browseRows[active]?.id;
      if (chosen) pick(chosen);
    }
  };
  const row = (categoryId: string, label: ReactNode, sub: ReactNode, index: number) => {
    const picked = ids.includes(categoryId);
    return (
      <button key={categoryId} id={`${listId}-${index}`} type="button" role="option" aria-selected={index === active} className={`${s.res} ${index === active ? s.on : ""} ${picked ? s.picked : ""}`}
        onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setActive(index)} onClick={() => pick(categoryId)}>
        <span className={s.grow}><b>{label}</b><small>{sub}</small></span>
        <span className={s.resAdd} aria-hidden><Icon name={picked ? "check" : "plus"} size={16} /></span>
      </button>
    );
  };
  return (
    <div className={s.bzbox} ref={box}>
      {ids.map((categoryId, index) => (
        <span key={categoryId} className={`${s.tagx} ${index ? s.ord2 : ""}`}>
          {index === 0 && ids.length > 1 ? <span className={s.mk}>{t(matchCopy.main)}</span> : null}
          {categoryLabel(categoryId, lang)}
          <button type="button" disabled={disabled} aria-label={`${t(matchCopy.remove)}: ${categoryLabel(categoryId, lang)}`} onClick={() => onChange(ids.filter((item) => item !== categoryId))}><Icon name="x" size={16} /></button>
        </span>
      ))}
      {open ? (
        <span className={`${s.tagadd} ${s.focus}`}>
          <input ref={input} id={id} role="combobox" aria-expanded aria-controls={listId} aria-autocomplete="list" aria-activedescendant={query.trim() && hits.length ? `${listId}-${active}` : undefined}
            value={query} placeholder={t(matchCopy.searchPlaceholder)} onChange={(event) => { setQuery(event.target.value); setActive(0); setBrowse(null); }} onKeyDown={keys} />
        </span>
      ) : !full ? (
        <button type="button" id={id} className={s.tagadd} disabled={disabled} onClick={() => setOpen(true)} data-match-business-add="">
          <Icon name="search" size={16} />{t(ids.length ? matchCopy.searchMore : matchCopy.searchFirst)}
        </button>
      ) : null}
      {open ? (
        <div className={s.cmb} id={listId} role="listbox" aria-label={t(matchCopy.business)}>
          {query.trim() ? <>
            <div className={s.rsec}>{fill(t(matchCopy.results), { n: hits.length })}</div>
            {hits.length ? hits.map((hit, index) => {
              const other = otherLanguageLabel(hit, query, lang);
              const sub = hit.keyword ? <>{hit.industry} · {fill(t(matchCopy.keyword), { t: "" })}<Hl text={hit.keyword} query={query} /></> : other ? <>{hit.industry} · <Hl text={other} query={query} /></> : hit.industry;
              return row(hit.category.id, <Hl text={hit.label} query={query} />, sub, index);
            }) : <div className={s.none}>{t(matchCopy.noResults)}</div>}
          </> : browse && browse !== "all" ? <>
            <button type="button" className={s.browse} onMouseDown={(event) => event.preventDefault()} onClick={() => { setBrowse("all"); setActive(0); }}><Icon name="left" size={16} />{groups.find((group) => group.id === browse)?.label}</button>
            {browseRows.map((category, index) => row(category.id, category.labels[lang], groups.find((group) => group.id === browse)?.label ?? "", index))}
          </> : browse === "all" ? groups.map((group) => (
            <button key={group.id} type="button" className={s.browse} onMouseDown={(event) => event.preventDefault()} onClick={() => { setBrowse(group.id); setActive(0); }}>{group.label}<span className={s.n2}>{group.categories.length}</span><Icon name="right" size={16} /></button>
          )) : null}
          {!browse ? <button type="button" className={`${s.browse} ${s.foot}`} onMouseDown={(event) => event.preventDefault()} onClick={() => { setBrowse("all"); setActive(0); }} data-match-browse="">
            <Icon name="grid" size={16} />{t(matchCopy.browse)}<span className={s.n2}>{CATEGORY_COUNT}</span><Icon name="right" size={16} />
          </button> : null}
        </div>
      ) : null}
    </div>
  );
}

/** 行业多选（≤3）：已选实线、候选虚线（点了才加入）、最后一个「其他行业」打开行业搜索。 */
function IndustryTogs({ addLabel, candidates, disabled, id, ids, lang, onChange, t }: { addLabel: string; candidates: string[]; disabled: boolean; id: string; ids: string[]; lang: MatchLang; onChange: (ids: string[]) => void; t: MatchT }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrap = useRef<HTMLDivElement | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const close = useMemo(() => () => { setOpen(false); setQuery(""); }, []);
  useDismiss(open, wrap, close);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  const full = ids.length >= MAX_CUSTOMER_INDUSTRIES;
  const rows = useMemo(() => searchIndustries(query, lang), [query, lang]);
  const add = (industryId: string) => {
    if (ids.includes(industryId) || full) return;
    const next = [...ids, industryId];
    onChange(next);
    if (next.length >= MAX_CUSTOMER_INDUSTRIES) close();
  };
  return (
    <div className={s.anchor} ref={wrap}>
      <div className={s.togs}>
        {ids.map((industryId) => (
          <button key={industryId} type="button" className={`${s.tog} ${s.on}`} aria-pressed disabled={disabled} onClick={() => onChange(ids.filter((item) => item !== industryId))}>
            <Icon name="check" size={16} />{anyIndustryLabel(industryId, lang)}
          </button>
        ))}
        {full ? null : candidates.map((industryId) => (
          <button key={industryId} type="button" className={`${s.tog} ${s.ai}`} aria-pressed={false} disabled={disabled} onClick={() => add(industryId)} data-match-candidate={industryId}>
            <Icon name="plus" size={16} />{anyIndustryLabel(industryId, lang)}
          </button>
        ))}
        {full ? null : <button type="button" id={id} className={`${s.tog} ${s.add}`} disabled={disabled} aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="plus" size={16} />{addLabel}</button>}
      </div>
      {open ? (
        <div className={s.cmb} role="dialog" aria-label={addLabel}>
          <div className={s.sin}><Icon name="search" size={16} /><input ref={input} value={query} placeholder={t(matchCopy.industrySearch)} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); close(); } if (event.key === "Enter" && rows[0]) { event.preventDefault(); add(rows[0].id); } }} /></div>
          {rows.length ? rows.map((row) => {
            const picked = ids.includes(row.id);
            return (
              <button key={row.id} type="button" className={`${s.res} ${picked ? s.picked : ""}`} onClick={() => (picked ? onChange(ids.filter((item) => item !== row.id)) : add(row.id))}>
                <span className={s.grow}><b><Hl text={row.parent ? row.label : fill(t(matchCopy.wholeIndustry), { t: row.label })} query={query} /></b>{row.parent ? <small>{row.parent}</small> : null}</span>
                <span className={s.resAdd} aria-hidden><Icon name={picked ? "check" : "plus"} size={16} /></span>
              </button>
            );
          }) : <div className={s.none}>{t(matchCopy.noResults)}</div>}
        </div>
      ) : null}
    </div>
  );
}

export function MatchFieldsEditor({ disabled = false, draft, errors = [], idPrefix, inferred, lang, onChange, only, t }: MatchFieldsEditorProps) {
  const visible = visibleMatchFields(draft);
  const shown = only ? visible.filter((key) => key === only) : visible;
  const id = (key: MatchFieldKey) => matchFieldTarget(idPrefix, key);
  const error = (key: MatchFieldKey) => (key !== "customers" && errors.includes(key) ? t(FIELD_ERROR[key]) : undefined);
  const inf = (key: MatchFieldKey) => inferred[STORED_FIELD[key]];
  const derived = derivedIndustryLabel(draft.businessCategoryIds, lang);
  const pickIdentity = (code: ProfileIdentityCode) => onChange({ identity: code });
  const toggleStage = (code: ProfileInvestStageCode) => onChange({ investStages: draft.investStages.includes(code) ? draft.investStages.filter((item) => item !== code) : PROFILE_INVEST_STAGE_CODES.filter((item) => item === code || draft.investStages.includes(item)) });
  const field = (key: MatchFieldKey): ReactNode => {
    switch (key) {
      case "identity":
        return (
          <Mf key={key} bare={Boolean(only)} id={id(key)} label={t(FIELD_LABEL[key])} inferred={inf(key)} error={error(key)} t={t}>
            <div className={s.togs} role="radiogroup" aria-labelledby={`${id(key)}-l`}>
              {PROFILE_IDENTITY_CODES.map((code, index) => {
                const on = draft.identity === code;
                return (
                  <button key={code} id={index === 0 ? id(key) : undefined} type="button" role="radio" aria-checked={on} disabled={disabled} className={`${s.tog} ${on ? s.on : ""}`} onClick={() => pickIdentity(code)}>
                    {on ? <Icon name="check" size={16} /> : null}{identityLabel(code, lang)}
                  </button>
                );
              })}
            </div>
          </Mf>
        );
      case "business":
        return (
          <Mf key={key} bare={Boolean(only)} id={id(key)} label={t(FIELD_LABEL[key])} small={t(matchCopy.businessSmall)} inferred={inf(key)} error={error(key)} t={t}
            line={derived ? <span className={s.derived} data-match-derived="">{fill(t(matchCopy.derived), { t: derived })}</span> : undefined}>
            <BusinessBox disabled={disabled} id={id(key)} ids={draft.businessCategoryIds} lang={lang} t={t} onChange={(ids) => onChange({ businessCategoryIds: ids })} />
          </Mf>
        );
      case "sellsTo":
        return (
          <Mf key={key} bare={Boolean(only)} id={id(key)} label={t(FIELD_LABEL[key])} inferred={inf(key)} error={error(key)} t={t}>
            <div className={s.seg3} role="radiogroup" aria-labelledby={`${id(key)}-l`}>
              {PROFILE_SELLS_TO_CODES.map((code: ProfileSellsToCode, index) => (
                <button key={code} id={index === 0 ? id(key) : undefined} type="button" role="radio" aria-checked={draft.sellsTo === code} disabled={disabled} className={draft.sellsTo === code ? s.on : ""} onClick={() => onChange({ sellsTo: code })}>{sellsToLabel(code, lang)}</button>
              ))}
            </div>
          </Mf>
        );
      case "customers":
      case "investIndustries": {
        const customers = key === "customers";
        return (
          <Mf key={key} bare={Boolean(only)} id={id(key)} label={t(FIELD_LABEL[key])} small={t(matchCopy.upTo3)} inferred={inf(key)} error={error(key)} t={t}>
            <IndustryTogs addLabel={t(customers ? matchCopy.otherIndustry : matchCopy.addIndustry)} candidates={customers ? customerCandidates(draft.businessCategoryIds, draft.customerIndustryIds) : []}
              disabled={disabled} id={id(key)} ids={draft.customerIndustryIds} lang={lang} t={t} onChange={(ids) => onChange({ customerIndustryIds: ids })} />
          </Mf>
        );
      }
      case "investStages":
        return (
          <Mf key={key} bare={Boolean(only)} id={id(key)} label={t(FIELD_LABEL[key])} inferred={inf(key)} error={error(key)} t={t}>
            <div className={s.togs}>
              {PROFILE_INVEST_STAGE_CODES.map((code, index) => {
                const on = draft.investStages.includes(code);
                return (
                  <button key={code} id={index === 0 ? id(key) : undefined} type="button" aria-pressed={on} disabled={disabled} className={`${s.tog} ${on ? s.on : ""}`} onClick={() => toggleStage(code)}>
                    {on ? <Icon name="check" size={16} /> : null}{stageLabel(code, lang)}
                  </button>
                );
              })}
            </div>
          </Mf>
        );
    }
  };
  return <>{shown.map(field)}</>;
}

/** 引导第①步的一组：分隔线 + 组标题 + 一行「只用于配对」+ 五项。 */
export function MatchFieldsGroup(props: MatchFieldsEditorProps) {
  return (
    <section className={s.mg} aria-labelledby={`${props.idPrefix}-mg-h`} data-match-group="">
      <h2 className={s.mgH} id={`${props.idPrefix}-mg-h`}>{props.t(matchCopy.group)}</h2>
      <div className={`${s.basis} ${s.priv}`}>{props.t(matchCopy.privacy)}</div>
      <MatchFieldsEditor {...props} />
    </section>
  );
}
