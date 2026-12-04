import type { HostMatchingResponse } from "../../../api/contract/host-console";

export function matchingPermissions(data: HostMatchingResponse) {
  const draft = data.state === "draft";
  const mayPublish = draft && Boolean(data.generationId) && data.event.capabilities.includes("generation.publish");
  return {
    generate: (draft || data.state === "none") && data.event.capabilities.includes("generation.run")
      && data.applied >= data.minimumApplied && data.generationsUsed < data.generationsLimit,
    move: mayPublish,
    publish: mayPublish,
  };
}
