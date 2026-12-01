import { accountAppearancePreferenceSchema, accountAppearancePreferenceSaveReceiptSchema } from "../../../../../../shared/api-schema/account-appearance-preference";
import type { AccountAppearancePreferenceSaveInput } from "../../../../../../features/account-appearance/contract";
import type { AccountAppearancePreferenceContract } from "../../../../../../shared/contract/account-appearance-preference";
const endpoint = "/api/account/appearance-preference";
/** A failed read must never invent a version for the next write. */
export async function readNsAppearancePreference(fetcher: typeof fetch = fetch): Promise<AccountAppearancePreferenceContract> {
 const response=await fetcher(endpoint,{cache:"no-store"});const body=await response.json();
 const parsed=accountAppearancePreferenceSchema.safeParse(body.data);
 if(!response.ok||body.success!==true||!parsed.success)throw Error("Appearance read unavailable");
 return parsed.data as AccountAppearancePreferenceContract;
}
/** A lost response is unconfirmed; retry the same mutationId. */
export async function saveNsAppearancePreference(input: AccountAppearancePreferenceSaveInput,fetcher: typeof fetch=fetch) {
 const response=await fetcher(endpoint,{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({accent:input.accent,background:input.background,expectedUpdatedAt:input.expectedUpdatedAt,mutationId:input.mutationId})});
 if(response.status===409)return {state:"conflict" as const};
 const body=await response.json();const parsed=accountAppearancePreferenceSaveReceiptSchema.safeParse(body.data);
 if(!response.ok||body.success!==true||!parsed.success||parsed.data.mutationId!==input.mutationId||parsed.data.accent!==input.accent||parsed.data.background!==input.background)throw Error("Appearance save unconfirmed");
 return {state:"saved" as const,receipt:parsed.data};
}
