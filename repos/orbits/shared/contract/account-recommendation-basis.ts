// Owner: Web G1e; consumers: Web settings and App (sync:contract pending on App side).
// GET/PUT /api/account/recommendation-basis. No onboarding gate.
export type AccountRecommendationBasisCode = "plan" | "supply_demand";
export interface AccountRecommendationBasisPreferenceContract {
  basis: AccountRecommendationBasisCode;
  /** null until explicitly saved. Default: plan (settings board #10). */
  updatedAt: string | null;
}
export interface AccountRecommendationBasisPreferenceSaveReceiptContract {
  basis: AccountRecommendationBasisCode;
  mutationId: string;
  updatedAt: string;
}
