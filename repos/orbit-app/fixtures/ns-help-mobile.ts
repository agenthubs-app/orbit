export const nsHelpFixture = (board: number) => board === 35
  ? { query: "請求書", fixtureFocus: true, canMail: false }
  : { query: "", fixtureFocus: false, canMail: true };
