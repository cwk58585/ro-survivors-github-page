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
function mercLoad() {
  try { const s = JSON.parse(globalThis.localStorage?.getItem(MERC_KEY) || "{}"); return { mercs: Array.isArray(s.mercs) ? s.mercs.filter(m => MERC_POOL.some(x => x.id === m.id)) : [] }; }
  catch { return { mercs: [] }; }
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
// 用原生 sprite sheet 第一幀裁切顯示怪物圖
const spriteFrameCache = {};
function paintMercIcons(root) {
  root.querySelectorAll("[data-merc-sprite]").forEach(async (el) => {
    const id = el.dataset.mercSprite;
    try {
      if (!spriteFrameCache[id]) {
        const meta = await (await fetch(`assets/sprites/${id}.json`)).json();
        const img = new Image();
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = `assets/sprites/${id}.png`; });
        spriteFrameCache[id] = { frame: meta.frames[0], sheetW: img.naturalWidth };
      }
      const { frame, sheetW } = spriteFrameCache[id];
      const [x, y, w, h] = frame;
      const scale = 44 / Math.max(w, h);
      el.style.cssText = `display:inline-block;width:${w*scale}px;height:${h*scale}px;background:url(assets/sprites/${id}.png) -${x*scale}px -${y*scale}px/${sheetW*scale}px auto no-repeat;image-rendering:pixelated;vertical-align:middle`;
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
  mercFollowEl.style.cssText = "position:fixed;inset:0;z-index:60;pointer-events:none;overflow:hidden";
  document.body.appendChild(mercFollowEl);
  const cx = innerWidth / 2, cy = innerHeight * 0.52;
  mercUnits = mercState.mercs.slice(0, 3).map((m, i) => {
    const mp = MERC_POOL.find(x => x.id === m.id);
    const el = document.createElement("div");
    el.style.cssText = "position:absolute;left:0;top:0;text-align:center;line-height:1.1;will-change:transform";
    el.innerHTML = `<span data-merc-body style="display:inline-block"><span data-merc-sprite="${mp.id}"></span></span><span style="display:block;font-size:10px;font-weight:800;color:#ffe082;text-shadow:0 1px 3px #000">${mp.name}傭兵 Lv.${m.level}</span>`;
    mercFollowEl.appendChild(el);
    return { m, mp, el, body: el.querySelector("[data-merc-body]"),
      x: cx + (i - 1) * 70, y: cy + 60 + i * 18, vx: 0, vy: 0, face: 1,
      phase: Math.random() * 6.28, wander: Math.random() * 6.28, lunge: 0, cast: 0, fetch: null, fetchCd: 0 };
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
      if (!u.fetch && u.fetchCd <= 0) {
        const loot = loots.find(l => !taken.has(l.tag));
        if (loot) { u.fetch = loot; taken.add(loot.tag); }
      } else if (u.fetch) {
        const cur = loots.find(l => l.tag === u.fetch.tag);
        u.fetch = cur || null;
      }
    });
    mercUnits.forEach((u, i) => {
      u.phase += 0.22 * dt; u.wander += 0.008 * dt;
      // 平時貼在人物旁邊跟隨（左右/後方小範圍），不跑遠
      const home = [[-62, 34], [62, 34], [0, 78]][i] || [0, 60];
      let gx = px + home[0] + Math.cos(u.wander + i * 2.1) * 10;
      let gy = py + home[1] + Math.sin(u.wander * 1.3 + i * 2.1) * 8;
      let speed = 3.4;
      if (u.fetch) {
        gx = px + u.fetch.dx * 0.55; gy = py + u.fetch.dy * 0.38 + 24; speed = 6.2;
        if (Math.hypot(gx - u.x, gy - u.y) < 30) {
          let kind = null;
          try { kind = mercCollectFn?.(u.fetch.tag); } catch {}
          u.fetch = null; u.fetchCd = 45;
          const fx = document.createElement("div");
          fx.textContent = kind === "zeny" ? "🪙" : kind === "meat" ? "🍖" : kind === "magnet" ? "🧲" : "💎";
          fx.style.cssText = `position:fixed;left:${u.x}px;top:${u.y - 56}px;z-index:64;pointer-events:none;font-size:26px;filter:drop-shadow(0 0 8px gold);transition:transform .7s ease-out,opacity .7s`;
          document.body.appendChild(fx);
          requestAnimationFrame(() => { fx.style.transform = "translateY(-34px) scale(1.3)"; fx.style.opacity = "0"; });
          setTimeout(() => fx.remove(), 800);
        }
      }
      // 攻擊/技能時短暫撲向怪（最多離人物約110px），結束自動回旁邊
      let ox = 0, oy = 0;
      if ((u.lunge > 0 || u.cast > 0) && tgt) {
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
  const rarity = roll < 0.55 ? "普通" : roll < 0.85 ? "稀有" : roll < 0.97 ? "史詩" : "傳說";
  const tier = MERC_POOL.filter(m => m.rarity === rarity);
  const target = tier[Math.floor(Math.random() * tier.length)];
  const exist = mercState.mercs.find(m => m.id === target.id);
  if (exist) exist.level += 1; else mercState.mercs.push({ id: target.id, level: 1 });
  mercState.mercs.sort((a, b) => b.level - a.level);
  mercSave(); mercEnsureFollow();
  return { target, rarity, level: exist ? exist.level : 1 };
}
let mercNpcEl = null, mercBoxEl = null;
function mercDialog() {
  if (mercBoxEl) { mercBoxEl.remove(); mercBoxEl = null; return; }
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:50%;bottom:104px;transform:translateX(-50%);z-index:2147483001;width:min(92vw,340px);background:linear-gradient(180deg,#fffdf5,#fff3d6);border:2px solid #d4a017;border-radius:16px;padding:12px;box-shadow:0 10px 30px rgba(0,0,0,.4);font:14px/1.5 system-ui,sans-serif;color:#4a3200;text-align:center";
  const render = (msg = "") => {
    const owned = mercState.mercs.map(m => { const mp = MERC_POOL.find(x => x.id === m.id); return mp ? `${mp.name} Lv.${m.level}「${(MERC_SKILLS[mp.id] || ["傭兵重擊"])[0]}」` : ""; }).join("　") || "尚無傭兵";
    box.innerHTML = `<div style="font-weight:800;font-size:16px">🧙‍♂️ 怪物傭兵招募官</div>
    <div>🎫卡普拉點數 ${kafraBalance()}</div>
    <div style="min-height:22px;color:#b71c1c;font-weight:700">${msg}</div>
    <button id="merc-draw" style="margin:4px;padding:9px 18px;border:0;border-radius:999px;background:linear-gradient(180deg,#e53935,#b71c1c);color:#fff;font-weight:800">抽一次 ${MERC_COST_KAFRA}卡普拉點數</button>
    <div style="font-size:12px;margin-top:6px">跟隨參戰（前3隻）：${owned}</div>
    <button id="merc-close" style="margin-top:8px;padding:6px 18px;border:1px solid #d4a017;border-radius:999px;background:#fff">關閉</button>`;
    box.querySelector("#merc-close").onclick = () => { box.remove(); mercBoxEl = null; };
    box.querySelector("#merc-draw").onclick = () => {
      if (!spendKafra(MERC_COST_KAFRA)) { render("卡普拉點數不足"); return; }
      const r = drawMerc();
      render(`🎉【${r.rarity}】${r.target.name}傭兵 Lv.${r.level} 加入跟隨！`);
    };
  };
  render();
  document.body.appendChild(box);
  mercBoxEl = box;
}
let mercNpcTimer = null;
function mercEnsureNpc() {
  if (typeof document === "undefined") return () => {};
  const place = () => {
    if (!mercNpcEl || !mercNpcEl.isConnected) {
      mercNpcEl = document.createElement("button");
      mercNpcEl.type = "button";
      mercNpcEl.id = "ro-merc-npc";
      mercNpcEl.setAttribute("aria-label", "傭兵招募官，點我抽怪物傭兵");
      mercNpcEl.innerHTML = `<span style="display:block;font-size:52px;line-height:1">🧙‍♂️</span><span style="display:block;margin-top:2px;font-size:14px;font-weight:900;color:#fff;background:linear-gradient(180deg,#2e7d32,#1b5e20);border:2px solid #ffd54f;border-radius:999px;padding:3px 12px;box-shadow:0 2px 8px rgba(0,0,0,.45)">傭兵招募官</span><span style="display:block;margin-top:2px;font-size:11px;font-weight:800;color:#4a3200;background:#ffe082;border-radius:999px;padding:1px 8px">點我抽傭兵</span>`;
      mercNpcEl.style.cssText = "position:fixed;left:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 118px);z-index:2147483000;font-size:52px;background:rgba(255,253,245,.92);border:2px solid #d4a017;border-radius:18px;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.45),0 0 0 4px rgba(255,213,79,.35);line-height:1.15;padding:8px 10px;text-align:center";
      mercNpcEl.onclick = mercDialog;
      document.body.appendChild(mercNpcEl);
    }
  };
  place();
  if (!mercNpcTimer) mercNpcTimer = setInterval(place, 1000);
  return () => { if (mercNpcTimer) { clearInterval(mercNpcTimer); mercNpcTimer = null; } mercNpcEl?.remove(); mercNpcEl = null; mercBoxEl?.remove(); mercBoxEl = null; };
}
// 傭兵自動攻擊：戰鬥中每隻傭兵定時衝刺揮擊，傷害依稀有度與 Lv. 計算並跳傷害數字
const MERC_ATK = { "普通": 30, "稀有": 80, "史詩": 200, "傳說": 600 };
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
  const [skill, icon, mult] = MERC_SKILLS[mp.id] || ["傭兵重擊", "⚔️", 2];
  const dmg = Math.round((MERC_ATK[mp.rarity] || 30) * m.level * mult * (0.9 + Math.random() * 0.2));
  try { mercDamageFn?.(dmg, `${mp.name}「${skill}」`); } catch {}
  const u = mercUnits[i]; if (u) u.cast = 30; const x = (u?.x ?? mercPos.x) + 10, y = (u?.y ?? mercPos.y) - 40;
  const fx = document.createElement("div");
  fx.textContent = icon;
  fx.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:63;pointer-events:none;font-size:44px;filter:drop-shadow(0 0 12px gold);transition:transform .55s ease-out,opacity .55s`;
  document.body.appendChild(fx);
  requestAnimationFrame(() => { fx.style.transform = "translate(70px,-56px) scale(1.7) rotate(18deg)"; fx.style.opacity = "0.1"; });
  const tag = document.createElement("div");
  tag.textContent = `${mp.name}「${skill}」 ${dmg}`;
  tag.style.cssText = `position:fixed;left:${x}px;top:${y - 44}px;z-index:64;pointer-events:none;font:900 16px system-ui,sans-serif;color:#fff;background:linear-gradient(180deg,#7b1fa2,#4a148c);border:2px solid #ffd54f;border-radius:999px;padding:3px 12px;box-shadow:0 4px 14px rgba(0,0,0,.5);transition:transform 1.1s ease-out,opacity 1.1s;white-space:nowrap`;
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
    mercState.mercs.slice(0, 3).forEach((m, i) => {
      const mp0 = MERC_POOL.find(x => x.id === m.id);
      if (mp0 && rounds % 5 === (i % 5) + 1) setTimeout(() => mercCastSkill(mp0, m, i), i * 350);
      const mp = MERC_POOL.find(x => x.id === m.id);
      if (!mp) return;
      setTimeout(() => {
        const crit = Math.random() < 0.15;
        const dmg = Math.round((MERC_ATK[mp.rarity] || 30) * m.level * (0.85 + Math.random() * 0.3) * (crit ? 2 : 1));
        try { mercDamageFn?.(dmg, `${mp.name}傭兵`); } catch {}
        const u = mercUnits[i]; if (u && u.lunge <= 0) u.lunge = 14; const x = (u?.x ?? mercPos.x) + 10, y = (u?.y ?? mercPos.y) - 30;
        const fx = document.createElement("div");
        fx.textContent = crit ? "💥" : "⚔️";
        fx.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:61;pointer-events:none;font-size:26px;transition:transform .28s ease-out,opacity .28s;transform:translate(0,0) rotate(-20deg)`;
        document.body.appendChild(fx);
        requestAnimationFrame(() => { fx.style.transform = "translate(46px,-34px) rotate(35deg) scale(1.25)"; fx.style.opacity = "0.15"; });
        const num = document.createElement("div");
        num.textContent = (crit ? "暴擊 " : "") + dmg;
        num.style.cssText = `position:fixed;left:${x + 34}px;top:${y - 30}px;z-index:62;pointer-events:none;font:900 ${crit ? 22 : 17}px system-ui,sans-serif;color:${crit ? "#ff5252" : "#ffe082"};text-shadow:0 2px 4px #000;transition:transform .8s ease-out,opacity .8s`;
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
    town() { const a = mercEnsureFollow(); const b = mercEnsureNpc(); return () => { a(); b(); }; },
    battle(ctx) { mercDamageFn = typeof ctx?.mercDamage === "function" ? ctx.mercDamage : null; mercTargetFn = typeof ctx?.mercTarget === "function" ? ctx.mercTarget : null; mercLootFn = typeof ctx?.mercLoot === "function" ? ctx.mercLoot : null; mercCollectFn = typeof ctx?.mercCollect === "function" ? ctx.mercCollect : null; const a = mercEnsureFollow(); const b = mercAttackLoop(); return () => { mercDamageFn = null; mercTargetFn = null; mercLootFn = null; mercCollectFn = null; a(); b(); }; },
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
