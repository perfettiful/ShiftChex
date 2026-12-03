const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { SwapRequest } = require("../src/domain");

// the State pattern on SwapRequest. each status only allows its own moves
const swap = (status) => new SwapRequest({ id: "w", shiftId: "s", postedBy: "e1", claimedBy: status === "posted" ? null : "e2", status, postedOn: "2026-10-05" });
const MOVES = ["claim", "withdraw", "decide", "cancel"];
const allowed = (sw) => MOVES.filter((m) => !sw.refuses(m));

describe("swap states", () => {
  test("posted can be claimed, withdrawn or cancelled", () => {
    assert.deepEqual(allowed(swap("posted")), ["claim", "withdraw", "cancel"]);
    assert.equal(swap("posted").refuses("decide"), "Nothing to decide.");
  });

  test("claimed waits on the manager, so the poster can't take it back", () => {
    assert.deepEqual(allowed(swap("claimed")), ["decide", "cancel"]);
    assert.match(swap("claimed").refuses("withdraw"), /with the manager/);
    assert.match(swap("claimed").refuses("claim"), /already claimed/);
  });

  test("approved, denied, withdrawn and cancelled allow nothing", () => {
    for (const status of ["approved", "denied", "withdrawn", "cancelled"]) {
      assert.deepEqual(allowed(swap(status)), [], status);
      assert.ok(!swap(status).isOpen(), status);
    }
    assert.ok(swap("posted").isOpen() && swap("claimed").isOpen());
  });

  test("each move sets the new status, and closing it records the date", () => {
    const sw = swap("posted");
    sw.claim("e3");
    assert.equal(sw.status, "claimed");
    assert.equal(sw.claimedBy, "e3");
    sw.approve("2026-10-06");
    assert.deepEqual([sw.status, sw.decidedOn], ["approved", "2026-10-06"]);

    const w = swap("posted");
    w.withdraw("2026-10-06");
    assert.deepEqual([w.status, w.decidedOn], ["withdrawn", "2026-10-06"]);
    const d = swap("claimed");
    d.deny("2026-10-07");
    assert.equal(d.status, "denied");
    const c = swap("claimed");
    c.cancel("2026-10-07");
    assert.equal(c.status, "cancelled");
  });

  test("forcing a move a state doesn't allow throws instead of saving nonsense", () => {
    assert.throws(() => swap("approved").claim("e3"), /can't claim/);
    assert.throws(() => swap("posted").approve("2026-10-06"), /can't approve/);
  });
});
