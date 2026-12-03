// State pattern: one object for each SwapRequest status. SwapRequest passes every
// move to its current state, so which moves are allowed lives here instead of in
// if statements in the controllers. the status string is still what gets saved,
// and it picks the state object when a swap is loaded

// what a state says when it doesn't allow a move
const REFUSED = {
  claim: "Somebody else already claimed that one.",
  withdraw: "That swap is already closed.",
  decide: "Nothing to decide.",
  cancel: "That swap is already closed.",
};

const close = (swap, status, on) => { swap.status = status; swap.decidedOn = on; };

class SwapState {
  constructor(name) { this.name = name; }
  // still waiting on someone
  isOpen() { return false; }
  // null if this state allows the move, otherwise why not
  refuses(move) { return REFUSED[move]; }
  claim() { this.#wrong("claim"); }
  withdraw() { this.#wrong("withdraw"); }
  approve() { this.#wrong("approve"); }
  deny() { this.#wrong("deny"); }
  cancel() { this.#wrong("cancel"); }
  #wrong(move) { throw new Error(`can't ${move} a swap that's ${this.name}`); }
}

class Posted extends SwapState {
  constructor() { super("posted"); }
  isOpen() { return true; }
  refuses(move) { return ["claim", "withdraw", "cancel"].includes(move) ? null : super.refuses(move); }
  claim(swap, employeeId) { swap.claimedBy = employeeId; swap.status = "claimed"; }
  withdraw(swap, on) { close(swap, "withdrawn", on); }
  cancel(swap, on) { close(swap, "cancelled", on); }
}

class Claimed extends SwapState {
  constructor() { super("claimed"); }
  isOpen() { return true; }
  refuses(move) {
    if (move === "withdraw") return "Someone already claimed it, so it's with the manager now.";
    return ["decide", "cancel"].includes(move) ? null : super.refuses(move);
  }
  approve(swap, on) { close(swap, "approved", on); }
  deny(swap, on) { close(swap, "denied", on); }
  cancel(swap, on) { close(swap, "cancelled", on); }
}

// approved, denied, withdrawn and cancelled are the end. nothing moves them
class Closed extends SwapState {}

const STATES = Object.fromEntries([new Posted(), new Claimed(),
  ...["approved", "denied", "withdrawn", "cancelled"].map((n) => new Closed(n))].map((s) => [s.name, s]));

module.exports = { STATES, SwapState };
