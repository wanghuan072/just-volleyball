import { readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tdk } from "../seo/tdk.js";
import { guides } from "../data/guide-articles.ts";

const json = async file => JSON.parse(await readFile(file, "utf8"));
const skins = [...await json("data/skins.json"), ...await json("data/community-skins.json")];
const evidence = await json("data/preset-evidence.json");
const renders = await json("data/portrait-renders.json");
const published = skins.filter(skin => evidence[skin.slug]?.crcValid && evidence[skin.slug]?.resourceMatch && renders.items.some(item => item.slug === skin.slug));
const skinDetailUrls = new Set(published.map(skin => `/skins/${skin.slug}/`));
const legal = await json("data/legal.json");
const { price, priceFetchedAt } = await json("data/steam-snapshot.json");
let old = {};
try { old = await json("seo/page-dates.json"); } catch { /* First content baseline. */ }
const today = new Date().toISOString().slice(0, 10);
const records = {};
const modelPaths = (await readdir("public/models/locker", { recursive: true }))
  .map(file => file.replaceAll("\\", "/"))
  .filter(file => /\.(glb|json|png)$/.test(file))
  .sort()
  .map(file => "public/models/locker/" + file);
const modelHashes = Promise.all(modelPaths.map(async path =>
  createHash("sha256").update(await readFile(path)).digest("hex")
));
async function record(url, file, content) {
  // A campaign placement does not change the article or its lastmod.
  const page = (await readFile(file, "utf8"))
    .replace(/^import \{ PVEarnSlot \} from "@\/components\/pvearn-slot";\r?\n/m, "")
    .replace(/(?:^ +)?<PVEarnSlot \/>(?:\r?\n)?/gm, "")
    .replace(/^import \{ PromoBanner \} from "@\/components\/promo-banner";\r?\n/m, "")
    .replace(/^ +<PromoBanner placement="[^"]+" \/>\r?\n/gm, "");
  // Visible content can change in a shared component or image without changing
  // the route file. Keep these dependencies local to the affected page family.
  const dependencies = ["app/layout.tsx", "components/chrome.tsx", "components/shared.tsx"];
  if (url === "/characters/shop/" || url === "/tools/locker/") dependencies.push("data/cosmetic-updates.json");
  if (url === "/" || url === "/tools/") dependencies.push("components/tool-cards.tsx", "styles/tools.module.css");
  if (url === "/tools/") dependencies.push("styles/tools-hero.module.css");
  if (url === "/" || url.startsWith("/skins/")) dependencies.push("components/portrait-image.tsx");
  if (url.startsWith("/skins/")) dependencies.push("components/catalog.tsx");
  if (url === "/guides/how-to-get-chips/") dependencies.push("components/chip-budget.tsx");
  const skinDetail = skinDetailUrls.has(url);
  if (skinDetail) dependencies.push("components/skin-appearance.tsx", "components/appearance-controls.tsx", "components/accessory-cost.tsx", "data/locker-catalog.json", "data/shop-catalog.json");
  if (url === "/tools/locker/") dependencies.push("components/locker-studio.tsx", "components/preview-orbit.tsx", "lib/orbit-atlas.ts");
  if (url === "/characters/shop/") dependencies.push("components/shop-catalog.tsx", "components/preview-orbit.tsx", "lib/orbit-atlas.ts");
  const usesPreview = skinDetail || ["/tools/locker/", "/characters/shop/"].includes(url);
  if (usesPreview) {
    dependencies.push("components/skin-stage.tsx", "lib/shop-look.ts");
    dependencies.push("components/local-player-preview.tsx", "data/accessory-hair-fit.json", "lib/local-face.ts", "lib/local-look.ts", "public/models/locker/index.json");
    dependencies.push("public/fonts/VarsityTeam-Bold.otf");
  }
  const sources = await Promise.all(dependencies.map(async path => {
    if (path.startsWith("public/")) return createHash("sha256").update(await readFile(path)).digest("hex");
    const source = await readFile(path, "utf8");
    // Ignore preset-specific drawing adjustments on unrelated skin pages.
    // Shop and Locker can load any look, so they still track the whole renderer.
    if (skinDetail && path === "components/local-player-preview.tsx") {
      const adjustment = source.match(/^    \/\/ Portrait adjustments: (.+)\r?\n[\s\S]*?^    \/\/ End portrait adjustments\r?\n/m);
      if (adjustment && !adjustment[1].split(" ").includes(content[0].slug)) {
        return source.replace(adjustment[0], "").replace("paintFace(face)", "paintFace(config)").replace("numberInk ?? ", "");
      }
    }
    // Promotional inventory is not a change to the page's editorial content.
    const layout = path === "app/layout.tsx"
      ? source
          .replace(/        <Script\s+id="pvuv"[^>]*\/>\r?\n/, "")
      : source;
    return path === "app/layout.tsx" ? layout.replace(/      <head>\r?\n        <script\r?\n          id="google-adsense"[\s\S]*?      <\/head>\r?\n/, "").replace(/^import Script from "next\/script";\r?\n/m, "").replace(/        <Script id="(?:google-tag-manager|make-this-better)"[\s\S]*?        <\/Script>\r?\n/g, "").replace(/^  verification: \{ other: \{ "msvalidate\.01": "[A-F0-9]+" \} \},\r?\n/m, "") : source;
  }));
  if (usesPreview) sources.push(...await modelHashes);
  const input = JSON.stringify([page, content, sources]);
  const images = [...new Set(input.match(/\/images\/[a-zA-Z0-9_./-]+\.(?:png|jpg|jpeg|webp|svg)/g) ?? [])].sort();
  const assetHashes = await Promise.all(images.map(async image => {
    try { return [image, createHash("sha256").update(await readFile("public" + image)).digest("hex")]; }
    catch (error) {
      // Archived source fields can name unpublished assets; restored files must
      // still alter the fingerprint. Published references are checked by verify:build.
      if (error.code === "ENOENT") return [image, "unpublished"];
      throw error;
    }
  }));
  const fingerprint = createHash("sha256").update(JSON.stringify([input, assetHashes])).digest("hex");
  records[url] = { lastModified: old[url]?.fingerprint === fingerprint ? old[url].lastModified : today, fingerprint };
}
for (const [url, seo] of Object.entries(tdk)) {
  let file = url === "/" ? "app/page.tsx" : "app" + url + "page.tsx";
  let content = seo;
  if (url.startsWith("/legal/")) {
    file = "app/legal/[slug]/page.tsx";
    content = [seo, legal[url.split("/")[2]]];
  }
  if (["/", "/updates/", "/price/"].includes(url)) content = [content, price, priceFetchedAt];
  if (["/price/", "/discord/", "/mobile/"].includes(url)) file = "app/[slug]/page.tsx";
  if (["/skins/anime/", "/skins/haikyuu/"].includes(url)) file = "app/skins/[slug]/page.tsx";
  if (url === "/") content = [content, published.slice(0, 6), guides.map(({ slug, shortTitle, description, icon }) => ({ slug, shortTitle, description, icon })), (await json("data/updates.json")).slice(0, 3)];
  if (url === "/skins/") content = [content, published];
  if (url === "/skins/anime/" || url === "/skins/haikyuu/") {
    const tag = url.split("/")[2];
    content = [content, published.filter(skin => skin.tags.some(value => value.toLowerCase() === tag))];
  }
  if (url === "/guides/") content = [content, guides.map(guide => ({ slug: guide.slug, title: guide.title, description: guide.description, image: guide.image, category: guide.category }))];
  if (url === "/updates/") content = [content, await json("data/updates.json"), await json("data/website-changelog.json")];
  if (url === "/characters/shop/") content = [content, await json("data/shop-catalog.json")];
  if (url === "/characters/" || url === "/tools/locker/") content = [content, await json("data/locker-catalog.json")];
  if (url === "/customization/") content = [content, await json("data/extracted-assets.json")];
  if (url === "/characters/spectators/") content = [content, await json("data/game-character-art.json")];
  await record(url, file, content);
}
for (const guide of guides) await record("/guides/" + guide.slug + "/", "app/guides/[slug]/page.tsx", guide);
for (const skin of published) await record("/skins/" + skin.slug + "/", "app/skins/[slug]/page.tsx", [skin, evidence[skin.slug], renders.items.find(item => item.slug === skin.slug)]);
await writeFile("seo/page-dates.json", JSON.stringify(records, null, 2) + "\n");
console.log("Tracked meaningful content dates for", Object.keys(records).length, "canonical pages.");
