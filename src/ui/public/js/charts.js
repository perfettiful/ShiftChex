// small charts for the coverage and labor report (UC-11). plain SVG, no library.
// each chart takes numbers the report already has and returns the <svg> plus a
// legend, so it can go straight into a card
import { el } from "./dom.js";
import { money } from "./format.js";

const NS = "http://www.w3.org/2000/svg";
const svg = (tag, attrs = {}, ...kids) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v);
  kids.flat(Infinity).forEach((c) => c != null && n.append(c?.nodeType ? c : document.createTextNode(c)));
  return n;
};
const frame = (w, h, label, ...kids) =>
  svg("svg", { viewBox: `0 0 ${w} ${h}`, role: "img", "aria-label": label, class: "chart" }, svg("title", {}, label), ...kids);

const RADIUS = 4;
// phones get narrower drawings, so the text stays readable after the SVG scales down
const narrow = () => window.matchMedia("(max-width: 640px)").matches;
// every bar is rounded only at the end away from the axis, so it sits flat on it
const columnPath = (x, y, w, h, r = RADIUS) => {
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h}Z`;
};
const barPath = (x, y, w, h, r = RADIUS) => {
  r = Math.min(r, h / 2, w);
  return `M${x},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x}Z`;
};
const flat = (x, y, w, h) => `M${x},${y}H${x + w}V${y + h}H${x}Z`;
const shape = (d, cls, tip) => svg("path", { d, class: `c-bar ${cls}`.trim() }, svg("title", {}, tip));

// gridlines on round numbers: about four steps of 1, 2, 2.5 or 5 times a power of ten
function ticks(max) {
  const rough = Math.max(max, 1) / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough);
  const top = Math.ceil(Math.max(max, 1) / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}

const at = (date) => new Date(date + "T12:00:00");
const weekday = (date) => at(date).toLocaleDateString("en-US", { weekday: "short" });
const monthDay = (date) => `${at(date).getMonth() + 1}/${at(date).getDate()}`;

// the shared frame for the two day charts: gridlines, axis labels and a baseline
function dayAxes({ W, H, L, R, T, B, values, format, days }) {
  const tick = ticks(Math.max(...values));
  const top = tick.at(-1);
  const y = (v) => T + (H - T - B) * (1 - v / top);
  const slot = (W - L - R) / days.length;
  const grid = tick.map((v) => [
    v ? svg("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: "c-grid" }) : null,
    svg("text", { x: L - 8, y: y(v), class: "c-axis", "text-anchor": "end", "dominant-baseline": "middle" }, format(v)),
  ]);
  const labels = days.map((d, i) => {
    const cx = L + i * slot + slot / 2;
    return svg("text", { x: cx, y: H - B + 18, class: "c-axis", "text-anchor": "middle" },
      svg("tspan", { class: "c-day" }, weekday(d.date)),
      svg("tspan", { x: cx, dy: 14 }, d.shifts ? monthDay(d.date) : "closed"));
  });
  const base = svg("line", { x1: L, x2: W - R, y1: y(0), y2: y(0), class: "c-base" });
  return { y, slot, grid, labels, base };
}
const valueLabel = (x, y, text) =>
  svg("text", { x, y, class: "c-value", "text-anchor": "middle" }, text);

function legend(items) {
  return el("div", { class: "chart-key" }, items.map(([kind, label]) =>
    el("span", {}, el("i", { class: `swatch ${kind}` }), label)));
}

// labor cost each day against an even share of the week's budget (the dashed line).
// days over that share are amber
export function laborByDay(days, budget) {
  const W = narrow() ? 360 : 520, H = 250, L = 50, R = 8, T = 22, B = 40;
  const share = budget / 7;
  const { y, slot, grid, labels, base } = dayAxes({ W, H, L, R, T, B, days,
    values: [share * 1.08, ...days.map((d) => d.cost * 1.08)], format: (v) => money(v) });
  const bw = Math.min(40, slot * 0.6);
  const bars = days.map((d, i) => {
    const x = L + i * slot + (slot - bw) / 2;
    if (!d.cost) return null;
    const over = d.cost > share;
    return shape(columnPath(x, y(d.cost), bw, y(0) - y(d.cost)), over ? "warn" : "",
      `${weekday(d.date)} ${monthDay(d.date)}: ${money(d.cost)}${over ? `, ${money(d.cost - share)} over an even share` : ""}`);
  });
  // a label that would sit on the dashed line moves just above it
  const lineY = y(share);
  const labelY = (v) => {
    const at = y(v) - 7;
    // the text runs from about 9 above its baseline to just below it
    return lineY >= at - 11 && lineY <= at + 2 ? lineY - 5 : at;
  };
  const values = days.map((d, i) => (d.cost ? valueLabel(L + i * slot + slot / 2, labelY(d.cost), money(d.cost)) : null));
  const line = svg("line", { x1: L, x2: W - R, y1: y(share), y2: y(share), class: "c-target" });
  return [
    // the line goes behind the bars and their labels so it never runs through a number
    frame(W, H, `Labor cost by day against an even share of the ${money(budget)} budget`, grid, line, base, bars, values, labels),
    legend([["", "Labor that day"], ["warn", "Over an even share"], ["dash", `Even share, ${money(share)} a day`]]),
  ];
}

// shifts each day, filled ones in blue with the open ones stacked on top in red
export function coverageByDay(days) {
  const W = narrow() ? 360 : 520, H = 250, L = 34, R = 8, T = 22, B = 40, GAP = 2;
  const { y, slot, grid, labels, base } = dayAxes({ W, H, L, R, T, B, days,
    values: days.map((d) => d.shifts * 1.08), format: String });
  const bw = Math.min(40, slot * 0.6);
  const bars = days.map((d, i) => {
    const x = L + i * slot + (slot - bw) / 2;
    const open = d.shifts - d.filled;
    const tip = `${weekday(d.date)} ${monthDay(d.date)}: ${d.filled} of ${d.shifts} filled` + (open ? `, ${open} open` : "");
    if (!d.shifts) return null;
    if (!open) return shape(columnPath(x, y(d.filled), bw, y(0) - y(d.filled)), "", tip);
    return [
      d.filled ? shape(flat(x, y(d.filled), bw, y(0) - y(d.filled)), "", tip) : null,
      shape(columnPath(x, y(d.shifts), bw, y(d.filled) - y(d.shifts) - (d.filled ? GAP : 0)), "bad", tip),
    ];
  });
  const values = days.map((d, i) => (d.shifts ? valueLabel(L + i * slot + slot / 2, y(d.shifts) - 7, `${d.filled}/${d.shifts}`) : null));
  return [
    frame(W, H, "Shifts filled and open by day", grid, base, bars, values, labels),
    legend([["", "Filled"], ["bad", "Open"]]),
  ];
}

// everyone's hours on a track, with a tick at their own limit (overtime, or the
// part-time cap). amber is close to it, red is over
export function hoursByPerson(people) {
  const small = narrow();
  const W = small ? 360 : 1000, ROW = small ? 26 : 30, BAR = small ? 12 : 14;
  const L = small ? 92 : 150, R = small ? 40 : 64, T = 6, B = 30;
  const H = T + people.length * ROW + B;
  const tick = ticks(Math.max(...people.map((p) => Math.max(p.hours, p.limit))));
  const top = tick.at(-1);
  const x = (v) => L + (W - L - R) * (v / top);
  const bottom = T + people.length * ROW;
  const grid = tick.map((v) => [
    v ? svg("line", { x1: x(v), x2: x(v), y1: T, y2: bottom, class: "c-grid" }) : null,
    svg("text", { x: x(v), y: bottom + 18, class: "c-axis", "text-anchor": "middle" }, `${v}h`),
  ]);
  const rows = people.map((p, i) => {
    const cy = T + i * ROW + (ROW - BAR) / 2;
    const tone = p.status === "over" ? "bad" : p.status === "near" ? "warn" : "";
    return [
      svg("text", { x: L - 12, y: cy + BAR / 2, class: "c-name", "text-anchor": "end", "dominant-baseline": "middle" }, p.name),
      svg("path", { d: barPath(L, cy, x(top) - L, BAR, BAR / 2), class: "c-track" }),
      p.hours ? shape(barPath(L, cy, x(p.hours) - L, BAR, BAR / 2), tone,
        `${p.name}: ${p.hours} of ${p.limit} hours${p.partTime ? " (part time)" : ""}`) : null,
      svg("line", { x1: x(p.limit), x2: x(p.limit), y1: cy - 4, y2: cy + BAR + 4, class: "c-limit" }),
      svg("text", { x: W - 4, y: cy + BAR / 2, class: `c-value ${tone}`, "text-anchor": "end", "dominant-baseline": "middle" }, `${p.hours}h`),
    ];
  });
  return [
    frame(W, H, "Hours this week for each person, against their limit", grid, rows),
    legend([["", "Fine"], ["warn", "Close to their limit"], ["bad", "Over"], ["tick", "Their limit"]]),
  ];
}
