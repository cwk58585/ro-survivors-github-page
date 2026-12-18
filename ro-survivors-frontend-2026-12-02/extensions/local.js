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
        <img src="assets/cards/${c.id}.png" alt="" style="width:26px;height:36px;object-fit:cover;border-radius:4px;flex:none" onerror="this.style.display='none'">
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
function mercEnsureNpc(ctx) {
  // Native plaza NPC (npc_royalguard sprite + white/blue nameplate like other NPCs), standing on the plaza.
  try { ctx?.mercNpc?.(mercDialog); } catch {}
  try { ctx?.cardNpc?.(cardDialog); } catch {}
  return () => { mercBoxEl?.remove(); mercBoxEl = null; cardBoxEl?.remove(); cardBoxEl = null; };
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
  const [skill, icon, mult] = MERC_SKILLS[mp.id] || [`${mp.name}重擊`, mp.rarity === "MVP" ? "👑" : "⚔️", mp.rarity === "MVP" ? 10 : mp.rarity === "傳說" ? 7 : mp.rarity === "史詩" ? 4.5 : mp.rarity === "稀有" ? 3 : 2];
  const dmg = Math.round((MERC_ATK[mp.rarity] || 30) * m.level * mult * (1 + m.alloc.skill * 0.25) * (0.9 + Math.random() * 0.2));
  let res = null; try { res = mercDamageFn?.(dmg, `${mp.name}「${skill}」`); } catch {}
  mercGainExp(m, Math.min(18, (typeof res === "number" ? res : res?.dealt || dmg) / 400) + (res?.killed ? 12 : 0), i);
  const u = mercUnits[i]; if (u) u.cast = 30; const x = (u?.x ?? mercPos.x) + 10, y = (u?.y ?? mercPos.y) - 40;
  const fx = document.createElement("div");
  fx.textContent = icon;
  fx.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:7;pointer-events:none;font-size:44px;filter:drop-shadow(0 0 12px gold);transition:transform .55s ease-out,opacity .55s`;
  document.body.appendChild(fx);
  requestAnimationFrame(() => { fx.style.transform = "translate(70px,-56px) scale(1.7) rotate(18deg)"; fx.style.opacity = "0.1"; });
  const tag = document.createElement("div");
  tag.textContent = `${mp.name}「${skill}」 ${dmg}`;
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
const mercenary = {
  apiVersion: 1,
  id: "mercenary",
  hooks: {
    town(ctx) { try { mercSetPool(ctx?.mercMonsters?.()); } catch {} try { cardSetPool(ctx?.mercCards?.()); } catch {} const a = mercEnsureFollow(); const b = mercEnsureNpc(ctx); return () => { a(); b(); }; },
    battle(ctx) { try { mercSetPool(ctx?.mercMonsters?.()); } catch {} mercDamageFn = typeof ctx?.mercDamage === "function" ? ctx.mercDamage : null; mercTargetFn = typeof ctx?.mercTarget === "function" ? ctx.mercTarget : null; mercLootFn = typeof ctx?.mercLoot === "function" ? ctx.mercLoot : null; mercCollectFn = typeof ctx?.mercCollect === "function" ? ctx.mercCollect : null; const a = mercEnsureFollow(); const b = mercAttackLoop(); return () => { mercDamageFn = null; mercTargetFn = null; mercLootFn = null; mercCollectFn = null; a(); b(); }; },
  },
};
const mods = [p2p, mercenary];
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
