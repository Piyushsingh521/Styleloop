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
