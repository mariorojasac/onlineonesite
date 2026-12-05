// Netlify build: copies site/ to dist/ and fills in the site's public URL.
// The URL lives in one place: Netlify's URL variable (your primary domain,
// custom domain included), or SITE_URL if you set it to override.
// Source files use the placeholder https://SITE_URL.
import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { downloadStockPhotos } from "./stock-photos.mjs";

const url = (process.env.SITE_URL || process.env.URL || "http://localhost:8888").replace(/\/+$/, "");
const out = "dist";
rmSync(out, { recursive: true, force: true });
cpSync("site", out, { recursive: true });

let count = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(html|xml|txt)$/.test(name)) {
      const s = readFileSync(p, "utf8");
      if (s.includes("https://SITE_URL")) {
        writeFileSync(p, s.replaceAll("https://SITE_URL", url));
        count++;
      }
    }
  }
};
walk(out);
if (!process.env.SKIP_STOCK_PHOTOS) await downloadStockPhotos(join(out, "services", "img"));
console.log(`Built ${out}/ with site URL ${url} (${count} files updated)`);
