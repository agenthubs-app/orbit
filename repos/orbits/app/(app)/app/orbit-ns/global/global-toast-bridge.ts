import { createToast, disarmOwner, pushToast, removeToast, type ToastInput, type ToastState } from "../../orbit-2026/ui/toast-model";

/** Page shells remount on navigation; shell toasts and their remaining time survive. */
export type NsToastEntry = ToastState & { source?: symbol; clock?: { remaining: number } };
export type NsToastSink = {
  show(input: ToastInput, owner: number, source: symbol): void;
  dismiss(source: symbol, id?: number): void;
  release(owner: number): void;
};
const EMPTY: NsToastEntry[] = [];
let stack: NsToastEntry[] = EMPTY;
let account: string | null | undefined;
const listeners = new Set<() => void>();
const publish = (next: NsToastEntry[]) => { stack = next; for (const listener of listeners) listener(); };
export const nsToastSnapshot = () => stack;
export const nsToastServerSnapshot = () => EMPTY;
export function subscribeNsToasts(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function setNsToastAccount(value: string | null | undefined) {
  if (account !== value) { account = value; publish(EMPTY); }
}
export function pushNsToast(input: ToastInput, owner: number, source?: symbol) {
  const toast: NsToastEntry = { ...createToast(input, owner), source };
  toast.clock = { remaining: toast.autoDismissMs ?? 0 };
  publish(pushToast(stack, toast));
  return toast.id;
}
export function dismissNsToast(id: number) { publish(removeToast(stack, id)); }
export function releaseNsToastOwner(owner: number) { publish(disarmOwner(stack, owner)); }
const shared: NsToastSink = {
  show: pushNsToast,
  dismiss: (source, id) => {
    const target = id ?? stack.filter(toast => toast.source === source).at(-1)?.id;
    if (target !== undefined) publish(stack.filter(toast => toast.id !== target || toast.source !== source));
  },
  release: releaseNsToastOwner,
};
let sink: NsToastSink | null = null;
export function installNsToastSink(): () => void {
  sink = shared;
  return () => { if (sink === shared) sink = null; };
}
export function nsToastSink(): NsToastSink | null { return sink; }
