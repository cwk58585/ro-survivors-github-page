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
  { id: "creamy", name: "白蟻", rarity: "普通" },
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
        spriteFrameCache[id] = meta.frames[0];
      }
      const [x, y, w, h] = spriteFrameCache[id];
      const scale = 44 / Math.max(w, h);
      el.style.cssText = `display:inline-block;width:${w*scale}px;height:${h*scale}px;background:url(assets/sprites/${id}.png) -${x*scale}px -${y*scale}px/${2025*scale}px auto no-repeat;image-rendering:pixelated;vertical-align:middle`;
    } catch { el.textContent = "👾"; }
  });
}
let mercFollowEl = null, mercPointer = { x: 160, y: 300 }, mercPos = { x: 120, y: 340 };
let mercFollowTimer = null, mercListening = false;
function mercOnPointer(e) { mercPointer = { x: e.clientX, y: e.clientY }; }
function mercEnsureFollow() {
  if (typeof document === "undefined") return () => {};
  if (!document.getElementById("ro-merc-follow")) {
    mercFollowEl = document.createElement("div");
    mercFollowEl.id = "ro-merc-follow";
    mercFollowEl.style.cssText = "position:fixed;left:0;top:0;z-index:60;pointer-events:none;text-align:center;line-height:1.1";
    document.body.appendChild(mercFollowEl);
  } else mercFollowEl = document.getElementById("ro-merc-follow");
  mercFollowEl.innerHTML = mercState.mercs.slice(0, 3).map((m, i) => {
    const mp = MERC_POOL.find(x => x.id === m.id);
    return mp ? `<span style="display:inline-block;margin-left:${i ? 6 : 14}px"><span data-merc-sprite="${mp.id}"></span><span style="display:block;font-size:9px;color:#ffe082;text-shadow:0 1px 3px #000">${mp.name}傭兵 Lv.${m.level}</span></span>` : "";
  }).join("");
  paintMercIcons(mercFollowEl);
  if (!mercListening) { globalThis.addEventListener("pointermove", mercOnPointer); mercListening = true; }
  if (!mercFollowTimer) {
    mercFollowTimer = setInterval(() => {
      mercPos.x += (mercPointer.x + 26 - mercPos.x) * 0.07;
      mercPos.y += (mercPointer.y + 26 - mercPos.y) * 0.07;
      if (mercFollowEl) mercFollowEl.style.transform = `translate(${mercPos.x}px,${mercPos.y}px)`;
    }, 50);
  }
  return () => {
    if (mercFollowTimer) { clearInterval(mercFollowTimer); mercFollowTimer = null; }
    if (mercListening) { globalThis.removeEventListener("pointermove", mercOnPointer); mercListening = false; }
    mercFollowEl?.remove(); mercFollowEl = null;
  };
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
    const owned = mercState.mercs.map(m => { const mp = MERC_POOL.find(x => x.id === m.id); return mp ? mp.name + " Lv." + m.level : ""; }).join("　") || "尚無傭兵";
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
const mercenary = {
  apiVersion: 1,
  id: "mercenary",
  hooks: {
    town() { const a = mercEnsureFollow(); const b = mercEnsureNpc(); return () => { a(); b(); }; },
    battle() { return mercEnsureFollow(); },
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
