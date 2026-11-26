const { test } = require("node:test");
const assert = require("node:assert/strict");
const P = require("../extension/spotlight-rotation.js");
test("Spotlight uses approved pool size: below 40 retains both invitations, 40+ retains one", () => {
  for (const n of [0, 1, 2, 10, 20, 39, undefined, -1, "40"])
    assert.equal(P.invitationCount(n), 2);
  for (const n of [40, 41, 10000]) assert.equal(P.invitationCount(n), 1);
});
test("each loaded cycle interleaves both invitations for a small pool, and only invitation zero for a large pool", () => {
  for (const n of [1, 2, 3, 10, 20, 39, 40, 41, 10000])
    for (const cap of [20, 40]) {
      const size = P.cycleSize(n, cap),
        slots = Array.from({ length: size }, (_, i) =>
          P.afterReal(i + 1, n, cap),
        ).flat();
      assert.deepEqual(slots, n < 40 ? [0, 1] : [0]);
      assert.equal(size, Math.min(n, cap));
    }
  assert.deepEqual(P.afterReal(0, 1), []);
});
test("small libraries never need duplicate real cards to reach a batch capacity; two invitations split the midpoint and end", () => {
  assert.equal(P.cycleSize(10, 40), 10);
  assert.deepEqual(P.afterReal(5, 10), [0]);
  assert.deepEqual(P.afterReal(10, 10), [1]);
  assert.deepEqual(P.afterReal(20, 10000, 20), [0]);
  assert.deepEqual(P.afterReal(1, undefined), [0, 1]);
});
