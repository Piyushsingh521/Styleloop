import test from "node:test";
import assert from "node:assert/strict";
import { seed, decide, example, key } from "./engine.js";
const state = {
  items: seed.filter((x) => !x.price),
  profile: example,
  looks: [],
};
test("reuse before purchase, party remix and dress code gap", () => {
  const work = decide("Should I buy a black blazer for my interview?", state);
  assert.equal(work.action, "Rewear");
  assert.equal(work.options.length, 3);
  assert.ok(work.options[0].some((x) => x.type === "Blazer"));
  assert.equal(decide("rooftop birthday dinner", state).action, "Restyle");
  const wedding = decide("Sangeet under $90", state);
  assert.equal(wedding.action, "Purchase");
  assert.equal(wedding.options.length, 1);
  assert.ok(wedding.options[0][0].price <= 90);
  assert.equal(decide("Wedding under $30", state).options.length, 0);
  assert.equal(
    decide("Wedding", {
      ...state,
      items: [{ ...seed.at(-1), price: undefined }],
    }).action,
    "Rewear",
  );
});
test("negative feedback reranks repeat looks", () => {
  const prompt = "travel";
  const id = key(decide(prompt, state).options[0]);
  assert.notEqual(
    key(decide(prompt, { ...state, looks: [{ id, vote: -1 }] }).options[0]),
    id,
  );
});

import { week, followUp, evaluatePurchase } from "./stylePlan.js";
test("stylist follows a request and excludes laundry", () => {
  const next = followUp([
    { prompt: "interview" },
    { prompt: "skip the jacket" },
  ]);
  const plan = decide(next, state);
  assert.equal(plan.kind, "Work");
  assert.ok(plan.options.flat().every((x) => x.category !== "Outerwear"));
  const washed = {
    ...state,
    items: state.items.map((x) => ({ ...x, laundry: x.id === "18" })),
  };
  assert.ok(
    week(washed, []).every((d) => d.options.flat().every((x) => x.id !== "18")),
  );
  assert.equal(week(washed, []).length, 7);
  assert.equal(
    evaluatePurchase(seed[0], state.items, 100).verdict,
    "Rewear first",
  );
});

test("chat previews the chosen outfit and ignores invalid choices", () => {
  const base = decide("interview", state).options;
  const chosen = decide("interview", state, { occasion: "Work", choice: 1 });
  assert.deepEqual(chosen.options[0], base[1]);
  assert.deepEqual(decide("interview", state, { choice: 99 }).options, base);
});
