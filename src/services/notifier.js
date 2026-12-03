// how people get told about things. the rest of the app only calls notify(),
// so sending texts or email later is a new class here and one line in wiring.js

class Notifier {
  notify(employeeId, text) { throw new Error("Notifier.notify isn't implemented"); }
}

// what we do now: save a notice the employee sees in the app
class InAppNotifier extends Notifier {
  constructor(repo) { super(); this.repo = repo; }
  notify(employeeId, text) {
    this.repo.addNotice({ id: this.repo.nextId("notice"), employeeId, text, createdOn: this.repo.today() });
  }
}

module.exports = { Notifier, InAppNotifier };
