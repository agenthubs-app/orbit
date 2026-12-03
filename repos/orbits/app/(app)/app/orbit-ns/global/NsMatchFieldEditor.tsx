"use client";
import { useId, useMemo, useState } from "react";
import { I } from "../ns-ui";
import { go } from "../overlays/ns-overlay";
import { matchCopy, fill } from "../../orbit-2026/profile-match/match-fields-copy";
import { FIELD_LABEL, type MatchT } from "../../orbit-2026/profile-match/MatchFieldsEditor";
import { CATEGORY_COUNT, MAX_BUSINESS_CATEGORIES, MAX_CUSTOMER_INDUSTRIES, PROFILE_IDENTITY_CODES, PROFILE_INVEST_STAGE_CODES, PROFILE_SELLS_TO_CODES, anyIndustryLabel, categoriesByIndustry, categoryLabel, customerCandidates, derivedIndustryLabel, identityLabel, otherLanguageLabel, searchCategories, searchIndustries, sellsToLabel, splitHit, stageLabel, type MatchDraft, type MatchFieldKey, type MatchLang } from "../../orbit-2026/profile-match/match-fields-model";

/** Same catalogs, limits and patches as MatchFieldsEditor; markup is mfEdit in the new-style kit. */
export function NsMatchFieldEditor({ draft, field, lang, t, mobile, disabled, onChange, initialQuery = "", onQuery }: { draft: MatchDraft; field: MatchFieldKey; lang: MatchLang; t: MatchT; mobile: boolean; disabled: boolean; onChange(patch: Partial<MatchDraft>): void; initialQuery?: string; onQuery?(query:string):void }) {
 const [query,setQueryState]=useState(initialQuery);
 const setQuery=(value:string)=>{setQueryState(value);onQuery?.(value);};
 const [browse,setBrowse]=useState<string|null>(null);
 const [cursor,setCursor]=useState(0);
 const [focused,setFocused]=useState(Boolean(initialQuery));
 const id=useId();const prefix=mobile?"mwg":"gl";
 const business=field==="business";
 const groups=useMemo(()=>categoriesByIndustry(lang),[lang]);
 const hits=useMemo(()=>searchCategories(query,lang),[query,lang]);
 const industryHits=useMemo(()=>searchIndustries(query,lang),[query,lang]);
 const highlight=(text:string)=>{const parts=splitHit(text,query);return parts?<>{parts[0]}<em>{parts[1]}</em>{parts[2]}</>:text;};
 const choices=(items:{id:string;label:string;selected:boolean;run():void}[],radio=false)=> <div className={mobile?"mw-choice":"gl-togs"} role={radio?"radiogroup":undefined} aria-label={t(FIELD_LABEL[field])}>{items.map(item=><span key={item.id} className={mobile?`mw-chip${item.selected?" on":""}`:`gl-tog${item.selected?" on":""}`} {...go(item.run,disabled)} role={radio?"radio":"button"} aria-checked={radio?item.selected:undefined} aria-pressed={radio?undefined:item.selected}>{item.label}</span>)}</div>;
 if(field==="identity")return choices(PROFILE_IDENTITY_CODES.map(code=>({id:code,label:identityLabel(code,lang),selected:draft.identity===code,run:()=>onChange({identity:code})})),true);
 if(field==="sellsTo")return choices(PROFILE_SELLS_TO_CODES.map(code=>({id:code,label:sellsToLabel(code,lang),selected:draft.sellsTo===code,run:()=>onChange({sellsTo:code})})),true);
 if(field==="investStages")return choices(PROFILE_INVEST_STAGE_CODES.map(code=>({id:code,label:stageLabel(code,lang),selected:draft.investStages.includes(code),run:()=>onChange({investStages:draft.investStages.includes(code)?draft.investStages.filter(value=>value!==code):PROFILE_INVEST_STAGE_CODES.filter(value=>value===code||draft.investStages.includes(value))})})));
 const selected=business?draft.businessCategoryIds:draft.customerIndustryIds;
 const full=selected.length>=(business?MAX_BUSINESS_CATEGORIES:MAX_CUSTOMER_INDUSTRIES);
 const change=(ids:string[])=>onChange(business?{businessCategoryIds:ids}:{customerIndustryIds:ids});
 const pick=(value:string)=>{if(!full&&!selected.includes(value)){change([...selected,value]);setQuery("");setCursor(0);setBrowse(null);}};
 const choose=(value:string)=>{if(!business&&selected.includes(value))change(selected.filter(item=>item!==value));else pick(value);};
 const rows=business?(browse&&browse!=="all"?(groups.find(g=>g.id===browse)?.categories??[]).map(c=>({id:c.id,label:c.labels[lang],sub:groups.find(g=>g.id===browse)?.label??""})):query.trim()?hits.map(h=>{const other=otherLanguageLabel(h,query,lang);return {id:h.category.id,label:h.label,sub:h.keyword?<>{h.industry} · {fill(t(matchCopy.keyword),{t:""})}{highlight(h.keyword)}</>:other?<>{h.industry} · {highlight(other)}</>:h.industry};}):[]):industryHits.map(h=>({id:h.id,label:h.parent?h.label:fill(t(matchCopy.wholeIndustry),{t:h.label}),sub:h.parent}));
 const candidates=!business&&!query?customerCandidates(draft.businessCategoryIds,selected):[];
 return <>
  <div className={mobile?"mw-choice":"gl-togs"}>{selected.map(value=><span key={value} className={mobile?"mw-chip on":"gl-tog on"}>{business?categoryLabel(value,lang):anyIndustryLabel(value,lang)}<span aria-label={`${t(matchCopy.remove)}: ${business?categoryLabel(value,lang):anyIndustryLabel(value,lang)}`} {...go(()=>change(selected.filter(v=>v!==value)),disabled)}><I n="x"/></span></span>)}</div>
  {!full?<>
   <div className={`inp ns-srch${focused?" focus":""}`}><I n="search"/>{query||t(business?matchCopy.searchPlaceholder:matchCopy.industrySearch)}<input id={id} className="ns-srch-in" aria-label={t(FIELD_LABEL[field])} role="combobox" aria-expanded aria-controls={`${id}-list`} aria-activedescendant={rows[cursor]?`${id}-${cursor}`:undefined} autoFocus={Boolean(initialQuery)} value={query} disabled={disabled} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onChange={e=>{setQuery(e.target.value);setCursor(0);setBrowse(null);}} onKeyDown={e=>{if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();setCursor(v=>rows.length?(v+(e.key==="ArrowDown"?1:-1)+rows.length)%rows.length:0);}if(e.key==="Enter"&&rows[cursor]){e.preventDefault();pick(rows[cursor]!.id);}if(e.key==="Escape"){e.stopPropagation();setQuery("");setBrowse(null);}}}/></div>
   <div className={`${prefix}-mfres`} id={`${id}-list`} role="listbox" aria-label={t(FIELD_LABEL[field])}>
    {query?<>{mobile?<span className="cap">{fill(t(matchCopy.results),{n:rows.length})}</span>:<div className="cap">{fill(t(matchCopy.results),{n:rows.length})}</div>}{rows.map((r,i)=><div key={r.id} id={`${id}-${i}`} {...go(()=>choose(r.id),disabled||(business&&selected.includes(r.id)))} role="option" aria-selected={cursor===i} className={`r${!mobile&&cursor===i?" on":""}`} onMouseEnter={()=>setCursor(i)}><div className="tx"><b>{highlight(r.label)}</b><span>{r.sub}</span></div><I n={selected.includes(r.id)?"check":"plus"}/></div>)}</>:business&&browse?browse==="all"?groups.map(g=><div key={g.id} className="r" {...go(()=>setBrowse(g.id),disabled)}><div className="tx"><b>{g.label}</b></div><span className="n">{g.categories.length}</span><I n="right"/></div>):<><div className="r" {...go(()=>setBrowse("all"))}><I n="left"/><div className="tx"><b>{t(matchCopy.back)}</b></div></div>{rows.map(r=><div key={r.id} className="r" {...go(()=>choose(r.id),disabled||(business&&selected.includes(r.id)))}><div className="tx"><b>{r.label}</b><span>{r.sub}</span></div><I n="plus"/></div>)}</>:null}
    {business?<div className="r" {...go(()=>{setBrowse("all");setQuery("");},disabled)}><I n="grid"/><div className="tx"><b>{t(matchCopy.browse)}</b></div><span className="n">{CATEGORY_COUNT}</span><I n="right"/></div>:candidates.map(c=><div className="r" key={c} {...go(()=>pick(c),disabled)}><div className="tx"><b>{anyIndustryLabel(c,lang)}</b></div><I n="plus"/></div>)}
   </div>
  </>:null}
  {business&&selected.length?<span className="bs">{fill(t(matchCopy.derived),{t:derivedIndustryLabel(selected,lang)})}</span>:null}
 </>;
}
