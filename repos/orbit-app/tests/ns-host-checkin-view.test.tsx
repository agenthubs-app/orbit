import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";

import { renderToHtml } from "./helpers/render";

test("offline kiosk shows pending labels and the supplied retry controls", async () => {
  const { NsHostCheckInView } = await import("../src/ns/pages/host-checkin/NsHostCheckInView");
  const { operationCheckInLabels } = await import("../src/ns/pages/host-checkin/checkin-labels");
  const { peopleCopy } = await import("../src/ns/pages/host-people/people-copy");
  const copy = operationCheckInLabels(peopleCopy("en"), (key) => key);
  const noop = () => undefined;
  const html = renderToHtml(<NsHostCheckInView copy={copy} q="" onSearch={noop} onRetry={noop}
    onScan={noop} vm={{
      subtitle: "Event", online: false,
      band: { label: copy.offline, title: "Pending", total: 1, filled: 0, pending: 1 },
      groups: [{ rows: [{ id: "alice", initial: "A", name: "Alice", detail: "Queue record",
        pending: copy.pending, action: { label: "Retry Alice", run: noop } }] }],
      recent: [],
    }} />);
  assert.match(html, /Check-ins are saved on this device/);
  assert.match(html, /Queue record/);
  assert.match(html, /Retry Alice/);
  assert.match(html, /kRetry/);
});
