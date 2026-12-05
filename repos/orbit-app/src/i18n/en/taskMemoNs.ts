export const taskMemoNsEn = {
  title: "Memos", back: "Tasks", search: "Search memos", filter: "Filter", kind: "Type", order: "Sort", updatedOrder: "Recently updated",
  all: "All", meeting: "Meeting", free: "Free note", voice: "Voice note", plan: "Plan",
  week: "This week", last: "Last week", older: "Earlier", add: "Add a memo", edit: "Edit", editTitle: "Edit memo",
  titleField: "Title", body: "Body", related: "Related", none: "No links", updated: "Updated {date}",
  range: "1–{count} of {total}", people: "People: {count}", events: "Events: {count}",
  planUse: "Count as a plan conversation", planRequirements: "Requires a meeting memo with one contact",
  mentionChoose: "Choose a person or event to mention", mentionPerson: "People", mentionEvent: "Events",
  mentionHint: "Type @ in the memo to link to a person or event",
  fromMemo: "From this memo", sample: "Sample", canDo: "What you can record",
  sampleInfo: "Write down what you discussed and promised. Use those notes for tasks and plan points.",
  samples: [
    ["Meeting with Takahashi", "@Misaki Takahashi · Promises"],
    ["People I met at SaaS Summit", "@SaaS Summit · Names"],
    ["Meeting with Ito", "Count as a plan conversation"],
  ],
  tiles: [
    ["Meeting", "Record what you discussed and promised"],
    ["Free note", "Keep ideas or lists"],
    ["Link people and events", "Type @ in the memo to add a link"],
    ["Count toward a plan", "Log a meeting with one contact as a conversation"],
  ],
} as const;

const flatten = (value: unknown, path: string): [string, string][] =>
  typeof value === "string" ? [[path, value]]
    : value && typeof value === "object" ? Object.entries(value).flatMap(([key, entry]) => flatten(entry, `${path}.${key}`))
      : [];
export const taskMemoNs = Object.fromEntries(flatten(taskMemoNsEn, "taskMemoNs"));
