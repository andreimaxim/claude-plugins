import assert from "node:assert/strict";
import { test } from "node:test";
import { isShipped } from "./order.ts";

test("isShipped returns true only when shipped", () => {
  assert.equal(isShipped({ id: "1", legacyStatus: "shipped" }), true);
  assert.equal(isShipped({ id: "2", legacyStatus: "pending" }), false);
});
