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
function cardImgId(id) { return id >= 6001 && id <= 6123 ? CARD_IMG_BASE[id - 6001] : id; }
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
const fairyVariants = {
  apiVersion: 1,
  id: "fairy-variants",
  monsters: FV_ROWS.map(([id, sprite, name, , level, hp, speed, damage, exp, radius, tint, scale, aura]) =>
    ({ id, sprite, name, level, hp, speed, damage, exp, radius, tint, scale, aura })),
  translations: { "zh-TW": Object.fromEntries(FV_ROWS.map(([, , en, zh]) => [en, zh])) },
  soloWaves: FV_WAVES,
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
