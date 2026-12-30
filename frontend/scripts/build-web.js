// Builds the website into dist/ (npm run build:web; Netlify runs the same). After Expo's own export it adds what
// a real site needs: the service worker with the list of files, the headers and the redirects.
const { execSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");

if (fs.existsSync(path.join(root, ".env"))) process.loadEnvFile(path.join(root, ".env"));
if (!process.env.EXPO_PUBLIC_API_URL) throw new Error("EXPO_PUBLIC_API_URL (the server's address) is not set");
const api = new URL(process.env.EXPO_PUBLIC_API_URL).origin;

execSync("npx expo export --platform web --output-dir dist", { cwd: root, stdio: "inherit" });

const listFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const full = path.join(dir, item.name);
    return item.isDirectory() ? listFiles(full) : [full];
  });

// Fonts of packages land in assets/node_modules, a folder name hosts skip when publishing.
const packages = path.join(dist, "assets", "node_modules");
if (fs.existsSync(packages)) {
  fs.renameSync(packages, path.join(dist, "assets", "packages"));
  for (const file of listFiles(dist).filter((name) => /\.(js|css|html|json)$/.test(name))) {
    const text = fs.readFileSync(file, "utf8");
    if (text.includes("assets/node_modules")) fs.writeFileSync(file, text.replaceAll("assets/node_modules", "assets/packages"));
  }
}

// --- service worker
const files = listFiles(dist)
  .map((file) => ({ file, url: `/${path.relative(dist, file).split(path.sep).join("/")}` }))
  .filter(({ url }) => !url.endsWith(".map") && !/^\/(sw\.js|metadata\.json|_headers|_redirects)$/.test(url))
  .sort((a, b) => (a.url < b.url ? -1 : 1));
const worker = fs.readFileSync(path.join(__dirname, "service-worker.js"), "utf8");
const hash = crypto.createHash("sha256").update(worker);
files.forEach(({ file, url }) => hash.update(url).update(fs.readFileSync(file)));
const version = hash.digest("hex").slice(0, 16);
const urls = files.map(({ url }) => (url === "/index.html" ? "/" : url));
fs.writeFileSync(
  path.join(dist, "sw.js"),
  worker.replace("__VERSION__", () => version).replace("__FILES__", () => JSON.stringify(urls, null, 2))
);

// --- headers and redirects, in Netlify's format
// Only the site's own code may run, and it may talk only to our server and the picture storage: the sign-in token kept
// in the browser has nowhere to leak. Styles are inline in React Native for Web.
const policy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https://res.cloudinary.com https://api.cloudinary.com",
  `connect-src 'self' data: blob: ${api} https://res.cloudinary.com https://api.cloudinary.com`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");
fs.writeFileSync(
  path.join(dist, "_headers"),
  `/*
  Content-Security-Policy: ${policy}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Strict-Transport-Security: max-age=31536000
/_expo/static/*
  Cache-Control: public, max-age=31536000, immutable
/sw.js
  Cache-Control: no-cache
`
);
// Every address opens the app; a missing script of an old build must stay "not found", not turn into the page.
fs.writeFileSync(path.join(dist, "_redirects"), "/_expo/* /404.html 404\n/assets/* /404.html 404\n/* /index.html 200\n");
fs.rmSync(path.join(dist, "metadata.json"), { force: true });

const size = files.reduce((sum, { file }) => sum + fs.statSync(file).size, 0);
console.log(`Site ${version}: ${files.length} files, ${(size / 1024 / 1024).toFixed(1)} MB, server ${api}`);
