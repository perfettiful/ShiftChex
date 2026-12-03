// mermaid can't attach a class to an association line, which is what a UML
// association class needs. so the .mmd runs the association through a hidden
// class (J1, J2, ...) and hangs the association class off that, dashed. mermaid
// stops each line at the hidden box's edge, which leaves a gap. this draws the
// last bit of every line into the box's center so the association reads as one
// line again. node built-ins only

// a .mmd uses junctions if it declares a class like  class J1["&nbsp;"]
const usesJunctions = (source) => /^\s*class J\d+\["&nbsp;"\]/m.test(source);

function bridge(svg) {
  const bridges = [];
  const nodes = /id="[^"]*classId-(J\d+)-\d+"[^>]*transform="translate\(([-\d.]+), ([-\d.]+)\)"/g;
  for (const [, name, x, y] of svg.matchAll(nodes)) {
    const cx = Number(x), cy = Number(y);
    // every edge with that junction at one end, like id_Employee_J1_15 or id_J1_Role_16
    const edges = new RegExp(`<path[^>]*id="[^"]*_${name}_[^"]*"[^>]*>`, "g");
    for (const [tag] of svg.matchAll(edges)) {
      const d = tag.match(/ d="([^"]+)"/);
      if (!d) continue;
      const pts = [...d[1].matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
      const [a, b] = [pts[0], pts[pts.length - 1]];
      const dist = (p) => (p[0] - cx) ** 2 + (p[1] - cy) ** 2;
      const end = dist(a) < dist(b) ? a : b;
      const dash = /dashed|dotted/.test(tag) ? "stroke-dasharray:3;" : "";
      bridges.push(`<path d="M${end[0]},${end[1]}L${cx},${cy}" style="stroke:#3a3a3a;stroke-width:1px;fill:none;${dash}"/>`);
    }
  }
  const at = svg.lastIndexOf("</svg>");
  return svg.slice(0, at) + `<g class="junction-bridges">${bridges.join("")}</g>` + svg.slice(at);
}

// width and height of the drawing, from the viewBox
function size(svg) {
  const v = svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/);
  return { width: Math.ceil(Number(v[3])) + 2, height: Math.ceil(Number(v[4])) + 2 };
}

module.exports = { usesJunctions, bridge, size };
