const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const wiring = require("../src/application/wiring");
const { buildApp } = require("./helpers");
const { hashPassword, checkPassword } = require("../src/services/password");

// the technical services: password hashing and how people get told about things
describe("password", () => {
  test("a password checks against its own hash and nothing else", () => {
    const stored = hashPassword("hunter2");
    assert.ok(checkPassword("hunter2", stored));
    assert.ok(!checkPassword("hunter3", stored));
    assert.ok(!checkPassword("hunter2", "not a hash"));
  });
});

describe("notifier", () => {
  test("by default a notice is saved for the employee to see in the app", () => {
    const app = buildApp();
    const before = app.repo.notices().length;
    app.notifier.notify("e1", "hello");
    const all = app.repo.notices();
    assert.equal(all.length, before + 1);
    assert.ok(all.some((n) => n.employeeId === "e1" && n.text === "hello"));
  });

  test("swapping in a different notifier changes where notices go and nothing else", () => {
    const sent = [];
    const notifier = { notify: (employeeId, text) => sent.push({ employeeId, text }) };
    const app = wiring.buildApp({ db: ":memory:", notifier });
    const before = app.repo.notices().length;
    assert.ok(app.schedule.unpublish("p1").ok);
    assert.ok(sent.length > 0, "everyone on the week hears about it");
    assert.equal(app.repo.notices().length, before, "nothing went to the in-app notices");
    assert.match(app.repo.audit().at(-1).what, /back to draft/, "the audit log still gets written");
  });
});
