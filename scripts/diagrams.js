// renders diagrams/mmd/**/*.mmd to diagrams/images/**/*.png with the shared theme.
// the folders under images/ match the ones under mmd/
//   npm run diagrams                     all of them
//   npm run diagrams -- erd patterns/    only paths that contain erd or patterns/
//   DIAGRAM_SCALE=2 npm run diagrams     smaller files (default is 4x, sharp when zoomed or printed)
// uses mermaid-cli through npx, so nothing gets added to package.json.
// first run downloads it (and chromium, unless chrome is already installed)
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { pathToFileURL } = require("url");
const { trim } = require("./trim-png");
const { usesJunctions, bridge, size } = require("./bridge-junctions");

const ROOT = path.join(__dirname, "..", "diagrams");
const SRC = path.join(ROOT, "mmd");
const OUT = path.join(ROOT, "images");
const CLI = "@mermaid-js/mermaid-cli@12";
const SCALE = Number(process.env.DIAGRAM_SCALE) || 4;

// use the chrome that's already installed instead of downloading another one
const CHROME = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/google-chrome",
].find((p) => p && fs.existsSync(p));

const env = { ...process.env };
const args = ["-c", path.join(ROOT, "mermaid.config.json"), "-C", path.join(ROOT, "mermaid.css"),
              "-s", String(SCALE), "-b", "white"];
if (CHROME) {
  const config = path.join(os.tmpdir(), "shiftchex-puppeteer.json");
  fs.writeFileSync(config, JSON.stringify({ executablePath: CHROME, args: ["--no-sandbox"] }));
  args.push("-p", config);
  env.PUPPETEER_SKIP_DOWNLOAD = "1";
}

// every .mmd under mmd/, as a path relative to it, like "models/erd.mmd"
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? walk(path.join(dir, d.name)) : d.name.endsWith(".mmd") ? [path.join(dir, d.name)] : []);
const only = process.argv.slice(2);
const files = walk(SRC).map((f) => path.relative(SRC, f).split(path.sep).join("/"))
  .filter((f) => !only.length || only.some((o) => f.includes(o))).sort();

// diagrams with association classes (see bridge-junctions.js) go through svg, get
// their lines joined, and are screenshotted with chrome at the same scale
function renderWithJunctions(src, out) {
  const svgFile = path.join(os.tmpdir(), `shiftchex-${process.pid}.svg`);
  const run = spawnSync("npx", ["-y", CLI, "-q", "-i", src, "-o", svgFile, ...args],
    { env, encoding: "utf8", shell: process.platform === "win32" });
  if (run.status !== 0) return run;
  const svg = bridge(fs.readFileSync(svgFile, "utf8"));
  fs.writeFileSync(svgFile, svg);
  const { width, height } = size(svg);
  const html = path.join(os.tmpdir(), `shiftchex-${process.pid}.html`);
  fs.writeFileSync(html, `<html><body style="margin:0;background:#fff"><img src="${pathToFileURL(svgFile)}"` +
    ` style="display:block;width:${width}px;height:${height}px"></body></html>`);
  const shot = spawnSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars",
    `--force-device-scale-factor=${SCALE}`, `--window-size=${width},${height}`,
    `--screenshot=${out}`, pathToFileURL(html).href], { encoding: "utf8" });
  fs.rmSync(svgFile, { force: true });
  fs.rmSync(html, { force: true });
  return shot;
}

let failed = 0;
for (const file of files) {
  const rel = file.replace(/\.mmd$/, ".png");
  const out = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const src = path.join(SRC, file);
  // without chrome it still renders, just with a gap where each association class hangs
  const junctions = CHROME && usesJunctions(fs.readFileSync(src, "utf8"));
  const run = junctions ? renderWithJunctions(src, out)
    : spawnSync("npx", ["-y", CLI, "-q", "-i", src, "-o", out, ...args],
      { env, encoding: "utf8", shell: process.platform === "win32" });
  if (run.status === 0) {
    // the same 20px margin on every side, whatever the scale
    trim(out, 20 * SCALE);
    console.log(`  ${file} -> images/${rel}`);
  } else {
    failed++;
    console.log(`x ${file}\n${(run.stderr || run.stdout).trim()}`);
  }
}
console.log(`${files.length - failed} rendered${failed ? `, ${failed} failed` : ""}`);
process.exit(failed ? 1 : 0);
