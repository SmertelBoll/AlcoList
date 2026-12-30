// Serves dist/ the way Netlify does (its _headers and _redirects), to check the built site on this computer:
// npm run serve:web -- 8083
const fs = require("fs");
const http = require("http");
const path = require("path");
const zlib = require("zlib");

const dist = path.resolve(__dirname, "..", "dist");
const port = Number(process.argv[2]) || 8083;
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", json: "application/json", webmanifest: "application/manifest+json", png: "image/png", ico: "image/x-icon", ttf: "font/ttf" };

// "/a/*" matches everything under /a/. Read on every request, so a new build is served without a restart.
const matches = (rule, url) => (rule.endsWith("*") ? url.startsWith(rule.slice(0, -1)) : rule === url);
const readLines = (name) => fs.readFileSync(path.join(dist, name), "utf8").split("\n").filter((line) => line.trim());

http
  .createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    let applies = false;
    for (const line of readLines("_headers")) {
      if (!line.startsWith(" ")) applies = matches(line.trim(), url);
      else if (applies) res.setHeader(line.slice(0, line.indexOf(":")).trim(), line.slice(line.indexOf(":") + 1).trim());
    }
    if (!res.hasHeader("Cache-Control")) res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");

    let file = path.join(dist, url === "/" ? "index.html" : url);
    let status = 200;
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      const [, target, code] = readLines("_redirects").map((line) => line.split(" ")).find(([rule]) => matches(rule, url));
      status = Number(code);
      file = path.join(dist, target);
    }
    if (!fs.existsSync(file)) return res.writeHead(status).end("Not found");
    res.writeHead(status, { "Content-Type": TYPES[path.extname(file).slice(1)] || "application/octet-stream", "Content-Encoding": "gzip" });
    fs.createReadStream(file).pipe(zlib.createGzip()).pipe(res);
  })
  .listen(port, () => console.log(`http://localhost:${port}`));
