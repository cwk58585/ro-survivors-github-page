// Register reviewed, same-site MODs here. See docs/extensions.md.
import { p2p } from "./p2p/index.js";

// ===== 童話大陸 MOD（Fairyland）=====
const FAIRY_KEY = "fairyland-mod-v1";
const fairyPets = [
  { id: "habi", name: "哈比兔", emoji: "🐰" },
  { id: "bubble", name: "泡泡史萊姆", emoji: "🫧" },
  { id: "starfox", name: "星塵狐", emoji: "🦊" },
  { id: "guarddog", name: "金銀城守衛犬", emoji: "🐶" },
];
function fairyLoad() {
  const base = { magicCoins: 0, kain: 100, seals: 10, pet: null, petLevel: 1, captures: 0 };
  try { return { ...base, ...JSON.parse(globalThis.localStorage?.getItem(FAIRY_KEY) || "{}") }; }
  catch { return base; }
}
let fairyState = fairyLoad();
let fairyRoot = null, fairyPetEl = null, fairyExpanded = false;
let fairySelected = "habi", fairyLocation = "吉恩村";
let fairyMessage = "歡迎來到童話大陸！從吉恩村出發，或前往金銀城逛攤位。";
let fairyPointer = { x: 120, y: 220 }, fairyPetPos = { x: 80, y: 260 };
let fairyFollowTimer = null, fairyListening = false;
function fairySave() { try { globalThis.localStorage?.setItem(FAIRY_KEY, JSON.stringify(fairyState)); } catch {} }
function fairyPet() { return fairyPets.find((p) => p.id === fairyState.pet) || null; }
function fairyRender() {
  if (!fairyRoot) return;
  const pet = fairyPet();
  const petText = pet ? pet.emoji + pet.name + " Lv." + fairyState.petLevel : "尚無幻獸";
  const detail = fairyExpanded ? `
    <div style="margin-top:8px;line-height:1.5">
      <div>📍場景入口：<b>${fairyLocation}</b></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">
        <button data-act="loc" data-v="吉恩村">🏡 吉恩村</button>
        <button data-act="loc" data-v="金銀城">🏰 金銀城</button>
      </div>
      <div>幻獸（點選後用封印石捕捉，成功率 75%）：</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">
        ${fairyPets.map((p) => `<button data-act="select" data-v="${p.id}" style="${fairySelected === p.id ? "outline:2px solid #ffd54d;" : ""}">${p.emoji} ${p.name}</button>`).join("")}
      </div>
      <button data-act="capture">🔮 用封印石捕捉（剩 ${fairyState.seals}）</button>
      <div style="margin-top:10px">🏪 <b>攤位商店</b>（金銀城攤位）</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">
        <button data-act="buy-seal">封印石 50魔幣</button>
        <button data-act="buy-seal-kain">封印石 5可因</button>
        <button data-act="feed">幻獸飼料 20魔幣</button>
        <button data-act="exchange">100魔幣兌10可因</button>
      </div>
      <div style="opacity:.9">戰鬥擊敗怪物時，2% 機率掉落 1–100 魔幣。</div>
      <div style="margin-top:6px;color:#ffe082">${fairyMessage}</div>
    </div>` : "";
  fairyRoot.innerHTML = `
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <b>🏰 童話大陸</b><span>🪙魔幣 ${fairyState.magicCoins}</span>
      <span>💠可因 ${fairyState.kain}</span><span>🔮封印石 ${fairyState.seals}</span>
      <span>${petText}</span>
      <button data-act="toggle">${fairyExpanded ? "收起" : "展開"}</button>
    </div>${detail}`;
  fairyRoot.querySelectorAll("button").forEach((b) => {
    b.style.cssText = "background:#4a3577;color:#fff;border:1px solid #ffd54d;border-radius:8px;padding:5px 9px;cursor:pointer;font-size:13px";
  });
  if (fairyPetEl) fairyPetEl.textContent = pet ? pet.emoji : "";
}
function fairyOnClick(event) {
  const btn = event.target.closest("button[data-act]"); if (!btn) return;
  const act = btn.dataset.act, v = btn.dataset.v;
  if (act === "toggle") fairyExpanded = !fairyExpanded;
  else if (act === "loc") { fairyLocation = v; fairyMessage = v === "吉恩村" ? "已抵達吉恩村：哈比兔在村外草原出沒，準備封印石吧！" : "已抵達金銀城：攤位商店與幻獸市集開張中！"; }
  else if (act === "select") fairySelected = v;
  else if (act === "capture") {
    if (fairyState.seals <= 0) fairyMessage = "封印石不足，請到攤位商店購買。";
    else {
      fairyState.seals -= 1;
      const target = fairyPets.find((p) => p.id === fairySelected);
      if (Math.random() < 0.75) {
        if (fairyState.pet === target.id) fairyState.petLevel += 1; else { fairyState.pet = target.id; fairyState.petLevel = 1; }
        fairyState.captures += 1;
        fairyMessage = "封印成功！" + target.emoji + target.name + " 成為你的幻獸，會跟隨你移動。";
      } else fairyMessage = target.name + " 掙脫了封印，再試一次！";
    }
  }
  else if (act === "buy-seal") { if (fairyState.magicCoins >= 50) { fairyState.magicCoins -= 50; fairyState.seals += 1; fairyMessage = "攤位購入封印石 x1。"; } else fairyMessage = "魔幣不足（需 50）。"; }
  else if (act === "buy-seal-kain") { if (fairyState.kain >= 5) { fairyState.kain -= 5; fairyState.seals += 1; fairyMessage = "以可因購入封印石 x1。"; } else fairyMessage = "可因不足（需 5）。"; }
  else if (act === "feed") {
    if (!fairyState.pet) fairyMessage = "先捕捉一隻幻獸再餵飼料。";
    else if (fairyState.magicCoins >= 20) { fairyState.magicCoins -= 20; fairyState.petLevel += 1; fairyMessage = fairyPet().name + " 吃了飼料，升到 Lv." + fairyState.petLevel + "！"; }
    else fairyMessage = "魔幣不足（需 20）。";
  }
  else if (act === "exchange") { if (fairyState.magicCoins >= 100) { fairyState.magicCoins -= 100; fairyState.kain += 10; fairyMessage = "兌換成功：+10 可因。"; } else fairyMessage = "魔幣不足（需 100）。"; }
  fairySave(); fairyRender();
}
function fairyOnPointer(event) { fairyPointer = { x: event.clientX, y: event.clientY }; }
function fairyEnsureUI() {
  if (typeof document === "undefined") return () => {};
  if (!document.getElementById("fairyland-mod")) {
    fairyRoot = document.createElement("div");
    fairyRoot.id = "fairyland-mod";
    fairyRoot.style.cssText = "position:fixed;left:10px;top:64px;z-index:2147483000;max-width:min(92vw,380px);background:rgba(35,22,68,.94);color:#fff;border:2px solid #ffd54d;border-radius:14px;padding:10px 12px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.45)";
    fairyRoot.addEventListener("click", fairyOnClick);
    document.body.appendChild(fairyRoot);
    fairyPetEl = document.createElement("div");
    fairyPetEl.id = "fairyland-pet";
    fairyPetEl.style.cssText = "position:fixed;left:0;top:0;z-index:2147482999;font-size:36px;pointer-events:none;text-shadow:0 2px 6px rgba(0,0,0,.6)";
    document.body.appendChild(fairyPetEl);
  } else { fairyRoot = document.getElementById("fairyland-mod"); fairyPetEl = document.getElementById("fairyland-pet"); }
  if (!fairyListening) { globalThis.addEventListener("pointermove", fairyOnPointer); fairyListening = true; }
  if (!fairyFollowTimer) {
    fairyFollowTimer = setInterval(() => {
      fairyPetPos.x += (fairyPointer.x + 28 - fairyPetPos.x) * 0.08;
      fairyPetPos.y += (fairyPointer.y + 28 - fairyPetPos.y) * 0.08;
      if (fairyPetEl) fairyPetEl.style.transform = `translate(${fairyPetPos.x}px,${fairyPetPos.y}px)`;
    }, 50);
  }
  fairyRender();
  return () => {
    if (fairyFollowTimer) { clearInterval(fairyFollowTimer); fairyFollowTimer = null; }
    if (fairyListening) { globalThis.removeEventListener("pointermove", fairyOnPointer); fairyListening = false; }
    fairyRoot?.remove(); fairyPetEl?.remove(); fairyRoot = null; fairyPetEl = null;
  };
}
const fairyland = {
  apiVersion: 1,
  id: "fairyland",
  monsters: [
    { id: "fairy_habi_rabbit", name: "Habi Rabbit", level: 3, hp: 55, speed: 95, damage: 6, exp: 10, radius: 18, sprite: "poring" },
    { id: "fairy_bubble_slime", name: "Bubble Slime", level: 5, hp: 80, speed: 65, damage: 8, exp: 14, radius: 20, sprite: "poring" },
    { id: "fairy_star_fox", name: "Star Fox", level: 9, hp: 150, speed: 110, damage: 13, exp: 26, radius: 19, sprite: "poring" },
    { id: "fairy_guard_dog", name: "Gold Silver Guard Dog", level: 13, hp: 260, speed: 90, damage: 18, exp: 42, radius: 22, sprite: "poring" },
  ],
  soloWaves: [
    { stage: "prontera", wave: 0, monster: "fairy_habi_rabbit" },
    { stage: "prontera", wave: 1, monster: "fairy_bubble_slime" },
    { stage: "prontera", wave: 2, monster: "fairy_star_fox" },
    { stage: "prontera", wave: 3, monster: "fairy_guard_dog" },
  ],
  gearSources: { fairy_habi_rabbit: "poring", fairy_bubble_slime: "poring", fairy_star_fox: "poring", fairy_guard_dog: "poring" },
  translations: { "zh-TW": { "Habi Rabbit": "哈比兔", "Bubble Slime": "泡泡史萊姆", "Star Fox": "星塵狐", "Gold Silver Guard Dog": "金銀城守衛犬" } },
  hooks: {
    ready() { return fairyEnsureUI(); },
    town() { fairyMessage = "吉恩村 / 金銀城入口已開啟，點「展開」進入童話大陸。"; return fairyEnsureUI(); },
    battle(context) {
      const cleanup = fairyEnsureUI();
      let lastKills = null;
      const timer = setInterval(() => {
        let s = null; try { s = context?.stats?.(); } catch {}
        if (!s) return;
        const kills = s.kills ?? s.defeated ?? s.killCount ?? s.monstersDefeated ?? s.totalKills;
        if (typeof kills !== "number") return;
        if (lastKills === null) { lastKills = kills; return; }
        const delta = Math.max(0, kills - lastKills); lastKills = kills;
        for (let i = 0; i < delta; i++) {
          if (Math.random() < 0.02) {
            const amount = 1 + Math.floor(Math.random() * 100);
            fairyState.magicCoins += amount;
            fairyMessage = "🪙 魔幣掉落！獲得 " + amount + " 魔幣。";
            fairySave(); fairyRender();
          }
        }
      }, 500);
      return () => { clearInterval(timer); cleanup(); };
    },
  },
};

const mods = [p2p, fairyland];
const query = new URLSearchParams(globalThis.location?.search || "");
const disabled = new Set(query.getAll("nomod"));
if (query.has("nop2p")) disabled.add("p2p");
export const localExtensions = mods.filter((mod) => !disabled.has(mod.id));
