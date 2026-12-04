// G2 · 設定一覧 / プロフィール / 編集 的文案与纯逻辑（View 不碰数据层）。
import type { OrbitLanguage } from '../../../api/contract/language';
import { settingsProfileNsCopy as ja } from '../../../i18n/ja/settingsProfileNs';
import { settingsProfileNsCopy as zh } from '../../../i18n/zh/settingsProfileNs';
import { settingsProfileNsCopy as en } from '../../../i18n/en/settingsProfileNs';
export const settingsProfileCopies = { ja, zh, en };
export type SettingsProfileCopy = { [K in keyof typeof ja]: string };
export const spCopy = (language: OrbitLanguage): SettingsProfileCopy => settingsProfileCopies[language];
export const spText = (text: string, params: Record<string, string | number>) => text.replace(/\{(\w+)\}/gu, (all, k: string) => params[k] === undefined ? all : String(params[k]));

/** 設定一覧：4 组（产品顺序），每组一张卡；路由 = D3a / D3b 已切好的子页（地址不变）。 */
export type SettingsIndexIcon = 'user' | 'settings' | 'star' | 'sparkle' | 'clock' | 'link' | 'msg' | 'calendar' | 'bell' | 'grid' | 'layers' | 'share' | 'book';
export interface SettingsIndexItem { key: keyof SettingsProfileCopy; icon: SettingsIndexIcon; href: string }
export const SETTINGS_INDEX_GROUPS: readonly (readonly SettingsIndexItem[])[] = [
  [{ key: 'profile', icon: 'user', href: '/profile' }, { key: 'account', icon: 'settings', href: '/account' }, { key: 'plan', icon: 'star', href: '/settings/plan' }],
  [{ key: 'iorbit', icon: 'sparkle', href: '/settings/iorbit' }, { key: 'tasks', icon: 'clock', href: '/settings/tasks' }],
  [{ key: 'integrations', icon: 'link', href: '/settings/integrations' }, { key: 'externalAi', icon: 'msg', href: '/settings/api' }, { key: 'schedule', icon: 'calendar', href: '/settings/schedule' }],
  [{ key: 'notifications', icon: 'bell', href: '/settings/notifications' }, { key: 'appearance', icon: 'grid', href: '/settings/appearance' }, { key: 'permissions', icon: 'layers', href: '/account/permissions' }, { key: 'exports', icon: 'share', href: '/account/exports' }, { key: 'help', icon: 'book', href: '/settings/help' }],
];
