const Repository = require("../persistence/repository");
const RuleFactory = require("./RuleFactory");
const RuleEngine = require("./RuleEngine");
const ScheduleController = require("./ScheduleController");
const SwapController = require("./SwapController");
const AvailabilityController = require("./AvailabilityController");
const ReportController = require("./ReportController");
const SessionController = require("./SessionController");
const EventBus = require("./events");
const { subscribe } = require("./observers");
const { InAppNotifier } = require("../services/notifier");

// db: sqlite file path, or ":memory:" for tests. defaults to data/shiftchex.db.
// notifier: how people get told about things. defaults to notices in the app
function buildApp({ db, notifier } = {}) {
  const repo = new Repository(db);
  notifier = notifier || new InAppNotifier(repo);
  const events = new EventBus();
  const engine = new RuleEngine(RuleFactory.rulesFor());
  const schedule = new ScheduleController(repo, engine, events);
  const swaps = new SwapController(repo, engine, events);
  const availability = new AvailabilityController(repo);
  const report = new ReportController(repo);
  const session = new SessionController(repo, schedule, swaps);
  subscribe(events, repo, notifier);

  return { repo, events, engine, notifier, schedule, swaps, availability, report, session, file: repo.file };
}
module.exports = { buildApp };
