// يولّد صفحات HTML ثابتة + sitemap لمحركات البحث والذكاء الاصطناعي من بيانات Supabase.
// الاستعمال: node scripts/gen-seo.mjs   (SEO_DATA=ملف.json للتجربة بلا شبكة، OUT=مجلد الإخراج)
import fs from "node:fs";
import path from "node:path";

const SITE = "https://dmcsport.ma";
const URL_SB = "https://zntnpqrkzapbjvblqhxy.supabase.co";
const KEY = "sb_publishable_rwk4M2HNoGNzuc9XRhTH7w_ZtMViFkz"; // مفتاح عمومي للقراءة فقط (نفسه في الموقع)
const OUT = process.env.OUT || ".";
const COLS = ["players", "clubs", "clubinfo", "matches", "nt", "coaches", "coachinfo", "comps", "cmatches", "standings"];

const H = { apikey: KEY, Authorization: "Bearer " + KEY };
async function getJSON(u, extra = {}) {
  const r = await fetch(u, { headers: { ...H, ...extra } });
  if (!r.ok) throw new Error(u + " -> " + r.status);
  return r.json();
}
async function fetchColl(c) {
  const out = {};
  for (let from = 0; ; from += 1000) {
    const rows = await getJSON(`${URL_SB}/rest/v1/docs?collection=eq.${c}&select=id,data&order=id`, { Range: `${from}-${from + 999}`, "Range-Unit": "items" });
    rows.forEach(r => (out[r.id] = r.data));
    if (rows.length < 1000) break;
  }
  return out;
}
async function loadAll() {
  if (process.env.SEO_DATA) {
    const d = JSON.parse(fs.readFileSync(process.env.SEO_DATA, "utf8"));
    COLS.forEach(c => (d[c] = d[c] || {}));
    d.news = d.news || [];
    return d;
  }
  const d = {};
  for (const c of COLS) d[c] = await fetchColl(c);
  d.news = await getJSON(`${URL_SB}/rest/v1/news?select=id,title,body,platform,created_at&order=created_at.desc&limit=300`);
  return d;
}

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = v => (Number.isFinite(+v) ? +v : 0);
const slug = n=>{const s=String(n).normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u065f]/g,"").toLowerCase();let o="";for(const c of s){o+=/[a-z0-9]/.test(c)?c:c.charCodeAt(0)<128?"-":"u"+c.codePointAt(0).toString(16)}return o.replace(/-+/g,"-").replace(/^-|-$/g,"")||"x"};
const NZ = s => String(s || "").replace(/[أإآ]/g, "ا").replace(/[کك]/g, "ك").replace(/[یىي]/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
const clip = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const seasonLabel = s => String(s || "").replace(/^(\d{4})-(\d{4})$/, "$1-$2");

const urls = []; // {loc, lastmod?}
const write = (rel, html) => {
  const f = path.join(OUT, decodeURIComponent(rel), "index.html");
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, html);
};
const dir = (kind, id) => `${kind}/${encodeURIComponent(id)}/`;

const CSS = `body{font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;background:#f5f5f2;color:#1b2a12;margin:0;line-height:1.8}main{max-width:760px;margin:0 auto;padding:16px}header.top{background:linear-gradient(160deg,#16301a,#3f6a1d);color:#fff;padding:14px 16px}header.top a{color:#fff;text-decoration:none;font-weight:800}h1{font-size:24px;margin:10px 0}h2{font-size:18px;margin:18px 0 6px}table{border-collapse:collapse;width:100%;background:#fff}td,th{border:1px solid #ddd;padding:6px 8px;text-align:right}th{background:#eef3e4}a{color:#3f6a1d}.cta{display:inline-block;background:#4F7F00;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:700;margin:14px 0}nav.crumbs{font-size:14px;margin-top:8px}footer{padding:20px 16px;text-align:center;font-size:13px;color:#666}`;

function page({ kind, id, title, desc, h1, body, app, ld, type = "article" }) {
  const rel = dir(kind, id), canon = `${SITE}/${rel}`;
  urls.push({ loc: canon });
  const ldj = ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` : "";
  write(rel, `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | DMC SPORT</title><meta name="description" content="${esc(clip(desc, 300))}"><link rel="canonical" href="${canon}"><meta property="og:type" content="${type}"><meta property="og:site_name" content="DMC SPORT"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(clip(desc, 200))}"><meta property="og:url" content="${canon}"><meta property="og:image" content="${SITE}/icons/icon-512.png"><meta name="twitter:card" content="summary"><link rel="icon" href="/icons/icon-192.png"><style>${CSS}</style>${ldj}</head><body><header class="top"><a href="${SITE}/">DMC SPORT · إحصائيات كرة القدم النسائية المغربية</a></header><main><nav class="crumbs"><a href="${SITE}/">الرئيسية</a> › <a href="${SITE}/sitemap.html">كل الصفحات</a></nav><h1>${esc(h1)}</h1>${body}<p><a class="cta" href="${SITE}/${app}">افتح في الموقع التفاعلي ←</a></p></main><footer>DMC SPORT — dmcsport.ma</footer></body></html>`);
}
const tbl = (head, rows) => rows.length ? `<table><thead><tr>${head.map(x => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>` : "";
const P = (...a) => a.filter(Boolean).map(x => `<p>${x}</p>`).join("");

(async () => {
  const D = await loadAll();
  const players = Object.entries(D.players).map(([id, p]) => ({ id, ...p, ar: p.nameAr || p.name || id, lat: p.nameAr ? p.name : p.nameLat || "" }));
  const clubsD1 = Object.entries(D.clubs).map(([id, c]) => ({ id, ...c }));
  const info = Object.entries(D.clubinfo).map(([id, c]) => ({ id, ...c }));
  // خريطة اسم الفريق -> رابط صفحته
  const teamUrl = new Map();
  clubsD1.forEach(c => teamUrl.set(NZ(c.name), dir("equipe", c.id)));
  info.forEach(c => { if (c.nat) return; [c.key, c.ar].forEach(n => n && !teamUrl.has(NZ(n)) && teamUrl.set(NZ(n), dir("equipe", c.id))); });
  const T = n => { const u = teamUrl.get(NZ(n)); return u ? `<a href="${SITE}/${u}">${esc(n)}</a>` : esc(n); };
  const playerUrl = new Map(players.map(p => [p.id, dir("joueuse", p.id)]));
  const PL = (name, pid) => { const u = pid && playerUrl.get(pid); return u ? `<a href="${SITE}/${u}">${esc(name)}</a>` : esc(name); };
  const compName = id => (D.comps[id] && D.comps[id].name) || "";

  /* ===== اللاعبات ===== */
  for (const p of players) {
    const ss = Object.entries(p.seasons || {}).sort();
    const goals = ss.reduce((a, [, x]) => a + num(x.goals), 0);
    const clubNow = p.club || (ss.length ? ss[ss.length - 1][1].club : "");
    const hist = (p.history || []).slice().sort((a, b) => String(a.date || a.season || "").localeCompare(String(b.date || b.season || "")));
    const body = P(
      `<b>${esc(p.ar)}</b>${p.lat ? ` (${esc(p.lat)})` : ""} لاعبة كرة قدم${p.nationality ? ` ${esc(p.nationality)}ة الجنسية` : ""}${p.pos ? `، تلعب في مركز ${esc(p.pos)}` : ""}${clubNow ? `، وتلعب حاليا لفريق ${T(clubNow)}` : ""}.`,
      goals ? `سجلت ${goals} هدفا في القسم الأول للسيدات منذ موسم 2020-2021 حسب المسجل في الموقع.` : "",
      p.birth ? `تاريخ الميلاد: ${esc(p.birth)}.` : "", p.numClub || p.num ? `رقم القميص مع الفريق: ${esc(p.numClub || p.num)}.` : "", p.numNT ? `رقم القميص مع المنتخب: ${esc(p.numNT)}.` : ""
    ) + (ss.length ? `<h2>الأهداف حسب الموسم</h2>` + tbl(["الموسم", "الفريق", "الأهداف"], ss.map(([k, x]) => [esc(seasonLabel(k)), T(x.club || ""), num(x.goals)])) : "")
      + (hist.length ? `<h2>الانتقالات</h2>` + tbl(["التاريخ/الموسم", "من", "إلى"], hist.map(h => [esc(h.date || h.season || ""), esc(h.from || ""), T(h.to || "")])) : "");
    page({ kind: "joueuse", id: p.id, title: `${p.ar}${clubNow ? " - " + clubNow : ""}`, desc: `${p.ar}${p.lat ? " (" + p.lat + ")" : ""}${p.nationality ? "، " + p.nationality : ""}${clubNow ? "، " + clubNow : ""}${goals ? "، " + goals + " هدفا في القسم الأول للسيدات" : ""}. الإحصائيات الكاملة على DMC SPORT.`, h1: p.ar, body, app: `#/joueuse/${encodeURIComponent(p.id)}`,
      ld: { "@context": "https://schema.org", "@type": "Person", name: p.ar, alternateName: p.lat || undefined, nationality: p.nationality || undefined, birthDate: /^\d{4}-\d{2}-\d{2}$/.test(p.birth || "") ? p.birth : undefined, jobTitle: "لاعبة كرة قدم", affiliation: clubNow ? { "@type": "SportsTeam", name: clubNow } : undefined, url: `${SITE}/${dir("joueuse", p.id)}` }, type: "profile" });
  }

  /* ===== الفرق ===== */
  const stand = Object.values(D.standings);
  const mAll = Object.entries(D.matches).map(([id, m]) => ({ id, ...m }));
  const addTeam = (id, name, extra) => {
    const sp = players.filter(p => NZ(p.club) === NZ(name));
    const sts = stand.filter(s => NZ(s.club) === NZ(name)).sort((a, b) => String(a.season).localeCompare(String(b.season)));
    const ms = mAll.filter(m => NZ(m.home) === NZ(name) || NZ(m.away) === NZ(name)).sort((a, b) => String(b.season).localeCompare(String(a.season)) || num(b.round) - num(a.round)).slice(0, 25);
    const body = P(
      `<b>${esc(name)}</b>${extra.lat ? ` (${esc(extra.lat)})` : ""} فريق كرة قدم${extra.country ? ` من ${esc(extra.country)}` : ""}${extra.city ? `، مدينة ${esc(extra.city)}` : ""}${extra.coach ? `. المدرب: ${esc(extra.coach)}` : ""}.`,
      extra.leagues && extra.leagues.length ? `البطولات: ${extra.leagues.map(esc).join("، ")}.` : ""
    ) + (sts.length ? `<h2>الترتيب في القسم الأول للسيدات</h2>` + tbl(["الموسم", "م", "ف", "ت", "خ", "له", "عليه", "نقاط"], sts.map(s => [esc(seasonLabel(s.season)), num(s.p), num(s.w), num(s.d), num(s.l), num(s.gf), num(s.ga), num(s.pts)])) : "")
      + (sp.length ? `<h2>اللاعبات</h2><p>${sp.map(p => `<a href="${SITE}/${dir("joueuse", p.id)}">${esc(p.ar)}</a>`).join(" · ")}</p>` : "")
      + (ms.length ? `<h2>آخر المباريات</h2>` + tbl(["الموسم", "ج", "المباراة"], ms.map(m => [esc(seasonLabel(m.season)), num(m.round), `<a href="${SITE}/${dir("match", m.id)}">${esc(m.home)} ${num(m.hg)} - ${num(m.ag)} ${esc(m.away)}</a>`])) : "");
    page({ kind: "equipe", id, title: name, desc: `${name}${extra.country ? "، " + extra.country : ""}: النتائج، الترتيب، اللاعبات والمدربون على DMC SPORT.`, h1: name, body, app: `#/equipe/${encodeURIComponent(id)}`,
      ld: { "@context": "https://schema.org", "@type": "SportsTeam", name, sport: "Football", url: `${SITE}/${dir("equipe", id)}`, location: extra.city || extra.country || undefined, coach: extra.coach ? { "@type": "Person", name: extra.coach } : undefined } });
  };
  clubsD1.forEach(c => addTeam(c.id, c.name, { city: c.city, coach: c.coach, country: "المغرب", leagues: ["القسم الأول للسيدات"] }));
  info.forEach(c => { if (c.nat || clubsD1.some(x => x.id === c.id)) return; const n = c.ar || c.key; if (n) addTeam(c.id, n, { lat: c.lat, country: c.country, leagues: c.leagues }); });

  /* ===== المباريات ===== */
  for (const m of mAll) {
    if (m.hg === undefined || m.hg === "" || m.hg === null) continue;
    const sc = (m.scorers || []).map(s => `${PL(s.p, s.pid)}${s.min ? " " + esc(s.min) + "'" : ""}${s.t === "pen" ? " (ر.ج)" : s.t === "og" ? " (ع.م)" : ""}${s.side ? " — " + esc(s.side === "h" ? m.home : m.away) : ""}`);
    const title = `${m.home} ${num(m.hg)} - ${num(m.ag)} ${m.away}`;
    const sub = `القسم الأول للسيدات ${seasonLabel(m.season)} · الجولة ${num(m.round)}`;
    page({ kind: "match", id: m.id, title: `${title} (${sub})`, desc: `نتيجة مباراة ${m.home} و${m.away}: ${num(m.hg)}-${num(m.ag)}، ${sub}.${sc.length ? " المسجلات: " + (m.scorers || []).map(s => s.p).join("، ") + "." : ""}`, h1: title,
      body: P(`${esc(sub)}${m.date ? " · " + esc(m.date) : ""}.`, `انتهت المباراة بين ${T(m.home)} و${T(m.away)} بنتيجة <b>${num(m.hg)} - ${num(m.ag)}</b>.`, m.hc || m.ac ? `مدربا الفريقين: ${esc(m.hc || "؟")} (${esc(m.home)}) و${esc(m.ac || "؟")} (${esc(m.away)}).` : "") + (sc.length ? `<h2>المسجلات</h2><ul>${sc.map(x => `<li>${x}</li>`).join("")}</ul>` : ""),
      app: `#/match/${encodeURIComponent(m.id)}`,
      ld: { "@context": "https://schema.org", "@type": "SportsEvent", name: title, sport: "Football", startDate: /^\d{4}-\d{2}-\d{2}/.test(m.date || "") ? m.date : undefined, homeTeam: { "@type": "SportsTeam", name: m.home }, awayTeam: { "@type": "SportsTeam", name: m.away }, eventStatus: "https://schema.org/EventCompleted", url: `${SITE}/${dir("match", m.id)}` } });
  }
  // مباريات البطولات الأخرى
  for (const [id, m] of Object.entries(D.cmatches)) {
    if (m.hg === undefined || m.hg === "" || m.hg === null) continue;
    const cn = compName(m.comp) || "بطولة";
    const title = `${m.home} ${num(m.hg)} - ${num(m.ag)} ${m.away}`;
    page({ kind: "match", id: "c-" + id, title: `${title} (${cn})`, desc: `نتيجة مباراة ${m.home} و${m.away}: ${num(m.hg)}-${num(m.ag)} في ${cn}${m.season ? " " + seasonLabel(m.season) : ""}${m.venue ? "، ملعب " + m.venue : ""}.`, h1: title,
      body: P(`${esc(cn)}${m.season ? " · " + esc(seasonLabel(m.season)) : ""}${m.date ? " · " + esc(m.date) : ""}${m.venue ? " · " + esc(m.venue) + (m.vc ? " (" + esc(m.vc) + ")" : "") : ""}.`, `انتهت المباراة بين ${T(m.home)} و${T(m.away)} بنتيجة <b>${num(m.hg)} - ${num(m.ag)}</b>.`),
      app: "", ld: { "@context": "https://schema.org", "@type": "SportsEvent", name: title, sport: "Football", homeTeam: { "@type": "SportsTeam", name: m.home }, awayTeam: { "@type": "SportsTeam", name: m.away }, eventStatus: "https://schema.org/EventCompleted" } });
  }
  // مباريات المنتخب
  for (const [id, m] of Object.entries(D.nt)) {
    if (m.gf === undefined || m.gf === "" || m.gf === null) continue;
    const away = m.venue === "a";
    const l = away ? [m.opp, "المغرب"] : ["المغرب", m.opp], g = away ? [num(m.ga), num(m.gf)] : [num(m.gf), num(m.ga)];
    const title = `${l[0]} ${g[0]} - ${g[1]} ${l[1]}`;
    const sc = (m.scorers || []).map(s => PL(s.p || s.name || "", s.pid));
    page({ kind: "match", id: "nt-" + id, title: `${title}${m.comp ? " (" + m.comp + ")" : ""}`, desc: `نتيجة مباراة المنتخب المغربي للسيدات ضد ${m.opp}: ${title}${m.comp ? " في " + m.comp : ""}${m.date ? " بتاريخ " + m.date : ""}.`, h1: `المنتخب المغربي للسيدات ضد ${m.opp}`,
      body: P(`${m.comp ? esc(m.comp) : "مباراة دولية"}${m.date ? " · " + esc(m.date) : ""}.`, `نتيجة المباراة: <b>${esc(title)}</b>.`, m.coach ? `مدرب المنتخب: ${esc(m.coach)}.` : "") + (sc.length ? `<h2>المسجلات</h2><ul>${sc.map(x => `<li>${x}</li>`).join("")}</ul>` : ""),
      app: "#/match/nt", ld: { "@context": "https://schema.org", "@type": "SportsEvent", name: title, sport: "Football", startDate: /^\d{4}-\d{2}-\d{2}/.test(m.date || "") ? m.date : undefined, eventStatus: "https://schema.org/EventCompleted" } });
  }

  /* ===== المدربون ===== */
  const coachNames = new Map();
  Object.values(D.coaches).forEach(c => c.name && coachNames.set(slug(c.name), c.name));
  Object.entries(D.coachinfo).forEach(([id, c]) => c.name && coachNames.set(id, c.name));
  for (const [id, name] of coachNames) {
    const rows = Object.values(D.coaches).filter(c => c.name === name).sort((a, b) => String(a.season).localeCompare(String(b.season)));
    const ci = D.coachinfo[id] || {};
    const T0 = rows.reduce((a, c) => ({ p: a.p + num(c.p), w: a.w + num(c.w), d: a.d + num(c.d), l: a.l + num(c.l) }), { p: 0, w: 0, d: 0, l: 0 });
    const last = rows[rows.length - 1];
    page({ kind: "entraineur", id, title: `${name}${last ? " - " + last.club : ""}`, desc: `${name}${ci.nat ? "، " + ci.nat : ""}: مدرب${last ? " " + last.club : ""}. ${T0.p ? T0.p + " مباراة، " + T0.w + " فوز، " + T0.d + " تعادل، " + T0.l + " خسارة." : ""}`, h1: name,
      body: P(`<b>${esc(name)}</b> مدرب كرة قدم${ci.nat ? ` ${esc(ci.nat)}ي الجنسية` : ""}${last ? `، دَرَّب فريق ${T(last.club)}` : ""}.`, ci.birth ? `تاريخ الميلاد: ${esc(ci.birth)}.` : "", T0.p ? `الحصيلة في القسم الأول للسيدات: ${T0.p} مباراة، ${T0.w} فوز، ${T0.d} تعادل، ${T0.l} خسارة.` : "") + (rows.length ? tbl(["الفريق", "الموسم", "م", "ف", "ت", "خ"], rows.map(c => [T(c.club), esc(c.season), num(c.p), num(c.w), num(c.d), num(c.l)])) : ""),
      app: `#/entraineur/${encodeURIComponent(id)}`, ld: { "@context": "https://schema.org", "@type": "Person", name, jobTitle: "مدرب كرة قدم", nationality: ci.nat || undefined } });
  }

  /* ===== الأخبار ===== */
  for (const n of D.news) {
    if (!n.title) continue;
    const d = (n.created_at || "").slice(0, 10);
    page({ kind: "actualite", id: n.id, title: n.title, desc: n.body || n.title, h1: n.title,
      body: P(d ? `<small>${esc(n.platform || "DMC SPORT")} · ${esc(d)}</small>` : "") + `<div style="white-space:pre-wrap">${esc(n.body || "")}</div>`, app: `#/actualite/${encodeURIComponent(n.id)}`,
      ld: { "@context": "https://schema.org", "@type": "NewsArticle", headline: clip(n.title, 110), datePublished: n.created_at || undefined, author: { "@type": "Organization", name: "DMC SPORT" }, publisher: { "@type": "Organization", name: "DMC SPORT" }, description: clip(n.body || n.title, 200), inLanguage: "ar" } });
  }

  /* ===== الترتيب العام (صفحة واحدة) ===== */
  const seasons = [...new Set(stand.map(s => s.season))].sort().reverse();
  if (seasons.length) {
    const body = seasons.map(se => `<h2>موسم ${esc(seasonLabel(se))}</h2>` + tbl(["#", "الفريق", "م", "ف", "ت", "خ", "له", "عليه", "نقاط"], stand.filter(s => s.season === se).sort((a, b) => num(b.pts) - num(a.pts) || (num(b.gf) - num(b.ga)) - (num(a.gf) - num(a.ga))).map((s, i) => [i + 1, T(s.club), num(s.p), num(s.w), num(s.d), num(s.l), num(s.gf), num(s.ga), num(s.pts)]))).join("");
    page({ kind: "classement", id: "d1", title: "ترتيب القسم الأول للسيدات (البطولة الوطنية المغربية)", desc: "ترتيب فرق القسم الأول للسيدات في المغرب لكل المواسم منذ 2020-2021: النقاط، الفوز، التعادل، الخسارة والأهداف.", h1: "ترتيب القسم الأول للسيدات — المغرب", body, app: "#/classement" });
  }
  // هدافات كل الأزمنة
  const top = players.map(p => ({ p, g: Object.values(p.seasons || {}).reduce((a, x) => a + num(x.goals), 0) })).filter(x => x.g > 0).sort((a, b) => b.g - a.g).slice(0, 50);
  if (top.length) page({ kind: "buteuses", id: "d1", title: "أفضل هدافات القسم الأول للسيدات في المغرب", desc: "ترتيب أفضل الهدافات في تاريخ القسم الأول للسيدات بالمغرب منذ موسم 2020-2021.", h1: "أفضل هدافات القسم الأول للسيدات — المغرب",
    body: tbl(["#", "اللاعبة", "الفريق", "الأهداف"], top.map((x, i) => [i + 1, `<a href="${SITE}/${dir("joueuse", x.p.id)}">${esc(x.p.ar)}</a>`, T(x.p.club || ""), x.g])), app: "#/buteuses" });

  /* ===== sitemap.html + sitemap.xml + llms.txt ===== */
  const sections = [["classement", "الترتيب"], ["buteuses", "الهدافات"], ["equipe", "الفرق"], ["joueuse", "اللاعبات"], ["entraineur", "المدربون"], ["match", "المباريات"], ["actualite", "الأخبار"]];
  const titleOf = new Map(); // لا نملك العناوين هنا؛ نعيد قراءتها بسرعة
  const label = u => decodeURIComponent(u.replace(`${SITE}/`, "").split("/")[1] || "");
  let ml = `<h1>خريطة موقع DMC SPORT</h1><p>DMC SPORT موقع إحصائيات كرة القدم النسائية المغربية: القسم الأول للسيدات، المنتخب، الهدافات، الترتيب وبطولات أخرى.</p>`;
  for (const [k, l] of sections) {
    const us = urls.filter(u => u.loc.startsWith(`${SITE}/${k}/`));
    if (us.length) ml += `<h2>${l} (${us.length})</h2><ul>${us.map(u => `<li><a href="${u.loc}">${esc(readTitle(u.loc))}</a></li>`).join("")}</ul>`;
  }
  function readTitle(loc) {
    try { const t = fs.readFileSync(path.join(OUT, decodeURIComponent(loc.replace(SITE + "/", "")), "index.html"), "utf8"); return (/<h1>(.*?)<\/h1>/.exec(t) || [])[1] || label(loc); } catch { return label(loc); }
  }
  fs.writeFileSync(path.join(OUT, "sitemap.html"), `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>خريطة الموقع | DMC SPORT</title><meta name="description" content="كل صفحات DMC SPORT: الفرق، اللاعبات، المدربون، المباريات والأخبار."><link rel="canonical" href="${SITE}/sitemap.html"><style>${CSS}</style></head><body><header class="top"><a href="${SITE}/">DMC SPORT</a></header><main>${ml}</main></body></html>`);
  const all = [{ loc: SITE + "/" }, { loc: SITE + "/sitemap.html" }, ...urls];
  fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${all.map(u => `<url><loc>${esc(u.loc)}</loc></url>`).join("")}</urlset>\n`);
  fs.writeFileSync(path.join(OUT, "llms.txt"), `# DMC SPORT\n> موقع إحصائيات كرة القدم النسائية المغربية (القسم الأول، المنتخب، الهدافات، الترتيب) — dmcsport.ma\n\n## صفحات\n- [خريطة الموقع](${SITE}/sitemap.html)\n- [ترتيب القسم الأول](${SITE}/classement/d1/)\n- [أفضل الهدافات](${SITE}/buteuses/d1/)\n`);
  console.log("pages:", urls.length);
})().catch(e => { console.error(e); process.exit(1); });
