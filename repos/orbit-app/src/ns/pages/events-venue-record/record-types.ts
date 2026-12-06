import type { NsContactIconName } from '../../contact-components';
export type RecordTab = 'groups' | 'recs' | 'people';
export interface RecordPerson {
    id: string;
    a: string;
    seed?: string | null;
    name: string;
    org: string;
    sub: string;
    wanted: boolean;
    recommended: boolean;
    known: boolean;
    addedHere: boolean;
    contactId: string | null;
    quote: string;
    why: string;
    checkedIn?: boolean;
    tables: {
        round: number;
        table: string;
    }[];
    showRecommendation?: boolean;
    mobileQuote?: string;
    mobileWhy?: string;
    memo?: string | null;
}
export interface RecordRound {
    round: number;
    table: string;
    seat: string;
    range: string;
    theme: string;
    why: string;
    people: RecordPerson[];
}
export interface RecordOther {
    round: number;
    tables: {
        table: string;
        theme: string;
        count: number;
        members: RecordPerson[];
        preview?: string;
        mobilePreview?: string;
    }[];
}
export interface RecordRow {
    label: string;
    value: string;
    icon: NsContactIconName;
    small?: string;
}
export interface RecordDetail {
    answers: RecordRow[];
    contacts: RecordRow[];
}
export interface RecordVM {
    /** Absent when the record projection has no question metadata. */
    questionCount?: number;
    eventId: string;
    title: string;
    short: string;
    date: string;
    range: string;
    venue: string;
    cover: string | null;
    total: number;
    checkedIn: boolean;
    people: RecordPerson[];
    recs: RecordPerson[];
    rounds: RecordRound[];
    others: RecordOther[];
    wanted: RecordPerson[];
    acquaintances: RecordPerson[];
    counts: {
        met: number;
        known: number;
        wanted: number;
        wantedTotal: number;
    };
    fixture?: {
        details: Record<string, RecordDetail>;
        mobileSkeletons?: number;
        avatars?: RecordPerson[];
        totalPages?: number;
    };
}
export interface RecordFilters {
    q: string;
    shared: boolean;
    wanted: boolean;
    outside: boolean;
}
