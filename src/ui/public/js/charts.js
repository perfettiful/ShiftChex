// small charts for the coverage and labor report (UC-11). plain SVG, no library.
// each one takes the numbers the report already has and returns an <svg>
import { money } from "./format.js";

const NS = "http://www.w3.org/2000/svg";
const svg = (tag, attrs = {}, ...kids) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) n.setAttribute(k, v);
  kids.flat(Infinity).forEach((c) => c != null && n.append(c?.nodeType ? c : document.createTextNode(c)));
  return n;
};
const frame = (w, h, label, ...kids) =>
  svg("svg", { viewBox: `0 0 ${w} ${h}`, role: "img", "aria-label": label, class: "chart" }, svg("title", {}, label), ...kids);
const weekday = (date) => new Date(date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" });
// a round number just above the biggest value, so the gridlines land on nice numbers
const niceMax = (v) => {
  if (v <= 0) return 1;
  const step = 10 ** Math.floor(Math.log10(v));
  return [1, 1.5, 2, 2.5, 5, 10].map((m) => m * step).find((n) => n >= v);
};

// labor cost each day, with a dashed line for an even share of the week's budget
// (the section heading says how much that is). days over that share are amber
export function laborByDay(days, budget) {
  const W = 480, H = 220, L = 52, R = 10, T = 16, B = 30;
  const share = budget / 7;
  const top = niceMax(Math.max(share, ...days.map((d) => d.cost)) * 1.1);
  const y = (v) => T + (H - T - B) * (1 - v / top);
  const slot = (W - L - R) / days.length, bw = slot * 0.6;
  const grid = [0, 0.5, 1].map((f) => [
    svg("line", { x1: L, x2: W - R, y1: y(top * f), y2: y(top * f), class: "c-grid" }),
    svg("text", { x: L - 6, y: y(top * f) + 4, class: "c-axis", "text-anchor": "end" }, money(top * f)),
  ]);
  const bars = days.map((d, i) => {
    const x = L + i * slot + (slot - bw) / 2;
    return [
      svg("rect", { x, y: y(d.cost), width: bw, height: Math.max(0, y(0) - y(d.cost)), rx: 3,
                    class: "c-bar " + (d.cost > share ? "warn" : "") }),
      d.cost ? svg("text", { x: x + bw / 2, y: y(d.cost) - 4, class: "c-value", "text-anchor": "middle" }, money(d.cost)) : null,
      svg("text", { x: x + bw / 2, y: H - 10, class: "c-axis", "text-anchor": "middle" }, d.shifts ? weekday(d.date) : `${weekday(d.date)} (closed)`),
    ];
  });
  const line = svg("line", { x1: L, x2: W - R, y1: y(share), y2: y(share), class: "c-target" });
  return frame(W, H, `Labor cost by day against an even share of the ${money(budget)} budget`, grid, bars, line);
}

// shifts filled and still open, each day
export function coverageByDay(days) {
  const W = 480, H = 220, L = 34, R = 10, T = 16, B = 30;
  const top = niceMax(Math.max(1, ...days.map((d) => d.shifts)));
  const y = (v) => T + (H - T - B) * (1 - v / top);
  const slot = (W - L - R) / days.length, bw = slot * 0.6;
  const grid = [0, 0.5, 1].map((f) => [
    svg("line", { x1: L, x2: W - R, y1: y(top * f), y2: y(top * f), class: "c-grid" }),
    svg("text", { x: L - 6, y: y(top * f) + 4, class: "c-axis", "text-anchor": "end" }, String(Math.round(top * f))),
  ]);
  const bars = days.map((d, i) => {
    const x = L + i * slot + (slot - bw) / 2;
    const open = d.open.length;
    return [
      svg("rect", { x, y: y(d.filled), width: bw, height: y(0) - y(d.filled), class: "c-bar" }),
      open ? svg("rect", { x, y: y(d.shifts), width: bw, height: y(d.filled) - y(d.shifts), class: "c-bar bad" }) : null,
      d.shifts ? svg("text", { x: x + bw / 2, y: y(d.shifts) - 4, class: "c-value", "text-anchor": "middle" }, `${d.filled}/${d.shifts}`) : null,
      svg("text", { x: x + bw / 2, y: H - 10, class: "c-axis", "text-anchor": "middle" }, weekday(d.date)),
    ];
  });
  return frame(W, H, "Shifts filled and open by day", grid, bars);
}

// everyone's hours for the week, with a tick at their own limit (overtime, or the
// part-time cap). red is over, amber is close
export function hoursByPerson(people) {
  const W = 1000, row = 26, L = 140, R = 70, T = 8;
  const H = T + people.length * row + 8;
  const top = niceMax(Math.max(1, ...people.map((p) => Math.max(p.hours, p.limit))));
  const x = (v) => L + (W - L - R) * (v / top);
  const rows = people.map((p, i) => {
    const cy = T + i * row;
    return [
      svg("text", { x: L - 8, y: cy + 15, class: "c-axis", "text-anchor": "end" }, p.name),
      svg("rect", { x: L, y: cy + 5, width: x(p.hours) - L, height: row - 10, rx: 3,
                    class: "c-bar " + (p.status === "over" ? "bad" : p.status === "near" ? "warn" : "") }),
      svg("line", { x1: x(p.limit), x2: x(p.limit), y1: cy + 2, y2: cy + row - 2, class: "c-limit" }),
      svg("text", { x: x(Math.max(p.hours, p.limit)) + 6, y: cy + 15, class: "c-value" }, `${p.hours}h`),
    ];
  });
  return frame(W, H, "Hours this week for each person, against their limit", rows);
}
