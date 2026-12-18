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
function mercLoad() {
  try { const s = JSON.parse(globalThis.localStorage?.getItem(MERC_KEY) || "{}"); return { mercs: Array.isArray(s.mercs) ? s.mercs.slice(0, 6).map(mercNorm) : [] }; }
  catch { return { mercs: [] }; }
}
const MERC_MAX_CARRY = 6, MERC_MAX_BATTLE = 5;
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
    const mp = mercFind(m.id), u = mercUnits[i];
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
      el.style.cssText = `display:inline-block;width:${w*scale}px;height:${h*scale}px;background:url(${png}) -${x*scale}px -${y*scale}px/${sheetW*scale}px ${sheetH*scale}px no-repeat;image-rendering:pixelated;vertical-align:middle;flex:none`;
    } catch { el.textContent = "👾"; }
  });
}
let mercFollowEl = null, mercUnits = [], mercRaf = null, mercTargetFn = null, mercLootFn = null, mercCollectFn = null;
let mercPos = { x: 160, y: 340 };
function mercEnsureFollow() {
  if (typeof document === "undefined") return () => {};
  document.getElementById("ro-merc-follow")?.remove();
  mercFollowEl = document.createElement("div");
  mercFollowEl.id = "ro-merc-follow";
  mercFollowEl.style.cssText = "position:fixed;inset:0;z-index:4;pointer-events:none;overflow:hidden";
  document.body.appendChild(mercFollowEl);
  const cx = innerWidth / 2, cy = innerHeight * 0.52;
  mercUnits = mercState.mercs.slice(0, MERC_MAX_BATTLE).map((m, i) => {
    const mp = mercFind(m.id);
    const el = document.createElement("div");
    el.style.cssText = "position:absolute;left:0;top:0;text-align:center;line-height:1.1;will-change:transform";
    el.innerHTML = `<span data-merc-body style="display:inline-block"><span data-merc-sprite="${mp.sprite || mp.id}"></span></span><span style="display:block;font-size:10px;font-weight:800;color:#ffe082;text-shadow:0 1px 3px #000">${mp.name}傭兵 Lv.${m.level}</span>`;
    mercFollowEl.appendChild(el);
    return { m, mp, el, body: el.querySelector("[data-merc-body]"), label: el.querySelector("span:last-child"),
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
    mercUnits.forEach((u) => {
      if (u.fetchCd > 0) u.fetchCd -= dt;
      if (u.fetch) {
        const cur = loots.find(l => l.tag === u.fetch.tag);
        u.fetch = cur || null;
        if (!u.fetch) u.fetchT = 0;
      }
      if (u.fetchCd <= 0) {
        const loot = loots.find(l => !taken.has(l.tag) || l.tag === u.fetch?.tag);
        if (loot && (!u.fetch || loot.d < (u.fetch.d || 9999) * 0.6)) {
          if (u.fetch && loot.tag !== u.fetch.tag) taken.delete(u.fetch.tag);
          u.fetch = loot; taken.add(loot.tag);
        }
      }
    });
    mercUnits.forEach((u, i) => {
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
        speed = 9.5 * (1 + (u.m.alloc?.haste || 0) * 0.12);
        const near = Math.hypot(gx - u.x, gy - u.y) < 44;
        const timedOut = u.fetchT > 50 && (u.fetch.d || 9999) < 760;
        if (near || timedOut) {
          let got = null;
          try { got = mercCollectFn?.(u.fetch.tag); } catch {}
          const kind = typeof got === "string" ? got : got?.kind;
          if (kind) mercGainExp(u.m, kind.startsWith("gem") ? Math.min(20, 3 + (got?.value || 1)) : 6, i);
          u.fetch = null; u.fetchT = 0; u.fetchCd = 6;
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
  return () => { if (mercRaf) cancelAnimationFrame(mercRaf); mercRaf = null; mercFollowEl?.remove(); mercFollowEl = null; mercUnits = []; };
}
function drawMerc() {
  const roll = Math.random();
  let rarity = roll < 0.50 ? "普通" : roll < 0.80 ? "稀有" : roll < 0.94 ? "史詩" : roll < 0.99 ? "傳說" : "MVP";
  let tier = mercPoolAll.filter(m => m.rarity === rarity);
  if (!tier.length) { rarity = "普通"; tier = mercPoolAll; }
  const target = tier[Math.floor(Math.random() * tier.length)];
  const exist = mercState.mercs.find(m => m.id === target.id);
  if (exist) { mercNorm(exist); exist.exp += mercExpNeed(exist.level); mercGainExp(exist, 0.01, mercState.mercs.indexOf(exist)); }
  else mercState.mercs.push(mercNorm({ id: target.id, level: 1, exp: 0 }));
  mercSave(); mercEnsureFollow();
  const got = mercState.mercs.find(m => m.id === target.id);
  return { target, rarity, level: got?.level || 1, isMvp: rarity === "MVP" };
}
let mercNpcEl = null, mercBoxEl = null;
function mercDialog() {
  if (mercBoxEl) { mercBoxEl.remove(); mercBoxEl = null; return; }
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:50%;bottom:104px;transform:translateX(-50%);z-index:2147483001;width:min(92vw,340px);max-height:82vh;overflow-y:auto;background:linear-gradient(180deg,#fffdf5,#fff3d6);border:2px solid #d4a017;border-radius:16px;padding:12px;box-shadow:0 10px 30px rgba(0,0,0,.4);font:14px/1.5 system-ui,sans-serif;color:#4a3200;text-align:center";
  const render = (msg = "") => {
    const rows = mercState.mercs.map((m, idx) => {
      const mp = mercFind(m.id); mercNorm(m);
      const skill = (MERC_SKILLS[mp.id] || [`${mp.name}重擊`])[0];
      return `<div style="display:flex;align-items:center;gap:6px;justify-content:space-between;background:#fff8e1;border:1px solid #ffe082;border-radius:10px;padding:4px 8px;margin:4px 0">
        <span data-merc-sprite="${mp.sprite || mp.id}"></span><span style="text-align:left;flex:1">${idx < MERC_MAX_BATTLE ? "⚔️" : "💤"} <b>${mp.rarity === "MVP" ? "👑" : ""}${mp.name}</b> Lv.${m.level} <small>【${mp.rarity}】${skill}・技能+${m.alloc.skill} 攻擊+${m.alloc.atk} 疾風+${m.alloc.haste}・經驗 ${Math.floor(m.exp)}/${mercExpNeed(m.level)}</small></span>
        <button data-release="${idx}" style="flex:none;padding:4px 10px;border:1px solid #c62828;border-radius:999px;background:#fff;color:#c62828;font-weight:800">放生</button></div>`;
    }).join("") || "<div>尚無傭兵</div>";
    box.innerHTML = `<div style="font-weight:800;font-size:16px">怪物傭兵招募官</div>
    <div>🎫卡普拉點數 ${kafraBalance()}　身上 ${mercState.mercs.length}/${MERC_MAX_CARRY}　出戰最多 ${MERC_MAX_BATTLE} 隻</div>
    <div style="font-size:11px">全部怪物都抽得到：普通50% 稀有30% 史詩14% 傳說5% 👑MVP 1%</div>
    <div style="min-height:22px;color:#b71c1c;font-weight:700">${msg}</div>
    <button id="merc-draw" style="margin:4px;padding:9px 18px;border:0;border-radius:999px;background:linear-gradient(180deg,#e53935,#b71c1c);color:#fff;font-weight:800">抽一次 ${MERC_COST_KAFRA}卡普拉點數</button>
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
        mercState.mercs.splice(idx, 1); mercSave(); mercEnsureFollow();
        render(`已放生 ${name}，現在 ${mercState.mercs.length}/${MERC_MAX_CARRY}`);
      };
    });
    box.querySelector("#merc-draw").onclick = () => {
      if (mercState.mercs.length >= MERC_MAX_CARRY) { render(`身上已滿 ${MERC_MAX_CARRY} 隻，先放生一隻才能再抽`); return; }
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
      } else render(`🎉【${r.rarity}】${r.target.name}傭兵 Lv.${r.level} 加入跟隨！`);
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

// ===== 圖鑑管理員：全部怪物圖鑑 + 卡片圖鑑（圖/名字/等級/效果/收集狀態）=====
let dexBoxEl = null;
function mercSkillName(mp) {
  if (MERC_SKILLS[mp.id]) return MERC_SKILLS[mp.id][0];
  if (mp.id.startsWith("fv_")) return mp.id.endsWith("_s") ? "櫻花亂舞" : mp.id.endsWith("_i") ? "冰晶爆裂" : "暗影突襲";
  if (mp.id.startsWith("sx_")) return mp.id.endsWith("_s") ? "星夜隕落" : mp.id.endsWith("_i") ? "月華綻放" : "星淵吞噬";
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
          <span data-merc-sprite="${esc(m.sprite || m.id)}" style="min-width:40px;text-align:center"></span>
          <span style="text-align:left;flex:1"><b>${m.rarity === "MVP" ? "👑" : ""}${esc(m.name)}</b> Lv.${m.level || 1} <small>【${m.rarity}】${m.hp ? `HP ${m.hp}・` : ""}技能：${esc(mercSkillName(m))}</small></span>
          <span style="flex:none;font-size:11px;font-weight:800;color:${got ? "#2e7d32" : "#78909c"}">${got ? "✅已收集" : "未收集"}</span></div>`;
      });
    } else {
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
    }
    box.innerHTML = `<div style="font-weight:800;font-size:16px">📖 圖鑑管理員</div>
    <div style="font-size:12px">${tab === "monster" ? "怪物" : "卡片"}收集 ${collected}/${all}</div>
    <div style="margin:6px 0">
      <button data-dex-tab="monster" style="padding:7px 16px;border:0;border-radius:999px;font-weight:800;background:${tab === "monster" ? "#1565c0" : "#bbdefb"};color:${tab === "monster" ? "#fff" : "#1565c0"}">👾 怪物圖鑑</button>
      <button data-dex-tab="card" style="padding:7px 16px;border:0;border-radius:999px;font-weight:800;background:${tab === "card" ? "#1565c0" : "#bbdefb"};color:${tab === "card" ? "#fff" : "#1565c0"}">🃏 卡片圖鑑</button>
    </div>
    <div style="display:flex;gap:6px;justify-content:center;align-items:center">
      <input id="dex-q" placeholder="搜尋名字" value="${esc(query)}" style="flex:1;padding:7px 10px;border:1px solid #90caf9;border-radius:999px;font-size:13px">
      <button id="dex-owned" style="flex:none;padding:7px 12px;border:1px solid #1565c0;border-radius:999px;background:${onlyOwned ? "#1565c0" : "#fff"};color:${onlyOwned ? "#fff" : "#1565c0"};font-weight:800">只看已收集</button>
    </div>
    <div style="font-size:12px;margin-top:6px;text-align:left;max-height:46vh;overflow-y:auto">${rows.join("") || "<div style='text-align:center'>沒有符合的項目</div>"}</div>
    ${total > shown ? `<button id="dex-more" style="margin-top:6px;padding:7px 16px;border:0;border-radius:999px;background:#1565c0;color:#fff;font-weight:800">顯示更多（${shown}/${total}）</button>` : ""}
    <div style="font-size:11px;margin-top:4px">怪物收集＝擁有該傭兵或其卡片</div>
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
  return () => { mercBoxEl?.remove(); mercBoxEl = null; cardBoxEl?.remove(); cardBoxEl = null; dexBoxEl?.remove(); dexBoxEl = null; };
}
// 傭兵自動攻擊：戰鬥中每隻傭兵定時衝刺揮擊，傷害依稀有度與 Lv. 計算並跳傷害數字
const MERC_ATK = { "普通": 30, "稀有": 80, "史詩": 200, "傳說": 600, "MVP": 1200 };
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
function mercCastSkill(mp, m, i) {
  mercNorm(m);
  const fvSkill = mp.id.startsWith("fv_") ? (mp.id.endsWith("_s") ? ["櫻花亂舞", "🌸", 3] : mp.id.endsWith("_i") ? ["冰晶爆裂", "❄️", 4] : ["暗影突襲", "🌑", 5]) : null;
  const [skill, icon, mult] = MERC_SKILLS[mp.id] || fvSkill || [`${mp.name}重擊`, mp.rarity === "MVP" ? "👑" : "⚔️", mp.rarity === "MVP" ? 10 : mp.rarity === "傳說" ? 7 : mp.rarity === "史詩" ? 4.5 : mp.rarity === "稀有" ? 3 : 2];
  const dmg = Math.round((MERC_ATK[mp.rarity] || 30) * m.level * mult * (1 + m.alloc.skill * 0.25) * (0.9 + Math.random() * 0.2));
  // 範圍技能：技能點/等級越高範圍越大，打一群怪真扣血
  const radius = Math.min(460, 110 + m.alloc.skill * 28 + m.level * 2);
  let res = null; try { res = mercDamageFn?.(dmg, `${mp.name}「${skill}」`, radius); } catch {}
  mercGainExp(m, Math.min(18, (typeof res === "number" ? res : res?.dealt || dmg) / 400) + (res?.kills ? Math.min(36, res.kills * 12) : res?.killed ? 12 : 0), i);
  const u = mercUnits[i]; if (u) u.cast = 30; const x = (u?.x ?? mercPos.x) + 10, y = (u?.y ?? mercPos.y) - 40;
  // 範圍圈特效（大小隨技能範圍）
  const ringD = Math.round(Math.min(400, Math.max(130, radius * 0.85)));
  const ring = document.createElement("div");
  ring.style.cssText = `position:fixed;left:${x + 60 - ringD / 2}px;top:${y + 30 - ringD / 4}px;width:${ringD}px;height:${Math.round(ringD / 2)}px;border:4px solid rgba(255,213,79,.95);border-radius:50%;background:radial-gradient(ellipse,rgba(255,213,79,.28),rgba(123,31,162,.12) 60%,transparent 72%);box-shadow:0 0 24px rgba(255,213,79,.8),inset 0 0 24px rgba(255,213,79,.5);z-index:6;pointer-events:none;transform:scale(.35);opacity:1;transition:transform .5s ease-out,opacity .5s`;
  document.body.appendChild(ring);
  requestAnimationFrame(() => { ring.style.transform = "scale(1)"; ring.style.opacity = "0"; });
  setTimeout(() => ring.remove(), 650);
  const fx = document.createElement("div");
  fx.textContent = icon;
  fx.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:7;pointer-events:none;font-size:44px;filter:drop-shadow(0 0 12px gold);transition:transform .55s ease-out,opacity .55s`;
  document.body.appendChild(fx);
  requestAnimationFrame(() => { fx.style.transform = "translate(70px,-56px) scale(1.7) rotate(18deg)"; fx.style.opacity = "0.1"; });
  const tag = document.createElement("div");
  tag.textContent = `${mp.name}「${skill}」 ${dmg}${res?.hits > 1 ? ` ×${res.hits}隻` : ""}`;
  tag.style.cssText = `position:fixed;left:${x}px;top:${y - 44}px;z-index:8;pointer-events:none;font:900 16px system-ui,sans-serif;color:#fff;background:linear-gradient(180deg,#7b1fa2,#4a148c);border:2px solid #ffd54f;border-radius:999px;padding:3px 12px;box-shadow:0 4px 14px rgba(0,0,0,.5);transition:transform 1.1s ease-out,opacity 1.1s;white-space:nowrap`;
  document.body.appendChild(tag);
  requestAnimationFrame(() => { tag.style.transform = "translateY(-38px)"; tag.style.opacity = "0"; });
  setTimeout(() => { fx.remove(); tag.remove(); }, 1200);
}
let mercAtkTimer = null, mercDamageFn = null;
function mercAttackLoop() {
  if (typeof document === "undefined") return () => {};
  let rounds = 0;
  const strike = () => {
    rounds += 1;
    mercState.mercs.slice(0, MERC_MAX_BATTLE).forEach((m, i) => {
      const mp0 = mercFind(m.id);
      const skillEvery = Math.max(3, 5 - Math.floor((m.alloc?.skill || 0) / 3));
      if (mp0 && rounds % skillEvery === (i % skillEvery) + 1) setTimeout(() => mercCastSkill(mp0, m, i), i * 350);
      const mp = mercFind(m.id);
      if (!mp) return;
      setTimeout(() => {
        mercNorm(m);
        const crit = Math.random() < 0.15;
        const dmg = Math.round((MERC_ATK[mp.rarity] || 30) * m.level * (1 + m.alloc.atk * 0.15) * (0.85 + Math.random() * 0.3) * (crit ? 2 : 1));
        let res = null; try { res = mercDamageFn?.(dmg, `${mp.name}傭兵`); } catch {}
        mercGainExp(m, Math.min(18, (typeof res === "number" ? res : res?.dealt || dmg) / 400) + (res?.killed ? 12 : 0), i);
        const u = mercUnits[i]; if (u && u.lunge <= 0) u.lunge = 14; const x = (u?.x ?? mercPos.x) + 10, y = (u?.y ?? mercPos.y) - 30;
        const fx = document.createElement("div");
        fx.textContent = crit ? "💥" : "⚔️";
        fx.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:5;pointer-events:none;font-size:26px;transition:transform .28s ease-out,opacity .28s;transform:translate(0,0) rotate(-20deg)`;
        document.body.appendChild(fx);
        requestAnimationFrame(() => { fx.style.transform = "translate(46px,-34px) rotate(35deg) scale(1.25)"; fx.style.opacity = "0.15"; });
        const num = document.createElement("div");
        num.textContent = (crit ? "暴擊 " : "") + dmg;
        num.style.cssText = `position:fixed;left:${x + 34}px;top:${y - 30}px;z-index:6;pointer-events:none;font:900 ${crit ? 22 : 17}px system-ui,sans-serif;color:${crit ? "#ff5252" : "#ffe082"};text-shadow:0 2px 4px #000;transition:transform .8s ease-out,opacity .8s`;
        document.body.appendChild(num);
        requestAnimationFrame(() => { num.style.transform = "translateY(-42px)"; num.style.opacity = "0"; });
        setTimeout(() => { fx.remove(); num.remove(); }, 900);
      }, i * 260);
    });
  };
  strike();
  mercAtkTimer = setInterval(strike, 1400);
  return () => { if (mercAtkTimer) { clearInterval(mercAtkTimer); mercAtkTimer = null; } };
}

// ===== 仙境變體包：123 隻變體怪物（41 基礎怪 × 櫻舞/冰晶/暗影），進關卡波次與傭兵池 =====
const FV_ROWS = [
  ["fv_poring_s","poring","Sakura Poring","櫻舞波利",3,128,80,6,4,14,16758741,1.1,16748472],
  ["fv_poring_i","poring","Frost Poring","冰晶波利",10,438,66,14,12,14,10475775,1.2,7324671],
  ["fv_poring_d","poring","Shadow Poring","暗影波利",18,800,74,24,21,14,9072598,1.3,8081360],
  ["fv_lunatic_s","lunatic","Sakura Lunatic","櫻舞瘋兔",3,120,98,6,4,12,16758741,1.1,16748472],
  ["fv_lunatic_i","lunatic","Frost Lunatic","冰晶瘋兔",10,425,81,14,12,12,10475775,1.2,7324671],
  ["fv_lunatic_d","lunatic","Shadow Lunatic","暗影瘋兔",18,780,89,24,21,12,9072598,1.3,8081360],
  ["fv_fabre_s","fabre","Sakura Fabre","櫻舞綠棉蟲",4,136,69,7,4,13,16758741,1.1,16748472],
  ["fv_fabre_i","fabre","Frost Fabre","冰晶綠棉蟲",11,451,57,15,12,13,10475775,1.2,7324671],
  ["fv_fabre_d","fabre","Shadow Fabre","暗影綠棉蟲",19,820,63,26,21,13,9072598,1.3,8081360],
  ["fv_drops_s","drops","Sakura Drops","櫻舞土波利",4,152,83,8,6,14,16758741,1.1,16748472],
  ["fv_drops_i","drops","Frost Drops","冰晶土波利",11,477,68,17,14,14,10475775,1.2,7324671],
  ["fv_drops_d","drops","Shadow Drops","暗影土波利",19,860,76,28,25,14,9072598,1.3,8081360],
  ["fv_picky_s","picky","Sakura Picky","櫻舞小雞",5,144,103,7,6,12,16758741,1.1,16748472],
  ["fv_picky_i","picky","Frost Picky","冰晶小雞",12,464,86,15,14,12,10475775,1.2,7324671],
  ["fv_picky_d","picky","Shadow Picky","暗影小雞",20,840,94,26,25,12,9072598,1.3,8081360],
  ["fv_roda_frog_s","roda_frog","Sakura Roda Frog","櫻舞羅達蛙",5,168,90,8,6,15,16758741,1.1,16748472],
  ["fv_roda_frog_i","roda_frog","Frost Roda Frog","冰晶羅達蛙",12,503,74,17,14,15,10475775,1.2,7324671],
  ["fv_roda_frog_d","roda_frog","Shadow Roda Frog","暗影羅達蛙",20,900,82,28,25,15,9072598,1.3,8081360],
  ["fv_condor_s","condor","Sakura Condor","櫻舞禿鷹",6,184,124,10,7,16,16758741,1.1,16748472],
  ["fv_condor_i","condor","Frost Condor","冰晶禿鷹",13,529,103,19,17,16,10475775,1.2,7324671],
  ["fv_condor_d","condor","Shadow Condor","暗影禿鷹",21,940,113,30,28,16,9072598,1.3,8081360],
  ["fv_creamy_s","creamy","Sakura Creamy","櫻舞克瑞米",7,208,115,11,7,14,16758741,1.1,16748472],
  ["fv_creamy_i","creamy","Frost Creamy","冰晶克瑞米",14,568,95,20,17,14,10475775,1.2,7324671],
  ["fv_creamy_d","creamy","Shadow Creamy","暗影克瑞米",22,1000,105,32,28,14,9072598,1.3,8081360],
  ["fv_hornet_s","hornet","Sakura Hornet","櫻舞蜂兵",7,192,138,11,7,12,16758741,1.1,16748472],
  ["fv_hornet_i","hornet","Frost Hornet","冰晶蜂兵",14,542,114,20,17,12,10475775,1.2,7324671],
  ["fv_hornet_d","hornet","Shadow Hornet","暗影蜂兵",22,960,126,32,28,12,9072598,1.3,8081360],
  ["fv_rocker_s","rocker","Sakura Rocker","櫻舞搖滾蝗蟲",10,400,103,19,13,16,16758741,1.1,16748472],
  ["fv_rocker_i","rocker","Frost Rocker","冰晶搖滾蝗蟲",17,880,86,30,25,16,10475775,1.2,7324671],
  ["fv_rocker_d","rocker","Shadow Rocker","暗影搖滾蝗蟲",25,1480,94,46,40,16,9072598,1.3,8081360],
  ["fv_familiar_s","familiar","Sakura Familiar","櫻舞吸血蝙蝠",11,440,109,14,9,15,16758741,1.1,16748472],
  ["fv_familiar_i","familiar","Frost Familiar","冰晶吸血蝙蝠",18,945,90,23,19,15,10475775,1.2,7324671],
  ["fv_familiar_d","familiar","Shadow Familiar","暗影吸血蝙蝠",26,1580,100,37,32,15,9072598,1.3,8081360],
  ["fv_thief_bug_s","thief_bug","Sakura Thief Bug","櫻舞盜蟲",11,488,103,15,9,15,16758741,1.1,16748472],
  ["fv_thief_bug_i","thief_bug","Frost Thief Bug","冰晶盜蟲",18,1023,86,25,19,15,10475775,1.2,7324671],
  ["fv_thief_bug_d","thief_bug","Shadow Thief Bug","暗影盜蟲",26,1700,94,39,32,15,9072598,1.3,8081360],
  ["fv_tarou_s","tarou","Sakura Tarou","櫻舞白鼠",12,536,98,15,11,13,16758741,1.1,16748472],
  ["fv_tarou_i","tarou","Frost Tarou","冰晶白鼠",19,1101,81,25,22,13,10475775,1.2,7324671],
  ["fv_tarou_d","tarou","Shadow Tarou","暗影白鼠",27,1820,89,39,36,13,9072598,1.3,8081360],
  ["fv_plankton_s","plankton","Sakura Plankton","櫻舞漂浮蟲",12,608,69,16,11,16,16758741,1.1,16748472],
  ["fv_plankton_i","plankton","Frost Plankton","冰晶漂浮蟲",19,1218,57,27,22,16,10475775,1.2,7324671],
  ["fv_plankton_d","plankton","Shadow Plankton","暗影漂浮蟲",27,2000,63,41,36,16,9072598,1.3,8081360],
  ["fv_kukre_s","kukre","Sakura Kukre","櫻舞庫克雷",15,976,86,14,9,13,16758741,1.1,16748472],
  ["fv_kukre_i","kukre","Frost Kukre","冰晶庫克雷",22,1816,71,23,19,13,10475775,1.2,7324671],
  ["fv_kukre_d","kukre","Shadow Kukre","暗影庫克雷",30,2920,79,37,32,13,9072598,1.3,8081360],
  ["fv_marina_s","marina","Sakura Marina","櫻舞水母",15,1072,69,15,9,14,16758741,1.1,16748472],
  ["fv_marina_i","marina","Frost Marina","冰晶水母",22,1972,57,25,19,14,10475775,1.2,7324671],
  ["fv_marina_d","marina","Shadow Marina","暗影水母",30,3160,63,39,32,14,9072598,1.3,8081360],
  ["fv_whisper_s","whisper","Sakura Whisper","櫻舞白幽靈",16,1024,121,19,13,15,16758741,1.1,16748472],
  ["fv_whisper_i","whisper","Frost Whisper","冰晶白幽靈",23,1894,100,30,25,15,10475775,1.2,7324671],
  ["fv_whisper_d","whisper","Shadow Whisper","暗影白幽靈",31,3040,110,46,40,15,9072598,1.3,8081360],
  ["fv_vadon_s","vadon","Sakura Vadon","櫻舞螃蟹",18,1392,80,18,13,15,16758741,1.1,16748472],
  ["fv_vadon_i","vadon","Frost Vadon","冰晶螃蟹",25,2492,66,28,25,15,10475775,1.2,7324671],
  ["fv_vadon_d","vadon","Shadow Vadon","暗影螃蟹",33,3960,74,43,40,15,9072598,1.3,8081360],
  ["fv_phen_s","phen","Sakura Phen","櫻舞劍魚",20,1840,144,22,15,16,16758741,1.1,16748472],
  ["fv_phen_i","phen","Frost Phen","冰晶劍魚",27,3220,119,33,27,16,10475775,1.2,7324671],
  ["fv_phen_d","phen","Shadow Phen","暗影劍魚",35,5080,131,50,44,16,9072598,1.3,8081360],
  ["fv_obeaune_s","obeaune","Sakura Obeaune","櫻舞人魚",20,2000,115,22,15,16,16758741,1.1,16748472],
  ["fv_obeaune_i","obeaune","Frost Obeaune","冰晶人魚",27,3480,95,33,27,16,10475775,1.2,7324671],
  ["fv_obeaune_d","obeaune","Shadow Obeaune","暗影人魚",35,5480,105,50,44,16,9072598,1.3,8081360],
  ["fv_spore_s","spore","Sakura Spore","櫻舞魔菇",23,1408,75,18,13,15,16758741,1.1,16748472],
  ["fv_spore_i","spore","Frost Spore","冰晶魔菇",30,2518,62,28,25,15,10475775,1.2,7324671],
  ["fv_spore_d","spore","Shadow Spore","暗影魔菇",38,4000,68,43,40,15,9072598,1.3,8081360],
  ["fv_willow_s","willow","Sakura Willow","櫻舞樹精",23,1456,63,18,13,18,16758741,1.1,16748472],
  ["fv_willow_i","willow","Frost Willow","冰晶樹精",30,2596,52,28,25,18,10475775,1.2,7324671],
  ["fv_willow_d","willow","Shadow Willow","暗影樹精",38,4120,58,43,40,18,9072598,1.3,8081360],
  ["fv_poporing_s","poporing","Sakura Poporing","櫻舞波波利",23,1424,90,19,13,14,16758741,1.1,16748472],
  ["fv_poporing_i","poporing","Frost Poporing","冰晶波波利",30,2544,74,30,25,14,10475775,1.2,7324671],
  ["fv_poporing_d","poporing","Shadow Poporing","暗影波波利",38,4040,82,46,40,14,9072598,1.3,8081360],
  ["fv_smokie_s","smokie","Sakura Smokie","櫻舞狸貓",25,2240,115,24,16,15,16758741,1.1,16748472],
  ["fv_smokie_i","smokie","Frost Smokie","冰晶狸貓",32,3870,95,36,30,15,10475775,1.2,7324671],
  ["fv_smokie_d","smokie","Shadow Smokie","暗影狸貓",40,6080,105,54,47,15,9072598,1.3,8081360],
  ["fv_wolf_s","wolf","Sakura Wolf","櫻舞狼",25,2320,147,25,18,18,16758741,1.1,16748472],
  ["fv_wolf_i","wolf","Frost Wolf","冰晶狼",32,4000,122,38,32,18,10475775,1.2,7324671],
  ["fv_wolf_d","wolf","Shadow Wolf","暗影狼",40,6280,134,57,51,18,9072598,1.3,8081360],
  ["fv_dokebi_s","dokebi","Sakura Dokebi","櫻舞土人",27,3120,132,34,25,16,16758741,1.1,16748472],
  ["fv_dokebi_i","dokebi","Frost Dokebi","冰晶土人",34,5300,109,49,43,16,10475775,1.2,7324671],
  ["fv_dokebi_d","dokebi","Shadow Dokebi","暗影土人",42,8280,121,72,66,16,9072598,1.3,8081360],
  ["fv_nine_tail_s","nine_tail","Sakura Nine Tail","櫻舞九尾狐",27,3440,144,37,27,18,16758741,1.1,16748472],
  ["fv_nine_tail_i","nine_tail","Frost Nine Tail","冰晶九尾狐",34,5820,119,52,45,18,10475775,1.2,7324671],
  ["fv_nine_tail_d","nine_tail","Shadow Nine Tail","暗影九尾狐",42,9080,131,76,70,18,9072598,1.3,8081360],
  ["fv_zombie_s","zombie","Sakura Zombie","櫻舞腐屍",28,4680,63,38,29,18,16758741,1.1,16748472],
  ["fv_zombie_i","zombie","Frost Zombie","冰晶腐屍",35,7835,52,54,48,18,10475775,1.2,7324671],
  ["fv_zombie_d","zombie","Shadow Zombie","暗影腐屍",43,12180,58,79,74,18,9072598,1.3,8081360],
  ["fv_skeleton_s","skeleton","Sakura Skeleton","櫻舞邪骸戰士",28,4496,109,38,29,16,16758741,1.1,16748472],
  ["fv_skeleton_i","skeleton","Frost Skeleton","冰晶邪骸戰士",35,7536,90,54,48,16,10475775,1.2,7324671],
  ["fv_skeleton_d","skeleton","Shadow Skeleton","暗影邪骸戰士",43,11720,100,79,74,16,9072598,1.3,8081360],
  ["fv_leaf_cat_s","leaf_cat","Sakura Leaf Cat","櫻舞群葉貓",28,4080,155,37,29,15,16758741,1.1,16748472],
  ["fv_leaf_cat_i","leaf_cat","Frost Leaf Cat","冰晶群葉貓",35,6860,128,52,48,15,10475775,1.2,7324671],
  ["fv_leaf_cat_d","leaf_cat","Shadow Leaf Cat","暗影群葉貓",43,10680,142,76,74,15,9072598,1.3,8081360],
  ["fv_munak_s","munak","Sakura Munak","櫻舞殭屍",30,5744,98,44,34,16,16758741,1.1,16748472],
  ["fv_munak_i","munak","Frost Munak","冰晶殭屍",37,9564,81,60,56,16,10475775,1.2,7324671],
  ["fv_munak_d","munak","Shadow Munak","暗影殭屍",45,14840,89,87,85,16,9072598,1.3,8081360],
  ["fv_sohee_s","sohee","Sakura Sohee","櫻舞鬼女",31,6120,109,46,36,16,16758741,1.1,16748472],
  ["fv_sohee_i","sohee","Frost Sohee","冰晶鬼女",38,10175,90,63,58,16,10475775,1.2,7324671],
  ["fv_sohee_d","sohee","Shadow Sohee","暗影鬼女",46,15780,100,92,89,16,9072598,1.3,8081360],
  ["fv_horong_s","horong","Sakura Horong","櫻舞鬼火",32,3104,161,41,31,13,16758741,1.1,16748472],
  ["fv_horong_i","horong","Frost Horong","冰晶鬼火",39,5274,133,57,51,13,10475775,1.2,7324671],
  ["fv_horong_d","horong","Shadow Horong","暗影鬼火",47,8240,147,83,78,13,9072598,1.3,8081360],
  ["fv_orc_warrior_s","orc_warrior","Sakura Orc Warrior","櫻舞獸人戰士",33,6320,99,49,38,20,16758741,1.1,16748472],
  ["fv_orc_warrior_i","orc_warrior","Frost Orc Warrior","冰晶獸人戰士",40,10500,82,67,61,20,10475775,1.2,7324671],
  ["fv_orc_warrior_d","orc_warrior","Shadow Orc Warrior","暗影獸人戰士",48,16280,90,96,93,20,9072598,1.3,8081360],
  ["fv_coco_s","coco","Sakura Coco","櫻舞可可",33,6000,121,48,38,15,16758741,1.1,16748472],
  ["fv_coco_i","coco","Frost Coco","冰晶可可",40,9980,100,65,61,15,10475775,1.2,7324671],
  ["fv_coco_d","coco","Shadow Coco","暗影可可",48,15480,110,94,93,15,9072598,1.3,8081360],
  ["fv_petite_s","petite","Sakura Petite","櫻舞小龍",33,6480,98,49,38,18,16758741,1.1,16748472],
  ["fv_petite_i","petite","Frost Petite","冰晶小龍",40,10760,81,67,61,18,10475775,1.2,7324671],
  ["fv_petite_d","petite","Shadow Petite","暗影小龍",48,16680,89,96,93,18,9072598,1.3,8081360],
  ["fv_orc_lady_s","orc_lady","Sakura Orc Lady","櫻舞獸人女戰士",34,5680,124,46,38,17,16758741,1.1,16748472],
  ["fv_orc_lady_i","orc_lady","Frost Orc Lady","冰晶獸人女戰士",41,9460,103,63,61,17,10475775,1.2,7324671],
  ["fv_orc_lady_d","orc_lady","Shadow Orc Lady","暗影獸人女戰士",49,14680,113,92,93,17,9072598,1.3,8081360],
  ["fv_argos_s","argos","Sakura Argos","櫻舞毒蜘蛛",34,6640,126,51,40,18,16758741,1.1,16748472],
  ["fv_argos_i","argos","Frost Argos","冰晶毒蜘蛛",41,11020,104,70,64,18,10475775,1.2,7324671],
  ["fv_argos_d","argos","Shadow Argos","暗影毒蜘蛛",49,17080,116,101,97,18,9072598,1.3,8081360],
  ["fv_kobold_s","kobold","Sakura Kobold","櫻舞大斧犬妖",35,7280,115,54,42,17,16758741,1.1,16748472],
  ["fv_kobold_i","kobold","Frost Kobold","冰晶大斧犬妖",42,12060,95,73,66,17,10475775,1.2,7324671],
  ["fv_kobold_d","kobold","Shadow Kobold","暗影大斧犬妖",50,18680,105,105,101,17,9072598,1.3,8081360],
  ["fv_argiope_s","argiope","Sakura Argiope","櫻舞巨蜈蚣",36,9040,86,58,45,24,16758741,1.1,16748472],
  ["fv_argiope_i","argiope","Frost Argiope","冰晶巨蜈蚣",43,14920,71,78,71,24,10475775,1.2,7324671],
  ["fv_argiope_d","argiope","Shadow Argiope","暗影巨蜈蚣",51,23080,79,112,108,24,9072598,1.3,8081360],
  ["fv_baphomet_jr_s","baphomet_jr","Sakura Baphomet Jr.","櫻舞小巴風特",52,8880,129,54,49,18,16758741,1.1,16748472],
  ["fv_baphomet_jr_i","baphomet_jr","Frost Baphomet Jr.","冰晶小巴風特",59,14660,106,73,77,18,10475775,1.2,7324671],
  ["fv_baphomet_jr_d","baphomet_jr","Shadow Baphomet Jr.","暗影小巴風特",67,22680,118,105,116,18,9072598,1.3,8081360]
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
// ===== 星夜/月華/星淵 300 隻原創仙境風怪物（100 基礎 × 3 系）=====
const SX_ROWS = [
  ["sx_poring_s", "poring", "Starfall Poring", "星夜波利", 3, 234, 68, 9, 8, 13, 16761023, 1.12, 16752767],
  ["sx_poring_i", "poring", "Moonveil Poring", "月華波利", 10, 900, 79, 20, 20, 13, 8312063, 1.22, 7324671],
  ["sx_poring_d", "poring", "Starabyss Poring", "星淵波利", 18, 2190, 90, 32, 34, 13, 12806271, 1.32, 9072598],
  ["sx_lunatic_s", "lunatic", "Starfall Lunatic", "星夜瘋兔", 4, 302, 75, 10, 10, 14, 16761023, 1.12, 16752767],
  ["sx_lunatic_i", "lunatic", "Moonveil Lunatic", "月華瘋兔", 11, 1030, 86, 21, 22, 14, 8312063, 1.22, 7324671],
  ["sx_lunatic_d", "lunatic", "Starabyss Lunatic", "星淵瘋兔", 19, 2390, 97, 33, 35, 14, 12806271, 1.32, 9072598],
  ["sx_fabre_s", "fabre", "Starfall Fabre", "星夜綠棉蟲", 4, 302, 82, 10, 10, 15, 16761023, 1.12, 16752767],
  ["sx_fabre_i", "fabre", "Moonveil Fabre", "月華綠棉蟲", 11, 1030, 93, 21, 22, 15, 8312063, 1.22, 7324671],
  ["sx_fabre_d", "fabre", "Starabyss Fabre", "星淵綠棉蟲", 19, 2390, 104, 33, 35, 15, 12806271, 1.32, 9072598],
  ["sx_drops_s", "drops", "Starfall Drops", "星夜土波利", 5, 380, 89, 12, 12, 16, 16761023, 1.12, 16752767],
  ["sx_drops_i", "drops", "Moonveil Drops", "月華土波利", 12, 1170, 100, 23, 23, 16, 8312063, 1.22, 7324671],
  ["sx_drops_d", "drops", "Starabyss Drops", "星淵土波利", 20, 2600, 111, 35, 37, 16, 12806271, 1.32, 9072598],
  ["sx_chonchon_s", "chonchon", "Starfall Chonchon", "星夜小蠅", 5, 380, 96, 12, 12, 17, 16761023, 1.12, 16752767],
  ["sx_chonchon_i", "chonchon", "Moonveil Chonchon", "月華小蠅", 12, 1170, 107, 23, 23, 17, 8312063, 1.22, 7324671],
  ["sx_chonchon_d", "chonchon", "Starabyss Chonchon", "星淵小蠅", 20, 2600, 118, 35, 37, 17, 12806271, 1.32, 9072598],
  ["sx_rocker_s", "rocker", "Starfall Rocker", "星夜搖滾蝗蟲", 6, 466, 103, 13, 13, 18, 16761023, 1.12, 16752767],
  ["sx_rocker_i", "rocker", "Moonveil Rocker", "月華搖滾蝗蟲", 13, 1318, 114, 24, 25, 18, 8312063, 1.22, 7324671],
  ["sx_rocker_d", "rocker", "Starabyss Rocker", "星淵搖滾蝗蟲", 21, 2818, 73, 37, 39, 18, 12806271, 1.32, 9072598],
  ["sx_willow_s", "willow", "Starfall Willow", "星夜樹精", 6, 466, 110, 13, 13, 19, 16761023, 1.12, 16752767],
  ["sx_willow_i", "willow", "Moonveil Willow", "月華樹精", 13, 1318, 69, 24, 25, 19, 8312063, 1.22, 7324671],
  ["sx_willow_d", "willow", "Starabyss Willow", "星淵樹精", 21, 2818, 80, 37, 39, 19, 12806271, 1.32, 9072598],
  ["sx_condor_s", "condor", "Starfall Condor", "星夜禿鷹", 7, 562, 117, 15, 15, 20, 16761023, 1.12, 16752767],
  ["sx_condor_i", "condor", "Moonveil Condor", "月華禿鷹", 14, 1474, 76, 26, 27, 20, 8312063, 1.22, 7324671],
  ["sx_condor_d", "condor", "Starabyss Condor", "星淵禿鷹", 22, 3046, 87, 38, 40, 20, 12806271, 1.32, 9072598],
  ["sx_spore_s", "spore", "Starfall Spore", "星夜魔菇", 7, 562, 72, 15, 15, 13, 16761023, 1.12, 16752767],
  ["sx_spore_i", "spore", "Moonveil Spore", "月華魔菇", 14, 1474, 83, 26, 27, 13, 8312063, 1.22, 7324671],
  ["sx_spore_d", "spore", "Starabyss Spore", "星淵魔菇", 22, 3046, 94, 38, 40, 13, 12806271, 1.32, 9072598],
  ["sx_poporing_s", "poporing", "Starfall Poporing", "星夜波波利", 8, 666, 79, 16, 17, 14, 16761023, 1.12, 16752767],
  ["sx_poporing_i", "poporing", "Moonveil Poporing", "月華波波利", 15, 1640, 90, 27, 28, 14, 8312063, 1.22, 7324671],
  ["sx_poporing_d", "poporing", "Starabyss Poporing", "星淵波波利", 23, 3282, 101, 40, 42, 14, 12806271, 1.32, 9072598],
  ["sx_savage_babe_s", "savage_babe", "Starfall Savage Babe", "星夜野豬寶寶", 8, 666, 86, 16, 17, 15, 16761023, 1.12, 16752767],
  ["sx_savage_babe_i", "savage_babe", "Moonveil Savage Babe", "月華野豬寶寶", 15, 1640, 97, 27, 28, 15, 8312063, 1.22, 7324671],
  ["sx_savage_babe_d", "savage_babe", "Starabyss Savage Babe", "星淵野豬寶寶", 23, 3282, 108, 40, 42, 15, 12806271, 1.32, 9072598],
  ["sx_smokie_s", "smokie", "Starfall Smokie", "星夜狸貓", 9, 778, 93, 18, 18, 16, 16761023, 1.12, 16752767],
  ["sx_smokie_i", "smokie", "Moonveil Smokie", "月華狸貓", 16, 1814, 104, 29, 30, 16, 8312063, 1.22, 7324671],
  ["sx_smokie_d", "smokie", "Starabyss Smokie", "星淵狸貓", 24, 3526, 115, 41, 44, 16, 12806271, 1.32, 9072598],
  ["sx_wolf_s", "wolf", "Starfall Wolf", "星夜狼", 9, 778, 100, 18, 18, 17, 16761023, 1.12, 16752767],
  ["sx_wolf_i", "wolf", "Moonveil Wolf", "月華狼", 16, 1814, 111, 29, 30, 17, 8312063, 1.22, 7324671],
  ["sx_wolf_d", "wolf", "Starabyss Wolf", "星淵狼", 24, 3526, 70, 41, 44, 17, 12806271, 1.32, 9072598],
  ["sx_goblin_s", "goblin", "Starfall Goblin", "星夜哥布林", 10, 900, 107, 20, 20, 18, 16761023, 1.12, 16752767],
  ["sx_goblin_i", "goblin", "Moonveil Goblin", "月華哥布林", 17, 1998, 118, 30, 32, 18, 8312063, 1.22, 7324671],
  ["sx_goblin_d", "goblin", "Starabyss Goblin", "星淵哥布林", 25, 3780, 77, 43, 46, 18, 12806271, 1.32, 9072598],
  ["sx_kobold_s", "kobold", "Starfall Kobold", "星夜大斧犬妖", 10, 900, 114, 20, 20, 19, 16761023, 1.12, 16752767],
  ["sx_kobold_i", "kobold", "Moonveil Kobold", "月華大斧犬妖", 17, 1998, 73, 30, 32, 19, 8312063, 1.22, 7324671],
  ["sx_kobold_d", "kobold", "Starabyss Kobold", "星淵大斧犬妖", 25, 3780, 84, 43, 46, 19, 12806271, 1.32, 9072598],
  ["sx_zombie_s", "zombie", "Starfall Zombie", "星夜腐屍", 11, 1030, 69, 21, 22, 20, 16761023, 1.12, 16752767],
  ["sx_zombie_i", "zombie", "Moonveil Zombie", "月華腐屍", 18, 2190, 80, 32, 34, 20, 8312063, 1.22, 7324671],
  ["sx_zombie_d", "zombie", "Starabyss Zombie", "星淵腐屍", 26, 4042, 91, 44, 47, 20, 12806271, 1.32, 9072598],
  ["sx_pupa_s", "pupa", "Starfall Pupa", "星夜蟲蛹", 11, 1030, 76, 21, 22, 13, 16761023, 1.12, 16752767],
  ["sx_pupa_i", "pupa", "Moonveil Pupa", "月華蟲蛹", 18, 2190, 87, 32, 34, 13, 8312063, 1.22, 7324671],
  ["sx_pupa_d", "pupa", "Starabyss Pupa", "星淵蟲蛹", 26, 4042, 98, 44, 47, 13, 12806271, 1.32, 9072598],
  ["sx_picky_s", "picky", "Starfall Picky", "星夜小雞", 12, 1170, 83, 23, 23, 14, 16761023, 1.12, 16752767],
  ["sx_picky_i", "picky", "Moonveil Picky", "月華小雞", 19, 2390, 94, 33, 35, 14, 8312063, 1.22, 7324671],
  ["sx_picky_d", "picky", "Starabyss Picky", "星淵小雞", 27, 4314, 105, 46, 49, 14, 12806271, 1.32, 9072598],
  ["sx_peco_egg_s", "peco_egg", "Starfall Peco Egg", "星夜鳥蛋", 12, 1170, 90, 23, 23, 15, 16761023, 1.12, 16752767],
  ["sx_peco_egg_i", "peco_egg", "Moonveil Peco Egg", "月華鳥蛋", 19, 2390, 101, 33, 35, 15, 8312063, 1.22, 7324671],
  ["sx_peco_egg_d", "peco_egg", "Starabyss Peco Egg", "星淵鳥蛋", 27, 4314, 112, 46, 49, 15, 12806271, 1.32, 9072598],
  ["sx_thief_bug_egg_s", "thief_bug_egg", "Starfall Thief Bug Egg", "星夜盜蟲卵", 13, 1318, 97, 24, 25, 16, 16761023, 1.12, 16752767],
  ["sx_thief_bug_egg_i", "thief_bug_egg", "Moonveil Thief Bug Egg", "月華盜蟲卵", 20, 2600, 108, 35, 37, 16, 8312063, 1.22, 7324671],
  ["sx_thief_bug_egg_d", "thief_bug_egg", "Starabyss Thief Bug Egg", "星淵盜蟲卵", 28, 4594, 119, 47, 51, 16, 12806271, 1.32, 9072598],
  ["sx_hornet_s", "hornet", "Starfall Hornet", "星夜蜂兵", 13, 1318, 104, 24, 25, 17, 16761023, 1.12, 16752767],
  ["sx_hornet_i", "hornet", "Moonveil Hornet", "月華蜂兵", 20, 2600, 115, 35, 37, 17, 8312063, 1.22, 7324671],
  ["sx_hornet_d", "hornet", "Starabyss Hornet", "星淵蜂兵", 28, 4594, 74, 47, 51, 17, 12806271, 1.32, 9072598],
  ["sx_familiar_s", "familiar", "Starfall Familiar", "星夜吸血蝙蝠", 14, 1474, 111, 26, 27, 18, 16761023, 1.12, 16752767],
  ["sx_familiar_i", "familiar", "Moonveil Familiar", "月華吸血蝙蝠", 21, 2818, 70, 37, 39, 18, 8312063, 1.22, 7324671],
  ["sx_familiar_d", "familiar", "Starabyss Familiar", "星淵吸血蝙蝠", 29, 4882, 81, 49, 52, 18, 12806271, 1.32, 9072598],
  ["sx_baby_desert_wolf_s", "baby_desert_wolf", "Starfall Baby Desert Wolf", "星夜沙漠幼狼", 14, 1474, 118, 26, 27, 19, 16761023, 1.12, 16752767],
  ["sx_baby_desert_wolf_i", "baby_desert_wolf", "Moonveil Baby Desert Wolf", "月華沙漠幼狼", 21, 2818, 77, 37, 39, 19, 8312063, 1.22, 7324671],
  ["sx_baby_desert_wolf_d", "baby_desert_wolf", "Starabyss Baby Desert Wolf", "星淵沙漠幼狼", 29, 4882, 88, 49, 52, 19, 12806271, 1.32, 9072598],
  ["sx_plankton_s", "plankton", "Starfall Plankton", "星夜漂浮蟲", 15, 1640, 73, 27, 28, 20, 16761023, 1.12, 16752767],
  ["sx_plankton_i", "plankton", "Moonveil Plankton", "月華漂浮蟲", 22, 3046, 84, 38, 40, 20, 8312063, 1.22, 7324671],
  ["sx_plankton_d", "plankton", "Starabyss Plankton", "星淵漂浮蟲", 30, 5180, 95, 50, 54, 20, 12806271, 1.32, 9072598],
  ["sx_thief_bug_s", "thief_bug", "Starfall Thief Bug", "星夜盜蟲", 15, 1640, 80, 27, 28, 13, 16761023, 1.12, 16752767],
  ["sx_thief_bug_i", "thief_bug", "Moonveil Thief Bug", "月華盜蟲", 22, 3046, 91, 38, 40, 13, 8312063, 1.22, 7324671],
  ["sx_thief_bug_d", "thief_bug", "Starabyss Thief Bug", "星淵盜蟲", 30, 5180, 102, 50, 54, 13, 12806271, 1.32, 9072598],
  ["sx_thief_bug_female_s", "thief_bug_female", "Starfall Thief Bug Female", "星夜雌盜蟲", 16, 1814, 87, 29, 30, 14, 16761023, 1.12, 16752767],
  ["sx_thief_bug_female_i", "thief_bug_female", "Moonveil Thief Bug Female", "月華雌盜蟲", 23, 3282, 98, 40, 42, 14, 8312063, 1.22, 7324671],
  ["sx_thief_bug_female_d", "thief_bug_female", "Starabyss Thief Bug Female", "星淵雌盜蟲", 31, 5486, 109, 52, 56, 14, 12806271, 1.32, 9072598],
  ["sx_hydra_s", "hydra", "Starfall Hydra", "星夜九頭蛇", 16, 1814, 94, 29, 30, 15, 16761023, 1.12, 16752767],
  ["sx_hydra_i", "hydra", "Moonveil Hydra", "月華九頭蛇", 23, 3282, 105, 40, 42, 15, 8312063, 1.22, 7324671],
  ["sx_hydra_d", "hydra", "Starabyss Hydra", "星淵九頭蛇", 31, 5486, 116, 52, 56, 15, 12806271, 1.32, 9072598],
  ["sx_marina_s", "marina", "Starfall Marina", "星夜水母", 17, 1998, 101, 30, 32, 16, 16761023, 1.12, 16752767],
  ["sx_marina_i", "marina", "Moonveil Marina", "月華水母", 24, 3526, 112, 41, 44, 16, 8312063, 1.22, 7324671],
  ["sx_marina_d", "marina", "Starabyss Marina", "星淵水母", 32, 5802, 71, 54, 57, 16, 12806271, 1.32, 9072598],
  ["sx_kukre_s", "kukre", "Starfall Kukre", "星夜庫克雷", 17, 1998, 108, 30, 32, 17, 16761023, 1.12, 16752767],
  ["sx_kukre_i", "kukre", "Moonveil Kukre", "月華庫克雷", 24, 3526, 119, 41, 44, 17, 8312063, 1.22, 7324671],
  ["sx_kukre_d", "kukre", "Starabyss Kukre", "星淵庫克雷", 32, 5802, 78, 54, 57, 17, 12806271, 1.32, 9072598],
  ["sx_sword_fish_s", "sword_fish", "Starfall Sword Fish", "星夜劍魚", 18, 2190, 115, 32, 34, 18, 16761023, 1.12, 16752767],
  ["sx_sword_fish_i", "sword_fish", "Moonveil Sword Fish", "月華劍魚", 25, 3780, 74, 43, 46, 18, 8312063, 1.22, 7324671],
  ["sx_sword_fish_d", "sword_fish", "Starabyss Sword Fish", "星淵劍魚", 33, 6126, 85, 55, 59, 18, 12806271, 1.32, 9072598],
  ["sx_whisper_s", "whisper", "Starfall Whisper", "星夜白幽靈", 18, 2190, 70, 32, 34, 19, 16761023, 1.12, 16752767],
  ["sx_whisper_i", "whisper", "Moonveil Whisper", "月華白幽靈", 25, 3780, 81, 43, 46, 19, 8312063, 1.22, 7324671],
  ["sx_whisper_d", "whisper", "Starabyss Whisper", "星淵白幽靈", 33, 6126, 92, 55, 59, 19, 12806271, 1.32, 9072598],
  ["sx_snake_s", "snake", "Starfall Snake", "星夜蛇", 19, 2390, 77, 33, 35, 20, 16761023, 1.12, 16752767],
  ["sx_snake_i", "snake", "Moonveil Snake", "月華蛇", 26, 4042, 88, 44, 47, 20, 8312063, 1.22, 7324671],
  ["sx_snake_d", "snake", "Starabyss Snake", "星淵蛇", 34, 6458, 99, 57, 61, 20, 12806271, 1.32, 9072598],
  ["sx_worm_tail_s", "worm_tail", "Starfall Worm Tail", "星夜蟲尾", 19, 2390, 84, 33, 35, 13, 16761023, 1.12, 16752767],
  ["sx_worm_tail_i", "worm_tail", "Moonveil Worm Tail", "月華蟲尾", 26, 4042, 95, 44, 47, 13, 8312063, 1.22, 7324671],
  ["sx_worm_tail_d", "worm_tail", "Starabyss Worm Tail", "星淵蟲尾", 34, 6458, 106, 57, 61, 13, 12806271, 1.32, 9072598],
  ["sx_poison_spore_s", "poison_spore", "Starfall Poison Spore", "星夜毒魔菇", 20, 2600, 91, 35, 37, 14, 16761023, 1.12, 16752767],
  ["sx_poison_spore_i", "poison_spore", "Moonveil Poison Spore", "月華毒魔菇", 27, 4314, 102, 46, 49, 14, 8312063, 1.22, 7324671],
  ["sx_poison_spore_d", "poison_spore", "Starabyss Poison Spore", "星淵毒魔菇", 35, 6800, 113, 58, 62, 14, 12806271, 1.32, 9072598],
  ["sx_elder_willow_s", "elder_willow", "Starfall Elder Willow", "星夜老樹精", 20, 2600, 98, 35, 37, 15, 16761023, 1.12, 16752767],
  ["sx_elder_willow_i", "elder_willow", "Moonveil Elder Willow", "月華老樹精", 27, 4314, 109, 46, 49, 15, 8312063, 1.22, 7324671],
  ["sx_elder_willow_d", "elder_willow", "Starabyss Elder Willow", "星淵老樹精", 35, 6800, 68, 58, 62, 15, 12806271, 1.32, 9072598],
  ["sx_dragon_tail_s", "dragon_tail", "Starfall Dragon Tail", "星夜龍尾蟲", 21, 2818, 105, 37, 39, 16, 16761023, 1.12, 16752767],
  ["sx_dragon_tail_i", "dragon_tail", "Moonveil Dragon Tail", "月華龍尾蟲", 28, 4594, 116, 47, 51, 16, 8312063, 1.22, 7324671],
  ["sx_dragon_tail_d", "dragon_tail", "Starabyss Dragon Tail", "星淵龍尾蟲", 36, 7150, 75, 60, 64, 16, 12806271, 1.32, 9072598],
  ["sx_bigfoot_s", "bigfoot", "Starfall Bigfoot", "星夜大腳熊", 21, 2818, 112, 37, 39, 17, 16761023, 1.12, 16752767],
  ["sx_bigfoot_i", "bigfoot", "Moonveil Bigfoot", "月華大腳熊", 28, 4594, 71, 47, 51, 17, 8312063, 1.22, 7324671],
  ["sx_bigfoot_d", "bigfoot", "Starabyss Bigfoot", "星淵大腳熊", 36, 7150, 82, 60, 64, 17, 12806271, 1.32, 9072598],
  ["sx_nine_tail_s", "nine_tail", "Starfall Nine Tail", "星夜九尾狐", 22, 3046, 119, 38, 40, 18, 16761023, 1.12, 16752767],
  ["sx_nine_tail_i", "nine_tail", "Moonveil Nine Tail", "月華九尾狐", 29, 4882, 78, 49, 52, 18, 8312063, 1.22, 7324671],
  ["sx_nine_tail_d", "nine_tail", "Starabyss Nine Tail", "星淵九尾狐", 37, 7510, 89, 61, 66, 18, 12806271, 1.32, 9072598],
  ["sx_dokebi_s", "dokebi", "Starfall Dokebi", "星夜土人", 22, 3046, 74, 38, 40, 19, 16761023, 1.12, 16752767],
  ["sx_dokebi_i", "dokebi", "Moonveil Dokebi", "月華土人", 29, 4882, 85, 49, 52, 19, 8312063, 1.22, 7324671],
  ["sx_dokebi_d", "dokebi", "Starabyss Dokebi", "星淵土人", 37, 7510, 96, 61, 66, 19, 12806271, 1.32, 9072598],
  ["sx_skeleton_s", "skeleton", "Starfall Skeleton", "星夜邪骸戰士", 23, 3282, 81, 40, 42, 20, 16761023, 1.12, 16752767],
  ["sx_skeleton_i", "skeleton", "Moonveil Skeleton", "月華邪骸戰士", 30, 5180, 92, 50, 54, 20, 8312063, 1.22, 7324671],
  ["sx_skeleton_d", "skeleton", "Starabyss Skeleton", "星淵邪骸戰士", 38, 7878, 103, 63, 68, 20, 12806271, 1.32, 9072598],
  ["sx_skel_archer_s", "skel_archer", "Starfall Skel Archer", "星夜邪骸弓箭手", 23, 3282, 88, 40, 42, 13, 16761023, 1.12, 16752767],
  ["sx_skel_archer_i", "skel_archer", "Moonveil Skel Archer", "月華邪骸弓箭手", 30, 5180, 99, 50, 54, 13, 8312063, 1.22, 7324671],
  ["sx_skel_archer_d", "skel_archer", "Starabyss Skel Archer", "星淵邪骸弓箭手", 38, 7878, 110, 63, 68, 13, 12806271, 1.32, 9072598],
  ["sx_skel_soldier_s", "skel_soldier", "Starfall Skel Soldier", "星夜邪骸士兵", 24, 3526, 95, 41, 44, 14, 16761023, 1.12, 16752767],
  ["sx_skel_soldier_i", "skel_soldier", "Moonveil Skel Soldier", "月華邪骸士兵", 31, 5486, 106, 52, 56, 14, 8312063, 1.22, 7324671],
  ["sx_skel_soldier_d", "skel_soldier", "Starabyss Skel Soldier", "星淵邪骸士兵", 39, 8254, 117, 64, 69, 14, 12806271, 1.32, 9072598],
  ["sx_munak_s", "munak", "Starfall Munak", "星夜殭屍", 24, 3526, 102, 41, 44, 15, 16761023, 1.12, 16752767],
  ["sx_munak_i", "munak", "Moonveil Munak", "月華殭屍", 31, 5486, 113, 52, 56, 15, 8312063, 1.22, 7324671],
  ["sx_munak_d", "munak", "Starabyss Munak", "星淵殭屍", 39, 8254, 72, 64, 69, 15, 12806271, 1.32, 9072598],
  ["sx_sohee_s", "sohee", "Starfall Sohee", "星夜鬼女", 25, 3780, 109, 43, 46, 16, 16761023, 1.12, 16752767],
  ["sx_sohee_i", "sohee", "Moonveil Sohee", "月華鬼女", 32, 5802, 68, 54, 57, 16, 8312063, 1.22, 7324671],
  ["sx_sohee_d", "sohee", "Starabyss Sohee", "星淵鬼女", 40, 8640, 79, 66, 71, 16, 12806271, 1.32, 9072598],
  ["sx_horong_s", "horong", "Starfall Horong", "星夜鬼火", 25, 3780, 116, 43, 46, 17, 16761023, 1.12, 16752767],
  ["sx_horong_i", "horong", "Moonveil Horong", "月華鬼火", 32, 5802, 75, 54, 57, 17, 8312063, 1.22, 7324671],
  ["sx_horong_d", "horong", "Starabyss Horong", "星淵鬼火", 40, 8640, 86, 66, 71, 17, 12806271, 1.32, 9072598],
  ["sx_orc_warrior_s", "orc_warrior", "Starfall Orc Warrior", "星夜獸人戰士", 26, 4042, 71, 44, 47, 18, 16761023, 1.12, 16752767],
  ["sx_orc_warrior_i", "orc_warrior", "Moonveil Orc Warrior", "月華獸人戰士", 33, 6126, 82, 55, 59, 18, 8312063, 1.22, 7324671],
  ["sx_orc_warrior_d", "orc_warrior", "Starabyss Orc Warrior", "星淵獸人戰士", 41, 9034, 93, 68, 73, 18, 12806271, 1.32, 9072598],
  ["sx_orc_lady_s", "orc_lady", "Starfall Orc Lady", "星夜獸人女戰士", 26, 4042, 78, 44, 47, 19, 16761023, 1.12, 16752767],
  ["sx_orc_lady_i", "orc_lady", "Moonveil Orc Lady", "月華獸人女戰士", 33, 6126, 89, 55, 59, 19, 8312063, 1.22, 7324671],
  ["sx_orc_lady_d", "orc_lady", "Starabyss Orc Lady", "星淵獸人女戰士", 41, 9034, 100, 68, 73, 19, 12806271, 1.32, 9072598],
  ["sx_high_orc_s", "high_orc", "Starfall High Orc", "星夜高等獸人", 27, 4314, 85, 46, 49, 20, 16761023, 1.12, 16752767],
  ["sx_high_orc_i", "high_orc", "Moonveil High Orc", "月華高等獸人", 34, 6458, 96, 57, 61, 20, 8312063, 1.22, 7324671],
  ["sx_high_orc_d", "high_orc", "Starabyss High Orc", "星淵高等獸人", 42, 9438, 107, 69, 74, 20, 12806271, 1.32, 9072598],
  ["sx_roda_frog_s", "roda_frog", "Starfall Roda Frog", "星夜羅達蛙", 27, 4314, 92, 46, 49, 13, 16761023, 1.12, 16752767],
  ["sx_roda_frog_i", "roda_frog", "Moonveil Roda Frog", "月華羅達蛙", 34, 6458, 103, 57, 61, 13, 8312063, 1.22, 7324671],
  ["sx_roda_frog_d", "roda_frog", "Starabyss Roda Frog", "星淵羅達蛙", 42, 9438, 114, 69, 74, 13, 12806271, 1.32, 9072598],
  ["sx_creamy_s", "creamy", "Starfall Creamy", "星夜克瑞米", 28, 4594, 99, 47, 51, 14, 16761023, 1.12, 16752767],
  ["sx_creamy_i", "creamy", "Moonveil Creamy", "月華克瑞米", 35, 6800, 110, 58, 62, 14, 8312063, 1.22, 7324671],
  ["sx_creamy_d", "creamy", "Starabyss Creamy", "星淵克瑞米", 43, 9850, 69, 71, 76, 14, 12806271, 1.32, 9072598],
  ["sx_mandragora_s", "mandragora", "Starfall Mandragora", "星夜曼陀羅", 28, 4594, 106, 47, 51, 15, 16761023, 1.12, 16752767],
  ["sx_mandragora_i", "mandragora", "Moonveil Mandragora", "月華曼陀羅", 35, 6800, 117, 58, 62, 15, 8312063, 1.22, 7324671],
  ["sx_mandragora_d", "mandragora", "Starabyss Mandragora", "星淵曼陀羅", 43, 9850, 76, 71, 76, 15, 12806271, 1.32, 9072598],
  ["sx_toad_s", "toad", "Starfall Toad", "星夜蟾蜍", 29, 4882, 113, 49, 52, 16, 16761023, 1.12, 16752767],
  ["sx_toad_i", "toad", "Moonveil Toad", "月華蟾蜍", 36, 7150, 72, 60, 64, 16, 8312063, 1.22, 7324671],
  ["sx_toad_d", "toad", "Starabyss Toad", "星淵蟾蜍", 44, 10270, 83, 72, 78, 16, 12806271, 1.32, 9072598],
  ["sx_dragon_fly_s", "dragon_fly", "Starfall Dragon Fly", "星夜蜻蜓", 29, 4882, 68, 49, 52, 17, 16761023, 1.12, 16752767],
  ["sx_dragon_fly_i", "dragon_fly", "Moonveil Dragon Fly", "月華蜻蜓", 36, 7150, 79, 60, 64, 17, 8312063, 1.22, 7324671],
  ["sx_dragon_fly_d", "dragon_fly", "Starabyss Dragon Fly", "星淵蜻蜓", 44, 10270, 90, 72, 78, 17, 12806271, 1.32, 9072598],
  ["sx_tarou_s", "tarou", "Starfall Tarou", "星夜白鼠", 30, 5180, 75, 50, 54, 18, 16761023, 1.12, 16752767],
  ["sx_tarou_i", "tarou", "Moonveil Tarou", "月華白鼠", 37, 7510, 86, 61, 66, 18, 8312063, 1.22, 7324671],
  ["sx_tarou_d", "tarou", "Starabyss Tarou", "星淵白鼠", 45, 10700, 97, 74, 80, 18, 12806271, 1.32, 9072598],
  ["sx_drainliar_s", "drainliar", "Starfall Drainliar", "星夜吸血獸", 30, 5180, 82, 50, 54, 19, 16761023, 1.12, 16752767],
  ["sx_drainliar_i", "drainliar", "Moonveil Drainliar", "月華吸血獸", 37, 7510, 93, 61, 66, 19, 8312063, 1.22, 7324671],
  ["sx_drainliar_d", "drainliar", "Starabyss Drainliar", "星淵吸血獸", 45, 10700, 104, 74, 80, 19, 12806271, 1.32, 9072598],
  ["sx_vadon_s", "vadon", "Starfall Vadon", "星夜螃蟹", 31, 5486, 89, 52, 56, 20, 16761023, 1.12, 16752767],
  ["sx_vadon_i", "vadon", "Moonveil Vadon", "月華螃蟹", 38, 7878, 100, 63, 68, 20, 8312063, 1.22, 7324671],
  ["sx_vadon_d", "vadon", "Starabyss Vadon", "星淵螃蟹", 46, 11138, 111, 75, 81, 20, 12806271, 1.32, 9072598],
  ["sx_cornutus_s", "cornutus", "Starfall Cornutus", "星夜海螺", 31, 5486, 96, 52, 56, 13, 16761023, 1.12, 16752767],
  ["sx_cornutus_i", "cornutus", "Moonveil Cornutus", "月華海螺", 38, 7878, 107, 63, 68, 13, 8312063, 1.22, 7324671],
  ["sx_cornutus_d", "cornutus", "Starabyss Cornutus", "星淵海螺", 46, 11138, 118, 75, 81, 13, 12806271, 1.32, 9072598],
  ["sx_marse_s", "marse", "Starfall Marse", "星夜章魚", 32, 5802, 103, 54, 57, 14, 16761023, 1.12, 16752767],
  ["sx_marse_i", "marse", "Moonveil Marse", "月華章魚", 39, 8254, 114, 64, 69, 14, 8312063, 1.22, 7324671],
  ["sx_marse_d", "marse", "Starabyss Marse", "星淵章魚", 47, 11586, 73, 77, 83, 14, 12806271, 1.32, 9072598],
  ["sx_obeaune_s", "obeaune", "Starfall Obeaune", "星夜人魚", 32, 5802, 110, 54, 57, 15, 16761023, 1.12, 16752767],
  ["sx_obeaune_i", "obeaune", "Moonveil Obeaune", "月華人魚", 39, 8254, 69, 64, 69, 15, 8312063, 1.22, 7324671],
  ["sx_obeaune_d", "obeaune", "Starabyss Obeaune", "星淵人魚", 47, 11586, 80, 77, 83, 15, 12806271, 1.32, 9072598],
  ["sx_phen_s", "phen", "Starfall Phen", "星夜劍魚怪", 33, 6126, 117, 55, 59, 16, 16761023, 1.12, 16752767],
  ["sx_phen_i", "phen", "Moonveil Phen", "月華劍魚怪", 40, 8640, 76, 66, 71, 16, 8312063, 1.22, 7324671],
  ["sx_phen_d", "phen", "Starabyss Phen", "星淵劍魚怪", 48, 12042, 87, 78, 85, 16, 12806271, 1.32, 9072598],
  ["sx_marine_sphere_s", "marine_sphere", "Starfall Marine Sphere", "星夜海球", 33, 6126, 72, 55, 59, 17, 16761023, 1.12, 16752767],
  ["sx_marine_sphere_i", "marine_sphere", "Moonveil Marine Sphere", "月華海球", 40, 8640, 83, 66, 71, 17, 8312063, 1.22, 7324671],
  ["sx_marine_sphere_d", "marine_sphere", "Starabyss Marine Sphere", "星淵海球", 48, 12042, 94, 78, 85, 17, 12806271, 1.32, 9072598],
  ["sx_merman_s", "merman", "Starfall Merman", "星夜鮫人", 34, 6458, 79, 57, 61, 18, 16761023, 1.12, 16752767],
  ["sx_merman_i", "merman", "Moonveil Merman", "月華鮫人", 41, 9034, 90, 68, 73, 18, 8312063, 1.22, 7324671],
  ["sx_merman_d", "merman", "Starabyss Merman", "星淵鮫人", 49, 12506, 101, 80, 86, 18, 12806271, 1.32, 9072598],
  ["sx_deviace_s", "deviace", "Starfall Deviace", "星夜深海惡魔", 34, 6458, 86, 57, 61, 19, 16761023, 1.12, 16752767],
  ["sx_deviace_i", "deviace", "Moonveil Deviace", "月華深海惡魔", 41, 9034, 97, 68, 73, 19, 8312063, 1.22, 7324671],
  ["sx_deviace_d", "deviace", "Starabyss Deviace", "星淵深海惡魔", 49, 12506, 108, 80, 86, 19, 12806271, 1.32, 9072598],
  ["sx_strouf_s", "strouf", "Starfall Strouf", "星夜水母怪", 35, 6800, 93, 58, 62, 20, 16761023, 1.12, 16752767],
  ["sx_strouf_i", "strouf", "Moonveil Strouf", "月華水母怪", 42, 9438, 104, 69, 74, 20, 8312063, 1.22, 7324671],
  ["sx_strouf_d", "strouf", "Starabyss Strouf", "星淵水母怪", 50, 12980, 115, 82, 88, 20, 12806271, 1.32, 9072598],
  ["sx_flora_s", "flora", "Starfall Flora", "星夜食人花", 35, 6800, 100, 58, 62, 13, 16761023, 1.12, 16752767],
  ["sx_flora_i", "flora", "Moonveil Flora", "月華食人花", 42, 9438, 111, 69, 74, 13, 8312063, 1.22, 7324671],
  ["sx_flora_d", "flora", "Starabyss Flora", "星淵食人花", 50, 12980, 70, 82, 88, 13, 12806271, 1.32, 9072598],
  ["sx_argos_s", "argos", "Starfall Argos", "星夜毒蜘蛛", 36, 7150, 107, 60, 64, 14, 16761023, 1.12, 16752767],
  ["sx_argos_i", "argos", "Moonveil Argos", "月華毒蜘蛛", 43, 9850, 118, 71, 76, 14, 8312063, 1.22, 7324671],
  ["sx_argos_d", "argos", "Starabyss Argos", "星淵毒蜘蛛", 51, 13462, 77, 83, 90, 14, 12806271, 1.32, 9072598],
  ["sx_argiope_s", "argiope", "Starfall Argiope", "星夜巨蜈蚣", 36, 7150, 114, 60, 64, 15, 16761023, 1.12, 16752767],
  ["sx_argiope_i", "argiope", "Moonveil Argiope", "月華巨蜈蚣", 43, 9850, 73, 71, 76, 15, 8312063, 1.22, 7324671],
  ["sx_argiope_d", "argiope", "Starabyss Argiope", "星淵巨蜈蚣", 51, 13462, 84, 83, 90, 15, 12806271, 1.32, 9072598],
  ["sx_coco_s", "coco", "Starfall Coco", "星夜可可", 37, 7510, 69, 61, 66, 16, 16761023, 1.12, 16752767],
  ["sx_coco_i", "coco", "Moonveil Coco", "月華可可", 44, 10270, 80, 72, 78, 16, 8312063, 1.22, 7324671],
  ["sx_coco_d", "coco", "Starabyss Coco", "星淵可可", 52, 13954, 91, 85, 91, 16, 12806271, 1.32, 9072598],
  ["sx_petite_s", "petite", "Starfall Petite", "星夜小龍", 37, 7510, 76, 61, 66, 17, 16761023, 1.12, 16752767],
  ["sx_petite_i", "petite", "Moonveil Petite", "月華小龍", 44, 10270, 87, 72, 78, 17, 8312063, 1.22, 7324671],
  ["sx_petite_d", "petite", "Starabyss Petite", "星淵小龍", 52, 13954, 98, 85, 91, 17, 12806271, 1.32, 9072598],
  ["sx_leaf_cat_s", "leaf_cat", "Starfall Leaf Cat", "星夜群葉貓", 38, 7878, 83, 63, 68, 18, 16761023, 1.12, 16752767],
  ["sx_leaf_cat_i", "leaf_cat", "Moonveil Leaf Cat", "月華群葉貓", 45, 10700, 94, 74, 80, 18, 8312063, 1.22, 7324671],
  ["sx_leaf_cat_d", "leaf_cat", "Starabyss Leaf Cat", "星淵群葉貓", 53, 14454, 105, 86, 93, 18, 12806271, 1.32, 9072598],
  ["sx_andre_s", "andre", "Starfall Andre", "星夜螞蟻", 38, 7878, 90, 63, 68, 19, 16761023, 1.12, 16752767],
  ["sx_andre_i", "andre", "Moonveil Andre", "月華螞蟻", 45, 10700, 101, 74, 80, 19, 8312063, 1.22, 7324671],
  ["sx_andre_d", "andre", "Starabyss Andre", "星淵螞蟻", 53, 14454, 112, 86, 93, 19, 12806271, 1.32, 9072598],
  ["sx_deniro_s", "deniro", "Starfall Deniro", "星夜紅螞蟻", 39, 8254, 97, 64, 69, 20, 16761023, 1.12, 16752767],
  ["sx_deniro_i", "deniro", "Moonveil Deniro", "月華紅螞蟻", 46, 11138, 108, 75, 81, 20, 8312063, 1.22, 7324671],
  ["sx_deniro_d", "deniro", "Starabyss Deniro", "星淵紅螞蟻", 54, 14962, 119, 88, 95, 20, 12806271, 1.32, 9072598],
  ["sx_piere_s", "piere", "Starfall Piere", "星夜綠螞蟻", 39, 8254, 104, 64, 69, 13, 16761023, 1.12, 16752767],
  ["sx_piere_i", "piere", "Moonveil Piere", "月華綠螞蟻", 46, 11138, 115, 75, 81, 13, 8312063, 1.22, 7324671],
  ["sx_piere_d", "piere", "Starabyss Piere", "星淵綠螞蟻", 54, 14962, 74, 88, 95, 13, 12806271, 1.32, 9072598],
  ["sx_soldier_andre_s", "soldier_andre", "Starfall Soldier Andre", "星夜兵蟻", 40, 8640, 111, 66, 71, 14, 16761023, 1.12, 16752767],
  ["sx_soldier_andre_i", "soldier_andre", "Moonveil Soldier Andre", "月華兵蟻", 47, 11586, 70, 77, 83, 14, 8312063, 1.22, 7324671],
  ["sx_soldier_andre_d", "soldier_andre", "Starabyss Soldier Andre", "星淵兵蟻", 55, 15480, 81, 89, 96, 14, 12806271, 1.32, 9072598],
  ["sx_vitata_s", "vitata", "Starfall Vitata", "星夜白蟻后", 40, 8640, 118, 66, 71, 15, 16761023, 1.12, 16752767],
  ["sx_vitata_i", "vitata", "Moonveil Vitata", "月華白蟻后", 47, 11586, 77, 77, 83, 15, 8312063, 1.22, 7324671],
  ["sx_vitata_d", "vitata", "Starabyss Vitata", "星淵白蟻后", 55, 15480, 88, 89, 96, 15, 12806271, 1.32, 9072598],
  ["sx_giearth_s", "giearth", "Starfall Giearth", "星夜地靈", 41, 9034, 73, 68, 73, 16, 16761023, 1.12, 16752767],
  ["sx_giearth_i", "giearth", "Moonveil Giearth", "月華地靈", 48, 12042, 84, 78, 85, 16, 8312063, 1.22, 7324671],
  ["sx_giearth_d", "giearth", "Starabyss Giearth", "星淵地靈", 56, 16006, 95, 91, 98, 16, 12806271, 1.32, 9072598],
  ["sx_ant_egg_s", "ant_egg", "Starfall Ant Egg", "星夜蟻卵", 41, 9034, 80, 68, 73, 17, 16761023, 1.12, 16752767],
  ["sx_ant_egg_i", "ant_egg", "Moonveil Ant Egg", "月華蟻卵", 48, 12042, 91, 78, 85, 17, 8312063, 1.22, 7324671],
  ["sx_ant_egg_d", "ant_egg", "Starabyss Ant Egg", "星淵蟻卵", 56, 16006, 102, 91, 98, 17, 12806271, 1.32, 9072598],
  ["sx_punk_s", "punk", "Starfall Punk", "星夜南瓜怪", 42, 9438, 87, 69, 74, 18, 16761023, 1.12, 16752767],
  ["sx_punk_i", "punk", "Moonveil Punk", "月華南瓜怪", 49, 12506, 98, 80, 86, 18, 8312063, 1.22, 7324671],
  ["sx_punk_d", "punk", "Starabyss Punk", "星淵南瓜怪", 57, 16542, 109, 92, 100, 18, 12806271, 1.32, 9072598],
  ["sx_rideword_s", "rideword", "Starfall Rideword", "星夜魔書", 42, 9438, 94, 69, 74, 19, 16761023, 1.12, 16752767],
  ["sx_rideword_i", "rideword", "Moonveil Rideword", "月華魔書", 49, 12506, 105, 80, 86, 19, 8312063, 1.22, 7324671],
  ["sx_rideword_d", "rideword", "Starabyss Rideword", "星淵魔書", 57, 16542, 116, 92, 100, 19, 12806271, 1.32, 9072598],
  ["sx_clock_s", "clock", "Starfall Clock", "星夜時鐘怪", 43, 9850, 101, 71, 76, 20, 16761023, 1.12, 16752767],
  ["sx_clock_i", "clock", "Moonveil Clock", "月華時鐘怪", 50, 12980, 112, 82, 88, 20, 8312063, 1.22, 7324671],
  ["sx_clock_d", "clock", "Starabyss Clock", "星淵時鐘怪", 58, 17086, 71, 94, 102, 20, 12806271, 1.32, 9072598],
  ["sx_alarm_s", "alarm", "Starfall Alarm", "星夜鬧鐘怪", 43, 9850, 108, 71, 76, 13, 16761023, 1.12, 16752767],
  ["sx_alarm_i", "alarm", "Moonveil Alarm", "月華鬧鐘怪", 50, 12980, 119, 82, 88, 13, 8312063, 1.22, 7324671],
  ["sx_alarm_d", "alarm", "Starabyss Alarm", "星淵鬧鐘怪", 58, 17086, 78, 94, 102, 13, 12806271, 1.32, 9072598],
  ["sx_elder_s", "elder", "Starfall Elder", "星夜長老", 44, 10270, 115, 72, 78, 14, 16761023, 1.12, 16752767],
  ["sx_elder_i", "elder", "Moonveil Elder", "月華長老", 51, 13462, 74, 83, 90, 14, 8312063, 1.22, 7324671],
  ["sx_elder_d", "elder", "Starabyss Elder", "星淵長老", 59, 17638, 85, 95, 103, 14, 12806271, 1.32, 9072598],
  ["sx_mimic_s", "mimic", "Starfall Mimic", "星夜寶箱怪", 44, 10270, 70, 72, 78, 15, 16761023, 1.12, 16752767],
  ["sx_mimic_i", "mimic", "Moonveil Mimic", "月華寶箱怪", 51, 13462, 81, 83, 90, 15, 8312063, 1.22, 7324671],
  ["sx_mimic_d", "mimic", "Starabyss Mimic", "星淵寶箱怪", 59, 17638, 92, 95, 103, 15, 12806271, 1.32, 9072598],
  ["sx_mummy_s", "mummy", "Starfall Mummy", "星夜木乃伊", 45, 10700, 77, 74, 80, 16, 16761023, 1.12, 16752767],
  ["sx_mummy_i", "mummy", "Moonveil Mummy", "月華木乃伊", 52, 13954, 88, 85, 91, 16, 8312063, 1.22, 7324671],
  ["sx_mummy_d", "mummy", "Starabyss Mummy", "星淵木乃伊", 60, 18200, 99, 97, 105, 16, 12806271, 1.32, 9072598],
  ["sx_isis_s", "isis", "Starfall Isis", "星夜伊西斯", 45, 10700, 84, 74, 80, 17, 16761023, 1.12, 16752767],
  ["sx_isis_i", "isis", "Moonveil Isis", "月華伊西斯", 52, 13954, 95, 85, 91, 17, 8312063, 1.22, 7324671],
  ["sx_isis_d", "isis", "Starabyss Isis", "星淵伊西斯", 60, 18200, 106, 97, 105, 17, 12806271, 1.32, 9072598],
  ["sx_matyr_s", "matyr", "Starfall Matyr", "星夜魔犬", 46, 11138, 91, 75, 81, 18, 16761023, 1.12, 16752767],
  ["sx_matyr_i", "matyr", "Moonveil Matyr", "月華魔犬", 53, 14454, 102, 86, 93, 18, 8312063, 1.22, 7324671],
  ["sx_matyr_d", "matyr", "Starabyss Matyr", "星淵魔犬", 61, 18770, 113, 99, 107, 18, 12806271, 1.32, 9072598],
  ["sx_orc_baby_s", "orc_baby", "Starfall Orc Baby", "星夜獸人寶寶", 46, 11138, 98, 75, 81, 19, 16761023, 1.12, 16752767],
  ["sx_orc_baby_i", "orc_baby", "Moonveil Orc Baby", "月華獸人寶寶", 53, 14454, 109, 86, 93, 19, 8312063, 1.22, 7324671],
  ["sx_orc_baby_d", "orc_baby", "Starabyss Orc Baby", "星淵獸人寶寶", 61, 18770, 68, 99, 107, 19, 12806271, 1.32, 9072598],
  ["sx_orc_archer_s", "orc_archer", "Starfall Orc Archer", "星夜獸人弓箭手", 47, 11586, 105, 77, 83, 20, 16761023, 1.12, 16752767],
  ["sx_orc_archer_i", "orc_archer", "Moonveil Orc Archer", "月華獸人弓箭手", 54, 14962, 116, 88, 95, 20, 8312063, 1.22, 7324671],
  ["sx_orc_archer_d", "orc_archer", "Starabyss Orc Archer", "星淵獸人弓箭手", 62, 19350, 75, 100, 108, 20, 12806271, 1.32, 9072598],
  ["sx_side_winder_s", "side_winder", "Starfall Side Winder", "星夜響尾蛇", 47, 11586, 112, 77, 83, 13, 16761023, 1.12, 16752767],
  ["sx_side_winder_i", "side_winder", "Moonveil Side Winder", "月華響尾蛇", 54, 14962, 71, 88, 95, 13, 8312063, 1.22, 7324671],
  ["sx_side_winder_d", "side_winder", "Starabyss Side Winder", "星淵響尾蛇", 62, 19350, 82, 100, 108, 13, 12806271, 1.32, 9072598],
  ["sx_hunter_fly_s", "hunter_fly", "Starfall Hunter Fly", "星夜獵蠅", 48, 12042, 119, 78, 85, 14, 16761023, 1.12, 16752767],
  ["sx_hunter_fly_i", "hunter_fly", "Moonveil Hunter Fly", "月華獵蠅", 55, 15480, 78, 89, 96, 14, 8312063, 1.22, 7324671],
  ["sx_hunter_fly_d", "hunter_fly", "Starabyss Hunter Fly", "星淵獵蠅", 63, 19938, 89, 102, 110, 14, 12806271, 1.32, 9072598],
  ["sx_mantis_s", "mantis", "Starfall Mantis", "星夜螳螂", 48, 12042, 74, 78, 85, 15, 16761023, 1.12, 16752767],
  ["sx_mantis_i", "mantis", "Moonveil Mantis", "月華螳螂", 55, 15480, 85, 89, 96, 15, 8312063, 1.22, 7324671],
  ["sx_mantis_d", "mantis", "Starabyss Mantis", "星淵螳螂", 63, 19938, 96, 102, 110, 15, 12806271, 1.32, 9072598],
  ["sx_stem_worm_s", "stem_worm", "Starfall Stem Worm", "星夜莖蟲", 49, 12506, 81, 80, 86, 16, 16761023, 1.12, 16752767],
  ["sx_stem_worm_i", "stem_worm", "Moonveil Stem Worm", "月華莖蟲", 56, 16006, 92, 91, 98, 16, 8312063, 1.22, 7324671],
  ["sx_stem_worm_d", "stem_worm", "Starabyss Stem Worm", "星淵莖蟲", 64, 20534, 103, 103, 112, 16, 12806271, 1.32, 9072598],
  ["sx_ghoul_s", "ghoul", "Starfall Ghoul", "星夜食屍鬼", 49, 12506, 88, 80, 86, 17, 16761023, 1.12, 16752767],
  ["sx_ghoul_i", "ghoul", "Moonveil Ghoul", "月華食屍鬼", 56, 16006, 99, 91, 98, 17, 8312063, 1.22, 7324671],
  ["sx_ghoul_d", "ghoul", "Starabyss Ghoul", "星淵食屍鬼", 64, 20534, 110, 103, 112, 17, 12806271, 1.32, 9072598],
  ["sx_wraith_s", "wraith", "Starfall Wraith", "星夜怨靈", 50, 12980, 95, 82, 88, 18, 16761023, 1.12, 16752767],
  ["sx_wraith_i", "wraith", "Moonveil Wraith", "月華怨靈", 57, 16542, 106, 92, 100, 18, 8312063, 1.22, 7324671],
  ["sx_wraith_d", "wraith", "Starabyss Wraith", "星淵怨靈", 65, 21140, 117, 105, 114, 18, 12806271, 1.32, 9072598],
  ["sx_nightmare_s", "nightmare", "Starfall Nightmare", "星夜夢魘", 50, 12980, 102, 82, 88, 19, 16761023, 1.12, 16752767],
  ["sx_nightmare_i", "nightmare", "Moonveil Nightmare", "月華夢魘", 57, 16542, 113, 92, 100, 19, 8312063, 1.22, 7324671],
  ["sx_nightmare_d", "nightmare", "Starabyss Nightmare", "星淵夢魘", 65, 21140, 72, 105, 114, 19, 12806271, 1.32, 9072598],
  ["sx_deviruchi_s", "deviruchi", "Starfall Deviruchi", "星夜小惡魔", 51, 13462, 109, 83, 90, 20, 16761023, 1.12, 16752767],
  ["sx_deviruchi_i", "deviruchi", "Moonveil Deviruchi", "月華小惡魔", 58, 17086, 68, 94, 102, 20, 8312063, 1.22, 7324671],
  ["sx_deviruchi_d", "deviruchi", "Starabyss Deviruchi", "星淵小惡魔", 66, 21754, 79, 106, 115, 20, 12806271, 1.32, 9072598],
  ["sx_marionette_s", "marionette", "Starfall Marionette", "星夜木偶", 51, 13462, 116, 83, 90, 13, 16761023, 1.12, 16752767],
  ["sx_marionette_i", "marionette", "Moonveil Marionette", "月華木偶", 58, 17086, 75, 94, 102, 13, 8312063, 1.22, 7324671],
  ["sx_marionette_d", "marionette", "Starabyss Marionette", "星淵木偶", 66, 21754, 86, 106, 115, 13, 12806271, 1.32, 9072598],
  ["sx_khalitzburg_s", "khalitzburg", "Starfall Khalitzburg", "星夜鎧甲騎士", 52, 13954, 71, 85, 91, 14, 16761023, 1.12, 16752767],
  ["sx_khalitzburg_i", "khalitzburg", "Moonveil Khalitzburg", "月華鎧甲騎士", 59, 17638, 82, 95, 103, 14, 8312063, 1.22, 7324671],
  ["sx_khalitzburg_d", "khalitzburg", "Starabyss Khalitzburg", "星淵鎧甲騎士", 67, 22378, 93, 108, 117, 14, 12806271, 1.32, 9072598],
  ["sx_abysmal_knight_s", "abysmal_knight", "Starfall Abysmal Knight", "星夜深淵騎士", 52, 13954, 78, 85, 91, 15, 16761023, 1.12, 16752767],
  ["sx_abysmal_knight_i", "abysmal_knight", "Moonveil Abysmal Knight", "月華深淵騎士", 59, 17638, 89, 95, 103, 15, 8312063, 1.22, 7324671],
  ["sx_abysmal_knight_d", "abysmal_knight", "Starabyss Abysmal Knight", "星淵深淵騎士", 67, 22378, 100, 108, 117, 15, 12806271, 1.32, 9072598],
  ["sx_moonlight_s", "moonlight", "Starfall Moonlight", "星夜月夜貓", 53, 14454, 85, 86, 93, 16, 16761023, 1.12, 16752767],
  ["sx_moonlight_i", "moonlight", "Moonveil Moonlight", "月華月夜貓", 60, 18200, 96, 97, 105, 16, 8312063, 1.22, 7324671],
  ["sx_moonlight_d", "moonlight", "Starabyss Moonlight", "星淵月夜貓", 68, 23010, 107, 109, 119, 16, 12806271, 1.32, 9072598],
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
const fairyVariants = {
  apiVersion: 1,
  id: "fairy-variants",
  monsters: [...FV_ROWS, ...SX_ROWS].map(([id, sprite, name, , level, hp, speed, damage, exp, radius, tint, scale, aura]) =>
    ({ id, sprite, name, level, hp, speed, damage, exp, radius, tint, scale, aura })),
  translations: { "zh-TW": Object.fromEntries([...FV_ROWS, ...SX_ROWS].map(([, , en, zh]) => [en, zh])) },
  soloWaves: [...FV_WAVES, ...SX_WAVES],
};

const mercenary = {
  apiVersion: 1,
  id: "mercenary",
  hooks: {
    town(ctx) { try { mercSetPool(ctx?.mercMonsters?.()); } catch {} try { cardSetPool(ctx?.mercCards?.()); } catch {} const a = mercEnsureFollow(); const b = mercEnsureNpc(ctx); return () => { a(); b(); }; },
    battle(ctx) { try { mercSetPool(ctx?.mercMonsters?.()); } catch {} mercDamageFn = typeof ctx?.mercDamage === "function" ? ctx.mercDamage : null; mercTargetFn = typeof ctx?.mercTarget === "function" ? ctx.mercTarget : null; mercLootFn = typeof ctx?.mercLoot === "function" ? ctx.mercLoot : null; mercCollectFn = typeof ctx?.mercCollect === "function" ? ctx.mercCollect : null; const a = mercEnsureFollow(); const b = mercAttackLoop(); return () => { mercDamageFn = null; mercTargetFn = null; mercLootFn = null; mercCollectFn = null; a(); b(); }; },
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
