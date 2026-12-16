// Builds a real, separate page for every article so search engines can index them.
// Run by GitHub Actions (see .github/workflows/build-pages.yml). Needs Node 18+.
import fs from "node:fs";

const BASE = "https://siddhantwrites10.github.io/Reading-room";
const API = "https://myraaawhcndgpiezamol.supabase.co/rest/v1";
const KEY = "sb_publishable_Q_jVFVX5G7ss6xnZ473HxA_fXpPkVcA"; // publishable key: safe to be public

const get = async (path) => {
  const r = await fetch(API + path, { headers: { apikey: KEY } });
  if (!r.ok) throw new Error(path + " -> " + r.status + " " + (await r.text()));
  return r.json();
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = (t) =>
  String(t).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim()
    .replace(/[\s_-]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "") || "article";
const fd = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const short = (s, n) => { s = String(s ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s; };

const CSS = `:root{--bg:#FAF6EE;--card:#fff;--ink:#3B271C;--mute:#7A6858;--line:#E2D6C2;--beige:#EDE3D2;--acc:#5A3A28;--onacc:#FAF6EE}
@media(prefers-color-scheme:dark){:root{--bg:#1E1612;--card:#2A1F19;--ink:#F3EADB;--mute:#B8A790;--line:#443629;--beige:#33271E;--acc:#E3C9A5;--onacc:#1E1612}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.7 Inter,system-ui,sans-serif}
.wrap{max-width:720px;margin:0 auto;padding:0 20px}
h1,h2{font-family:"Cormorant Garamond",Georgia,serif;font-weight:600;line-height:1.15}h1{font-size:clamp(2rem,6vw,3rem);margin:.2em 0}
header{border-bottom:1px solid var(--line);padding:18px 0;font-size:.9rem}header a{color:var(--ink);margin-right:14px}
.brand{font:600 1.5rem "Cormorant Garamond",Georgia,serif;text-decoration:none}
.kick{color:var(--mute);font-size:.72rem;letter-spacing:.16em;text-transform:uppercase;margin:34px 0 0}.meta{color:var(--mute);font-size:.85rem}
article p{font:1.12rem/1.85 Georgia,serif}.lead{font-style:italic}
.btn{display:inline-block;background:var(--acc);color:var(--onacc);padding:10px 18px;border-radius:3px;text-decoration:none;margin:24px 0}
.row{padding:18px 0;border-top:1px solid var(--line)}.row a{color:var(--ink)}
footer{border-top:1px solid var(--line);margin-top:40px;padding:22px 0;color:var(--mute);font-size:.82rem}`;

const page = ({ title, desc, url, body, ld }) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="The Reading Room"><meta property="og:type" content="${ld ? "article" : "website"}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Inter:wght@400;500&display=swap" rel="stylesheet">
<style>${CSS}</style>${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` : ""}
</head><body>
<header><div class="wrap"><a class="brand" href="${BASE}/">The Reading Room</a><a href="${BASE}/articles/">All articles</a></div></header>
<main class="wrap">${body}</main>
<footer><div class="wrap">© The Reading Room · <a href="${BASE}/">Home</a></div></footer>
</body></html>
`;

const [rows, owners] = await Promise.all([
  get("/articles?select=*&order=published_at.desc"),
  get("/profiles?select=name&role=eq.owner&limit=1"),
]);
const editor = (owners[0] && owners[0].name) || "The Editor";

fs.rmSync("articles", { recursive: true, force: true });
fs.mkdirSync("articles", { recursive: true });

const urls = [];
const items = rows.map((a) => {
  const dir = `${a.id}-${slug(a.title)}`;
  const url = `${BASE}/articles/${dir}/`;
  const words = String(a.body || "").split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 200));
  const paras = String(a.body || "").split(/\n\s*\n/).map((p) => `<p>${esc(p.trim())}</p>`).join("\n");
  const desc = short(a.excerpt || a.body, 160);
  const body = `<p class="kick">${esc(a.category)}</p><h1>${esc(a.title)}</h1>
<p class="meta">${esc(editor)} · ${fd(a.published_at)} · ${mins} min read</p>
<article><p class="lead">${esc(a.excerpt)}</p>
${paras}</article>
<p><a class="btn" href="${BASE}/#article-${a.id}">Join the discussion on The Reading Room</a></p>`;
  const ld = {
    "@context": "https://schema.org", "@type": "Article", headline: a.title, description: desc,
    datePublished: new Date(a.published_at).toISOString(), author: { "@type": "Person", name: editor },
    mainEntityOfPage: url, articleSection: a.category,
  };
  fs.mkdirSync(`articles/${dir}`, { recursive: true });
  fs.writeFileSync(`articles/${dir}/index.html`, page({ title: `${a.title} · The Reading Room`, desc, url, body, ld }));
  urls.push({ loc: url, lastmod: new Date(a.published_at).toISOString().slice(0, 10) });
  return `<div class="row"><p class="kick" style="margin:0">${esc(a.category)}</p><h2 style="margin:.1em 0"><a href="${url}">${esc(a.title)}</a></h2><p class="meta">${fd(a.published_at)} · ${mins} min read</p><p>${esc(a.excerpt)}</p></div>`;
});

const listBody = `<p class="kick">The archive</p><h1>All articles</h1>${items.join("\n") || "<p>The first essays are coming soon.</p>"}`;
fs.writeFileSync("articles/index.html", page({ title: "All articles · The Reading Room", desc: "Essays on philosophy, neuroscience, literature and science from The Reading Room.", url: `${BASE}/articles/`, body: listBody }));

const sm = [{ loc: `${BASE}/` }, { loc: `${BASE}/articles/` }, ...urls]
  .map((u) => `<url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`).join("");
fs.writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sm}</urlset>\n`);
console.log(`Built ${rows.length} article page(s).`);
