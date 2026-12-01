import { accountRecommendationBasisPreferenceSchema, accountRecommendationBasisPreferenceSaveReceiptSchema } from "../../shared/api-schema/account-recommendation-basis";
import type { AccountRecommendationBasisPreferenceContract, AccountRecommendationBasisPreferenceSaveReceiptContract } from "../../shared/contract/account-recommendation-basis";
import type { AccountRecommendationBasisPreferenceSaveInput } from "./contract";
const endpoint = "/api/account/recommendation-basis";
export async function readAccountRecommendationBasis(fetcher: typeof fetch = fetch) {
 const response = await fetcher(endpoint, {cache:"no-store"});
 const body = await response.json();
 const parsed = accountRecommendationBasisPreferenceSchema.safeParse(body.data);
 if (!response.ok || body.success !== true || !parsed.success) throw Error("Recommendation basis read unavailable");
 return parsed.data as AccountRecommendationBasisPreferenceContract;
}
/** Keep the exact request on a lost response. Conflict requires a new version and a new mutation. */
export async function saveAccountRecommendationBasis(input: AccountRecommendationBasisPreferenceSaveInput, fetcher: typeof fetch = fetch) {
 const response = await fetcher(endpoint, {method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({basis:input.basis,expectedUpdatedAt:input.expectedUpdatedAt,mutationId:input.mutationId})});
 if (response.status === 409) return {state:"conflict" as const};
 const body = await response.json();
 const parsed = accountRecommendationBasisPreferenceSaveReceiptSchema.safeParse(body.data);
 if (!response.ok || body.success !== true || !parsed.success || body.data.basis !== input.basis || parsed.data.mutationId !== input.mutationId) throw Error("Recommendation basis save unconfirmed");
 return {state:"saved" as const,receipt:parsed.data as AccountRecommendationBasisPreferenceSaveReceiptContract};
}
