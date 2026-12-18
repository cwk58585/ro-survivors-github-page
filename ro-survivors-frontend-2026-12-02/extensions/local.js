// Register reviewed, same-site MODs here. See docs/extensions.md.
import { p2p } from "./p2p/index.js";

// ===== 主城 NPC：怪物傭兵招募官（卡普拉點數抽 RO 原生怪物傭兵，跟隨參戰）=====
const MERC_KEY = "ro-mercenary-v1";
const MERC_COST_KAFRA = 100;
const KAFRA_ACCOUNT_KEY = "ro-survivors.account.v1";
// RO 原生怪物池（sprite 為遊戲 assets/sprites 內的原生圖）
const MERC_POOL = [
  // 普通 55%
  { id: "poring", name: "波利", rarity: "普通" },
  { id: "lunatic", name: "瘋兔", rarity: "普通" },
  { id: "fabre", name: "綠棉蟲", rarity: "普通" },
  { id: "chonchon", name: "蒼蠅", rarity: "普通" },
  { id: "drops", name: "波波利", rarity: "普通" },
  { id: "poporing", name: "毒波利", rarity: "普通" },
  { id: "creamy", name: "克瑞米", rarity: "普通" },
  { id: "hornet", name: "黃蜂", rarity: "普通" },
  // 稀有 30%
  { id: "condor", name: "禿鷹", rarity: "稀有" },
  { id: "goblin", name: "哥布林", rarity: "稀有" },
  { id: "orc_warrior", name: "獸人戰士", rarity: "稀有" },
  { id: "skeleton", name: "骷髏", rarity: "稀有" },
  { id: "zombie", name: "殭屍", rarity: "稀有" },
  { id: "familiar", name: "蝙蝠", rarity: "稀有" },
  // 史詩 12%
  { id: "hydra", name: "九頭蛇", rarity: "史詩" },
  { id: "argos", name: "魔眼", rarity: "史詩" },
  { id: "deviling", name: "惡魔波利", rarity: "史詩" },
  { id: "angeling", name: "天使波利", rarity: "史詩" },
  // 傳說 3%
  { id: "ghostring", name: "幽靈波利", rarity: "傳說" },
  { id: "eclipse", name: "日蝕", rarity: "傳說" },
  { id: "eddga", name: "虎王", rarity: "傳說" },
  { id: "drake", name: "海盜王", rarity: "傳說" },
  { id: "baphomet", name: "巴風特", rarity: "傳說" },
];
let mercPoolAll = MERC_POOL;
function mercRarityOf(m) {
  if (m.rarity) return m.rarity;
  if (m.mvp) return "MVP";
  if (m.mini || m.boss) return "傳說";
  if ((m.level || 1) >= 60) return "史詩";
  if ((m.level || 1) >= 30) return "稀有";
  return "普通";
}
function mercSetPool(list) {
  if (!Array.isArray(list) || list.length < 30) return;
  const seen = new Set();
  mercPoolAll = list.filter(m => m && m.id && m.name && !seen.has(m.id) && seen.add(m.id))
    .map(m => ({ ...m, rarity: mercRarityOf(m) }));
}
function mercFind(id) { return mercPoolAll.find(x => x.id === id) || MERC_POOL.find(x => x.id === id) || { id, name: id, rarity: "普通" }; }
function mercNorm(m) {
  m.level = Math.min(99, Math.max(1, m.level || 1)); m.exp = Math.min(Math.max(0, m.exp || 0), 120 * Math.pow(m.level, 1.65));
  m.alloc = { skill: m.alloc?.skill || 0, atk: m.alloc?.atk || 0, haste: m.alloc?.haste || 0 };
  return m;
}
const MERC_MAX_CARRY = 100, MERC_MAX_BATTLE = 1;
function mercLoad() {
  try {
    const s = JSON.parse(globalThis.localStorage?.getItem(MERC_KEY) || "{}");
    const mercs = Array.isArray(s.mercs) ? s.mercs.slice(0, MERC_MAX_CARRY).map(mercNorm) : [];
    const hasActive = s && Object.prototype.hasOwnProperty.call(s, "activeId");
    const activeId = hasActive ? (mercs.some(m => m.id === s.activeId) ? s.activeId : null) : (mercs[0]?.id ?? null);
    return { mercs, activeId, deployed: s?.deployed !== false && !!activeId };
  } catch { return { mercs: [], activeId: null, deployed: false }; }
}
const MERC_LEVEL_CAP = 99;
function mercExpNeed(level) { return Math.round(120 * Math.pow(level, 1.65)); }
function mercGainExp(m, amount, i) {
  if (!m || !(amount > 0)) return;
  mercNorm(m); m.exp += amount;
  let ups = [];
  while (m.level < MERC_LEVEL_CAP && m.exp >= mercExpNeed(m.level)) {
    m.exp -= mercExpNeed(m.level); m.level += 1;
    const order = ["skill", "atk", "skill", "haste"];
    const key = order[(m.level - 2) % 4] || "skill";
    m.alloc[key] += 1; ups.push(key);
  }
  if (ups.length) {
    mercSave();
    const mp = mercFind(m.id), u = mercUnits.find(x => x.m === m) || mercUnits[i];
    if (u?.label) u.label.textContent = `${mp.name}傭兵 Lv.${m.level}`;
    const names = { skill: "技能強化", atk: "攻擊強化", haste: "疾風（撿取加速）" };
    const fx = document.createElement("div");
    fx.textContent = `⬆️ ${mp.name} Lv.${m.level} 自動分配：${ups.map(k => names[k]).join("、")}`;
    fx.style.cssText = `position:fixed;left:${(u?.x ?? innerWidth/2) - 70}px;top:${(u?.y ?? innerHeight/2) - 90}px;z-index:9;pointer-events:none;font:900 15px system-ui,sans-serif;color:#fff;background:linear-gradient(180deg,#f9a825,#e65100);border:2px solid #fff59d;border-radius:999px;padding:4px 14px;box-shadow:0 4px 16px rgba(0,0,0,.5);transition:transform 1.4s ease-out,opacity 1.4s;white-space:nowrap`;
    document.body.appendChild(fx);
    requestAnimationFrame(() => { fx.style.transform = "translateY(-44px)"; fx.style.opacity = "0"; });
    setTimeout(() => fx.remove(), 1500);
  }
}
let mercState = mercLoad();
function mercSave() { try { globalThis.localStorage?.setItem(MERC_KEY, JSON.stringify(mercState)); } catch {} }
function mercActiveMerc() { return mercState.mercs.find(m => m.id === mercState.activeId) || null; }
function mercFieldMercs() { const m = mercState.deployed ? mercActiveMerc() : null; return m ? [m] : []; }
function mercDeploy(id) {
  if (!mercState.mercs.some(m => m.id === id)) return;
  mercState.activeId = id; mercState.deployed = true; mercSave(); mercEnsureFollow();
}
function mercRecall() { mercState.deployed = false; mercSave(); mercEnsureFollow(); }
function kafraBalance() {
  try { const a = JSON.parse(localStorage.getItem(KAFRA_ACCOUNT_KEY) || "{}"); return Number.isSafeInteger(a.kafra) && a.kafra >= 0 ? a.kafra : 0; } catch { return 0; }
}
function spendKafra(amount) {
  try {
    const a = JSON.parse(localStorage.getItem(KAFRA_ACCOUNT_KEY) || "{}");
    if (!Number.isSafeInteger(a.kafra) || a.kafra < amount) return false;
    a.kafra -= amount;
    localStorage.setItem(KAFRA_ACCOUNT_KEY, JSON.stringify(a));
    return true;
  } catch { return false; }
}
// ===== 卡片：卡普拉抽全部卡片 + 回收換卡普拉點數 =====
const CARD_COST_KAFRA = 100;
const CARD_RECYCLE_KAFRA = { "普通": 10, "稀有": 30, "史詩": 80, "傳說": 200, "MVP": 500 };
let cardPoolAll = [];
// 變體卡（6001-6123）不另存卡圖，引用基礎怪既有卡圖，避免 binary 檔推不上去
const CARD_IMG_BASE = [4001,4001,4001,4006,4006,4006,4002,4002,4002,4004,4004,4004,4008,4008,4008,4014,4014,4014,4015,4015,4015,4040,4040,4040,4019,4019,4019,4021,4021,4021,4020,4020,4020,4016,4016,4016,4028,4028,4028,4024,4024,4024,4027,4027,4027,4055,4055,4055,4102,4102,4102,4049,4049,4049,4077,4077,4077,4093,4093,4093,4022,4022,4022,4010,4010,4010,4033,4033,4033,4044,4044,4044,4029,4029,4029,4098,4098,4098,4159,4159,4159,4038,4038,4038,4025,4025,4025,4195,4195,4195,4090,4090,4090,4100,4100,4100,4103,4103,4103,4066,4066,4066,4041,4041,4041,4118,4118,4118,4001,4001,4001,4075,4075,4075,4091,4091,4091,4114,4114,4114,4001,4001,4001];
const CARD_IMG_BASE_SX = [4001, 4001, 4001, 4006, 4006, 4006, 4002, 4002, 4002, 4004, 4004, 4004, 4009, 4009, 4009, 4021, 4021, 4021, 4010, 4010, 4010, 4015, 4015, 4015, 4022, 4022, 4022, 4033, 4033, 4033, 4017, 4017, 4017, 4044, 4044, 4044, 4029, 4029, 4029, 4060, 4060, 4060, 4091, 4091, 4091, 4038, 4038, 4038, 4003, 4003, 4003, 4008, 4008, 4008, 4007, 4007, 4007, 4012, 4012, 4012, 4019, 4019, 4019, 4020, 4020, 4020, 4023, 4023, 4023, 4024, 4024, 4024, 4016, 4016, 4016, 4026, 4026, 4026, 4035, 4035, 4035, 4055, 4055, 4055, 4027, 4027, 4027, 4089, 4089, 4089, 4102, 4102, 4102, 4037, 4037, 4037, 4034, 4034, 4034, 4048, 4048, 4048, 4052, 4052, 4052, 4178, 4178, 4178, 4074, 4074, 4074, 4159, 4159, 4159, 4098, 4098, 4098, 4025, 4025, 4025, 4094, 4094, 4094, 4086, 4086, 4086, 4090, 4090, 4090, 4100, 4100, 4100, 4103, 4103, 4103, 4066, 4066, 4066, 4001, 4001, 4001, 4001, 4001, 4001, 4014, 4014, 4014, 4040, 4040, 4040, 4030, 4030, 4030, 4306, 4306, 4306, 4179, 4179, 4179, 4028, 4028, 4028, 4069, 4069, 4069, 4049, 4049, 4049, 4061, 4061, 4061, 4095, 4095, 4095, 4093, 4093, 4093, 4077, 4077, 4077, 4084, 4084, 4084, 4199, 4199, 4199, 4125, 4125, 4125, 4111, 4111, 4111, 4080, 4080, 4080, 4075, 4075, 4075, 4114, 4114, 4114, 4041, 4041, 4041, 4118, 4118, 4118, 4195, 4195, 4195, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4001, 4131, 4131, 4131];
function cardImgId(id) { if (id >= 6001 && id <= 6123) return CARD_IMG_BASE[id - 6001]; if (id >= 6201 && id <= 6500) return CARD_IMG_BASE_SX[id - 6201]; return id; }
function cardRarityOf(c) {
  if (c.mvp) return "MVP";
  if (c.mini || c.boss) return "傳說";
  if ((c.level || 1) >= 60) return "史詩";
  if ((c.level || 1) >= 30) return "稀有";
  return "普通";
}
function cardSetPool(list) {
  if (!Array.isArray(list) || list.length < 30) return;
  const seen = new Set();
  cardPoolAll = list.filter(c => c && c.id && c.name && !seen.has(c.id) && seen.add(c.id))
    .map(c => ({ ...c, rarity: cardRarityOf(c) }));
}
function cardFind(id) { return cardPoolAll.find(c => c.id === id) || { id, name: `卡片#${id}`, rarity: "普通" }; }
function accountLoad() {
  try { const a = JSON.parse(localStorage.getItem(KAFRA_ACCOUNT_KEY) || "{}"); return a && typeof a === "object" ? a : {}; }
  catch { return {}; }
}
function accountSave(a) { try { localStorage.setItem(KAFRA_ACCOUNT_KEY, JSON.stringify(a)); return true; } catch { return false; } }
function ownedCards() {
  const cards = accountLoad().cards || {};
  return Object.entries(cards).map(([id, n]) => ({ ...cardFind(Number(id)), count: Math.max(0, Math.floor(n) || 0) }))
    .filter(c => c.count > 0).sort((x, y) => (CARD_RECYCLE_KAFRA[y.rarity] - CARD_RECYCLE_KAFRA[x.rarity]) || x.id - y.id);
}
function drawCard() {
  const a = accountLoad();
  if (!Number.isSafeInteger(a.kafra) || a.kafra < CARD_COST_KAFRA) return { error: "卡普拉點數不足" };
  if (!cardPoolAll.length) return { error: "卡片池載入中，稍後再抽" };
  const roll = Math.random();
  let rarity = roll < 0.50 ? "普通" : roll < 0.80 ? "稀有" : roll < 0.94 ? "史詩" : roll < 0.99 ? "傳說" : "MVP";
  let tier = cardPoolAll.filter(c => c.rarity === rarity);
  if (!tier.length) { rarity = "普通"; tier = cardPoolAll; }
  const target = tier[Math.floor(Math.random() * tier.length)];
  a.kafra -= CARD_COST_KAFRA;
  a.cards = a.cards && typeof a.cards === "object" ? a.cards : {};
  a.cards[target.id] = (Math.floor(a.cards[target.id]) || 0) + 1;
  if (!accountSave(a)) return { error: "存檔失敗，未扣點" };
  return { target, rarity, count: a.cards[target.id] };
}
// 回收：mode="dup" 每種留 1 張只回收重複；mode=id 回收該卡 1 張
function recycleCards(mode) {
  const a = accountLoad();
  a.cards = a.cards && typeof a.cards === "object" ? a.cards : {};
  let gained = 0, n = 0;
  for (const [id, raw] of Object.entries(a.cards)) {
    const count = Math.max(0, Math.floor(raw) || 0);
    const take = mode === "dup" ? Math.max(0, count - 1) : (Number(id) === mode ? Math.min(1, count) : 0);
    if (!take) continue;
    gained += take * (CARD_RECYCLE_KAFRA[cardFind(Number(id)).rarity] || 10);
    n += take;
    if (count - take > 0) a.cards[id] = count - take; else delete a.cards[id];
  }
  if (!n) return { n: 0, gained: 0 };
  a.kafra = (Number.isSafeInteger(a.kafra) ? a.kafra : 0) + gained;
  if (!accountSave(a)) return { error: "存檔失敗" };
  return { n, gained };
}
// 用原生 sprite sheet idle 第一幀裁切顯示怪物圖。
// 路徑一定要查 assets/manifest.json：很多怪物圖在子資料夾
// （ant_hell/、pyramid/、glast_heim/…），直接拼 assets/sprites/<id>.json 會 404 變紫色 👾。
const spriteFrameCache = {};
let spriteManifestPromise = null;
function spriteManifest() {
  spriteManifestPromise ??= fetch("assets/manifest.json").then(r => r.ok ? r.json() : null).then(m => m?.sprites || {}).catch(() => ({}));
  return spriteManifestPromise;
}
function paintMercIcons(root) {
  root.querySelectorAll("[data-merc-sprite]").forEach(async (el) => {
    const id = el.dataset.mercSprite;
    try {
      if (!spriteFrameCache[id]) {
        const manifest = await spriteManifest();
        let meta = null, png = null;
        for (const cand of [id, `${id}_pet`]) {
          const rel = manifest[cand] || `sprites/${cand}.json`;
          try {
            const r = await fetch(`assets/${rel}`);
            if (!r.ok) continue;
            meta = await r.json();
            png = `assets/${rel.slice(0, rel.lastIndexOf("/") + 1)}${meta.image || `${cand}.png`}`;
            break;
          } catch {}
        }
        if (!meta || !png) throw 0;
        const img = new Image();
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = png; });
        const idleIdx = meta.actions?.idle?.dirs?.[0]?.[0];
        const frame = meta.frames[Number.isInteger(idleIdx) ? idleIdx : 0];
        spriteFrameCache[id] = { frame, sheetW: img.naturalWidth, sheetH: img.naturalHeight, png };
      }
      const { frame, sheetW, sheetH, png } = spriteFrameCache[id];
      const [x, y, w, h] = frame;
      const scale = Math.min(54 / h, 76 / w);
      el.textContent = "";
      const tint = Number(el.dataset.mercTint) || 0, aura = Number(el.dataset.mercAura) || 0;
      const hex = n => "#" + n.toString(16).padStart(6, "0");
      const hue = tint ? Math.round(Math.atan2(Math.sqrt(3) * (((tint >> 8) & 255) - (tint & 255)), 2 * ((tint >> 16) & 255) - ((tint >> 8) & 255) - (tint & 255)) * 180 / Math.PI) : 0;
      el.style.cssText = `display:inline-block;width:${w*scale}px;height:${h*scale}px;background:url(${png}) -${x*scale}px -${y*scale}px/${sheetW*scale}px ${sheetH*scale}px no-repeat;image-rendering:pixelated;vertical-align:middle;flex:none;${tint ? `filter:hue-rotate(${hue}deg) saturate(1.35)${aura ? ` drop-shadow(0 0 5px ${hex(aura)})` : ""};` : ""}`;
    } catch { el.textContent = "👾"; }
  });
}
let mercFollowEl = null, mercUnits = [], mercRaf = null, mercTargetFn = null, mercLootFn = null, mercCollectFn = null, mercFollowToken = 0;
let mercPos = { x: 160, y: 340 };
// 傭兵血條：每場戰鬥滿血進場，怪靠近玩家時會打傭兵，死了這場不再出戰（下一場復活）
let mercHpState = new Map(), mercThreatFn = null;
function mercMaxHp(mp, m) {
  const base = { "普通": 400, "稀有": 700, "史詩": 1200, "傳說": 2200, "MVP": 4000 }[mp.rarity] || 400;
  const per = { "普通": 60, "稀有": 100, "史詩": 160, "傳說": 280, "MVP": 450 }[mp.rarity] || 60;
  return Math.round(base + per * (m.level || 1));
}
function mercHpOf(i, mp, m) {
  let st = mercHpState.get(i); const max = mercMaxHp(mp, m);
  if (!st || st.id !== m.id) { st = { id: m.id, hp: max, max, dead: false }; mercHpState.set(i, st); }
  if (st.max !== max) { st.hp = Math.max(0, Math.min(max, st.hp + (max - st.max))); st.max = max; }
  return st;
}
function mercPaintHp(u, st) {
  if (!u.hpFill) return;
  const pct = Math.max(0, Math.min(100, st.hp / st.max * 100));
  const shown = Math.round(pct) + "|" + Math.ceil(st.hp);
  if (u.hpShown === shown) return; u.hpShown = shown;
  u.hpFill.style.width = pct + "%";
  u.hpFill.style.background = st.dead ? "#616161" : pct > 50 ? "linear-gradient(180deg,#a5d6a7,#2e7d32)" : pct > 25 ? "linear-gradient(180deg,#ffe082,#f9a825)" : "linear-gradient(180deg,#ef9a9a,#c62828)";
  if (u.hpText) u.hpText.textContent = st.dead ? "💀 倒下" : `${Math.ceil(st.hp)}/${st.max}`;
}
function mercEnsureFollow() {
  if (typeof document === "undefined") return () => {};
  const token = ++mercFollowToken;
  document.getElementById("ro-merc-follow")?.remove();
  mercFollowEl = document.createElement("div");
  mercFollowEl.id = "ro-merc-follow";
  mercFollowEl.style.cssText = "position:fixed;inset:0;z-index:4;pointer-events:none;overflow:hidden";
  document.body.appendChild(mercFollowEl);
  const cx = innerWidth / 2, cy = innerHeight * 0.52;
  mercUnits = mercFieldMercs().map((m, i) => {
    const mp = mercFind(m.id);
    const el = document.createElement("div");
    el.style.cssText = "position:absolute;left:0;top:0;text-align:center;line-height:1.1;will-change:transform";
    el.innerHTML = `<span data-merc-body style="display:inline-block"><span data-merc-sprite="${mp.sprite || mp.id}" data-merc-tint="${mp.tint || ""}" data-merc-aura="${mp.aura || ""}"></span></span><span data-merc-label style="display:block;font-size:10px;font-weight:800;color:#ffe082;text-shadow:0 1px 3px #000">${mp.name}傭兵 Lv.${m.level}</span><span style="display:block;width:56px;height:6px;margin:1px auto 0;background:rgba(0,0,0,.65);border:1px solid rgba(255,255,255,.85);border-radius:99px;overflow:hidden"><span data-merc-hpfill style="display:block;height:100%;width:100%;background:linear-gradient(180deg,#a5d6a7,#2e7d32);border-radius:99px;transition:width .25s"></span></span><span data-merc-hptext style="display:block;font-size:8px;font-weight:800;color:#fff;text-shadow:0 1px 2px #000"></span>`;
    mercFollowEl.appendChild(el);
    return { m, mp, el, body: el.querySelector("[data-merc-body]"), label: el.querySelector("[data-merc-label]"), hpFill: el.querySelector("[data-merc-hpfill]"), hpText: el.querySelector("[data-merc-hptext]"), hpShown: "",
      x: cx + (i - 1) * 70, y: cy + 60 + i * 18, vx: 0, vy: 0, face: 1,
      phase: Math.random() * 6.28, wander: Math.random() * 6.28, lunge: 0, cast: 0, fetch: null, fetchCd: 0, fetchT: 0 };
  });
  paintMercIcons(mercFollowEl);
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(50, now - last) / 16.7; last = now;
    const px = innerWidth / 2, py = innerHeight * 0.52;
    let tgt = null;
    try { tgt = mercTargetFn?.(); } catch {}
    // 傭兵回去撿掉落：分配最近的掉落物給閒置傭兵，撿完回人物旁邊
    let loots = [];
    try { loots = mercLootFn?.() || []; } catch {}
    const taken = new Set(mercUnits.map(u => u.fetch?.tag).filter(Boolean));
    mercUnits.forEach((u, i) => {
      if (mercHpOf(i, u.mp, u.m).dead) { u.fetch = null; return; }
      if (u.fetchCd > 0) u.fetchCd -= dt;
      if (u.fetch) {
        const cur = loots.find(l => l.tag === u.fetch.tag);
        u.fetch = cur || null;
        if (!u.fetch) u.fetchT = 0;
      }
      if (u.fetchCd <= 0) {
        const loot = loots.find(l => !taken.has(l.tag) || l.tag === u.fetch?.tag);
        if (loot && (!u.fetch || loot.d < (u.fetch.d || 9999) * 0.6)) {
          if (u.fetch && loot.tag !== u.fetch.tag) { taken.delete(u.fetch.tag); u.fetchT = 0; }
          u.fetch = loot; taken.add(loot.tag);
        }
      }
    });
    mercUnits.forEach((u, i) => {
      const hs = mercHpOf(i, u.mp, u.m); mercPaintHp(u, hs);
      if (hs.dead) { u.fetch = null; u.el.style.opacity = ".35"; u.body.style.filter = "grayscale(1)"; u.el.style.transform = `translate(${u.x - 26}px,${u.y - 30}px)`; return; }
      u.el.style.opacity = ""; u.body.style.filter = "";
      u.phase += 0.22 * dt; u.wander += 0.008 * dt;
      // 平時貼在人物旁邊跟隨（左右/後方小範圍），不跑遠
      const home = [[-62, 34], [62, 34], [0, 78], [-104, 64], [104, 64]][i] || [0, 60];
      let gx = px + home[0] + Math.cos(u.wander + i * 2.1) * 10;
      let gy = py + home[1] + Math.sin(u.wander * 1.3 + i * 2.1) * 8;
      let speed = 3.4;
      if (u.fetch) {
        u.fetchT += dt;
        // 等角投影（遊戲地圖是等角視角），並夾在畫面內
        gx = Math.max(36, Math.min(innerWidth - 36, px + (u.fetch.dx - u.fetch.dy) * 0.42));
        gy = Math.max(90, Math.min(innerHeight - 120, py + (u.fetch.dx + u.fetch.dy) * 0.21 + 24));
        speed = 13 * (1 + (u.m.alloc?.haste || 0) * 0.12);
        const near = Math.hypot(gx - u.x, gy - u.y) < 52;
        // 追一小段就撿：掉落再遠/玩家跑再快也不會卡住不撿
        const timedOut = u.fetchT > 42;
        if (near || timedOut) {
          let got = null;
          try { got = mercCollectFn?.(u.fetch.tag); } catch {}
          const kind = typeof got === "string" ? got : got?.kind;
          if (kind) mercGainExp(u.m, kind.startsWith("gem") ? Math.min(20, 3 + (got?.value || 1)) : 6, i);
          u.fetch = null; u.fetchT = 0; u.fetchCd = 2;
          const fx = document.createElement("div");
          fx.textContent = kind === "zeny" ? "🪙" : kind === "meat" ? "🍖" : kind === "magnet" ? "🧲" : "💎";
          fx.style.cssText = `position:fixed;left:${u.x}px;top:${u.y - 56}px;z-index:8;pointer-events:none;font-size:26px;filter:drop-shadow(0 0 8px gold);transition:transform .7s ease-out,opacity .7s`;
          document.body.appendChild(fx);
          requestAnimationFrame(() => { fx.style.transform = "translateY(-34px) scale(1.3)"; fx.style.opacity = "0"; });
          setTimeout(() => fx.remove(), 800);
        }
      }
      // 攻擊/技能時短暫撲向怪（最多離人物約110px），結束自動回旁邊
      let ox = 0, oy = 0;
      if (!u.fetch && (u.lunge > 0 || u.cast > 0) && tgt) {
        const tx = tgt.dx * 0.55, ty = tgt.dy * 0.38 + 20;
        const td = Math.hypot(tx, ty) || 1, reach = Math.min(110, td);
        const k = Math.sin(Math.min(1, (u.lunge > 0 ? (14 - u.lunge) / 14 : (30 - u.cast) / 30)) * Math.PI);
        ox = tx / td * reach * k; oy = ty / td * reach * k;
        if (Math.abs(ox) > 2) u.face = ox > 0 ? 1 : -1;
      }
      const dx = gx - u.x, dy = gy - u.y, dist = Math.hypot(dx, dy) || 1;
      const step = Math.min(dist, speed * dt * (dist > 180 ? 2.2 : 1));
      u.vx = dx / dist * step; u.vy = dy / dist * step;
      u.x += u.vx; u.y += u.vy;
      if (Math.abs(u.vx) > 0.15) u.face = u.vx > 0 ? 1 : -1;
      const moving = Math.min(1, Math.hypot(u.vx, u.vy) / 3);
      let bob = Math.abs(Math.sin(u.phase)) * 7 * moving;
      let tilt = Math.sin(u.phase) * 7 * moving, scale = 1;
      if (u.lunge > 0) { u.lunge -= dt; const k = Math.sin((14 - u.lunge) / 14 * Math.PI); bob += k * 16; tilt += u.face * k * 22; scale = 1 + k * 0.18; }
      if (u.cast > 0) { u.cast -= dt; const k = Math.sin((30 - u.cast) / 30 * Math.PI); bob += k * 22; scale = 1 + k * 0.3; tilt += Math.sin(now / 60) * 10 * k; }
      u.el.style.transform = `translate(${u.x + ox - 26}px,${u.y + oy - 30 - bob}px)`;
      u.body.style.transform = `scaleX(${u.face}) rotate(${tilt}deg) scale(${scale})`;
      if (i === 0) mercPos = { x: u.x, y: u.y };
    });
    mercRaf = requestAnimationFrame(tick);
  };
  if (mercRaf) cancelAnimationFrame(mercRaf);
  mercRaf = requestAnimationFrame(tick);
  return () => { if (token !== mercFollowToken) return; if (mercRaf) cancelAnimationFrame(mercRaf); mercRaf = null; mercFollowEl?.remove(); mercFollowEl = null; mercUnits = []; };
}
function drawMerc(opts = {}) {
  const roll = Math.random();
  let rarity = roll < 0.50 ? "普通" : roll < 0.80 ? "稀有" : roll < 0.94 ? "史詩" : roll < 0.99 ? "傳說" : "MVP";
  let tier = mercPoolAll.filter(m => m.rarity === rarity);
  if (!tier.length) { rarity = "普通"; tier = mercPoolAll; }
  const target = tier[Math.floor(Math.random() * tier.length)];
  const exist = mercState.mercs.find(m => m.id === target.id);
  const wasEmpty = mercState.mercs.length === 0;
  if (exist) { mercNorm(exist); exist.exp += mercExpNeed(exist.level); mercGainExp(exist, 0.01, 0); }
  else mercState.mercs.push(mercNorm({ id: target.id, level: 1, exp: 0 }));
  if (wasEmpty) { mercState.activeId = target.id; mercState.deployed = true; }
  mercSave(); if (!opts.quiet) mercEnsureFollow();
  const got = mercState.mercs.find(m => m.id === target.id);
  return { target, rarity, level: got?.level || 1, isMvp: rarity === "MVP", isNew: !exist };
}
let mercNpcEl = null, mercBoxEl = null;
function mercDialog() {
  if (mercBoxEl) { mercBoxEl.remove(); mercBoxEl = null; return; }
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:50%;bottom:104px;transform:translateX(-50%);z-index:2147483001;width:min(92vw,340px);max-height:82vh;overflow-y:auto;background:linear-gradient(180deg,#fffdf5,#fff3d6);border:2px solid #d4a017;border-radius:16px;padding:12px;box-shadow:0 10px 30px rgba(0,0,0,.4);font:14px/1.5 system-ui,sans-serif;color:#4a3200;text-align:center";
  const render = (msg = "") => {
    const rarityRank = { "MVP": 5, "傳說": 4, "史詩": 3, "稀有": 2, "普通": 1 };
    const active = mercActiveMerc();
    const standbyCount = mercState.mercs.length - (active ? 1 : 0);
    const rows = mercState.mercs.map((m, idx) => ({ m, idx, mp: mercFind(m.id) }))
      .sort((a, b) => (b.m === active) - (a.m === active) || (rarityRank[b.mp.rarity] || 0) - (rarityRank[a.mp.rarity] || 0) || b.m.level - a.m.level)
      .map(({ m, idx, mp }) => {
      mercNorm(m);
      const skill = (MERC_SKILLS[mp.id] || [`${mp.name}重擊`])[0];
      const isActive = m === active;
      const state = isActive ? (mercState.deployed ? "⚔️出戰中" : "🏠已收回") : "💤待命";
      const toggleBtn = isActive && mercState.deployed
        ? `<button data-recall="1" style="padding:2px 8px;border:1px solid #6a1b9a;border-radius:999px;background:#f3e5f5;color:#6a1b9a;font-weight:800;font-size:11px">收回</button>`
        : `<button data-deploy="${idx}" style="padding:2px 8px;border:1px solid #2e7d32;border-radius:999px;background:#e8f5e9;color:#2e7d32;font-weight:800;font-size:11px">出戰</button>`;
      return `<div style="display:flex;align-items:center;gap:6px;justify-content:space-between;background:${isActive ? "#fff3e0" : "#fff8e1"};border:1px solid ${isActive ? "#fb8c00" : "#ffe082"};border-radius:10px;padding:4px 8px;margin:4px 0">
        <span data-merc-sprite="${mp.sprite || mp.id}" data-merc-tint="${mp.tint || ""}" data-merc-aura="${mp.aura || ""}"></span><span style="text-align:left;flex:1;min-width:0">${state} <b>${mp.rarity === "MVP" ? "👑" : ""}${mp.name}</b> Lv.${m.level} <small>【${mp.rarity}】${mp.rarity === "MVP" ? "五技能全範圍・" : "範圍技・"}${skill}・技能+${m.alloc.skill} 攻擊+${m.alloc.atk} 疾風+${m.alloc.haste}・❤️HP ${mercMaxHp(mp, m)}・經驗 ${Math.floor(m.exp)}/${mercExpNeed(m.level)}</small></span>
        <span style="flex:none;display:flex;flex-direction:column;gap:3px">${toggleBtn}<button data-release="${idx}" style="padding:2px 8px;border:1px solid #c62828;border-radius:999px;background:#fff;color:#c62828;font-weight:800;font-size:11px">放生</button></span></div>`;
    }).join("") || "<div>尚無傭兵</div>";
    box.innerHTML = `<div style="font-weight:800;font-size:16px">怪物傭兵招募官</div>
    <div>🎫卡普拉點數 ${kafraBalance()}　身上 ${mercState.mercs.length}/${MERC_MAX_CARRY}　只能出戰 ${MERC_MAX_BATTLE} 隻${active ? (mercState.deployed ? `（${mercFind(active.id).name}出戰中）` : `（${mercFind(active.id).name}已收回）`) : ""}</div>
    <div style="font-size:11px">全部怪物都抽得到：普通50% 稀有30% 史詩14% 傳說5% 👑MVP 1%</div>
    <div style="min-height:22px;color:#b71c1c;font-weight:700">${msg}</div>
    <button id="merc-draw" style="margin:4px;padding:9px 18px;border:0;border-radius:999px;background:linear-gradient(180deg,#e53935,#b71c1c);color:#fff;font-weight:800">抽一次 ${MERC_COST_KAFRA}點</button><button id="merc-draw10" style="margin:4px;padding:9px 18px;border:0;border-radius:999px;background:linear-gradient(180deg,#f9a825,#e65100);color:#fff;font-weight:800">十連抽 ${MERC_COST_KAFRA * 10}點</button>
    <div><button id="merc-release-standby" style="margin:2px;padding:6px 14px;border:1px solid #c62828;border-radius:999px;background:#fff;color:#c62828;font-weight:800">🕊️ 一鍵放生待命 ${standbyCount} 隻（保留出戰那隻）</button></div>
    <div style="font-size:12px;margin-top:6px;text-align:left">${rows}</div>
    <div style="font-size:11px">傭兵打怪/撿經驗自動升級、自動分配技能點</div>
    <button id="merc-close" style="margin-top:8px;padding:6px 18px;border:1px solid #d4a017;border-radius:999px;background:#fff">關閉</button>`;
    paintMercIcons(box);
    box.querySelector("#merc-close").onclick = () => { box.remove(); mercBoxEl = null; };
    box.querySelectorAll("[data-release]").forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.release), m = mercState.mercs[idx];
        if (!m) return;
        if (btn.dataset.armed !== "1") { btn.dataset.armed = "1"; btn.textContent = "確定放生？"; return; }
        const name = mercFind(m.id).name;
        mercState.mercs.splice(idx, 1);
        if (mercState.activeId === m.id) { mercState.activeId = mercState.mercs[0]?.id ?? null; mercState.deployed = false; }
        mercSave(); mercEnsureFollow();
        render(`已放生 ${name}，現在 ${mercState.mercs.length}/${MERC_MAX_CARRY}`);
      };
    });
    box.querySelectorAll("[data-deploy]").forEach(btn => {
      btn.onclick = () => { const m = mercState.mercs[Number(btn.dataset.deploy)]; if (!m) return; mercDeploy(m.id); render(`⚔️ ${mercFind(m.id).name} 出戰！（只能一隻，其他自動收回待命）`); };
    });
    box.querySelectorAll("[data-recall]").forEach(btn => {
      btn.onclick = () => { const name = active ? mercFind(active.id).name : "傭兵"; mercRecall(); render(`🏠 已收回 ${name}，按「出戰」可再叫出來`); };
    });
    box.querySelector("#merc-release-standby").onclick = (e) => {
      const btn = e.currentTarget;
      if (!standbyCount) { render("沒有待命傭兵可放生"); return; }
      if (btn.dataset.armed !== "1") { btn.dataset.armed = "1"; btn.textContent = `確定一鍵放生待命 ${standbyCount} 隻？（保留出戰那隻）`; return; }
      mercState.mercs = active ? [active] : [];
      mercSave(); mercEnsureFollow();
      render(`🕊️ 已一鍵放生待命 ${standbyCount} 隻，現在 ${mercState.mercs.length}/${MERC_MAX_CARRY}`);
    };
    box.querySelector("#merc-draw10").onclick = () => {
      const free = MERC_MAX_CARRY - mercState.mercs.length;
      if (free < 10) { render(`十連抽需要 10 個空位（現在剩 ${free} 格），先一鍵放生待命`); return; }
      if (!spendKafra(MERC_COST_KAFRA * 10)) { render(`卡普拉點數不足，十連抽要 ${MERC_COST_KAFRA * 10} 點`); return; }
      const results = Array.from({ length: 10 }, () => drawMerc({ quiet: true }));
      mercEnsureFollow();
      const lines = results.map(r => `${r.isMvp ? "👑" : r.isNew ? "🆕" : "⬆️"}【${r.rarity}】${r.target.name} Lv.${r.level}`).join("<br>");
      render(`🎉 十連抽完成！<br>${lines}`);
    };
    box.querySelector("#merc-draw").onclick = () => {
      if (mercState.mercs.length >= MERC_MAX_CARRY) { render(`身上已滿 ${MERC_MAX_CARRY} 隻，先一鍵放生待命才能再抽`); return; }
      if (!spendKafra(MERC_COST_KAFRA)) { render("卡普拉點數不足"); return; }
      const r = drawMerc();
      if (r.isMvp) {
        render(`👑✨ MVP 降臨！！【MVP】${r.target.name}傭兵 Lv.${r.level} 加入跟隨！✨👑`);
        const fx = document.createElement("div");
        fx.textContent = `👑 MVP 降臨！${r.target.name} 👑`;
        fx.style.cssText = "position:fixed;left:50%;top:32%;transform:translate(-50%,-50%) scale(.6);z-index:2147483002;pointer-events:none;font:900 34px system-ui,sans-serif;color:#fff;background:linear-gradient(180deg,#f9a825,#c62828);border:3px solid #fff59d;border-radius:20px;padding:16px 28px;box-shadow:0 0 60px gold;transition:transform .5s,opacity .8s;white-space:nowrap";
        document.body.appendChild(fx);
        requestAnimationFrame(() => { fx.style.transform = "translate(-50%,-50%) scale(1.1)"; });
        setTimeout(() => { fx.style.opacity = "0"; }, 2200);
        setTimeout(() => fx.remove(), 3100);
      } else render(`🎉【${r.rarity}】${r.target.name}傭兵 Lv.${r.level} ${r.isNew ? "加入待命，按出戰換上" : "重複，經驗大提升"}！`);
    };
  };
  render();
  document.body.appendChild(box);
  mercBoxEl = box;
}

let cardBoxEl = null;
function cardDialog() {
  if (cardBoxEl) { cardBoxEl.remove(); cardBoxEl = null; return; }
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:50%;bottom:104px;transform:translateX(-50%);z-index:2147483001;width:min(92vw,340px);max-height:82vh;overflow-y:auto;background:linear-gradient(180deg,#fffdf5,#f3e5f5);border:2px solid #8e24aa;border-radius:16px;padding:12px;box-shadow:0 10px 30px rgba(0,0,0,.4);font:14px/1.5 system-ui,sans-serif;color:#4a3200;text-align:center";
  const render = (msg = "") => {
    const esc = s => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
    const myCards = ownedCards();
    const dupValue = myCards.reduce((sum, c) => sum + Math.max(0, c.count - 1) * CARD_RECYCLE_KAFRA[c.rarity], 0);
    const cardRows = myCards.map(c => `<div style="display:flex;align-items:center;gap:6px;justify-content:space-between;background:#fff;border:1px solid #ffe082;border-radius:10px;padding:3px 8px;margin:3px 0">
        <img src="assets/cards/${cardImgId(c.id)}.png" alt="" style="width:26px;height:36px;object-fit:cover;border-radius:4px;flex:none" onerror="this.style.display='none'">
        <span style="text-align:left;flex:1"><b>${c.rarity === "MVP" ? "👑" : ""}${esc(c.name)}</b> ×${c.count} <small>【${c.rarity}】回收 ${CARD_RECYCLE_KAFRA[c.rarity]}點/張</small></span>
        <button data-recycle="${c.id}" style="flex:none;padding:4px 10px;border:1px solid #2e7d32;border-radius:999px;background:#fff;color:#2e7d32;font-weight:800">回收1張</button></div>`).join("")
      || "<div>背包尚無卡片</div>";
    box.innerHTML = `<div style="font-weight:800;font-size:16px">🃏 卡片回收員</div>
    <div>🎫卡普拉點數 ${kafraBalance()}</div>
    <div style="min-height:22px;color:#b71c1c;font-weight:700">${msg}</div>
    <div style="font-weight:800;font-size:15px;margin-top:10px">🃏 卡片抽獎・回收</div>
    <div style="font-size:11px">全部 ${cardPoolAll.length || "…"} 張卡都抽得到：普通50% 稀有30% 史詩14% 傳說5% 👑MVP 1%<br>回收價：普通10 稀有30 史詩80 傳說200 MVP500 卡普拉點</div>
    <button id="card-draw" style="margin:4px;padding:9px 18px;border:0;border-radius:999px;background:linear-gradient(180deg,#8e24aa,#5e35b1);color:#fff;font-weight:800">抽卡片 ${CARD_COST_KAFRA}卡普拉點數</button>
    <button id="card-recycle-dup" style="margin:4px;padding:9px 14px;border:0;border-radius:999px;background:linear-gradient(180deg,#43a047,#2e7d32);color:#fff;font-weight:800">一鍵回收重複卡（留1張）${dupValue ? ` +${dupValue}點` : ""}</button>
    <div style="font-size:12px;margin-top:6px;text-align:left;max-height:180px;overflow-y:auto">${cardRows}</div>
    <button id="card-close" style="margin-top:8px;padding:6px 18px;border:1px solid #8e24aa;border-radius:999px;background:#fff">關閉</button>`;
    box.querySelector("#card-close").onclick = () => { box.remove(); cardBoxEl = null; };
    box.querySelector("#card-draw").onclick = () => {
      const r = drawCard();
      if (r.error) { render(r.error); return; }
      render(`${r.rarity === "MVP" ? "👑✨ MVP卡！！" : "🃏"}【${r.rarity}】${r.target.name} ×${r.count} 入背包！`);
    };
    box.querySelector("#card-recycle-dup").onclick = (ev) => {
      const btn = ev.currentTarget;
      if (btn.dataset.armed !== "1") { btn.dataset.armed = "1"; btn.textContent = "確定回收全部重複卡？"; return; }
      const r = recycleCards("dup");
      render(r.error || (r.n ? `♻️ 回收 ${r.n} 張重複卡，+${r.gained} 卡普拉點數` : "沒有重複卡可回收"));
    };
    box.querySelectorAll("[data-recycle]").forEach(btn => {
      btn.onclick = () => {
        const id = Number(btn.dataset.recycle);
        if (btn.dataset.armed !== "1") { btn.dataset.armed = "1"; btn.textContent = "確定？"; return; }
        const r = recycleCards(id);
        render(r.error || (r.n ? `♻️ 回收 ${cardFind(id).name}，+${r.gained} 卡普拉點數` : "沒有這張卡"));
      };
    });
  };
  render();
  document.body.appendChild(box);
  cardBoxEl = box;
}


// ===== 裝備扭蛋：扭蛋商人抽全部武器裝備（原有+原創400件），100卡普拉/抽、100連抽、沒保底 =====
const GEAR_COST_KAFRA = 100;
let gearPoolAll = [];
function gearRarityOf(g) {
if (g.gr >= 5) return "MVP";
if (g.gr === 4) return "傳說";
if (g.gr === 3 || g.rare) return "史詩";
if (g.gr === 2 || (g.cardSlots || 0) >= 2) return "稀有";
return "普通";
}
const ABIL_NAMES=["攻擊兩次", "連擊之心", "麻痺毒牙", "石化凝視", "自動職業技能", "職業共鳴", "隕石召喚", "暴擊濺射", "冰爆", "熔岩地獄", "祝福暴擊", "閃避反擊", "穿透之心", "疾風步", "時光魔力", "守護鐘", "沉默抵抗", "夢魘詛咒", "擊殺經驗", "近戰反射", "吸血蒼蠅", "流血反擊", "瑪雅反擊", "獸人寶石", "範圍精通", "普攻加速", "狂暴之力", "疾風冷卻", "疾跑", "鷹眼暴擊", "穿心箭", "致命一擊", "幻影閃避", "擴散領域", "長臂猿", "疾風彈道", "學者之心", "屠龍者", "精英獵手", "金幣運", "尋寶者", "殘血流血", "血之渴望", "巨人體魄", "背水一戰", "劇毒精通", "藥劑大師", "詠唱加速", "鋼鐵皮膚", "吸血鬼", "毒霧", "暴擊暈眩", "寶石運", "寶箱折扣", "生命泉源", "鐵壁", "再生", "靜坐回復", "移動回復", "力量祝福", "敏捷祝福", "體質祝福", "智慧祝福", "靈巧祝福", "幸運祝福", "多重投射", "不死鳥", "拾取磁石", "近戰精通", "遠程精通", "魔法精通", "混合精通", "攻擊力", "魔法攻擊", "遠程攻擊", "防禦力", "忍耐減傷", "忍耐反射", "毒素疊加", "毒素延長", "毒素緩速", "毒素易傷", "毒素擴散", "毒素加速", "音速投擲", "步法傷害", "步法連鎖", "步法拾取", "燃燒暴擊", "暴擊掃射", "火焰鏡像", "風暴漩渦", "瞬發詠唱", "石化易傷", "金幣自給", "免費寶箱", "回復強化", "藥水掉落", "五秒回復", "百分比回復", "最大HP倍率", "範圍基礎", "距離基礎", "移速基礎", "範圍奔跑", "灌注元素", "雷電導管", "全冷箭", "手推車獨行", "火焰風暴", "隱身扇擊", "跳躍近戰", "跳躍遠程", "跳躍魔法", "技能近戰", "技能遠程", "雙倍麻痺", "三連擊", "職業覺醒", "隕石雨", "吸血盛宴", "不滅之軀", "狂戰士", "神速", "致命毒牙", "影分身步", "寶藏獵人", "經驗洪流", "金山", "巨龍之心", "鳳凰羽", "多重箭雨"];
function gearSlotsOf(g) { return Math.max(4, g.cardSlots || 0); }
function gearSlotBadge(g) { return `<span style="display:inline-block;background:#6a1b9a;color:#fff;font-weight:900;font-size:12px;padding:2px 8px;border-radius:999px;border:2px solid #ffca28;white-space:nowrap">🃏 卡槽×${gearSlotsOf(g)}</span>`; }
function gearSetPool(list) {
if (!Array.isArray(list) || list.length < 30) return;
const seen = new Set();
gearPoolAll = list.filter(g => g && g.id && g.name &&!seen.has(g.id) && seen.add(g.id))
.map(g => ({...g, rarity: gearRarityOf(g)}));
}
function drawGearBatch(count) {
const a = accountLoad();
const cost = GEAR_COST_KAFRA * count;
if (!Number.isSafeInteger(a.kafra) || a.kafra < cost) return { error: `卡普拉點數不足（需要 ${cost}）`};
if (!gearPoolAll.length) return { error: "裝備池載入中，稍後再抽"};
const tiers = { "普通": [], "稀有": [], "史詩": [], "傳說": [], "MVP": []};
for (const g of gearPoolAll) tiers[g.rarity].push(g);
const results = [];
for (let i = 0; i < count; i++) {
const roll = Math.random(); // 沒保底，純機率
let rarity = roll < 0.50? "普通": roll < 0.80? "稀有": roll < 0.94? "史詩": roll < 0.99? "傳說": "MVP";
if (!tiers[rarity].length) rarity = "普通";
results.push(tiers[rarity][Math.floor(Math.random() * tiers[rarity].length)]);
}
a.kafra -= cost;
a.inventory = Array.isArray(a.inventory)? a.inventory: [];
for (const g of results) {
const abN = g.rarity === "MVP" || g.rarity === "傳說" ? 3 : g.rarity === "史詩" ? 2 : 1;
const abScale = g.rarity === "MVP" ? 2.2 : g.rarity === "傳說" ? 1.8 : g.rarity === "史詩" ? 1.4 : g.rarity === "稀有" ? 1.1 : 0.8;
const affixes = [];
const usedAb = new Set();
while (affixes.length < abN) { const ai = Math.floor(Math.random() * ABIL_NAMES.length); if (usedAb.has(ai)) continue; usedAb.add(ai); affixes.push({ stat: "ab" + ai, value: abScale }); }
g._ab = [...usedAb].map(ai => ABIL_NAMES[ai]);
a.inventory.push({
uid: Math.random().toString(36).slice(2, 10) + Date.now().toString(36) + a.inventory.length,
itemId: g.id,
cards: Array.from({ length: gearSlotsOf(g)}, () => null),
affixes,
isNew: true,
});
}
if (!accountSave(a)) return { error: "存檔失敗，未扣點"};
return { results};
}
let gearBoxEl = null;
function gearDialog() {
if (gearBoxEl) { gearBoxEl.remove(); gearBoxEl = null; return;}
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[ch]));
const box = document.createElement("div");
box.style.cssText = "position:fixed;left:50%;bottom:104px;transform:translateX(-50%);z-index:2147483001;width:min(94vw,380px);max-height:84vh;overflow-y:auto;background:linear-gradient(180deg,#fffdf5,#fff3e0);border:2px solid #ef6c00;border-radius:16px;padding:12px;box-shadow:0 10px 30px rgba(0,0,0,.4);font:14px/1.5 system-ui,sans-serif;color:#4a3200;text-align:center";
const slotName = { weapon: "武器", armor: "鎧甲", shield: "盾牌", garment: "披肩", shoes: "鞋子", head_top: "頭飾上", head_mid: "頭飾中", head_low: "頭飾下", acc: "飾品"};
const render = (msg = "", results = []) => {
const counts = {};
for (const g of results) counts[g.rarity] = (counts[g.rarity] || 0) + 1;
const order = { "MVP": 0, "傳說": 1, "史詩": 2, "稀有": 3, "普通": 4};
const rows = [...results].sort((x, y) => order[x.rarity] - order[y.rarity]).slice(0, 100).map(g =>
`<div style="display:flex;align-items:center;gap:6px;background:#fff;border:1px solid #ffcc80;border-radius:10px;padding:3px 8px;margin:3px 0">
<img src="${esc(g.icon || "")}" alt="" style="width:28px;height:28px;object-fit:contain;flex:none" onerror="this.style.display='none'">
<span style="text-align:left;flex:1"><b>${g.rarity === "MVP"? "👑": ""}${esc(g.name)}</b> ${gearSlotBadge(g)}<br><small>${slotName[g.slot] || g.slot}${g.og? "・原創": ""}${g._ab? "・✨" + esc(g._ab.join("、")): ""}${g.effect? "・" + esc(g.effect): ""}</small></span></div>`).join("");
box.innerHTML = `<div style="font-weight:800;font-size:16px">🎰 扭蛋商人</div>
<div>🎫卡普拉點數 ${kafraBalance()}</div>
<div style="font-size:11px">全部 ${gearPoolAll.length || "…"} 件武器裝備都抽得到（含原創400件）：普通50% 稀有30% 史詩14% 傳說5% 👑MVP 1%<br>沒保底，純機率。抽到直接進背包，全職業可用原創裝備。<br><b style="color:#6a1b9a">🃏 所有裝備至少 4 個卡槽</b></div>
<div style="min-height:22px;color:#b71c1c;font-weight:700">${msg}</div>
<button id="gear-draw1" style="margin:4px;padding:9px 16px;border:0;border-radius:999px;background:linear-gradient(180deg,#fb8c00,#e65100);color:#fff;font-weight:800">抽1次 ${GEAR_COST_KAFRA}點</button>
<button id="gear-draw10" style="margin:4px;padding:9px 16px;border:0;border-radius:999px;background:linear-gradient(180deg,#8e24aa,#5e35b1);color:#fff;font-weight:800">10連抽 ${GEAR_COST_KAFRA * 10}點</button>
<button id="gear-draw100" style="margin:4px;padding:11px 20px;border:0;border-radius:999px;background:linear-gradient(180deg,#e53935,#b71c1c);color:#fff;font-weight:900;font-size:16px">🔥 100連抽 ${GEAR_COST_KAFRA * 100}點</button>
${results.length? `<div style="font-size:12px;font-weight:800;margin-top:6px">${Object.entries(counts).map(([k, v]) => `${k}×${v}`).join("　")}</div>
<div style="font-size:12px;margin-top:4px;text-align:left;max-height:42vh;overflow-y:auto">${rows}</div>`: ""}
<button id="gear-close" style="margin-top:8px;padding:6px 18px;border:1px solid #ef6c00;border-radius:999px;background:#fff">關閉</button>`;
box.querySelector("#gear-close").onclick = () => { box.remove(); gearBoxEl = null;};
const draw = (n) => () => {
const r = drawGearBatch(n);
if (r.error) { render(r.error); return;}
const best = [...r.results].sort((x, y) => order[x.rarity] - order[y.rarity])[0];
render(`🎉 ${n}連抽完成！最好：${best.name}，全部進背包了`, r.results);
};
box.querySelector("#gear-draw1").onclick = draw(1);
box.querySelector("#gear-draw10").onclick = draw(10);
box.querySelector("#gear-draw100").onclick = draw(100);
};
render();
document.body.appendChild(box);
gearBoxEl = box;
}

// ===== 圖鑑管理員：全部怪物圖鑑 + 卡片圖鑑（圖/名字/等級/效果/收集狀態）=====
let dexBoxEl = null;
const ORIG_SKILL = {"poring": "彈跳", "lunatic": "月躍", "fabre": "吐絲", "drops": "蜜濺", "picky": "啄擊", "roda_frog": "蛙鳴", "condor": "俯衝", "creamy": "蝶粉", "hornet": "尾針", "rocker": "弦鳴", "familiar": "音波", "thief_bug": "竊咬", "tarou": "鼠咬", "plankton": "漂浮泡", "kukre": "蟹鉗", "marina": "電觸手", "whisper": "寒氣", "vadon": "礁鉗", "phen": "刃衝", "obeaune": "海歌", "spore": "孢子粉", "willow": "根纏", "poporing": "酸濺", "smokie": "煙霧", "wolf": "狼嚎", "dokebi": "搗蛋棒", "nine_tail": "狐火", "zombie": "屍咬", "skeleton": "骨斬", "leaf_cat": "貓爪", "munak": "屍跳", "sohee": "哀歌", "horong": "鬼火", "orc_warrior": "蠻斧", "coco": "椰投", "petite": "龍息", "orc_lady": "蠻擊", "argos": "蛛網", "kobold": "礦鎬", "argiope": "毒顎", "baphomet_jr": "羊角衝", "chonchon": "嗡鳴", "savage_babe": "豬突", "goblin": "小鬼刀", "pupa": "繭殼", "peco_egg": "蛋殼撞", "thief_bug_egg": "卵爆", "baby_desert_wolf": "沙嚎", "thief_bug_female": "蟲咬", "hydra": "三首咬", "sword_fish": "劍吻", "snake": "蛇纏", "worm_tail": "尾鞭", "poison_spore": "毒孢", "elder_willow": "古根", "dragon_tail": "翼斬", "bigfoot": "熊掌", "skel_archer": "骨箭", "skel_soldier": "骨槍", "high_orc": "勇士斧", "mandragora": "尖叫", "toad": "蟾毒", "dragon_fly": "翼閃", "drainliar": "吸血", "cornutus": "螺角", "marse": "墨汁", "marine_sphere": "泡爆", "merman": "魚叉", "deviace": "深海爪", "strouf": "電傘", "flora": "花咬", "andre": "蟻顎", "deniro": "紅顎", "piere": "綠顎", "soldier_andre": "兵顎", "vitata": "后衛咬", "giearth": "土彈", "ant_egg": "卵殼", "punk": "南瓜爆", "rideword": "書頁斬", "clock": "鐘擺", "alarm": "鈴聲", "elder": "賢者杖", "mimic": "箱咬", "mummy": "繃帶纏", "isis": "蛇髮", "matyr": "墓咬", "orc_baby": "奶瓶砸", "orc_archer": "蠻箭", "side_winder": "響尾", "hunter_fly": "獵咬", "mantis": "鐮斬", "stem_worm": "莖咬", "ghoul": "屍爪", "wraith": "怨氣", "nightmare": "夢魘蹄", "deviruchi": "惡魔叉", "marionette": "線纏", "khalitzburg": "騎士劍", "abysmal_knight": "深淵斬", "moonlight": "月爪"};
function mercSkillName(mp) {
  if (MERC_SKILLS[mp.id]) return MERC_SKILLS[mp.id][0];
  const fam = ORIG_SKILL[mp.sprite || mp.id];
  if (fam) return `${String(mp.name).slice(0, 2)}${fam}`;
  return `${mp.name}重擊`;
}
function dexDialog() {
  if (dexBoxEl) { dexBoxEl.remove(); dexBoxEl = null; return; }
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:50%;bottom:104px;transform:translateX(-50%);z-index:2147483001;width:min(94vw,380px);max-height:84vh;overflow-y:auto;background:linear-gradient(180deg,#fffdf5,#e3f2fd);border:2px solid #1565c0;border-radius:16px;padding:12px;box-shadow:0 10px 30px rgba(0,0,0,.4);font:14px/1.5 system-ui,sans-serif;color:#263238;text-align:center";
  let tab = "monster", query = "", onlyOwned = false, shown = 60;
  const ownedCardCounts = () => {
    const cards = accountLoad().cards || {}, out = {};
    for (const [id, n] of Object.entries(cards)) out[Number(id)] = Math.max(0, Math.floor(n) || 0);
    return out;
  };
  const render = () => {
    const counts = ownedCardCounts();
    const cardByMonster = {};
    for (const c of cardPoolAll) if (counts[c.id] > 0) cardByMonster[c.monster] = (cardByMonster[c.monster] || 0) + counts[c.id];
    const mercIds = new Set(mercState.mercs.map(m => m.id));
    const q = query.trim();
    let rows = [], total = 0, collected = 0, all = 0;
    if (tab === "monster") {
      const list = [...mercPoolAll].sort((a, b) => (a.level || 1) - (b.level || 1) || String(a.name).localeCompare(String(b.name)));
      all = list.length;
      const isGot = m => mercIds.has(m.id) || cardByMonster[m.id] > 0;
      collected = list.filter(isGot).length;
      const filtered = list.filter(m => (!q || m.name.includes(q)) && (!onlyOwned || isGot(m)));
      total = filtered.length;
      rows = filtered.slice(0, shown).map(m => {
        const got = isGot(m);
        return `<div style="display:flex;align-items:center;gap:6px;background:${got ? "#fff" : "#eceff1"};border:1px solid #bbdefb;border-radius:10px;padding:3px 8px;margin:3px 0;${got ? "" : "opacity:.75"}">
          <span data-merc-sprite="${esc(m.sprite || m.id)}" data-merc-tint="${m.tint || ""}" data-merc-aura="${m.aura || ""}" style="min-width:40px;text-align:center"></span>
          <span style="text-align:left;flex:1"><b>${m.rarity === "MVP" ? "👑" : ""}${esc(m.name)}</b> Lv.${m.level || 1} <small>【${m.rarity}】${m.hp ? `HP ${m.hp}・` : ""}技能：${esc(mercSkillName(m))}</small></span>
          <span style="flex:none;font-size:11px;font-weight:800;color:${got ? "#2e7d32" : "#78909c"}">${got ? "✅已收集" : "未收集"}</span></div>`;
      });
    } else if (tab === "card") {
      const list = [...cardPoolAll].sort((a, b) => (a.level || 1) - (b.level || 1) || a.id - b.id);
      all = list.length;
      collected = list.filter(c => counts[c.id] > 0).length;
      const filtered = list.filter(c => (!q || c.name.includes(q)) && (!onlyOwned || counts[c.id] > 0));
      total = filtered.length;
      const slotName = { weapon: "武器", armor: "鎧甲", shield: "盾牌", garment: "披肩", shoes: "鞋子", headgear: "頭飾", accessory: "飾品" };
      rows = filtered.slice(0, shown).map(c => {
        const n = counts[c.id] || 0;
        return `<div style="display:flex;align-items:center;gap:6px;background:${n ? "#fff" : "#eceff1"};border:1px solid #bbdefb;border-radius:10px;padding:3px 8px;margin:3px 0;${n ? "" : "opacity:.75"}">
          <img src="assets/cards/${cardImgId(c.id)}.png" alt="" loading="lazy" style="width:26px;height:36px;object-fit:cover;border-radius:4px;flex:none" onerror="this.style.display='none'">
          <span style="text-align:left;flex:1"><b>${c.rarity === "MVP" ? "👑" : ""}${esc(c.name)}</b> Lv.${c.level || 1} <small>【${c.rarity}】${slotName[c.compound] ? slotName[c.compound] + "・" : ""}<span data-card-effect="${c.id}">${esc(c.effect || "")}</span></small></span>
          <span style="flex:none;font-size:11px;font-weight:800;color:${n ? "#2e7d32" : "#78909c"}">${n ? `✅×${n}` : "未收集"}</span></div>`;
      });
} else {
const inv = accountLoad().inventory || [];
const owned = {};
for (const it of inv) if (it && it.itemId) owned[it.itemId] = (owned[it.itemId] || 0) + 1;
const slotName2 = { weapon: "武器", armor: "鎧甲", shield: "盾牌", garment: "披肩", shoes: "鞋子", head_top: "頭飾上", head_mid: "頭飾中", head_low: "頭飾下", acc: "飾品"};
const list = [...gearPoolAll].sort((a, b) => (b.gr || 0) - (a.gr || 0) || a.id - b.id);
all = list.length;
collected = list.filter(g => owned[g.id] > 0).length;
const filtered = list.filter(g => (!q || g.name.includes(q)) && (!onlyOwned || owned[g.id] > 0));
total = filtered.length;
rows = filtered.slice(0, shown).map(g => {
const n = owned[g.id] || 0;
return `<div style="display:flex;align-items:center;gap:6px;background:${n? "#fff": "#eceff1"};border:1px solid #bbdefb;border-radius:10px;padding:3px 8px;margin:3px 0;${n? "": "opacity:.75"}">
<img src="${esc(g.icon || "")}" alt="" loading="lazy" style="width:28px;height:28px;object-fit:contain;flex:none" onerror="this.style.display='none'">
<span style="text-align:left;flex:1"><b>${g.rarity === "MVP"? "👑": ""}${esc(g.name)}</b> ${gearSlotBadge(g)}<br><small>${slotName2[g.slot] || g.slot}${g.og? "・原創通用": ""}${g.effect? "・" + esc(g.effect): ""}</small></span>
<span style="flex:none;font-size:11px;font-weight:800;color:${n? "#2e7d32": "#78909c"}">${n? `✅×${n}`: "未收集"}</span></div>`;
});
}
    box.innerHTML = `<div style="font-weight:800;font-size:16px">📖 圖鑑管理員</div>
    <div style="font-size:12px">${tab === "monster" ? "怪物" : tab === "card" ? "卡片" : "裝備"}收集 ${collected}/${all}</div>
    <div style="margin:6px 0">
      <button data-dex-tab="monster" style="padding:7px 16px;border:0;border-radius:999px;font-weight:800;background:${tab === "monster" ? "#1565c0" : "#bbdefb"};color:${tab === "monster" ? "#fff" : "#1565c0"}">👾 怪物圖鑑</button>
      <button data-dex-tab="card" style="padding:7px 16px;border:0;border-radius:999px;font-weight:800;background:${tab === "card" ? "#1565c0" : "#bbdefb"};color:${tab === "card" ? "#fff" : "#1565c0"}">🃏 卡片圖鑑</button>
      <button data-dex-tab="gear" style="padding:7px 16px;border:0;border-radius:999px;font-weight:800;background:${tab === "gear" ? "#1565c0" : "#bbdefb"};color:${tab === "gear" ? "#fff" : "#1565c0"}">⚔️ 裝備圖鑑</button>
    </div>
    <div style="display:flex;gap:6px;justify-content:center;align-items:center">
      <input id="dex-q" placeholder="搜尋名字" value="${esc(query)}" style="flex:1;padding:7px 10px;border:1px solid #90caf9;border-radius:999px;font-size:13px">
      <button id="dex-owned" style="flex:none;padding:7px 12px;border:1px solid #1565c0;border-radius:999px;background:${onlyOwned ? "#1565c0" : "#fff"};color:${onlyOwned ? "#fff" : "#1565c0"};font-weight:800">只看已收集</button>
    </div>
    <div style="font-size:12px;margin-top:6px;text-align:left;max-height:46vh;overflow-y:auto">${rows.join("") || "<div style='text-align:center'>沒有符合的項目</div>"}</div>
    ${total > shown ? `<button id="dex-more" style="margin-top:6px;padding:7px 16px;border:0;border-radius:999px;background:#1565c0;color:#fff;font-weight:800">顯示更多（${shown}/${total}）</button>` : ""}
    <div style="font-size:11px;margin-top:4px">怪物收集＝擁有該傭兵或其卡片；裝備在扭蛋商人抽、關卡也會掉</div>
    <button id="dex-close" style="margin-top:6px;padding:6px 18px;border:1px solid #1565c0;border-radius:999px;background:#fff">關閉</button>`;
    paintMercIcons(box);
    // 卡片效果若主程式沒給，補 manifest 說明
    const missing = [...box.querySelectorAll("[data-card-effect]")].filter(el => !el.textContent);
    if (missing.length) fetch("assets/manifest.json").then(r => r.ok ? r.json() : null).then(m => {
      for (const el of missing) {
        const desc = m?.cards?.[el.dataset.cardEffect]?.description || [];
        el.textContent = desc.filter(line => !line.startsWith("___") && !/^(Type|Compound|Weight):/.test(line)).join("、");
      }
    }).catch(() => {});
    box.querySelectorAll("[data-dex-tab]").forEach(btn => btn.onclick = () => { tab = btn.dataset.dexTab; shown = 60; render(); });
    const input = box.querySelector("#dex-q");
    input.oninput = () => { query = input.value; shown = 60; const pos = input.selectionStart; render(); const again = box.querySelector("#dex-q"); again.focus(); again.setSelectionRange(pos, pos); };
    box.querySelector("#dex-owned").onclick = () => { onlyOwned = !onlyOwned; shown = 60; render(); };
    const more = box.querySelector("#dex-more");
    if (more) more.onclick = () => { shown += 60; render(); };
    box.querySelector("#dex-close").onclick = () => { box.remove(); dexBoxEl = null; };
  };
  render();
  document.body.appendChild(box);
  dexBoxEl = box;
}
function mercEnsureNpc(ctx) {
  // Native plaza NPC (npc_royalguard sprite + white/blue nameplate like other NPCs), standing on the plaza.
  try { ctx?.mercNpc?.(mercDialog); } catch {}
  try { ctx?.cardNpc?.(cardDialog); } catch {}
  try { ctx?.dexNpc?.(dexDialog); } catch {}
  try { ctx?.gearNpc?.(gearDialog); } catch {}
  return () => { mercBoxEl?.remove(); mercBoxEl = null; cardBoxEl?.remove(); cardBoxEl = null; dexBoxEl?.remove(); dexBoxEl = null; gearBoxEl?.remove(); gearBoxEl = null; };
}
// 傭兵自動攻擊：戰鬥中每隻傭兵定時衝刺揮擊，傷害依稀有度與 Lv. 計算並跳傷害數字
const MERC_ATK = { "普通": 15, "稀有": 40, "史詩": 100, "傳說": 300, "MVP": 600 }; // 傭兵傷害砍半（普攻+技能共用）
// 每隻傭兵專屬技能（自動施放，倍率依稀有度放大）
const MERC_SKILLS = {
  poring: ["波利衝撞", "🫧", 2], lunatic: ["瘋兔連踢", "🐰", 2], fabre: ["綠棉纏繞", "🌿", 2],
  chonchon: ["蒼蠅疾襲", "🪰", 2], drops: ["波波利彈跳", "🍊", 2], poporing: ["毒液噴射", "☠️", 2.2],
  creamy: ["克瑞米粉塵", "🦋", 2.2], hornet: ["黃蜂毒針", "🐝", 2.2],
  condor: ["禿鷹俯衝", "🦅", 3], goblin: ["哥布林亂打", "🔨", 3], orc_warrior: ["獸人重擊", "🪓", 3.2],
  skeleton: ["骷髏斬", "💀", 3], zombie: ["殭屍啃咬", "🧟", 3], familiar: ["蝙蝠吸血", "🦇", 3],
  hydra: ["九頭蛇齊咬", "🐍", 4.5], argos: ["魔眼光束", "👁️", 4.5], deviling: ["惡魔波利詛咒", "😈", 5],
  angeling: ["天使波利聖光", "👼", 5],
  ghostring: ["幽靈波利虛空", "👻", 7], eclipse: ["日蝕衝鋒", "🌑", 7], eddga: ["虎王咆哮", "🐯", 8],
  drake: ["海盜王炮擊", "🏴‍☠️", 8], baphomet: ["巴風特暗黑波動", "🔮", 10],
};

// ===== 傭兵即時傷害表：每隻總傷/近10秒DPS/占比/擊殺/暴擊/技能傷，戰鬥中左側小面板，可收合 =====
let mercDpsEl = null, mercDpsTimer = null, mercDpsStart = 0, mercDpsRows = new Map();
let mercDpsCollapsed = false;
try { mercDpsCollapsed = localStorage.getItem("ro-merc-dps-collapsed") === "1"; } catch {}
function mercFmt(n) {
  n = Math.round(n || 0);
  if (n >= 1e8) return (n / 1e8).toFixed(1) + "億";
  if (n >= 1e7) return Math.round(n / 1e4) + "萬";
  if (n >= 1e4) return (n / 1e4).toFixed(1) + "萬";
  return n.toLocaleString("zh-TW");
}
function mercDpsRecord(i, mp, m, res, opts = {}) {
  const dealt = Math.max(0, typeof res === "number" ? res : res?.dealt || 0);
  const key = `${i}:${mp.id}`;
  let r = mercDpsRows.get(key);
  if (!r) { r = { name: mp.name, rarity: mp.rarity, level: m.level, total: 0, skill: 0, hits: 0, kills: 0, crits: 0, events: [] }; mercDpsRows.set(key, r); }
  r.level = m.level;
  if (dealt > 0) {
    r.total += dealt;
    if (opts.skill) r.skill += dealt;
    r.hits += Math.max(1, res?.hits || 1);
    r.events.push({ t: performance.now(), amt: dealt });
  }
  r.kills += res?.kills || (res?.killed ? 1 : 0);
  if (opts.crit && dealt > 0) r.crits += 1;
  mercDpsRender();
}
function mercDpsRender() {
  if (!mercDpsEl) return;
  const now = performance.now();
  const elapsed = Math.max(1, (now - mercDpsStart) / 1000);
  const win = Math.min(10, elapsed);
  const rows = [...mercDpsRows.values()].map(r => {
    r.events = r.events.filter(e => now - e.t <= 10000);
    return { ...r, dps: r.events.reduce((a, e) => a + e.amt, 0) / win };
  }).sort((a, b) => b.total - a.total);
  const teamTotal = rows.reduce((a, r) => a + r.total, 0);
  const teamDps = rows.reduce((a, r) => a + r.dps, 0);
  const max = Math.max(1, rows[0]?.total || 0);
  const medals = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣"];
  const body = mercDpsEl.querySelector("[data-dps-body]");
  const head = mercDpsEl.querySelector("[data-dps-head]");
  if (head) head.innerHTML = `<span style="white-space:nowrap">📊傷害${mercDpsCollapsed ? "▶" : "▼"}</span><span style="color:#ffd54f;white-space:nowrap">${mercFmt(teamDps)}/s</span><span data-dps-reset title="重置">↺</span>`;
  if (!body) return;
  body.style.display = mercDpsCollapsed ? "none" : "block";
  if (mercDpsCollapsed) return;
  body.innerHTML = (rows.length ? rows.map((r, idx) => `
    <div style="margin:2px 0">
      <div style="display:flex;justify-content:space-between;gap:2px;white-space:nowrap;overflow:hidden">
        <span style="overflow:hidden;text-overflow:ellipsis;min-width:0">${medals[idx] || ""}${r.rarity === "MVP" ? "👑" : ""}<b>${r.name}</b></span>
        <span style="flex:none"><b style="color:#ffe082">${mercFmt(r.total)}</b> ${teamTotal ? Math.round(r.total / teamTotal * 100) : 0}%</span>
      </div>
      <div style="height:3px;background:rgba(255,255,255,.16);border-radius:99px;overflow:hidden"><div style="height:100%;width:${Math.round(r.total / max * 100)}%;background:linear-gradient(90deg,#ff7043,#ffd54f);border-radius:99px;transition:width .3s"></div></div>
      <div style="display:flex;justify-content:space-between;gap:2px;color:#cfd8dc;font-size:8px;white-space:nowrap;overflow:hidden"><span>${mercFmt(r.dps)}/s</span><span style="flex:none">💀${r.kills} 💥${r.crits}${r.skill ? ` ⚡${mercFmt(r.skill)}` : ""}</span></div>
    </div>`).join("") : `<div style="color:#cfd8dc;padding:1px 0">尚無傷害</div>`)
    + `<div style="border-top:1px solid rgba(255,213,79,.4);margin-top:2px;padding-top:2px;display:flex;justify-content:space-between;gap:2px;white-space:nowrap"><span>全隊${mercFmt(teamTotal)}</span><span>均${mercFmt(teamTotal / elapsed)}/s</span></div>`
    + (mercActiveMerc() ? `<button data-merc-toggle="1" style="width:100%;margin-top:3px;padding:2px 0;border:1px solid rgba(255,213,79,.8);border-radius:99px;background:${mercState.deployed ? "rgba(106,27,154,.75)" : "rgba(46,125,50,.8)"};color:#fff;font:800 9px system-ui,sans-serif;cursor:pointer">${mercState.deployed ? "🏠 收回傭兵" : `⚔️ 出戰 ${mercFind(mercState.activeId).name}`}</button>` : "");
}
function mercDpsStartPanel() {
  if (typeof document === "undefined" || !mercState.mercs.length) return () => {};
  mercDpsRows = new Map(); mercDpsStart = performance.now();
  mercDpsEl?.remove();
  mercDpsEl = document.createElement("div");
  mercDpsEl.style.cssText = "position:fixed;left:6px;top:148px;width:118px;max-width:32vw;z-index:9;background:rgba(24,20,48,.72);backdrop-filter:blur(4px);border:1px solid rgba(255,213,79,.8);border-radius:8px;color:#fff;font:700 9px/1.3 system-ui,sans-serif;padding:4px 6px;box-shadow:0 3px 10px rgba(0,0,0,.4);pointer-events:auto";
  mercDpsEl.innerHTML = `<div data-dps-head style="display:flex;justify-content:space-between;gap:2px;cursor:pointer;font-size:9px;white-space:nowrap"></div><div data-dps-body></div>`;
  mercDpsEl.addEventListener("click", e => {
    if (e.target.closest("[data-merc-toggle]")) {
      if (mercState.deployed) mercRecall();
      else if (mercState.activeId) mercDeploy(mercState.activeId);
    } else if (e.target.closest("[data-dps-reset]")) { mercDpsRows = new Map(); mercDpsStart = performance.now(); }
    else if (e.target.closest("[data-dps-head]")) { mercDpsCollapsed = !mercDpsCollapsed; try { localStorage.setItem("ro-merc-dps-collapsed", mercDpsCollapsed ? "1" : "0"); } catch {} }
    mercDpsRender();
  });
  document.body.appendChild(mercDpsEl);
  mercDpsRender();
  mercDpsTimer = setInterval(mercDpsRender, 1000);
  return () => { if (mercDpsTimer) { clearInterval(mercDpsTimer); mercDpsTimer = null; } mercDpsEl?.remove(); mercDpsEl = null; };
}
const mercMvpSkillCycle = new Map();
// ===== 傭兵攻擊特效層：所有普攻/技能都看得到（目標置中、大範圍圈、粒子、斬擊弧）=====
let mercFxEl = null;
function mercFxLayer() {
  if (!mercFxEl || !mercFxEl.isConnected) {
    mercFxEl = document.createElement("div");
    mercFxEl.id = "ro-merc-fx";
    mercFxEl.style.cssText = "position:fixed;inset:0;z-index:30;pointer-events:none;overflow:hidden";
    document.body.appendChild(mercFxEl);
  }
  return mercFxEl;
}
function mercFxDiv(css, text) {
  const el = document.createElement("div");
  el.style.cssText = "position:absolute;pointer-events:none;" + css;
  if (text != null) el.textContent = text;
  mercFxLayer().appendChild(el);
  return el;
}
// 目標螢幕座標：mercDamage 回傳 dx/dy（相對玩家），用等角投影換算並夾在畫面內
function mercTargetScreen(res, fallback) {
  const px = innerWidth / 2, py = innerHeight * 0.52;
  if (res && Number.isFinite(res.dx) && Number.isFinite(res.dy)) {
    return {
      x: Math.max(48, Math.min(innerWidth - 48, px + (res.dx - res.dy) * 0.42)),
      y: Math.max(96, Math.min(innerHeight - 130, py + (res.dx + res.dy) * 0.21)),
    };
  }
  return fallback;
}
const MERC_RARITY_COLOR = { "普通": "#a5d6a7", "稀有": "#64b5f6", "史詩": "#ba68c8", "傳說": "#ffb74d", "MVP": "#ffd54f" };
// 斬擊弧 + 命中爆點 + 粒子（普攻/暴擊）
function mercSlashFx(x, y, crit, color) {
  const size = crit ? 150 : 104;
  const arc = mercFxDiv(`left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;filter:drop-shadow(0 0 10px ${color})`);
  arc.innerHTML = `<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M12 82 A52 52 0 0 1 88 14 L76 30 A40 40 0 0 0 28 76 Z" fill="${color}"/><path d="M20 88 A56 56 0 0 1 94 22 L86 34 A44 44 0 0 0 34 82 Z" fill="#ffffff" opacity=".85"/></svg>`;
  arc.animate([
    { transform: "rotate(-46deg) scale(.45)", opacity: 1 },
    { transform: "rotate(24deg) scale(1.15)", opacity: 1, offset: .55 },
    { transform: "rotate(38deg) scale(1.3)", opacity: 0 },
  ], { duration: crit ? 460 : 380, easing: "cubic-bezier(.2,.8,.3,1)" }).onfinish = () => arc.remove();
  const flash = mercFxDiv(`left:${x - 30}px;top:${y - 30}px;width:60px;height:60px;border-radius:50%;background:radial-gradient(circle,#fff 0%,${color} 42%,transparent 72%)`);
  flash.animate([{ transform: "scale(.4)", opacity: 1 }, { transform: "scale(1.9)", opacity: 0 }], { duration: 360, easing: "ease-out" }).onfinish = () => flash.remove();
  const n = crit ? 14 : 9;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + Math.random() * .5, d = (crit ? 74 : 52) + Math.random() * 30;
    const p = mercFxDiv(`left:${x - 4}px;top:${y - 4}px;width:${crit ? 9 : 7}px;height:${crit ? 9 : 7}px;border-radius:50%;background:${k % 3 ? color : "#fff"};box-shadow:0 0 8px ${color}`);
    p.animate([
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d * .72 - 14}px) scale(.25)`, opacity: 0 },
    ], { duration: 480 + Math.random() * 160, easing: "cubic-bezier(.1,.7,.3,1)" }).onfinish = () => p.remove();
  }
  if (crit) {
    const star = mercFxDiv(`left:${x - 34}px;top:${y - 58}px;font-size:52px;filter:drop-shadow(0 0 14px #ff5252)`, "💥");
    star.animate([{ transform: "scale(.4) rotate(-16deg)", opacity: 1 }, { transform: "scale(1.5) rotate(14deg)", opacity: 0 }], { duration: 520, easing: "ease-out" }).onfinish = () => star.remove();
  }
}
// 投射物：從傭兵飛到目標，到了再爆（技能/普攻都先看得到出手）
function mercProjectileFx(x0, y0, x1, y1, icon, color, big) {
  const s = big ? 46 : 30;
  const el = mercFxDiv(`left:${x0 - s / 2}px;top:${y0 - s / 2}px;font-size:${s}px;line-height:1;filter:drop-shadow(0 0 12px ${color})`, icon);
  el.animate([
    { transform: "translate(0,0) scale(.7) rotate(-14deg)", opacity: 1 },
    { transform: `translate(${(x1 - x0) * .55}px,${(y1 - y0) * .55 - 44}px) scale(1.15) rotate(10deg)`, opacity: 1, offset: .55 },
    { transform: `translate(${x1 - x0}px,${y1 - y0}px) scale(1.45) rotate(24deg)`, opacity: .95 },
  ], { duration: big ? 340 : 250, easing: "cubic-bezier(.3,.6,.4,1)" }).onfinish = () => el.remove();
  return big ? 340 : 250;
}
// 範圍技能特效：目標為中心的大橢圓圈（雙圈擴散）+ 光柱 + 地面填色 + 環繞粒子 + 大圖示
function mercAoeFx(cx, cy, radius, color, icon, big) {
  const d = Math.round(Math.max(big ? 300 : 210, Math.min(big ? 560 : 420, radius * 1.15)));
  const h = Math.round(d * .52);
  for (let k = 0; k < 2; k++) {
    const ring = mercFxDiv(`left:${cx - d / 2}px;top:${cy - h / 2}px;width:${d}px;height:${h}px;border:${big ? 7 : 5}px solid ${color};border-radius:50%;background:radial-gradient(ellipse,rgba(255,255,255,.34) 0%,${color}55 46%,transparent 72%);box-shadow:0 0 34px ${color},inset 0 0 30px ${color}`);
    ring.animate([
      { transform: "scale(.22)", opacity: 1 },
      { transform: "scale(1)", opacity: .96, offset: .5 },
      { transform: "scale(1.12)", opacity: 0 },
    ], { duration: big ? 950 : 780, delay: k * 190, easing: "cubic-bezier(.15,.75,.3,1)" }).onfinish = () => ring.remove();
  }
  const beam = mercFxDiv(`left:${cx - (big ? 46 : 30)}px;top:${cy - (big ? 240 : 170)}px;width:${big ? 92 : 60}px;height:${big ? 250 : 180}px;background:linear-gradient(180deg,transparent,${color}88 55%,#ffffffcc);border-radius:50%;filter:blur(2px)`);
  beam.animate([{ transform: "scaleY(.3)", opacity: 0 }, { transform: "scaleY(1)", opacity: 1, offset: .35 }, { transform: "scaleY(1.06)", opacity: 0 }], { duration: big ? 900 : 720, easing: "ease-out" }).onfinish = () => beam.remove();
  const n = big ? 22 : 14;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + Math.random() * .4;
    const sx = cx + Math.cos(a) * d * .42, sy = cy + Math.sin(a) * h * .42;
    const p = mercFxDiv(`left:${sx - 5}px;top:${sy - 5}px;width:${big ? 11 : 8}px;height:${big ? 11 : 8}px;border-radius:50%;background:${k % 3 ? color : "#fff"};box-shadow:0 0 12px ${color}`);
    p.animate([
      { transform: "translate(0,10px) scale(1)", opacity: 1 },
      { transform: `translate(${Math.cos(a) * 34}px,${-64 - Math.random() * 54}px) scale(.3)`, opacity: 0 },
    ], { duration: 760 + Math.random() * 320, delay: Math.random() * 160, easing: "ease-out" }).onfinish = () => p.remove();
  }
  const ic = mercFxDiv(`left:${cx - (big ? 42 : 30)}px;top:${cy - (big ? 104 : 76)}px;font-size:${big ? 84 : 60}px;line-height:1;filter:drop-shadow(0 0 18px ${color})`, icon);
  ic.animate([
    { transform: "translateY(26px) scale(.4)", opacity: 0 },
    { transform: "translateY(0) scale(1.18)", opacity: 1, offset: .38 },
    { transform: "translateY(-34px) scale(1.34)", opacity: 0 },
  ], { duration: big ? 1050 : 880, easing: "cubic-bezier(.2,.8,.3,1)" }).onfinish = () => ic.remove();
}
function mercCastSkill(mp, m, i) {
  if (!mercState.deployed || mercState.activeId !== m.id) return;
  if (mercHpOf(i, mp, m).dead) return;
  mercNorm(m);
  const fvSkill = ORIG_SKILL[mp.sprite || mp.id] ? [mercSkillName(mp), "✨", mp.id.endsWith("_d") ? 5 : mp.id.endsWith("_i") ? 4 : 3] : null;
  let [skill, icon, mult] = MERC_SKILLS[mp.id] || fvSkill || [`${mp.name}重擊`, mp.rarity === "MVP" ? "👑" : "⚔️", mp.rarity === "MVP" ? 10 : mp.rarity === "傳說" ? 7 : mp.rarity === "史詩" ? 4.5 : mp.rarity === "稀有" ? 3 : 2];
  let radiusBonus = 0, color = MERC_RARITY_COLOR[mp.rarity] || "#ffd54f";
  if (mp.rarity === "MVP") {
    // MVP 五個技能全部範圍：本命技 + 皇冠衝擊波/王者隕石/霸氣震盪/終焉領域，輪流施放，各有專屬色
    const five = [[skill, icon, Math.max(mult, 10), "#ffd54f"], ["皇冠衝擊波", "👑", 10, "#ffca28"], ["王者隕石", "☄️", 11, "#ff7043"], ["霸氣震盪", "💥", 10, "#ef5350"], ["終焉領域", "🌌", 12, "#ab47bc"]];
    const n = mercMvpSkillCycle.get(mp.id) || 0;
    mercMvpSkillCycle.set(mp.id, n + 1);
    [skill, icon, mult, color] = five[n % 5];
    skill = `${skill} ${n % 5 + 1}/5・範圍`;
    radiusBonus = 60 + (n % 5) * 30;
  }
  const dmg = Math.round((MERC_ATK[mp.rarity] || 15) * m.level * mult * (1 + m.alloc.skill * 0.25) * (0.9 + Math.random() * 0.2));
  // 範圍技能實裝在各個傭兵：每隻傭兵技能都是範圍，稀有度越高範圍越大，技能點/等級再加
  const radiusBase = { "普通": 170, "稀有": 215, "史詩": 270, "傳說": 340, "MVP": 430 }[mp.rarity] || 170;
  const radius = Math.min(640, radiusBase + m.alloc.skill * 22 + m.level * 1.5 + radiusBonus);
  let res = null; try { res = mercDamageFn?.(dmg, `${mp.name}「${skill}」`, radius); } catch {}
  mercDpsRecord(i, mp, m, res, { skill: true });
  mercGainExp(m, Math.min(18, (typeof res === "number" ? res : res?.dealt || dmg) / 400) + (res?.kills ? Math.min(36, res.kills * 12) : res?.killed ? 12 : 0), i);
  const u = mercUnits[i]; if (u) u.cast = 30;
  const mx = (u?.x ?? mercPos.x), my = (u?.y ?? mercPos.y) - 34;
  const tgt = mercTargetScreen(res, { x: mx + 90, y: my + 10 });
  const big = mp.rarity === "MVP";
  // 出手看得到：傭兵腳下蓄力圈 + 投射物飛向怪群，抵達後目標置中爆範圍圈
  mercAoeFx(mx, my + 44, big ? 150 : 110, color, "✨", false);
  const flight = mercProjectileFx(mx, my, tgt.x, tgt.y - 18, icon, color, big);
  setTimeout(() => mercAoeFx(tgt.x, tgt.y, radius, color, icon, big), flight - 40);
  const tag = mercFxDiv(`left:${tgt.x}px;top:${tgt.y - (big ? 150 : 118)}px;transform:translateX(-50%);font:900 ${big ? 19 : 16}px system-ui,sans-serif;color:#fff;background:linear-gradient(180deg,#7b1fa2,#4a148c);border:2px solid ${color};border-radius:999px;padding:4px 14px;box-shadow:0 4px 16px rgba(0,0,0,.55),0 0 18px ${color};white-space:nowrap`,
    `${mp.rarity === "MVP" ? "👑" : ""}${mp.name}「${skill}」 ${mercFmt(dmg)} 範圍×${res?.hits || 0}隻`);
  tag.animate([
    { transform: "translateX(-50%) translateY(14px) scale(.8)", opacity: 0 },
    { transform: "translateX(-50%) translateY(0) scale(1.08)", opacity: 1, offset: .3 },
    { transform: "translateX(-50%) translateY(-40px) scale(1)", opacity: 0 },
  ], { duration: 1400, delay: flight - 40, easing: "ease-out" }).onfinish = () => tag.remove();
}
let mercAtkTimer = null, mercDamageFn = null;
function mercAttackLoop() {
  if (typeof document === "undefined") return () => {};
  mercHpState = new Map(); // 每場滿血進場，上一場倒下的復活
  let rounds = 0;
  const strike = () => {
    rounds += 1;
    // 怪靠近玩家時打傭兵：隨機打 1~3 隻，單次最多扣 14% 血；沒怪靠近慢慢回血
    let threat = null; try { threat = mercThreatFn?.(); } catch {}
    const field = mercFieldMercs();
    const aliveIdx = field.map((m, i) => i).filter(i => !mercHpOf(i, mercFind(field[i].id), field[i]).dead);
    if (threat && aliveIdx.length) {
      const hits = Math.min(aliveIdx.length, 1 + Math.floor((threat.count || 1) / 6));
      const shuffled = [...aliveIdx].sort(() => Math.random() - 0.5).slice(0, hits);
      for (const i of shuffled) {
        const m = field[i], mp = mercFind(m.id), st = mercHpOf(i, mp, m);
        const raw = (threat.damage || 0) * (0.8 + Math.random() * 0.5) * (threat.boss ? 1.5 : 1);
        const dmg = Math.round(Math.max(st.max * 0.01, Math.min(st.max * 0.14, raw)));
        st.hp = Math.max(0, st.hp - dmg);
        const u = mercUnits[i];
        if (u) {
          mercPaintHp(u, st);
          const num = document.createElement("div");
          num.textContent = "-" + dmg;
          num.style.cssText = `position:fixed;left:${u.x + 6}px;top:${u.y - 66}px;z-index:6;pointer-events:none;font:900 15px system-ui,sans-serif;color:#ff8a80;text-shadow:0 2px 4px #000;transition:transform .8s ease-out,opacity .8s`;
          document.body.appendChild(num);
          requestAnimationFrame(() => { num.style.transform = "translateY(-30px)"; num.style.opacity = "0"; });
          setTimeout(() => num.remove(), 900);
        }
        if (st.hp <= 0 && !st.dead) {
          st.dead = true;
          const tag = document.createElement("div");
          tag.textContent = `💀 ${mp.name}傭兵倒下了，這場不再出戰`;
          tag.style.cssText = `position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:9;pointer-events:none;font:900 16px system-ui,sans-serif;color:#fff;background:linear-gradient(180deg,#616161,#212121);border:2px solid #bdbdbd;border-radius:999px;padding:5px 16px;box-shadow:0 4px 14px rgba(0,0,0,.5);transition:opacity 1.6s;white-space:nowrap`;
          document.body.appendChild(tag);
          requestAnimationFrame(() => { tag.style.opacity = "0"; });
          setTimeout(() => tag.remove(), 1800);
        }
      }
    } else {
      for (const i of aliveIdx) { const st = mercHpOf(i, mercFind(field[i].id), field[i]); st.hp = Math.min(st.max, st.hp + st.max * 0.006); }
    }
    field.forEach((m, i) => {
      if (mercHpOf(i, mercFind(m.id), m).dead) return;
      const mp0 = mercFind(m.id);
      // 範圍技能常放看得到：MVP 每2回合、其他每4回合，技能點多再加快（最快每2回合）
      const skillEvery = Math.max(2, (mp0?.rarity === "MVP" ? 2 : 4) - Math.floor((m.alloc?.skill || 0) / 4));
      if (mp0 && rounds % skillEvery === (i % skillEvery) + 1) setTimeout(() => mercCastSkill(mp0, m, i), i * 350);
      const mp = mercFind(m.id);
      if (!mp) return;
      setTimeout(() => {
        if (!mercState.deployed || mercState.activeId !== m.id) return;
        if (mercHpOf(i, mp, m).dead) return;
        mercNorm(m);
        const crit = Math.random() < 0.15;
        const dmg = Math.round((MERC_ATK[mp.rarity] || 15) * m.level * (1 + m.alloc.atk * 0.15) * (0.85 + Math.random() * 0.3) * (crit ? 2 : 1));
        let res = null; try { res = mercDamageFn?.(dmg, `${mp.name}傭兵`); } catch {}
        mercDpsRecord(i, mp, m, res, { crit });
        mercGainExp(m, Math.min(18, (typeof res === "number" ? res : res?.dealt || dmg) / 400) + (res?.killed ? 12 : 0), i);
        const u = mercUnits[i]; if (u && u.lunge <= 0) u.lunge = 14;
        const mx = (u?.x ?? mercPos.x), my = (u?.y ?? mercPos.y) - 30;
        const color = crit ? "#ff5252" : (MERC_RARITY_COLOR[mp.rarity] || "#ffe082");
        const tgt = mercTargetScreen(res, { x: mx + 72, y: my + 6 });
        // 普攻看得到：投射斬擊飛到怪身上，命中爆斬擊弧+粒子，傷害數字跳在怪頭上
        const flight = mercProjectileFx(mx, my, tgt.x, tgt.y - 14, crit ? "💥" : "⚔️", color, crit);
        setTimeout(() => mercSlashFx(tgt.x, tgt.y - 14, crit, color), flight - 30);
        const num = mercFxDiv(`left:${tgt.x}px;top:${tgt.y - 64}px;transform:translateX(-50%);font:900 ${crit ? 27 : 20}px system-ui,sans-serif;color:${crit ? "#ff5252" : "#ffe082"};text-shadow:0 2px 0 #000,0 0 12px ${color};white-space:nowrap`,
          (crit ? "暴擊 " : "") + mercFmt(dmg));
        num.animate([
          { transform: "translateX(-50%) translateY(10px) scale(.7)", opacity: 0 },
          { transform: "translateX(-50%) translateY(0) scale(1.15)", opacity: 1, offset: .3 },
          { transform: "translateX(-50%) translateY(-48px) scale(1)", opacity: 0 },
        ], { duration: 950, delay: flight - 30, easing: "ease-out" }).onfinish = () => num.remove();
      }, i * 260);
    });
  };
  const stopDps = mercDpsStartPanel();
  strike();
  mercAtkTimer = setInterval(strike, 1400);
  return () => { if (mercAtkTimer) { clearInterval(mercAtkTimer); mercAtkTimer = null; } stopDps(); };
}

// ===== 原創怪物包：423 隻仙境傳說風原創怪物（原創名字/配色/大小/光環），進關卡波次與傭兵池 =====
const FV_ROWS = [
  ["fv_poring_s", "poring", "Moonlit Mochimochi", "月光糰糰", 3, 128, 80, 6, 4, 14, 13490158, 0.99, 2449396],
  ["fv_poring_i", "poring", "Umbra Mochimochi", "暗影糰糰", 10, 438, 66, 14, 12, 14, 13612775, 1.19, 9184756],
  ["fv_poring_d", "poring", "Cocoa Mochimochi", "可可糰糰", 18, 800, 74, 24, 21, 14, 15918041, 1.31, 16022565],
  ["fv_lunatic_s", "lunatic", "Lava Moonhop", "熔岩月耳跳跳", 3, 120, 98, 6, 4, 12, 15452098, 1.01, 16006693],
  ["fv_lunatic_i", "lunatic", "Coral Moonhop", "珊瑚月耳跳跳", 10, 425, 81, 14, 12, 12, 14920626, 1.17, 16000318],
  ["fv_lunatic_d", "lunatic", "Caramel Moonhop", "焦糖月耳跳跳", 18, 780, 89, 24, 21, 12, 15654349, 1.27, 16025637],
  ["fv_fabre_s", "fabre", "Mint Leafbud", "薄荷葉芽蟲", 4, 136, 69, 7, 4, 13, 14283499, 1.03, 2487478],
  ["fv_fabre_i", "fabre", "Deepsea Leafbud", "深海葉芽蟲", 11, 451, 57, 15, 12, 13, 13491182, 1.13, 2455796],
  ["fv_fabre_d", "fabre", "Amber Leafbud", "琥珀葉芽蟲", 19, 820, 63, 26, 21, 13, 14929323, 1.31, 16032037],
  ["fv_drops_s", "drops", "Thunder Honeydrop", "雷電蜜滴糰", 4, 152, 83, 8, 6, 14, 15460802, 1.01, 16050981],
  ["fv_drops_i", "drops", "Mist Honeydrop", "霧氣蜜滴糰", 11, 477, 68, 17, 14, 14, 13493486, 1.11, 2471668],
  ["fv_drops_d", "drops", "Berry Honeydrop", "莓果蜜滴糰", 19, 860, 76, 28, 25, 14, 15185614, 1.29, 16000392],
  ["fv_picky_s", "picky", "Stardust Pipchick", "星砂啾啾雛", 5, 144, 103, 7, 6, 12, 15920601, 0.97, 16041509],
  ["fv_picky_i", "picky", "Gale Pipchick", "疾風啾啾雛", 12, 464, 86, 15, 14, 12, 12774374, 1.15, 2487515],
  ["fv_picky_d", "picky", "Honey Pipchick", "蜂蜜啾啾雛", 20, 840, 94, 26, 25, 12, 15656397, 1.27, 16038437],
  ["fv_roda_frog_s", "roda_frog", "Dew Lotusfrog", "晨露荷葉蛙", 5, 168, 90, 8, 6, 15, 12773099, 0.97, 2481140],
  ["fv_roda_frog_i", "roda_frog", "Halo Lotusfrog", "聖光荷葉蛙", 12, 503, 74, 17, 14, 15, 15657421, 1.15, 16044581],
  ["fv_roda_frog_d", "roda_frog", "Peach Lotusfrog", "蜜桃荷葉蛙", 20, 900, 82, 28, 25, 15, 14920632, 1.27, 16000343],
  ["fv_condor_s", "condor", "Deepsea Dustvulture", "深海荒原鷲", 6, 184, 124, 10, 7, 16, 12767979, 0.99, 2455796],
  ["fv_condor_i", "condor", "Amber Dustvulture", "琥珀荒原鷲", 13, 529, 103, 19, 17, 16, 15919321, 1.11, 16032037],
  ["fv_condor_d", "condor", "Matcha Dustvulture", "抹茶荒原鷲", 21, 940, 113, 30, 28, 16, 13561549, 1.27, 2749477],
  ["fv_creamy_s", "creamy", "Honey Winglet", "蜂蜜蝶翼精", 7, 208, 115, 11, 7, 14, 14930859, 1.05, 16038437],
  ["fv_creamy_i", "creamy", "Mint Winglet", "薄荷蝶翼精", 14, 568, 95, 20, 17, 14, 12774366, 1.17, 2487478],
  ["fv_creamy_d", "creamy", "Deepsea Winglet", "深海蝶翼精", 22, 1000, 105, 32, 28, 14, 14279666, 1.25, 2455796],
  ["fv_hornet_s", "hornet", "Umbra Stingbee", "暗影針尾蜂", 7, 192, 138, 11, 7, 12, 14074603, 0.97, 9184756],
  ["fv_hornet_i", "hornet", "Cocoa Stingbee", "可可針尾蜂", 14, 542, 114, 20, 17, 12, 15190966, 1.09, 16022565],
  ["fv_hornet_d", "hornet", "Sakura Stingbee", "櫻花針尾蜂", 22, 960, 126, 32, 28, 12, 15915491, 1.23, 16000380],
  ["fv_rocker_s", "rocker", "Mint Fiddlehopper", "薄荷琴弦蝗", 10, 400, 103, 19, 13, 16, 13496036, 0.99, 2487478],
  ["fv_rocker_i", "rocker", "Deepsea Fiddlehopper", "深海琴弦蝗", 17, 880, 86, 30, 25, 16, 11979495, 1.13, 2455796],
  ["fv_rocker_d", "rocker", "Amber Fiddlehopper", "琥珀琴弦蝗", 25, 1480, 94, 46, 40, 16, 15456962, 1.29, 16032037],
  ["fv_familiar_s", "familiar", "Dew Nightwing", "晨露夜翼蝠", 11, 440, 109, 14, 9, 15, 13495022, 1.05, 2481140],
  ["fv_familiar_i", "familiar", "Halo Nightwing", "聖光夜翼蝠", 18, 945, 90, 23, 19, 15, 15920857, 1.21, 16044581],
  ["fv_familiar_d", "familiar", "Peach Nightwing", "蜜桃夜翼蝠", 26, 1580, 100, 37, 32, 15, 15185602, 1.35, 16000343],
  ["fv_thief_bug_s", "thief_bug", "Lava Lootbug", "熔岩竊寶蟲", 11, 488, 103, 15, 9, 15, 15452098, 0.99, 16006693],
  ["fv_thief_bug_i", "thief_bug", "Coral Lootbug", "珊瑚竊寶蟲", 18, 1023, 86, 25, 19, 15, 15185596, 1.13, 16000318],
  ["fv_thief_bug_d", "thief_bug", "Caramel Lootbug", "焦糖竊寶蟲", 26, 1700, 94, 39, 32, 15, 15191734, 1.33, 16025637],
  ["fv_tarou_s", "tarou", "Stardust Roundmouse", "星砂圓耳鼠", 12, 536, 98, 15, 11, 13, 14931883, 0.95, 16041509],
  ["fv_tarou_i", "tarou", "Gale Roundmouse", "疾風圓耳鼠", 19, 1101, 81, 25, 22, 13, 12774374, 1.19, 2487515],
  ["fv_tarou_d", "tarou", "Honey Roundmouse", "蜂蜜圓耳鼠", 27, 1820, 89, 39, 36, 13, 15920089, 1.27, 16038437],
  ["fv_plankton_s", "plankton", "Jade Driftbug", "翡翠漂漂蟲", 12, 608, 69, 16, 11, 16, 11264961, 0.97, 2487416],
  ["fv_plankton_i", "plankton", "Grape Driftbug", "葡萄漂漂蟲", 19, 1218, 57, 27, 22, 16, 15391218, 1.11, 11609588],
  ["fv_plankton_d", "plankton", "Stardust Driftbug", "星砂漂漂蟲", 27, 2000, 63, 41, 36, 16, 15920601, 1.25, 16041509],
  ["fv_kukre_s", "kukre", "Caramel Snipclaw", "焦糖鉗鉗蟹", 15, 976, 86, 14, 9, 13, 15455682, 0.97, 16025637],
  ["fv_kukre_i", "kukre", "Dew Snipclaw", "晨露鉗鉗蟹", 22, 1816, 71, 23, 19, 13, 12773099, 1.15, 2481140],
  ["fv_kukre_d", "kukre", "Halo Snipclaw", "聖光鉗鉗蟹", 30, 2920, 79, 37, 32, 13, 15657421, 1.31, 16044581],
  ["fv_marina_s", "marina", "Berry Jellybell", "莓果傘水母", 15, 1072, 69, 15, 9, 14, 15915493, 1.01, 16000392],
  ["fv_marina_i", "marina", "Sunset Jellybell", "晚霞傘水母", 22, 1972, 57, 25, 19, 14, 15652813, 1.13, 16016165],
  ["fv_marina_d", "marina", "Jade Jellybell", "翡翠傘水母", 30, 3160, 63, 39, 32, 14, 11986890, 1.31, 2487416],
  ["fv_whisper_s", "whisper", "Amber Sheetghost", "琥珀白袍靈", 16, 1024, 121, 19, 13, 15, 15655373, 0.99, 16032037],
  ["fv_whisper_i", "whisper", "Matcha Sheetghost", "抹茶白袍靈", 23, 1894, 100, 30, 25, 15, 11330475, 1.21, 2749477],
  ["fv_whisper_d", "whisper", "Moonlit Sheetghost", "月光白袍靈", 31, 3040, 110, 46, 40, 15, 14278898, 1.33, 2449396],
  ["fv_vadon_s", "vadon", "Moonlit Reefcrab", "月光礁岩蟹", 18, 1392, 80, 18, 13, 15, 13490158, 1.01, 2449396],
  ["fv_vadon_i", "vadon", "Umbra Reefcrab", "暗影礁岩蟹", 25, 2492, 66, 28, 25, 15, 14601710, 1.15, 9184756],
  ["fv_vadon_d", "vadon", "Cocoa Reefcrab", "可可礁岩蟹", 33, 3960, 74, 43, 40, 15, 15653837, 1.25, 16022565],
  ["fv_phen_s", "phen", "Caramel Bladefin", "焦糖刃鰭魚", 20, 1840, 144, 22, 15, 16, 15918553, 1.03, 16025637],
  ["fv_phen_i", "phen", "Dew Bladefin", "晨露刃鰭魚", 27, 3220, 119, 33, 27, 16, 14282738, 1.15, 2481140],
  ["fv_phen_d", "phen", "Halo Bladefin", "聖光刃鰭魚", 35, 5080, 131, 50, 44, 16, 15657421, 1.23, 16044581],
  ["fv_obeaune_s", "obeaune", "Umbra Seasiren", "暗影歌海妖", 20, 2000, 115, 22, 15, 16, 14601710, 0.97, 9184756],
  ["fv_obeaune_i", "obeaune", "Cocoa Seasiren", "可可歌海妖", 27, 3480, 95, 33, 27, 16, 15190966, 1.13, 16022565],
  ["fv_obeaune_d", "obeaune", "Sakura Seasiren", "櫻花歌海妖", 35, 5480, 105, 50, 44, 16, 15915491, 1.29, 16000380],
  ["fv_spore_s", "spore", "Deepsea Shroomie", "深海傘菇仔", 23, 1408, 75, 18, 13, 15, 11979495, 1.07, 2455796],
  ["fv_spore_i", "spore", "Amber Shroomie", "琥珀傘菇仔", 30, 2518, 62, 28, 25, 15, 14929323, 1.09, 16032037],
  ["fv_spore_d", "spore", "Matcha Shroomie", "抹茶傘菇仔", 38, 4000, 68, 43, 40, 15, 12052406, 1.27, 2749477],
  ["fv_willow_s", "willow", "Peach Oldbark", "蜜桃老樹精", 23, 1456, 63, 18, 13, 18, 14920632, 1.03, 16000343],
  ["fv_willow_i", "willow", "Snow Oldbark", "雪花老樹精", 30, 2596, 52, 28, 25, 18, 12769259, 1.13, 2461940],
  ["fv_willow_d", "willow", "Thunder Oldbark", "雷電老樹精", 38, 4120, 58, 43, 40, 18, 15460802, 1.27, 16050981],
  ["fv_poporing_s", "poporing", "Berry Sourmochi", "莓果酸果糰", 23, 1424, 90, 19, 13, 14, 15185614, 1.01, 16000392],
  ["fv_poporing_i", "poporing", "Sunset Sourmochi", "晚霞酸果糰", 30, 2544, 74, 30, 25, 14, 15453890, 1.09, 16016165],
  ["fv_poporing_d", "poporing", "Jade Sourmochi", "翡翠酸果糰", 38, 4040, 82, 46, 40, 14, 11264961, 1.31, 2487416],
  ["fv_smokie_s", "smokie", "Umbra Smoketail", "暗影煙尾狸", 25, 2240, 115, 24, 16, 15, 14074603, 0.97, 9184756],
  ["fv_smokie_i", "smokie", "Cocoa Smoketail", "可可煙尾狸", 32, 3870, 95, 36, 30, 15, 15653837, 1.17, 16022565],
  ["fv_smokie_d", "smokie", "Sakura Smoketail", "櫻花煙尾狸", 40, 6080, 105, 54, 47, 15, 15650267, 1.33, 16000380],
  ["fv_wolf_s", "wolf", "Mint Prairiewolf", "薄荷草原狼崽", 25, 2320, 147, 25, 18, 18, 11986904, 1.01, 2487478],
  ["fv_wolf_i", "wolf", "Deepsea Prairiewolf", "深海草原狼崽", 32, 4000, 122, 38, 32, 18, 12767979, 1.17, 2455796],
  ["fv_wolf_d", "wolf", "Amber Prairiewolf", "琥珀草原狼崽", 40, 6280, 134, 57, 51, 18, 15456962, 1.29, 16032037],
  ["fv_dokebi_s", "dokebi", "Jade Impkin", "翡翠搗蛋鬼", 27, 3120, 132, 34, 25, 16, 11986890, 1.05, 2487416],
  ["fv_dokebi_i", "dokebi", "Grape Impkin", "葡萄搗蛋鬼", 34, 5300, 109, 49, 43, 16, 14137063, 1.17, 11609588],
  ["fv_dokebi_d", "dokebi", "Stardust Impkin", "星砂搗蛋鬼", 42, 8280, 121, 72, 66, 16, 15459010, 1.33, 16041509],
  ["fv_nine_tail_s", "nine_tail", "Sunset Ninefox", "晚霞九尾靈狐", 27, 3440, 144, 37, 27, 18, 15652813, 1.01, 16016165],
  ["fv_nine_tail_i", "nine_tail", "Jade Ninefox", "翡翠九尾靈狐", 34, 5820, 119, 52, 45, 18, 12774354, 1.13, 2487416],
  ["fv_nine_tail_d", "nine_tail", "Grape Ninefox", "葡萄九尾靈狐", 42, 9080, 131, 76, 70, 18, 14994926, 1.23, 11609588],
  ["fv_zombie_s", "zombie", "Coral Shambler", "珊瑚搖搖屍", 28, 4680, 63, 38, 29, 18, 15915484, 1.07, 16000318],
  ["fv_zombie_i", "zombie", "Caramel Shambler", "焦糖搖搖屍", 35, 7835, 52, 54, 48, 18, 15191734, 1.09, 16025637],
  ["fv_zombie_d", "zombie", "Dew Shambler", "晨露搖搖屍", 43, 12180, 58, 79, 74, 18, 14282738, 1.33, 2481140],
  ["fv_skeleton_s", "skeleton", "Sunset Boneblade", "晚霞骨劍士", 28, 4496, 109, 38, 29, 16, 15189430, 0.97, 16016165],
  ["fv_skeleton_i", "skeleton", "Jade Boneblade", "翡翠骨劍士", 35, 7536, 90, 54, 48, 16, 12774354, 1.17, 2487416],
  ["fv_skeleton_d", "skeleton", "Grape Boneblade", "葡萄骨劍士", 43, 11720, 100, 79, 74, 16, 14994926, 1.27, 11609588],
  ["fv_leaf_cat_s", "leaf_cat", "Stardust Leafcat", "星砂葉耳貓", 28, 4080, 155, 37, 29, 15, 15920601, 1.03, 16041509],
  ["fv_leaf_cat_i", "leaf_cat", "Gale Leafcat", "疾風葉耳貓", 35, 6860, 128, 52, 48, 15, 11986913, 1.13, 2487515],
  ["fv_leaf_cat_d", "leaf_cat", "Honey Leafcat", "蜂蜜葉耳貓", 43, 10680, 142, 76, 74, 15, 15920089, 1.29, 16038437],
  ["fv_munak_s", "munak", "Grape Hopcorpse", "葡萄跳跳屍", 30, 5744, 98, 44, 34, 16, 13741027, 1.05, 11609588],
  ["fv_munak_i", "munak", "Stardust Hopcorpse", "星砂跳跳屍", 37, 9564, 81, 60, 56, 16, 14931883, 1.09, 16041509],
  ["fv_munak_d", "munak", "Gale Hopcorpse", "疾風跳跳屍", 45, 14840, 89, 87, 85, 16, 14283503, 1.35, 2487515],
  ["fv_sohee_s", "sohee", "Matcha Palelady", "抹茶白衣女靈", 31, 6120, 109, 46, 36, 16, 13561549, 0.99, 2749477],
  ["fv_sohee_i", "sohee", "Moonlit Palelady", "月光白衣女靈", 38, 10175, 90, 63, 58, 16, 12766699, 1.11, 2449396],
  ["fv_sohee_d", "sohee", "Umbra Palelady", "暗影白衣女靈", 46, 15780, 100, 92, 89, 16, 14601710, 1.29, 9184756],
  ["fv_horong_s", "horong", "Mist Wispball", "霧氣鬼火團", 32, 3104, 161, 41, 31, 13, 11260643, 0.95, 2471668],
  ["fv_horong_i", "horong", "Berry Wispball", "莓果鬼火團", 39, 5274, 133, 57, 51, 13, 15650269, 1.21, 16000392],
  ["fv_horong_d", "horong", "Sunset Wispball", "晚霞鬼火團", 47, 8240, 147, 83, 78, 13, 15652813, 1.29, 16016165],
  ["fv_orc_warrior_s", "orc_warrior", "Deepsea Bruteaxe", "深海蠻斧兵", 33, 6320, 99, 49, 38, 20, 11256291, 1.03, 2455796],
  ["fv_orc_warrior_i", "orc_warrior", "Amber Bruteaxe", "琥珀蠻斧兵", 40, 10500, 82, 67, 61, 20, 15919321, 1.19, 16032037],
  ["fv_orc_warrior_d", "orc_warrior", "Matcha Bruteaxe", "抹茶蠻斧兵", 48, 16280, 90, 96, 93, 20, 12052406, 1.29, 2749477],
  ["fv_coco_s", "coco", "Snow Cocomonkey", "雪花椰殼猴", 33, 6000, 121, 48, 38, 15, 13492206, 1.03, 2461940],
  ["fv_coco_i", "coco", "Thunder Cocomonkey", "雷電椰殼猴", 40, 9980, 100, 65, 61, 15, 15197622, 1.15, 16050981],
  ["fv_coco_d", "coco", "Mist Cocomonkey", "霧氣椰殼猴", 48, 15480, 110, 94, 93, 15, 14281714, 1.31, 2471668],
  ["fv_petite_s", "petite", "Honey Wingdrake", "蜂蜜翼小龍", 33, 6480, 98, 49, 38, 18, 15194550, 0.99, 16038437],
  ["fv_petite_i", "petite", "Mint Wingdrake", "薄荷翼小龍", 40, 10760, 81, 67, 61, 18, 11986904, 1.09, 2487478],
  ["fv_petite_d", "petite", "Deepsea Wingdrake", "深海翼小龍", 48, 16680, 89, 96, 93, 18, 12767979, 1.33, 2455796],
  ["fv_orc_lady_s", "orc_lady", "Snow Brutemaid", "雪花蠻族女兵", 34, 5680, 124, 46, 38, 17, 11258083, 0.99, 2461940],
  ["fv_orc_lady_i", "orc_lady", "Thunder Brutemaid", "雷電蠻族女兵", 41, 9460, 103, 63, 61, 17, 15460802, 1.15, 16050981],
  ["fv_orc_lady_d", "orc_lady", "Mist Brutemaid", "霧氣蠻族女兵", 49, 14680, 113, 92, 93, 17, 13493486, 1.29, 2471668],
  ["fv_argos_s", "argos", "Grape Eyeballspider", "葡萄多眼蛛", 34, 6640, 126, 51, 40, 18, 15391218, 0.97, 11609588],
  ["fv_argos_i", "argos", "Stardust Eyeballspider", "星砂多眼蛛", 41, 11020, 104, 70, 64, 18, 14931883, 1.17, 16041509],
  ["fv_argos_d", "argos", "Gale Eyeballspider", "疾風多眼蛛", 49, 17080, 116, 101, 97, 18, 14283503, 1.35, 2487515],
  ["fv_kobold_s", "kobold", "Honey Dogminer", "蜂蜜犬耳礦工", 35, 7280, 115, 54, 42, 17, 15656397, 0.97, 16038437],
  ["fv_kobold_i", "kobold", "Mint Dogminer", "薄荷犬耳礦工", 42, 12060, 95, 73, 66, 17, 14283499, 1.13, 2487478],
  ["fv_kobold_d", "kobold", "Deepsea Dogminer", "深海犬耳礦工", 50, 18680, 105, 105, 101, 17, 11256291, 1.25, 2455796],
  ["fv_argiope_s", "argiope", "Coral Centipede", "珊瑚長身蜈", 36, 9040, 86, 58, 45, 24, 14920626, 1.05, 16000318],
  ["fv_argiope_i", "argiope", "Caramel Centipede", "焦糖長身蜈", 43, 14920, 71, 78, 71, 24, 14927531, 1.11, 16025637],
  ["fv_argiope_d", "argiope", "Dew Centipede", "晨露長身蜈", 51, 23080, 79, 112, 108, 24, 13495022, 1.29, 2481140],
  ["fv_baphomet_jr_s", "baphomet_jr", "Sunset Lambfiend", "晚霞小羊魔", 52, 8880, 129, 54, 49, 18, 15453890, 1.01, 16016165],
  ["fv_baphomet_jr_i", "baphomet_jr", "Jade Lambfiend", "翡翠小羊魔", 59, 14660, 106, 73, 77, 18, 12774354, 1.17, 2487416],
  ["fv_baphomet_jr_d", "baphomet_jr", "Grape Lambfiend", "葡萄小羊魔", 67, 22680, 118, 105, 116, 18, 14994926, 1.25, 11609588]
];
// 全部關卡地圖：[stage, 等級下限, 等級上限, 波次數]，變體怪依等級分散到各地圖
const FV_MAPS = [
  ["prontera",1,8,7],["sewer",9,12,5],["sunken",13,15,5],["byalan",16,20,6],
  ["payon",21,25,7],["payon_cave",26,30,6],["louyang",26,30,6],["prt_castle",31,35,3],
  ["geffen",31,34,6],["goblin_camp",34,37,6],["goblin_throne",37,40,4],["pyramid",41,44,4],
  ["orc_village",44,48,4],["labyrinth",48,52,4],["glast_heim",52,56,4],
  ["geffen_dungeon",56,60,5],["clock_tower",60,64,5],["biolab_b1",64,68,4],
];
const FV_WAVES = (() => {
  const out = [], seen = new Set(), perStage = {};
  const add = (stage, waves, id) => {
    const key = stage + "/" + id;
    if (seen.has(key)) return;
    seen.add(key);
    const n = perStage[stage] = (perStage[stage] || 0) + 1;
    out.push({ stage, wave: (n - 1) % waves, monster: id });
  };
  // 依等級：變體怪等級落在地圖等級區間 ±2 內就進該地圖
  for (const [id, , , , level] of FV_ROWS)
    for (const [stage, lo, hi, waves] of FV_MAPS)
      if (level >= lo - 2 && level <= hi + 2) add(stage, waves, id);
  // 高等圖（52+）變體怪種類少，補最強的暗影變體（Lv.40+）輪流進駐，確保每張圖都刷得到
  const strong = FV_ROWS.filter(([id, , , , level]) => id.endsWith("_d") && level >= 40);
  FV_MAPS.filter(([, lo]) => lo >= 52).forEach(([stage, , , waves], si) =>
    strong.forEach(([id], i) => { if (i % 4 === si % 4) add(stage, waves, id); }));
  return out;
})();
// ===== 原創怪物續：300 隻仙境傳說風原創怪物 =====
const SX_ROWS = [
  ["sx_poring_s", "poring", "Sakura Mochimochi", "櫻花糰糰", 3, 234, 68, 9, 8, 13, 15450835, 1.07, 16000380],
  ["sx_poring_i", "poring", "Lava Mochimochi", "熔岩糰糰", 10, 900, 79, 20, 20, 13, 15651277, 1.09, 16006693],
  ["sx_poring_d", "poring", "Coral Mochimochi", "珊瑚糰糰", 18, 2190, 90, 32, 34, 13, 15650257, 1.29, 16000318],
  ["sx_lunatic_s", "lunatic", "Dew Moonhop", "晨露月耳跳跳", 4, 302, 75, 10, 10, 14, 13495022, 1.07, 2481140],
  ["sx_lunatic_i", "lunatic", "Halo Moonhop", "聖光月耳跳跳", 11, 1030, 86, 21, 22, 14, 15920857, 1.17, 16044581],
  ["sx_lunatic_d", "lunatic", "Peach Moonhop", "蜜桃月耳跳跳", 19, 2390, 97, 33, 35, 14, 15915487, 1.35, 16000343],
  ["sx_fabre_s", "fabre", "Matcha Leafbud", "抹茶葉芽蟲", 4, 302, 82, 10, 10, 15, 13561549, 0.95, 2749477],
  ["sx_fabre_i", "fabre", "Moonlit Leafbud", "月光葉芽蟲", 11, 1030, 93, 21, 22, 15, 14278898, 1.19, 2449396],
  ["sx_fabre_d", "fabre", "Umbra Leafbud", "暗影葉芽蟲", 19, 2390, 104, 33, 35, 15, 14601710, 1.25, 9184756],
  ["sx_drops_s", "drops", "Sunset Honeydrop", "晚霞蜜滴糰", 5, 380, 89, 12, 12, 16, 14924971, 0.95, 16016165],
  ["sx_drops_i", "drops", "Jade Honeydrop", "翡翠蜜滴糰", 12, 1170, 100, 23, 23, 16, 11264961, 1.11, 2487416],
  ["sx_drops_d", "drops", "Grape Honeydrop", "葡萄蜜滴糰", 20, 2600, 111, 35, 37, 16, 13741027, 1.35, 11609588],
  ["sx_chonchon_s", "chonchon", "Mist Buzzfly", "霧氣嗡嗡蠅", 5, 380, 96, 12, 12, 17, 12771051, 0.99, 2471668],
  ["sx_chonchon_i", "chonchon", "Berry Buzzfly", "莓果嗡嗡蠅", 12, 1170, 107, 23, 23, 17, 15185614, 1.09, 16000392],
  ["sx_chonchon_d", "chonchon", "Sunset Buzzfly", "晚霞嗡嗡蠅", 20, 2600, 118, 35, 37, 17, 15652813, 1.35, 16016165],
  ["sx_rocker_s", "rocker", "Matcha Fiddlehopper", "抹茶琴弦蝗", 6, 466, 103, 13, 13, 18, 13561549, 0.97, 2749477],
  ["sx_rocker_i", "rocker", "Moonlit Fiddlehopper", "月光琴弦蝗", 13, 1318, 114, 24, 25, 18, 13490158, 1.15, 2449396],
  ["sx_rocker_d", "rocker", "Umbra Fiddlehopper", "暗影琴弦蝗", 21, 2818, 73, 37, 39, 18, 14074603, 1.23, 9184756],
  ["sx_willow_s", "willow", "Mist Oldbark", "霧氣老樹精", 6, 466, 110, 13, 13, 19, 13493486, 1.03, 2471668],
  ["sx_willow_i", "willow", "Berry Oldbark", "莓果老樹精", 13, 1318, 69, 24, 25, 19, 14920646, 1.13, 16000392],
  ["sx_willow_d", "willow", "Sunset Oldbark", "晚霞老樹精", 21, 2818, 80, 37, 39, 19, 15917273, 1.31, 16016165],
  ["sx_condor_s", "condor", "Moonlit Dustvulture", "月光荒原鷲", 7, 562, 117, 15, 15, 20, 11977959, 1.07, 2449396],
  ["sx_condor_i", "condor", "Umbra Dustvulture", "暗影荒原鷲", 14, 1474, 76, 26, 27, 20, 14601710, 1.19, 9184756],
  ["sx_condor_d", "condor", "Cocoa Dustvulture", "可可荒原鷲", 22, 3046, 87, 38, 40, 20, 15918041, 1.33, 16022565],
  ["sx_spore_s", "spore", "Moonlit Shroomie", "月光傘菇仔", 7, 562, 72, 15, 15, 13, 12766699, 1.05, 2449396],
  ["sx_spore_i", "spore", "Umbra Shroomie", "暗影傘菇仔", 14, 1474, 83, 26, 27, 13, 13085667, 1.15, 9184756],
  ["sx_spore_d", "spore", "Cocoa Shroomie", "可可傘菇仔", 22, 3046, 94, 38, 40, 13, 15918041, 1.35, 16022565],
  ["sx_poporing_s", "poporing", "Grape Sourmochi", "葡萄酸果糰", 8, 666, 79, 16, 17, 14, 14137063, 0.95, 11609588],
  ["sx_poporing_i", "poporing", "Stardust Sourmochi", "星砂酸果糰", 15, 1640, 90, 27, 28, 14, 15920601, 1.11, 16041509],
  ["sx_poporing_d", "poporing", "Gale Sourmochi", "疾風酸果糰", 23, 3282, 101, 40, 42, 14, 12774374, 1.29, 2487515],
  ["sx_savage_babe_s", "savage_babe", "Gale Boarlet", "疾風野豬崽", 8, 666, 86, 16, 17, 15, 12774374, 0.97, 2487515],
  ["sx_savage_babe_i", "savage_babe", "Honey Boarlet", "蜂蜜野豬崽", 15, 1640, 97, 27, 28, 15, 15920089, 1.19, 16038437],
  ["sx_savage_babe_d", "savage_babe", "Mint Boarlet", "薄荷野豬崽", 23, 3282, 108, 40, 42, 15, 14283499, 1.23, 2487478],
  ["sx_smokie_s", "smokie", "Lava Smoketail", "熔岩煙尾狸", 9, 778, 93, 18, 18, 16, 15187126, 1.05, 16006693],
  ["sx_smokie_i", "smokie", "Coral Smoketail", "珊瑚煙尾狸", 16, 1814, 104, 29, 30, 16, 14920626, 1.09, 16000318],
  ["sx_smokie_d", "smokie", "Caramel Smoketail", "焦糖煙尾狸", 24, 3526, 115, 41, 44, 16, 14927531, 1.29, 16025637],
  ["sx_wolf_s", "wolf", "Matcha Prairiewolf", "抹茶草原狼崽", 9, 778, 100, 18, 18, 17, 12839874, 1.05, 2749477],
  ["sx_wolf_i", "wolf", "Moonlit Prairiewolf", "月光草原狼崽", 16, 1814, 111, 29, 30, 17, 11254755, 1.17, 2449396],
  ["sx_wolf_d", "wolf", "Umbra Prairiewolf", "暗影草原狼崽", 24, 3526, 70, 41, 44, 17, 15129074, 1.23, 9184756],
  ["sx_goblin_s", "goblin", "Sakura Goblet", "櫻花尖耳小鬼", 10, 900, 107, 20, 20, 18, 15915491, 0.99, 16000380],
  ["sx_goblin_i", "goblin", "Lava Goblet", "熔岩尖耳小鬼", 17, 1998, 118, 30, 32, 18, 14922411, 1.13, 16006693],
  ["sx_goblin_d", "goblin", "Coral Goblet", "珊瑚尖耳小鬼", 25, 3780, 77, 43, 46, 18, 15650257, 1.25, 16000318],
  ["sx_kobold_s", "kobold", "Amber Dogminer", "琥珀犬耳礦工", 10, 900, 114, 20, 20, 19, 15193014, 1.05, 16032037],
  ["sx_kobold_i", "kobold", "Matcha Dogminer", "抹茶犬耳礦工", 17, 1998, 73, 30, 32, 19, 14283481, 1.13, 2749477],
  ["sx_kobold_d", "kobold", "Moonlit Dogminer", "月光犬耳礦工", 25, 3780, 84, 43, 46, 19, 12766699, 1.31, 2449396],
  ["sx_zombie_s", "zombie", "Halo Shambler", "聖光搖搖屍", 11, 1030, 69, 21, 22, 20, 15657421, 0.97, 16044581],
  ["sx_zombie_i", "zombie", "Peach Shambler", "蜜桃搖搖屍", 18, 2190, 80, 32, 34, 20, 14920632, 1.11, 16000343],
  ["sx_zombie_d", "zombie", "Snow Shambler", "雪花搖搖屍", 26, 4042, 91, 44, 47, 20, 11258083, 1.25, 2461940],
  ["sx_pupa_s", "pupa", "Amber Cocoonie", "琥珀繭寶寶", 11, 1030, 76, 21, 22, 13, 14929323, 1.07, 16032037],
  ["sx_pupa_i", "pupa", "Matcha Cocoonie", "抹茶繭寶寶", 18, 2190, 87, 32, 34, 13, 11330475, 1.19, 2749477],
  ["sx_pupa_d", "pupa", "Moonlit Cocoonie", "月光繭寶寶", 26, 4042, 98, 44, 47, 13, 13490158, 1.29, 2449396],
  ["sx_picky_s", "picky", "Mint Pipchick", "薄荷啾啾雛", 12, 1170, 83, 23, 23, 14, 14283499, 0.95, 2487478],
  ["sx_picky_i", "picky", "Deepsea Pipchick", "深海啾啾雛", 19, 2390, 94, 33, 35, 14, 11979495, 1.21, 2455796],
  ["sx_picky_d", "picky", "Amber Pipchick", "琥珀啾啾雛", 27, 4314, 105, 46, 49, 14, 15655373, 1.23, 16032037],
  ["sx_peco_egg_s", "peco_egg", "Halo Bigegg", "聖光大鳥蛋", 12, 1170, 90, 23, 23, 15, 14932651, 1.03, 16044581],
  ["sx_peco_egg_i", "peco_egg", "Peach Bigegg", "蜜桃大鳥蛋", 19, 2390, 101, 33, 35, 15, 15915487, 1.17, 16000343],
  ["sx_peco_egg_d", "peco_egg", "Snow Bigegg", "雪花大鳥蛋", 27, 4314, 112, 46, 49, 15, 12769259, 1.33, 2461940],
  ["sx_thief_bug_egg_s", "thief_bug_egg", "Jade Eggnest", "翡翠蟲卵團", 13, 1318, 97, 24, 25, 16, 12774354, 0.97, 2487416],
  ["sx_thief_bug_egg_i", "thief_bug_egg", "Grape Eggnest", "葡萄蟲卵團", 20, 2600, 108, 35, 37, 16, 13741027, 1.11, 11609588],
  ["sx_thief_bug_egg_d", "thief_bug_egg", "Stardust Eggnest", "星砂蟲卵團", 28, 4594, 119, 47, 51, 16, 15656909, 1.35, 16041509],
  ["sx_hornet_s", "hornet", "Lava Stingbee", "熔岩針尾蜂", 13, 1318, 104, 24, 25, 17, 15452098, 0.95, 16006693],
  ["sx_hornet_i", "hornet", "Coral Stingbee", "珊瑚針尾蜂", 20, 2600, 115, 35, 37, 17, 15450823, 1.09, 16000318],
  ["sx_hornet_d", "hornet", "Caramel Stingbee", "焦糖針尾蜂", 28, 4594, 74, 47, 51, 17, 14927531, 1.23, 16025637],
  ["sx_familiar_s", "familiar", "Snow Nightwing", "雪花夜翼蝠", 14, 1474, 111, 26, 27, 18, 11258083, 0.99, 2461940],
  ["sx_familiar_i", "familiar", "Thunder Nightwing", "雷電夜翼蝠", 21, 2818, 70, 37, 39, 18, 15921625, 1.19, 16050981],
  ["sx_familiar_d", "familiar", "Mist Nightwing", "霧氣夜翼蝠", 29, 4882, 81, 49, 52, 18, 11260643, 1.23, 2471668],
  ["sx_baby_desert_wolf_s", "baby_desert_wolf", "Sakura Dunepup", "櫻花沙漠狼崽", 14, 1474, 118, 26, 27, 19, 14920642, 1.05, 16000380],
  ["sx_baby_desert_wolf_i", "baby_desert_wolf", "Lava Dunepup", "熔岩沙漠狼崽", 21, 2818, 77, 37, 39, 19, 15187126, 1.21, 16006693],
  ["sx_baby_desert_wolf_d", "baby_desert_wolf", "Coral Dunepup", "珊瑚沙漠狼崽", 29, 4882, 88, 49, 52, 19, 14920626, 1.27, 16000318],
  ["sx_plankton_s", "plankton", "Gale Driftbug", "疾風漂漂蟲", 15, 1640, 73, 27, 28, 20, 11986913, 1.05, 2487515],
  ["sx_plankton_i", "plankton", "Honey Driftbug", "蜂蜜漂漂蟲", 22, 3046, 84, 38, 40, 20, 15458242, 1.13, 16038437],
  ["sx_plankton_d", "plankton", "Mint Driftbug", "薄荷漂漂蟲", 30, 5180, 95, 50, 54, 20, 12774366, 1.35, 2487478],
  ["sx_thief_bug_s", "thief_bug", "Dew Lootbug", "晨露竊寶蟲", 15, 1640, 80, 27, 28, 13, 12773099, 0.95, 2481140],
  ["sx_thief_bug_i", "thief_bug", "Halo Lootbug", "聖光竊寶蟲", 22, 3046, 91, 38, 40, 13, 15459522, 1.19, 16044581],
  ["sx_thief_bug_d", "thief_bug", "Peach Lootbug", "蜜桃竊寶蟲", 30, 5180, 102, 50, 54, 13, 15650261, 1.35, 16000343],
  ["sx_thief_bug_female_s", "thief_bug_female", "Cocoa Bugmaid", "可可蟲后侍", 16, 1814, 87, 29, 30, 14, 15190966, 0.97, 16022565],
  ["sx_thief_bug_female_i", "thief_bug_female", "Sakura Bugmaid", "櫻花蟲后侍", 23, 3282, 98, 40, 42, 14, 15650267, 1.19, 16000380],
  ["sx_thief_bug_female_d", "thief_bug_female", "Lava Bugmaid", "熔岩蟲后侍", 31, 5486, 109, 52, 56, 14, 15651277, 1.29, 16006693],
  ["sx_hydra_s", "hydra", "Snow Trihead", "雪花三首蛇", 16, 1814, 94, 29, 30, 15, 11258083, 1.07, 2461940],
  ["sx_hydra_i", "hydra", "Thunder Trihead", "雷電三首蛇", 23, 3282, 105, 40, 42, 15, 14934443, 1.09, 16050981],
  ["sx_hydra_d", "hydra", "Mist Trihead", "霧氣三首蛇", 31, 5486, 116, 52, 56, 15, 11983079, 1.29, 2471668],
  ["sx_marina_s", "marina", "Grape Jellybell", "葡萄傘水母", 17, 1998, 101, 30, 32, 16, 13741027, 1.07, 11609588],
  ["sx_marina_i", "marina", "Stardust Jellybell", "星砂傘水母", 24, 3526, 112, 41, 44, 16, 15656909, 1.15, 16041509],
  ["sx_marina_d", "marina", "Gale Jellybell", "疾風傘水母", 32, 5802, 71, 54, 57, 16, 13496042, 1.25, 2487515],
  ["sx_kukre_s", "kukre", "Peach Snipclaw", "蜜桃鉗鉗蟹", 17, 1998, 108, 30, 32, 17, 15450828, 0.99, 16000343],
  ["sx_kukre_i", "kukre", "Snow Snipclaw", "雪花鉗鉗蟹", 24, 3526, 119, 41, 44, 17, 13492206, 1.11, 2461940],
  ["sx_kukre_d", "kukre", "Thunder Snipclaw", "雷電鉗鉗蟹", 32, 5802, 78, 54, 57, 17, 14934443, 1.23, 16050981],
  ["sx_sword_fish_s", "sword_fish", "Caramel Swordnose", "焦糖劍吻魚", 18, 2190, 115, 32, 34, 18, 15191734, 0.97, 16025637],
  ["sx_sword_fish_i", "sword_fish", "Dew Swordnose", "晨露劍吻魚", 25, 3780, 74, 43, 46, 18, 11263203, 1.19, 2481140],
  ["sx_sword_fish_d", "sword_fish", "Halo Swordnose", "聖光劍吻魚", 33, 6126, 85, 55, 59, 18, 14932651, 1.33, 16044581],
  ["sx_whisper_s", "whisper", "Umbra Sheetghost", "暗影白袍靈", 18, 2190, 70, 32, 34, 19, 14601710, 1.01, 9184756],
  ["sx_whisper_i", "whisper", "Cocoa Sheetghost", "可可白袍靈", 25, 3780, 81, 43, 46, 19, 15190966, 1.19, 16022565],
  ["sx_whisper_d", "whisper", "Sakura Sheetghost", "櫻花白袍靈", 33, 6126, 92, 55, 59, 19, 14920642, 1.23, 16000380],
  ["sx_snake_s", "snake", "Mist Grassnake", "霧氣草紋蛇", 19, 2390, 77, 33, 35, 20, 11260643, 0.99, 2471668],
  ["sx_snake_i", "snake", "Berry Grassnake", "莓果草紋蛇", 26, 4042, 88, 44, 47, 20, 15650269, 1.21, 16000392],
  ["sx_snake_d", "snake", "Sunset Grassnake", "晚霞草紋蛇", 34, 6458, 99, 57, 61, 20, 15917273, 1.25, 16016165],
  ["sx_worm_tail_s", "worm_tail", "Dew Tailworm", "晨露尾巴蟲", 19, 2390, 84, 33, 35, 13, 11263203, 1.03, 2481140],
  ["sx_worm_tail_i", "worm_tail", "Halo Tailworm", "聖光尾巴蟲", 26, 4042, 95, 44, 47, 13, 15459522, 1.11, 16044581],
  ["sx_worm_tail_d", "worm_tail", "Peach Tailworm", "蜜桃尾巴蟲", 34, 6458, 106, 57, 61, 13, 15185602, 1.31, 16000343],
  ["sx_poison_spore_s", "poison_spore", "Cocoa Toxshroom", "可可毒傘菇", 20, 2600, 91, 35, 37, 14, 15455170, 0.95, 16022565],
  ["sx_poison_spore_i", "poison_spore", "Sakura Toxshroom", "櫻花毒傘菇", 27, 4314, 102, 46, 49, 14, 15915491, 1.17, 16000380],
  ["sx_poison_spore_d", "poison_spore", "Lava Toxshroom", "熔岩毒傘菇", 35, 6800, 113, 58, 62, 14, 14922411, 1.35, 16006693],
  ["sx_elder_willow_s", "elder_willow", "Peach Elderbark", "蜜桃古樹翁", 20, 2600, 98, 35, 37, 15, 14920632, 1.07, 16000343],
  ["sx_elder_willow_i", "elder_willow", "Snow Elderbark", "雪花古樹翁", 27, 4314, 109, 46, 49, 15, 11981031, 1.11, 2461940],
  ["sx_elder_willow_d", "elder_willow", "Thunder Elderbark", "雷電古樹翁", 35, 6800, 68, 58, 62, 15, 14934443, 1.35, 16050981],
  ["sx_dragon_tail_s", "dragon_tail", "Berry Dragonfly", "莓果蜻蜓龍", 21, 2818, 105, 37, 39, 16, 14920646, 1.03, 16000392],
  ["sx_dragon_tail_i", "dragon_tail", "Sunset Dragonfly", "晚霞蜻蜓龍", 28, 4594, 116, 47, 51, 16, 15189430, 1.19, 16016165],
  ["sx_dragon_tail_d", "dragon_tail", "Jade Dragonfly", "翡翠蜻蜓龍", 36, 7150, 75, 60, 64, 16, 12774354, 1.27, 2487416],
  ["sx_bigfoot_s", "bigfoot", "Umbra Bigpaw", "暗影大腳熊", 21, 2818, 112, 37, 39, 17, 13612775, 0.99, 9184756],
  ["sx_bigfoot_i", "bigfoot", "Cocoa Bigpaw", "可可大腳熊", 28, 4594, 71, 47, 51, 17, 15653837, 1.17, 16022565],
  ["sx_bigfoot_d", "bigfoot", "Sakura Bigpaw", "櫻花大腳熊", 36, 7150, 82, 60, 64, 17, 15650267, 1.29, 16000380],
  ["sx_nine_tail_s", "nine_tail", "Stardust Ninefox", "星砂九尾靈狐", 22, 3046, 119, 38, 40, 18, 15656909, 1.03, 16041509],
  ["sx_nine_tail_i", "nine_tail", "Gale Ninefox", "疾風九尾靈狐", 29, 4882, 78, 49, 52, 18, 14283503, 1.13, 2487515],
  ["sx_nine_tail_d", "nine_tail", "Honey Ninefox", "蜂蜜九尾靈狐", 37, 7510, 89, 61, 66, 18, 15656397, 1.33, 16038437],
  ["sx_dokebi_s", "dokebi", "Gale Impkin", "疾風搗蛋鬼", 22, 3046, 74, 38, 40, 19, 11986913, 1.03, 2487515],
  ["sx_dokebi_i", "dokebi", "Honey Impkin", "蜂蜜搗蛋鬼", 29, 4882, 85, 49, 52, 19, 15194550, 1.21, 16038437],
  ["sx_dokebi_d", "dokebi", "Mint Impkin", "薄荷搗蛋鬼", 37, 7510, 96, 61, 66, 19, 14283499, 1.31, 2487478],
  ["sx_skeleton_s", "skeleton", "Stardust Boneblade", "星砂骨劍士", 23, 3282, 81, 40, 42, 20, 15656909, 1.01, 16041509],
  ["sx_skeleton_i", "skeleton", "Gale Boneblade", "疾風骨劍士", 30, 5180, 92, 50, 54, 20, 13496042, 1.17, 2487515],
  ["sx_skeleton_d", "skeleton", "Honey Boneblade", "蜂蜜骨劍士", 38, 7878, 103, 63, 68, 20, 15656397, 1.33, 16038437],
  ["sx_skel_archer_s", "skel_archer", "Grape Bonebow", "葡萄骨弓手", 23, 3282, 88, 40, 42, 13, 13741027, 0.97, 11609588],
  ["sx_skel_archer_i", "skel_archer", "Stardust Bonebow", "星砂骨弓手", 30, 5180, 99, 50, 54, 13, 15920601, 1.09, 16041509],
  ["sx_skel_archer_d", "skel_archer", "Gale Bonebow", "疾風骨弓手", 38, 7878, 110, 63, 68, 13, 13496042, 1.35, 2487515],
  ["sx_skel_soldier_s", "skel_soldier", "Sakura Bonesoldier", "櫻花骨士兵", 24, 3526, 95, 41, 44, 14, 14920642, 0.95, 16000380],
  ["sx_skel_soldier_i", "skel_soldier", "Lava Bonesoldier", "熔岩骨士兵", 31, 5486, 106, 52, 56, 14, 15651277, 1.15, 16006693],
  ["sx_skel_soldier_d", "skel_soldier", "Coral Bonesoldier", "珊瑚骨士兵", 39, 8254, 117, 64, 69, 14, 15915484, 1.35, 16000318],
  ["sx_munak_s", "munak", "Honey Hopcorpse", "蜂蜜跳跳屍", 24, 3526, 102, 41, 44, 15, 14930859, 1.07, 16038437],
  ["sx_munak_i", "munak", "Mint Hopcorpse", "薄荷跳跳屍", 31, 5486, 113, 52, 56, 15, 13496036, 1.17, 2487478],
  ["sx_munak_d", "munak", "Deepsea Hopcorpse", "深海跳跳屍", 39, 8254, 72, 64, 69, 15, 14279666, 1.25, 2455796],
  ["sx_sohee_s", "sohee", "Cocoa Palelady", "可可白衣女靈", 25, 3780, 109, 43, 46, 16, 14926507, 0.95, 16022565],
  ["sx_sohee_i", "sohee", "Sakura Palelady", "櫻花白衣女靈", 32, 5802, 68, 54, 57, 16, 15650267, 1.11, 16000380],
  ["sx_sohee_d", "sohee", "Lava Palelady", "熔岩白衣女靈", 40, 8640, 79, 66, 71, 16, 15452098, 1.27, 16006693],
  ["sx_horong_s", "horong", "Jade Wispball", "翡翠鬼火團", 25, 3780, 116, 43, 46, 17, 13496027, 1.01, 2487416],
  ["sx_horong_i", "horong", "Grape Wispball", "葡萄鬼火團", 32, 5802, 75, 54, 57, 17, 14137063, 1.17, 11609588],
  ["sx_horong_d", "horong", "Stardust Wispball", "星砂鬼火團", 40, 8640, 86, 66, 71, 17, 15195318, 1.23, 16041509],
  ["sx_orc_warrior_s", "orc_warrior", "Moonlit Bruteaxe", "月光蠻斧兵", 26, 4042, 71, 44, 47, 18, 14278898, 1.03, 2449396],
  ["sx_orc_warrior_i", "orc_warrior", "Umbra Bruteaxe", "暗影蠻斧兵", 33, 6126, 82, 55, 59, 18, 14074603, 1.21, 9184756],
  ["sx_orc_warrior_d", "orc_warrior", "Cocoa Bruteaxe", "可可蠻斧兵", 41, 9034, 93, 68, 73, 18, 15455170, 1.31, 16022565],
  ["sx_orc_lady_s", "orc_lady", "Berry Brutemaid", "莓果蠻族女兵", 26, 4042, 78, 44, 47, 19, 15185614, 0.97, 16000392],
  ["sx_orc_lady_i", "orc_lady", "Sunset Brutemaid", "晚霞蠻族女兵", 33, 6126, 89, 55, 59, 19, 14924971, 1.21, 16016165],
  ["sx_orc_lady_d", "orc_lady", "Jade Brutemaid", "翡翠蠻族女兵", 41, 9034, 100, 68, 73, 19, 11264961, 1.23, 2487416],
  ["sx_high_orc_s", "high_orc", "Sunset Brutechamp", "晚霞蠻族勇士", 27, 4314, 85, 46, 49, 20, 15453890, 1.01, 16016165],
  ["sx_high_orc_i", "high_orc", "Jade Brutechamp", "翡翠蠻族勇士", 34, 6458, 96, 57, 61, 20, 11986890, 1.17, 2487416],
  ["sx_high_orc_d", "high_orc", "Grape Brutechamp", "葡萄蠻族勇士", 42, 9438, 107, 69, 74, 20, 14598891, 1.29, 11609588],
  ["sx_roda_frog_s", "roda_frog", "Snow Lotusfrog", "雪花荷葉蛙", 27, 4314, 92, 46, 49, 13, 11258083, 1.01, 2461940],
  ["sx_roda_frog_i", "roda_frog", "Thunder Lotusfrog", "雷電荷葉蛙", 34, 6458, 103, 57, 61, 13, 15197622, 1.21, 16050981],
  ["sx_roda_frog_d", "roda_frog", "Mist Lotusfrog", "霧氣荷葉蛙", 42, 9438, 114, 69, 74, 13, 14281714, 1.25, 2471668],
  ["sx_creamy_s", "creamy", "Amber Winglet", "琥珀蝶翼精", 28, 4594, 99, 47, 51, 14, 14929323, 0.97, 16032037],
  ["sx_creamy_i", "creamy", "Matcha Winglet", "抹茶蝶翼精", 35, 6800, 110, 58, 62, 14, 14283481, 1.09, 2749477],
  ["sx_creamy_d", "creamy", "Moonlit Winglet", "月光蝶翼精", 43, 9850, 69, 71, 76, 14, 13490158, 1.33, 2449396],
  ["sx_mandragora_s", "mandragora", "Jade Screamflower", "翡翠尖叫花", 28, 4594, 106, 47, 51, 15, 12774354, 0.95, 2487416],
  ["sx_mandragora_i", "mandragora", "Grape Screamflower", "葡萄尖叫花", 35, 6800, 117, 58, 62, 15, 14598891, 1.21, 11609588],
  ["sx_mandragora_d", "mandragora", "Stardust Screamflower", "星砂尖叫花", 43, 9850, 76, 71, 76, 15, 14931883, 1.27, 16041509],
  ["sx_toad_s", "toad", "Berry Bellytoad", "莓果大肚蟾", 29, 4882, 113, 49, 52, 16, 15915493, 1.01, 16000392],
  ["sx_toad_i", "toad", "Sunset Bellytoad", "晚霞大肚蟾", 36, 7150, 72, 60, 64, 16, 15652813, 1.11, 16016165],
  ["sx_toad_d", "toad", "Jade Bellytoad", "翡翠大肚蟾", 44, 10270, 83, 72, 78, 16, 11986890, 1.35, 2487416],
  ["sx_dragon_fly_s", "dragon_fly", "Cocoa Gossamer", "可可薄翼蜓", 29, 4882, 68, 49, 52, 17, 15455170, 1.05, 16022565],
  ["sx_dragon_fly_i", "dragon_fly", "Sakura Gossamer", "櫻花薄翼蜓", 36, 7150, 79, 60, 64, 17, 14920642, 1.11, 16000380],
  ["sx_dragon_fly_d", "dragon_fly", "Lava Gossamer", "熔岩薄翼蜓", 44, 10270, 90, 72, 78, 17, 14922411, 1.35, 16006693],
  ["sx_tarou_s", "tarou", "Mint Roundmouse", "薄荷圓耳鼠", 30, 5180, 75, 50, 54, 18, 12774366, 0.95, 2487478],
  ["sx_tarou_i", "tarou", "Deepsea Roundmouse", "深海圓耳鼠", 37, 7510, 86, 61, 66, 18, 11256291, 1.15, 2455796],
  ["sx_tarou_d", "tarou", "Amber Roundmouse", "琥珀圓耳鼠", 45, 10700, 97, 74, 80, 18, 15655373, 1.35, 16032037],
  ["sx_drainliar_s", "drainliar", "Moonlit Bloodbat", "月光吸血獸", 30, 5180, 82, 50, 54, 19, 14278898, 1.03, 2449396],
  ["sx_drainliar_i", "drainliar", "Umbra Bloodbat", "暗影吸血獸", 37, 7510, 93, 61, 66, 19, 13612775, 1.17, 9184756],
  ["sx_drainliar_d", "drainliar", "Cocoa Bloodbat", "可可吸血獸", 45, 10700, 104, 74, 80, 19, 15190966, 1.31, 16022565],
  ["sx_vadon_s", "vadon", "Sakura Reefcrab", "櫻花礁岩蟹", 31, 5486, 89, 52, 56, 20, 15185611, 1.01, 16000380],
  ["sx_vadon_i", "vadon", "Lava Reefcrab", "熔岩礁岩蟹", 38, 7878, 100, 63, 68, 20, 15651277, 1.11, 16006693],
  ["sx_vadon_d", "vadon", "Coral Reefcrab", "珊瑚礁岩蟹", 46, 11138, 111, 75, 81, 20, 15915484, 1.33, 16000318],
  ["sx_cornutus_s", "cornutus", "Halo Shellhorn", "聖光螺殼獸", 31, 5486, 96, 52, 56, 13, 15196086, 0.95, 16044581],
  ["sx_cornutus_i", "cornutus", "Peach Shellhorn", "蜜桃螺殼獸", 38, 7878, 107, 63, 68, 13, 15650261, 1.11, 16000343],
  ["sx_cornutus_d", "cornutus", "Snow Shellhorn", "雪花螺殼獸", 46, 11138, 118, 75, 81, 13, 12769259, 1.31, 2461940],
  ["sx_marse_s", "marse", "Amber Octopet", "琥珀小章魚", 32, 5802, 103, 54, 57, 14, 15655373, 0.99, 16032037],
  ["sx_marse_i", "marse", "Matcha Octopet", "抹茶小章魚", 39, 8254, 114, 64, 69, 14, 11330475, 1.15, 2749477],
  ["sx_marse_d", "marse", "Moonlit Octopet", "月光小章魚", 47, 11586, 73, 77, 83, 14, 14278898, 1.33, 2449396],
  ["sx_obeaune_s", "obeaune", "Lava Seasiren", "熔岩歌海妖", 32, 5802, 110, 54, 57, 15, 15452098, 0.99, 16006693],
  ["sx_obeaune_i", "obeaune", "Coral Seasiren", "珊瑚歌海妖", 39, 8254, 69, 64, 69, 15, 15650257, 1.15, 16000318],
  ["sx_obeaune_d", "obeaune", "Caramel Seasiren", "焦糖歌海妖", 47, 11586, 80, 77, 83, 15, 15455682, 1.23, 16025637],
  ["sx_phen_s", "phen", "Peach Bladefin", "蜜桃刃鰭魚", 33, 6126, 117, 55, 59, 16, 15915487, 1.01, 16000343],
  ["sx_phen_i", "phen", "Snow Bladefin", "雪花刃鰭魚", 40, 8640, 76, 66, 71, 16, 14280434, 1.15, 2461940],
  ["sx_phen_d", "phen", "Thunder Bladefin", "雷電刃鰭魚", 48, 12042, 87, 78, 85, 16, 15658445, 1.29, 16050981],
  ["sx_marine_sphere_s", "marine_sphere", "Moonlit Seabubble", "月光海泡泡", 33, 6126, 72, 55, 59, 17, 12766699, 0.95, 2449396],
  ["sx_marine_sphere_i", "marine_sphere", "Umbra Seabubble", "暗影海泡泡", 40, 8640, 83, 66, 71, 17, 14601710, 1.09, 9184756],
  ["sx_marine_sphere_d", "marine_sphere", "Cocoa Seabubble", "可可海泡泡", 48, 12042, 94, 78, 85, 17, 15653837, 1.23, 16022565],
  ["sx_merman_s", "merman", "Mint Fishman", "薄荷魚人兵", 34, 6458, 79, 57, 61, 18, 14283499, 1.07, 2487478],
  ["sx_merman_i", "merman", "Deepsea Fishman", "深海魚人兵", 41, 9034, 90, 68, 73, 18, 14279666, 1.17, 2455796],
  ["sx_merman_d", "merman", "Amber Fishman", "琥珀魚人兵", 49, 12506, 101, 80, 86, 18, 15456962, 1.23, 16032037],
  ["sx_deviace_s", "deviace", "Stardust Deepfiend", "星砂深海妖", 34, 6458, 86, 57, 61, 19, 14931883, 1.05, 16041509],
  ["sx_deviace_i", "deviace", "Gale Deepfiend", "疾風深海妖", 41, 9034, 97, 68, 73, 19, 11264988, 1.15, 2487515],
  ["sx_deviace_d", "deviace", "Honey Deepfiend", "蜂蜜深海妖", 49, 12506, 108, 80, 86, 19, 14930859, 1.31, 16038437],
  ["sx_strouf_s", "strouf", "Honey Jellyfiend", "蜂蜜水母妖", 35, 6800, 93, 58, 62, 20, 15920089, 0.99, 16038437],
  ["sx_strouf_i", "strouf", "Mint Jellyfiend", "薄荷水母妖", 42, 9438, 104, 69, 74, 20, 14283499, 1.11, 2487478],
  ["sx_strouf_d", "strouf", "Deepsea Jellyfiend", "深海水母妖", 50, 12980, 115, 82, 88, 20, 11256291, 1.25, 2455796],
  ["sx_flora_s", "flora", "Gale Snapflower", "疾風食人花", 35, 6800, 100, 58, 62, 13, 12774374, 1.03, 2487515],
  ["sx_flora_i", "flora", "Honey Snapflower", "蜂蜜食人花", 42, 9438, 111, 69, 74, 13, 15458242, 1.21, 16038437],
  ["sx_flora_d", "flora", "Mint Snapflower", "薄荷食人花", 50, 12980, 70, 82, 88, 13, 13496036, 1.25, 2487478],
  ["sx_argos_s", "argos", "Honey Eyeballspider", "蜂蜜多眼蛛", 36, 7150, 107, 60, 64, 14, 14930859, 1.07, 16038437],
  ["sx_argos_i", "argos", "Mint Eyeballspider", "薄荷多眼蛛", 43, 9850, 118, 71, 76, 14, 11264978, 1.13, 2487478],
  ["sx_argos_d", "argos", "Deepsea Eyeballspider", "深海多眼蛛", 51, 13462, 77, 83, 90, 14, 11979495, 1.23, 2455796],
  ["sx_argiope_s", "argiope", "Halo Centipede", "聖光長身蜈", 36, 7150, 114, 60, 64, 15, 15459522, 1.01, 16044581],
  ["sx_argiope_i", "argiope", "Peach Centipede", "蜜桃長身蜈", 43, 9850, 73, 71, 76, 15, 15185602, 1.13, 16000343],
  ["sx_argiope_d", "argiope", "Snow Centipede", "雪花長身蜈", 51, 13462, 84, 83, 90, 15, 12769259, 1.31, 2461940],
  ["sx_coco_s", "coco", "Berry Cocomonkey", "莓果椰殼猴", 37, 7510, 69, 61, 66, 16, 15915493, 0.99, 16000392],
  ["sx_coco_i", "coco", "Sunset Cocomonkey", "晚霞椰殼猴", 44, 10270, 80, 72, 78, 16, 15652813, 1.09, 16016165],
  ["sx_coco_d", "coco", "Jade Cocomonkey", "翡翠椰殼猴", 52, 13954, 91, 85, 91, 16, 11264961, 1.25, 2487416],
  ["sx_petite_s", "petite", "Amber Wingdrake", "琥珀翼小龍", 37, 7510, 76, 61, 66, 17, 15193014, 1.03, 16032037],
  ["sx_petite_i", "petite", "Matcha Wingdrake", "抹茶翼小龍", 44, 10270, 87, 72, 78, 17, 14283481, 1.09, 2749477],
  ["sx_petite_d", "petite", "Moonlit Wingdrake", "月光翼小龍", 52, 13954, 98, 85, 91, 17, 11977959, 1.23, 2449396],
  ["sx_leaf_cat_s", "leaf_cat", "Mint Leafcat", "薄荷葉耳貓", 38, 7878, 83, 63, 68, 18, 14283499, 1.05, 2487478],
  ["sx_leaf_cat_i", "leaf_cat", "Deepsea Leafcat", "深海葉耳貓", 45, 10700, 94, 74, 80, 18, 11256291, 1.13, 2455796],
  ["sx_leaf_cat_d", "leaf_cat", "Amber Leafcat", "琥珀葉耳貓", 53, 14454, 105, 86, 93, 18, 15456962, 1.31, 16032037],
  ["sx_andre_s", "andre", "Dew Antworker", "晨露工蟻兵", 38, 7878, 90, 63, 68, 19, 11985383, 0.95, 2481140],
  ["sx_andre_i", "andre", "Halo Antworker", "聖光工蟻兵", 45, 10700, 101, 74, 80, 19, 15459522, 1.13, 16044581],
  ["sx_andre_d", "andre", "Peach Antworker", "蜜桃工蟻兵", 53, 14454, 112, 86, 93, 19, 15650261, 1.33, 16000343],
  ["sx_deniro_s", "deniro", "Caramel Redant", "焦糖紅蟻兵", 39, 8254, 97, 64, 69, 20, 14927531, 0.95, 16025637],
  ["sx_deniro_i", "deniro", "Dew Redant", "晨露紅蟻兵", 46, 11138, 108, 75, 81, 20, 11263203, 1.13, 2481140],
  ["sx_deniro_d", "deniro", "Halo Redant", "聖光紅蟻兵", 54, 14962, 119, 88, 95, 20, 15920857, 1.35, 16044581],
  ["sx_piere_s", "piere", "Lava Greenant", "熔岩綠蟻兵", 39, 8254, 104, 64, 69, 13, 14922411, 0.99, 16006693],
  ["sx_piere_i", "piere", "Coral Greenant", "珊瑚綠蟻兵", 46, 11138, 115, 75, 81, 13, 14920626, 1.11, 16000318],
  ["sx_piere_d", "piere", "Caramel Greenant", "焦糖綠蟻兵", 54, 14962, 74, 88, 95, 13, 15654349, 1.29, 16025637],
  ["sx_soldier_andre_s", "soldier_andre", "Snow Antsoldier", "雪花兵蟻衛", 40, 8640, 111, 66, 71, 14, 14280434, 1.01, 2461940],
  ["sx_soldier_andre_i", "soldier_andre", "Thunder Antsoldier", "雷電兵蟻衛", 47, 11586, 70, 77, 83, 14, 15658445, 1.15, 16050981],
  ["sx_soldier_andre_d", "soldier_andre", "Mist Antsoldier", "霧氣兵蟻衛", 55, 15480, 81, 89, 96, 14, 14281714, 1.23, 2471668],
  ["sx_vitata_s", "vitata", "Thunder Termiteguard", "雷電白蟻后衛", 40, 8640, 118, 66, 71, 15, 15197622, 0.95, 16050981],
  ["sx_vitata_i", "vitata", "Mist Termiteguard", "霧氣白蟻后衛", 47, 11586, 77, 77, 83, 15, 12771051, 1.19, 2471668],
  ["sx_vitata_d", "vitata", "Berry Termiteguard", "莓果白蟻后衛", 55, 15480, 88, 89, 96, 15, 15650269, 1.35, 16000392],
  ["sx_giearth_s", "giearth", "Grape Earthsprite", "葡萄土精靈", 41, 9034, 73, 68, 73, 16, 14137063, 1.07, 11609588],
  ["sx_giearth_i", "giearth", "Stardust Earthsprite", "星砂土精靈", 48, 12042, 84, 78, 85, 16, 14931883, 1.19, 16041509],
  ["sx_giearth_d", "giearth", "Gale Earthsprite", "疾風土精靈", 56, 16006, 95, 91, 98, 16, 11264988, 1.23, 2487515],
  ["sx_ant_egg_s", "ant_egg", "Gale Anteggs", "疾風蟻卵團", 41, 9034, 80, 68, 73, 17, 11264988, 0.97, 2487515],
  ["sx_ant_egg_i", "ant_egg", "Honey Anteggs", "蜂蜜蟻卵團", 48, 12042, 91, 78, 85, 17, 14930859, 1.17, 16038437],
  ["sx_ant_egg_d", "ant_egg", "Mint Anteggs", "薄荷蟻卵團", 56, 16006, 102, 91, 98, 17, 14283499, 1.23, 2487478],
  ["sx_punk_s", "punk", "Thunder Pumpkinhead", "雷電南瓜頭", 42, 9438, 87, 69, 74, 18, 15460802, 0.99, 16050981],
  ["sx_punk_i", "punk", "Mist Pumpkinhead", "霧氣南瓜頭", 49, 12506, 98, 80, 86, 18, 11260643, 1.17, 2471668],
  ["sx_punk_d", "punk", "Berry Pumpkinhead", "莓果南瓜頭", 57, 16542, 109, 92, 100, 18, 15185614, 1.25, 16000392],
  ["sx_rideword_s", "rideword", "Peach Bookfiend", "蜜桃飛書魔", 42, 9438, 94, 69, 74, 19, 15185602, 0.95, 16000343],
  ["sx_rideword_i", "rideword", "Snow Bookfiend", "雪花飛書魔", 49, 12506, 105, 80, 86, 19, 12769259, 1.19, 2461940],
  ["sx_rideword_d", "rideword", "Thunder Bookfiend", "雷電飛書魔", 57, 16542, 116, 92, 100, 19, 15921625, 1.23, 16050981],
  ["sx_clock_s", "clock", "Matcha Clockwork", "抹茶座鐘怪", 43, 9850, 101, 71, 76, 20, 11330475, 0.95, 2749477],
  ["sx_clock_i", "clock", "Moonlit Clockwork", "月光座鐘怪", 50, 12980, 112, 82, 88, 20, 13490158, 1.11, 2449396],
  ["sx_clock_d", "clock", "Umbra Clockwork", "暗影座鐘怪", 58, 17086, 71, 94, 102, 20, 13085667, 1.29, 9184756],
  ["sx_alarm_s", "alarm", "Mint Alarmclock", "薄荷鬧鐘怪", 43, 9850, 108, 71, 76, 13, 13496036, 0.95, 2487478],
  ["sx_alarm_i", "alarm", "Deepsea Alarmclock", "深海鬧鐘怪", 50, 12980, 119, 82, 88, 13, 13491182, 1.17, 2455796],
  ["sx_alarm_d", "alarm", "Amber Alarmclock", "琥珀鬧鐘怪", 58, 17086, 78, 94, 102, 13, 15456962, 1.27, 16032037],
  ["sx_elder_s", "elder", "Amber Beardsage", "琥珀長鬚賢者", 44, 10270, 115, 72, 78, 14, 15456962, 0.95, 16032037],
  ["sx_elder_i", "elder", "Matcha Beardsage", "抹茶長鬚賢者", 51, 13462, 74, 83, 90, 14, 12839874, 1.09, 2749477],
  ["sx_elder_d", "elder", "Moonlit Beardsage", "月光長鬚賢者", 59, 17638, 85, 95, 103, 14, 13490158, 1.31, 2449396],
  ["sx_mimic_s", "mimic", "Dew Chestfiend", "晨露寶箱怪", 44, 10270, 70, 72, 78, 15, 13495022, 0.95, 2481140],
  ["sx_mimic_i", "mimic", "Halo Chestfiend", "聖光寶箱怪", 51, 13462, 81, 83, 90, 15, 15920857, 1.21, 16044581],
  ["sx_mimic_d", "mimic", "Peach Chestfiend", "蜜桃寶箱怪", 59, 17638, 92, 95, 103, 15, 15915487, 1.25, 16000343],
  ["sx_mummy_s", "mummy", "Coral Bandagecorpse", "珊瑚繃帶屍", 45, 10700, 77, 74, 80, 16, 15915484, 0.95, 16000318],
  ["sx_mummy_i", "mummy", "Caramel Bandagecorpse", "焦糖繃帶屍", 52, 13954, 88, 85, 91, 16, 15654349, 1.21, 16025637],
  ["sx_mummy_d", "mummy", "Dew Bandagecorpse", "晨露繃帶屍", 60, 18200, 99, 97, 105, 16, 13495022, 1.25, 2481140],
  ["sx_isis_s", "isis", "Deepsea Snakehair", "深海蛇髮女妖", 45, 10700, 84, 74, 80, 17, 11256291, 0.99, 2455796],
  ["sx_isis_i", "isis", "Amber Snakehair", "琥珀蛇髮女妖", 52, 13954, 95, 85, 91, 17, 15919321, 1.15, 16032037],
  ["sx_isis_d", "isis", "Matcha Snakehair", "抹茶蛇髮女妖", 60, 18200, 106, 97, 105, 17, 14283481, 1.27, 2749477],
  ["sx_matyr_s", "matyr", "Peach Gravehound", "蜜桃墓園犬", 46, 11138, 91, 75, 81, 18, 14920632, 1.07, 16000343],
  ["sx_matyr_i", "matyr", "Snow Gravehound", "雪花墓園犬", 53, 14454, 102, 86, 93, 18, 11258083, 1.13, 2461940],
  ["sx_matyr_d", "matyr", "Thunder Gravehound", "雷電墓園犬", 61, 18770, 113, 99, 107, 18, 15658445, 1.23, 16050981],
  ["sx_orc_baby_s", "orc_baby", "Matcha Brutebaby", "抹茶蠻族寶寶", 46, 11138, 98, 75, 81, 19, 11330475, 1.03, 2749477],
  ["sx_orc_baby_i", "orc_baby", "Moonlit Brutebaby", "月光蠻族寶寶", 53, 14454, 109, 86, 93, 19, 11977959, 1.13, 2449396],
  ["sx_orc_baby_d", "orc_baby", "Umbra Brutebaby", "暗影蠻族寶寶", 61, 18770, 68, 99, 107, 19, 13085667, 1.25, 9184756],
  ["sx_orc_archer_s", "orc_archer", "Mist Brutebow", "霧氣蠻族弓手", 47, 11586, 105, 77, 83, 20, 13493486, 1.07, 2471668],
  ["sx_orc_archer_i", "orc_archer", "Berry Brutebow", "莓果蠻族弓手", 54, 14962, 116, 88, 95, 20, 15185614, 1.21, 16000392],
  ["sx_orc_archer_d", "orc_archer", "Sunset Brutebow", "晚霞蠻族弓手", 62, 19350, 75, 100, 108, 20, 15189430, 1.31, 16016165],
  ["sx_side_winder_s", "side_winder", "Coral Rattlesnake", "珊瑚響尾蛇", 47, 11586, 112, 77, 83, 13, 14920626, 0.95, 16000318],
  ["sx_side_winder_i", "side_winder", "Caramel Rattlesnake", "焦糖響尾蛇", 54, 14962, 71, 88, 95, 13, 14927531, 1.17, 16025637],
  ["sx_side_winder_d", "side_winder", "Dew Rattlesnake", "晨露響尾蛇", 62, 19350, 82, 100, 108, 13, 11263203, 1.35, 2481140],
  ["sx_hunter_fly_s", "hunter_fly", "Matcha Hunterfly", "抹茶獵食蠅", 48, 12042, 119, 78, 85, 14, 12052406, 0.95, 2749477],
  ["sx_hunter_fly_i", "hunter_fly", "Moonlit Hunterfly", "月光獵食蠅", 55, 15480, 78, 89, 96, 14, 11254755, 1.21, 2449396],
  ["sx_hunter_fly_d", "hunter_fly", "Umbra Hunterfly", "暗影獵食蠅", 63, 19938, 89, 102, 110, 14, 14074603, 1.33, 9184756],
  ["sx_mantis_s", "mantis", "Cocoa Sicklemantis", "可可鐮刀螳", 48, 12042, 74, 78, 85, 15, 14926507, 1.03, 16022565],
  ["sx_mantis_i", "mantis", "Sakura Sicklemantis", "櫻花鐮刀螳", 55, 15480, 85, 89, 96, 15, 15915491, 1.15, 16000380],
  ["sx_mantis_d", "mantis", "Lava Sicklemantis", "熔岩鐮刀螳", 63, 19938, 96, 102, 110, 15, 15187126, 1.33, 16006693],
  ["sx_stem_worm_s", "stem_worm", "Halo Stemworm", "聖光莖蟲仔", 49, 12506, 81, 80, 86, 16, 15196086, 0.95, 16044581],
  ["sx_stem_worm_i", "stem_worm", "Peach Stemworm", "蜜桃莖蟲仔", 56, 16006, 92, 91, 98, 16, 15185602, 1.19, 16000343],
  ["sx_stem_worm_d", "stem_worm", "Snow Stemworm", "雪花莖蟲仔", 64, 20534, 103, 103, 112, 16, 12769259, 1.31, 2461940],
  ["sx_ghoul_s", "ghoul", "Coral Graveeater", "珊瑚食屍鬼", 49, 12506, 88, 80, 86, 17, 14920626, 1.07, 16000318],
  ["sx_ghoul_i", "ghoul", "Caramel Graveeater", "焦糖食屍鬼", 56, 16006, 99, 91, 98, 17, 15191734, 1.19, 16025637],
  ["sx_ghoul_d", "ghoul", "Dew Graveeater", "晨露食屍鬼", 64, 20534, 110, 103, 112, 17, 13495022, 1.35, 2481140],
  ["sx_wraith_s", "wraith", "Gale Grudgeshade", "疾風怨靈影", 50, 12980, 95, 82, 88, 18, 12774374, 1.07, 2487515],
  ["sx_wraith_i", "wraith", "Honey Grudgeshade", "蜂蜜怨靈影", 57, 16542, 106, 92, 100, 18, 15920089, 1.15, 16038437],
  ["sx_wraith_d", "wraith", "Mint Grudgeshade", "薄荷怨靈影", 65, 21140, 117, 105, 114, 18, 14283499, 1.23, 2487478],
  ["sx_nightmare_s", "nightmare", "Sakura Nightmarehorse", "櫻花夢魘馬", 50, 12980, 102, 82, 88, 19, 14920642, 1.03, 16000380],
  ["sx_nightmare_i", "nightmare", "Lava Nightmarehorse", "熔岩夢魘馬", 57, 16542, 113, 92, 100, 19, 15651277, 1.09, 16006693],
  ["sx_nightmare_d", "nightmare", "Coral Nightmarehorse", "珊瑚夢魘馬", 65, 21140, 72, 105, 114, 19, 15185596, 1.29, 16000318],
  ["sx_deviruchi_s", "deviruchi", "Lava Impdevil", "熔岩小惡魔崽", 51, 13462, 109, 83, 90, 20, 15452098, 1.07, 16006693],
  ["sx_deviruchi_i", "deviruchi", "Coral Impdevil", "珊瑚小惡魔崽", 58, 17086, 68, 94, 102, 20, 15915484, 1.17, 16000318],
  ["sx_deviruchi_d", "deviruchi", "Caramel Impdevil", "焦糖小惡魔崽", 66, 21754, 79, 106, 115, 20, 15191734, 1.31, 16025637],
  ["sx_marionette_s", "marionette", "Thunder Stringpuppet", "雷電提線偶", 51, 13462, 116, 83, 90, 13, 15658445, 1.05, 16050981],
  ["sx_marionette_i", "marionette", "Mist Stringpuppet", "霧氣提線偶", 58, 17086, 75, 94, 102, 13, 13493486, 1.21, 2471668],
  ["sx_marionette_d", "marionette", "Berry Stringpuppet", "莓果提線偶", 66, 21754, 86, 106, 115, 13, 15915493, 1.35, 16000392],
  ["sx_khalitzburg_s", "khalitzburg", "Halo Armor knight", "聖光鎧甲騎士", 52, 13954, 71, 85, 91, 14, 15920857, 1.07, 16044581],
  ["sx_khalitzburg_i", "khalitzburg", "Peach Armor knight", "蜜桃鎧甲騎士", 59, 17638, 82, 95, 103, 14, 15185602, 1.11, 16000343],
  ["sx_khalitzburg_d", "khalitzburg", "Snow Armor knight", "雪花鎧甲騎士", 67, 22378, 93, 108, 117, 14, 11258083, 1.31, 2461940],
  ["sx_abysmal_knight_s", "abysmal_knight", "Peach Abyssknight", "蜜桃深淵騎士", 52, 13954, 78, 85, 91, 15, 15650261, 0.95, 16000343],
  ["sx_abysmal_knight_i", "abysmal_knight", "Snow Abyssknight", "雪花深淵騎士", 59, 17638, 89, 95, 103, 15, 13492206, 1.15, 2461940],
  ["sx_abysmal_knight_d", "abysmal_knight", "Thunder Abyssknight", "雷電深淵騎士", 67, 22378, 100, 108, 117, 15, 15921625, 1.25, 16050981],
  ["sx_moonlight_s", "moonlight", "Gale Mooncat", "疾風月夜貓妖", 53, 14454, 85, 86, 93, 16, 14283503, 0.95, 2487515],
  ["sx_moonlight_i", "moonlight", "Honey Mooncat", "蜂蜜月夜貓妖", 60, 18200, 96, 97, 105, 16, 15656397, 1.13, 16038437],
  ["sx_moonlight_d", "moonlight", "Mint Mooncat", "薄荷月夜貓妖", 68, 23010, 107, 109, 119, 16, 13496036, 1.23, 2487478],
];
const SX_WAVES = (() => {
  const out = [], seen = new Set(), perStage = {};
  const add = (stage, waves, id) => {
    const key = stage + "/" + id;
    if (seen.has(key)) return;
    seen.add(key);
    const n = perStage[stage] = (perStage[stage] || 0) + 1;
    out.push({ stage, wave: (n - 1) % waves, monster: id });
  };
  for (const [id, , , , level] of SX_ROWS)
    for (const [stage, lo, hi, waves] of FV_MAPS)
      if (level >= lo - 2 && level <= hi + 2) add(stage, waves, id);
  const strong = SX_ROWS.filter(([id, , , , level]) => id.endsWith("_d") && level >= 45);
  FV_MAPS.filter(([, lo]) => lo >= 52).forEach(([stage, , , waves], si) =>
    strong.forEach(([id], i) => { if (i % 4 === si % 4) add(stage, waves, id); }));
  return out;
})();

// ===== 原創MVP 30隻：隨機出現在關卡/塔內，特殊副本30隻全出（血傷加強）=====
const OG_MVP_ROWS = [
  ["og_mvp_01", "mastering", "Crown Mochiking", "皇冠糰糰王", 25, 900000, 92, 85, 1800, 40, 16766720, 1.65, 16722474],
  ["og_mvp_02", "golden_thief_bug", "Aurum Lootbeetle", "黃金竊寶甲蟲王", 27, 990000, 98, 89, 1920, 42, 16740039, 1.75, 16766720],
  ["og_mvp_03", "drake", "Abyss Bladefin Lord", "深淵刃鰭領主", 29, 1080000, 104, 93, 2040, 44, 8317178, 1.85, 58879],
  ["og_mvp_04", "eddga", "Ember Stripeking", "餘燼虎紋王", 31, 1170000, 110, 97, 2160, 40, 11561983, 1.95, 11561983],
  ["og_mvp_05", "moonlight", "Lunar Bellfox Queen", "月鈴九尾女王", 33, 1260000, 116, 101, 2280, 42, 16747586, 1.65, 16740039],
  ["og_mvp_06", "bacsojin", "Pearl Serpent Matron", "珍珠蛇髮主母", 35, 1350000, 92, 105, 2400, 44, 8257434, 1.75, 16722474],
  ["og_mvp_07", "dark_snake_lord", "Umbra Serpent Emperor", "暗影蛇皇", 37, 1440000, 98, 109, 2520, 40, 16766720, 1.85, 16766720],
  ["og_mvp_08", "kobold_leader", "Ironhowl Packlord", "鐵嘯狼群領主", 39, 1530000, 104, 113, 2640, 42, 16740039, 1.95, 58879],
  ["og_mvp_09", "goblin_king", "Gilded Goblin Monarch", "鍍金哥布靈君王", 41, 1620000, 110, 117, 2760, 44, 8317178, 1.65, 11561983],
  ["og_mvp_10", "orc_hero", "Verdant Brutewarlord", "翠綠蠻族戰王", 43, 1710000, 116, 121, 2880, 40, 11561983, 1.75, 16740039],
  ["og_mvp_11", "osiris", "Sandglass Tombking", "沙漏陵墓王", 45, 1800000, 92, 125, 3000, 42, 16747586, 1.85, 16722474],
  ["og_mvp_12", "baphomet", "Voidhorn Demonking", "虛空角魔王", 47, 1890000, 98, 129, 3120, 44, 8257434, 1.95, 16766720],
  ["og_mvp_13", "dark_lord", "Nightmantle Overlord", "夜幕大領主", 49, 1980000, 104, 133, 3240, 40, 16766720, 1.65, 58879],
  ["og_mvp_14", "ghostring", "Pale Halo Wraithking", "蒼白光環靈王", 51, 2070000, 110, 137, 3360, 42, 16740039, 1.75, 11561983],
  ["og_mvp_15", "angeling", "Seraph Mochiking", "熾天使糰糰王", 53, 2160000, 116, 141, 3480, 44, 8317178, 1.85, 16740039],
  ["og_mvp_16", "deviling", "Impwing Mochiking", "小惡魔翼糰王", 55, 2250000, 92, 145, 3600, 40, 11561983, 1.95, 16722474],
  ["og_mvp_17", "vagabond_wolf", "Galefang Wolfking", "疾風獠牙狼王", 57, 2340000, 98, 149, 3720, 42, 16747586, 1.65, 16766720],
  ["og_mvp_18", "skeleton_general", "Bonebanner General", "骨旗大將軍", 59, 2430000, 104, 153, 3840, 44, 8257434, 1.75, 58879],
  ["og_mvp_19", "cat_o_nine_tail", "Ninebell Leafcat Queen", "九鈴葉貓女王", 61, 2520000, 110, 157, 3960, 40, 16766720, 1.85, 11561983],
  ["og_mvp_20", "hyegun", "Moonmask Hopking", "月面跳屍王", 63, 2610000, 116, 161, 4080, 42, 16740039, 1.95, 16740039],
  ["og_mvp_21", "dancing_dragon", "Festival Sky Dragon", "慶典天龍王", 65, 2700000, 92, 165, 4200, 44, 8317178, 1.65, 16722474],
  ["og_mvp_22", "live_peach_tree", "Ancient Peach Elder", "千年蟠桃老祖", 67, 2790000, 98, 169, 4320, 40, 11561983, 1.75, 16766720],
  ["og_mvp_23", "wanderer", "Drifting Blade Saint", "漂泊劍聖", 69, 2880000, 104, 173, 4440, 42, 16747586, 1.85, 58879],
  ["og_mvp_24", "wooden_golem", "Ironbark Golem King", "鐵樹傀儡王", 71, 2970000, 110, 177, 4560, 44, 8257434, 1.95, 11561983],
  ["og_mvp_25", "rice_cake_boy", "Mochi Hammer Prince", "麻糬錘王子", 73, 3060000, 116, 181, 4680, 40, 16766720, 1.65, 16740039],
  ["og_mvp_26", "spring_rabbit", "Jade Moon Rabbit Queen", "玉兔女王", 75, 3150000, 92, 185, 4800, 42, 16740039, 1.75, 16722474],
  ["og_mvp_27", "high_orc", "Crimson Orc Champion", "緋紅獸人冠軍", 77, 3240000, 98, 189, 4920, 44, 8317178, 1.85, 16766720],
  ["og_mvp_28", "goblin_leader", "Steam Goblin Captain", "蒸氣哥布靈隊長", 79, 3330000, 104, 193, 5040, 40, 11561983, 1.95, 58879],
  ["og_mvp_29", "eclipse", "Solar Eclipse Hound", "日蝕獵犬王", 81, 3420000, 110, 197, 5160, 42, 16747586, 1.65, 11561983],
  ["og_mvp_30", "toad", "Golden Swamp Toad King", "金沼蟾蜍王", 83, 3510000, 116, 201, 5280, 44, 8257434, 1.75, 16740039],
];
// 原創裝備掉落：423隻原創怪物依等級掉對應階級原創裝備
const OG_GEAR_DROPS = (() => {
const out = {};
const all = [...FV_ROWS,...SX_ROWS,...OG_MVP_ROWS];
all.forEach(([id,,,, level], i) => {
const tier = level >= 60? 5: level >= 48? 4: level >= 34? 3: level >= 18? 2: 1;
const base = 710001 + ((i * 37) % 400);
const pick = (off) => 710001 + ((base - 710001 + off) % 400);
out[id] = [{ id: 710001 + (i % 400), rate: 60}, { id: pick(tier * 97 + 31), rate: 25}];
});
return out;
})();
const fairyVariants = {
  apiVersion: 1,
  id: "original-monsters",
  monsters: [...[...FV_ROWS, ...SX_ROWS].map(([id, sprite, name, , level, hp, speed, damage, exp, radius, tint, scale, aura]) =>
    ({ id, sprite, name, level, hp, speed, damage, exp, radius, tint, scale, aura })), ...OG_MVP_ROWS.map(([id, sprite, name, , level, hp, speed, damage, exp, radius, tint, scale, aura]) =>
    ({ id, sprite, name, level, hp, speed, damage, exp, radius, tint, scale, aura, boss: "mvp", lootRolls: 2 }))],
  translations: { "zh-TW": Object.fromEntries([...FV_ROWS, ...SX_ROWS, ...OG_MVP_ROWS].map(([, , en, zh]) => [en, zh])) },
  soloWaves: [...FV_WAVES, ...SX_WAVES],
  gearDrops: OG_GEAR_DROPS,
};

const mercenary = {
  apiVersion: 1,
  id: "mercenary",
  hooks: {
    town(ctx) { try { mercSetPool(ctx?.mercMonsters?.()); } catch {} try { cardSetPool(ctx?.mercCards?.()); } catch {} try { gearSetPool(ctx?.mercGear?.()); } catch {} const b = mercEnsureNpc(ctx); let a = () => {}; try { a = mercEnsureFollow(); } catch {} return () => { a(); b(); }; },
    battle(ctx) { try { ctx?.mercZoomOut?.(); } catch {} try { mercSetPool(ctx?.mercMonsters?.()); } catch {} mercDamageFn = typeof ctx?.mercDamage === "function" ? ctx.mercDamage : null; mercTargetFn = typeof ctx?.mercTarget === "function" ? ctx.mercTarget : null; mercLootFn = typeof ctx?.mercLoot === "function" ? ctx.mercLoot : null; mercCollectFn = typeof ctx?.mercCollect === "function" ? ctx.mercCollect : null; mercThreatFn = typeof ctx?.mercThreat === "function" ? ctx.mercThreat : null; const a = mercEnsureFollow(); const b = mercAttackLoop();
      // 原創MVP隨機出現：關卡與塔內每25秒30%機率（同時最多1隻，副本除外）
      const mvpTimer = setInterval(() => { try { if (!ctx?.ogMvpDungeon && Math.random() < 0.30) ctx?.ogSpawnMvp?.(); } catch {} }, 25000);
      let dungeonTimer = null;
      if (ctx?.ogMvpDungeon) dungeonTimer = setTimeout(() => { try { ctx?.ogSpawnMvpDungeon?.(); } catch {} }, 3000);
      // 自動爬塔開關（塔內顯示，預設開：自動選卡/神祇、自動上樓）
      let autoBtn = null;
      if (ctx?.isTower) { autoBtn = document.createElement("button"); const paint = () => { const on = (() => { try { return localStorage.getItem("ro-auto-tower") !== "0"; } catch { return true; } })(); autoBtn.textContent = on ? "🤖 自動爬塔：開" : "🤖 自動爬塔：關"; autoBtn.style.cssText = `position:fixed;left:8px;top:170px;z-index:40;padding:6px 10px;border-radius:999px;border:1px solid #d4af37;background:${on ? "linear-gradient(180deg,#ffe9a8,#f5c542)" : "rgba(20,24,48,.85)"};color:${on ? "#5a3b00" : "#fff"};font-size:12px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,.35)`; }; paint(); autoBtn.onclick = () => { try { const on = localStorage.getItem("ro-auto-tower") !== "0"; localStorage.setItem("ro-auto-tower", on ? "0" : "1"); } catch {} paint(); }; document.body.appendChild(autoBtn); }
      return () => { clearInterval(mvpTimer); if (dungeonTimer) clearTimeout(dungeonTimer); autoBtn?.remove(); mercDamageFn = null; mercTargetFn = null; mercLootFn = null; mercCollectFn = null; mercThreatFn = null; a(); b(); }; },
  },
};
const mods = [p2p, fairyVariants, mercenary];
const query = new URLSearchParams(globalThis.location?.search || "");
const disabled = new Set(query.getAll("nomod"));
if (query.has("nop2p")) disabled.add("p2p");
export const localExtensions = mods.filter((mod) => !disabled.has(mod.id));

// ===== 聖誕飄雪 overlay（純裝飾，不擋觸控）=====
try {
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const cv = document.createElement("canvas");
    cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9998";
    document.body.appendChild(cv);
    const ctx = cv.getContext("2d");
    let W, H;
    const resize = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
    resize(); addEventListener("resize", resize);
    const flakes = Array.from({ length: 90 }, () => ({
      x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6,
      s: .25 + Math.random() * .7, ph: Math.random() * 6.28, gold: Math.random() < .12
    }));
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(50, now - last); last = now;
      ctx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        f.y += f.s * dt / 9000; f.ph += dt / 900;
        if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
        const x = (f.x + Math.sin(f.ph) * .012) * W, y = f.y * H;
        ctx.beginPath(); ctx.arc(x, y, f.r, 0, 6.29);
        ctx.fillStyle = f.gold ? "rgba(243,201,79,.85)" : "rgba(255,255,255,.88)";
        ctx.shadowColor = f.gold ? "rgba(243,201,79,.9)" : "rgba(255,255,255,.7)";
        ctx.shadowBlur = 6; ctx.fill(); ctx.shadowBlur = 0;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
} catch (e) { /* snow is decorative only */ }
