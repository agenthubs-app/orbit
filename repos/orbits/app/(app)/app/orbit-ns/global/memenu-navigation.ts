/** Profile is reached from any primary page, so its back action follows history. */
export function returnFromProfile(router: { back(): void; replace(href: string): void }, historyLength: number): void {
  if (historyLength > 1) router.back();
  else router.replace("/app/home");
}
