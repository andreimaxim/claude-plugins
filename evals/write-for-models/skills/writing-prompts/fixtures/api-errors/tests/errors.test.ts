import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getUser } from "../src/routes/users.ts";
import { cancelOrder } from "../src/routes/orders.ts";

describe("API error responses", () => {
  it("returns 404 JSON on missing user", () => {
    const res = getUser(new Map(), "usr_missing");
    assert.equal(res.status, 404);
    assert.equal(res.headers["content-type"], "application/json");
    assert.deepEqual(JSON.parse(res.body), { error: "User not found", code: "USER_NOT_FOUND" });
  });

  it("returns 409 JSON when cancelling a shipped order", () => {
    const orders = new Map([["ord_1", { id: "ord_1", userId: "usr_1", status: "shipped" as const }]]);
    const res = cancelOrder(orders, "ord_1");
    assert.equal(res.status, 409);
    assert.deepEqual(JSON.parse(res.body), {
      error: "Cannot cancel a shipped order",
      code: "ORDER_ALREADY_SHIPPED",
    });
  });
});
