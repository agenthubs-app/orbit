import ja from '../../../i18n/ja/eventsVenueRecordNs';
import zh from '../../../i18n/zh/eventsVenueRecordNs';
import en from '../../../i18n/en/eventsVenueRecordNs';
export type RecordCopyKey = keyof typeof ja extends `eventsVenueRecordNs.${infer K}` ? K : never;
export function recordCopy(language: 'ja' | 'zh' | 'en', key: RecordCopyKey, p: Record<string, string | number> = {}): string {
    const text = ({ ja, zh, en }[language] as Record<string, string>)[`eventsVenueRecordNs.${key}`] ?? '';
    return text.replace(/\{(\w+)\}/gu, (all, k: string) => p[k] === undefined ? all : String(p[k]));
}
