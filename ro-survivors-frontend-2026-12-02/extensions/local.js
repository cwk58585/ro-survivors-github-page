// Register reviewed, same-site MODs here. See docs/extensions.md.
import { p2p } from "./p2p/index.js";

// ===== 童話大陸：怪物與幻獸寵物（融入式新增，無外接面板）=====
// 原遊戲流程不變：童話怪物出現在戰鬥波次；戰鬥中自動以封印石捕捉幻獸，
// 捕捉後寵物跟隨玩家；魔幣/可因/封印石顯示在遊戲 HUD 裡。
const FAIRY_KEY = "fairyland-mod-v1";
const fairyPets = [
  { id: "habi", name: "哈比兔", emoji: "🐰" },
  { id: "bubble", name: "泡泡史萊姆", emoji: "🫧" },
  { id: "starfox", name: "星塵狐", emoji: "🦊" },
  { id: "guarddog", name: "金銀城守衛犬", emoji: "🐶" },
];
function fairyLoad() {
  const base = { magicCoins: 0, kain: 100, seals: 10, pet: null, petLevel: 1, captures: 0, battleKills: 0 };
  try { return { ...base, ...JSON.parse(globalThis.localStorage?.getItem(FAIRY_KEY) || "{}") }; }
  catch { return base; }
}
let fairyState = fairyLoad();
function fairySave() { try { globalThis.localStorage?.setItem(FAIRY_KEY, JSON.stringify(fairyState)); } catch {} }
function fairyPet() { return fairyPets.find((p) => p.id === fairyState.pet) || null; }

// 小提示（原生風格 toast，自動消失，不是面板）
let fairyToastEl = null, fairyToastTimer = null;
function fairyToast(text) {
  if (typeof document === "undefined") return;
  if (!fairyToastEl) {
    fairyToastEl = document.createElement("div");
    fairyToastEl.style.cssText = "position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:2147483000;background:rgba(20,16,40,.88);color:#ffe082;border:1px solid rgba(255,213,77,.7);border-radius:999px;padding:6px 14px;font:13px/1.3 system-ui,sans-serif;pointer-events:none;white-space:nowrap";
    document.body.appendChild(fairyToastEl);
  }
  fairyToastEl.textContent = text;
  fairyToastEl.style.display = "block";
  clearTimeout(fairyToastTimer);
  fairyToastTimer = setTimeout(() => { if (fairyToastEl) fairyToastEl.style.display = "none"; }, 3200);
}

// 貨幣顯示進遊戲 HUD（#hud / #timer-box 裡的小 chip）
function fairyHud() {
  if (typeof document === "undefined") return;
  const host = document.getElementById("timer-box") || document.getElementById("hud");
  if (!host) return;
  let chip = document.getElementById("fairyland-hud");
  if (!chip) {
    chip = document.createElement("span");
    chip.id = "fairyland-hud";
    chip.style.cssText = "margin-left:6px;font-size:12px;color:#ffe082;white-space:nowrap";
    host.appendChild(chip);
  }
  const pet = fairyPet();
  chip.textContent = "🪙" + fairyState.magicCoins + " 💠" + fairyState.kain + " 🔮" + fairyState.seals + (pet ? " " + pet.emoji + "Lv." + fairyState.petLevel : "");
}

// 寵物跟隨（只有寵物本身，沒有面板）
let fairyPetEl = null, fairyPointer = { x: 160, y: 300 }, fairyPetPos = { x: 120, y: 340 };
let fairyFollowTimer = null, fairyListening = false;
function fairyOnPointer(event) { fairyPointer = { x: event.clientX, y: event.clientY }; }
function fairyEnsurePet() {
  if (typeof document === "undefined") return () => {};
  if (!document.getElementById("fairyland-pet")) {
    fairyPetEl = document.createElement("div");
    fairyPetEl.id = "fairyland-pet";
    fairyPetEl.style.cssText = "position:fixed;left:0;top:0;z-index:60;font-size:30px;pointer-events:none;text-shadow:0 2px 6px rgba(0,0,0,.55);text-align:center;line-height:1";
    document.body.appendChild(fairyPetEl);
  } else fairyPetEl = document.getElementById("fairyland-pet");
  const pet = fairyPet();
  fairyPetEl.innerHTML = pet ? pet.emoji + `<div style="font-size:10px;color:#fff">${pet.name} Lv.${fairyState.petLevel}</div>` : "";
  if (!fairyListening) { globalThis.addEventListener("pointermove", fairyOnPointer); fairyListening = true; }
  if (!fairyFollowTimer) {
    fairyFollowTimer = setInterval(() => {
      fairyPetPos.x += (fairyPointer.x + 26 - fairyPetPos.x) * 0.07;
      fairyPetPos.y += (fairyPointer.y + 26 - fairyPetPos.y) * 0.07;
      if (fairyPetEl) fairyPetEl.style.transform = `translate(${fairyPetPos.x}px,${fairyPetPos.y}px)`;
      fairyHud();
    }, 60);
  }
  fairyHud();
  return () => {
    if (fairyFollowTimer) { clearInterval(fairyFollowTimer); fairyFollowTimer = null; }
    if (fairyListening) { globalThis.removeEventListener("pointermove", fairyOnPointer); fairyListening = false; }
    fairyPetEl?.remove(); fairyPetEl = null;
    document.getElementById("fairyland-hud")?.remove();
  };
}

// 封印石捕捉：戰鬥累計擊殺達門檻時自動擲封印石（75% 成功）
const FAIRY_CAPTURE_AT = [10, 60, 140, 260];
function fairyTryCapture() {
  const idx = Math.min(fairyState.captures, fairyPets.length - 1);
  const target = fairyPets[idx];
  if (fairyState.seals <= 0) { fairyToast("🔮 封印石不足，無法捕捉 " + target.name); return; }
  fairyState.seals -= 1;
  if (Math.random() < 0.75) {
    if (fairyState.pet === target.id) fairyState.petLevel += 1;
    else { fairyState.pet = target.id; fairyState.petLevel = 1; }
    fairyState.captures += 1;
    fairyToast("🔮 封印成功！" + target.emoji + target.name + " 成為你的寵物，跟隨參戰！");
  } else {
    fairyToast("🔮 " + target.name + " 掙脫了封印…繼續戰鬥再試！");
    fairyState.battleKills = Math.max(0, fairyState.battleKills - 5);
  }
  fairySave(); fairyEnsurePet(); fairyHud();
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
    town() { return fairyEnsurePet(); },
    battle(context) {
      const cleanup = fairyEnsurePet();
      let lastKills = null;
      const timer = setInterval(() => {
        let s = null; try { s = context?.stats?.(); } catch {}
        if (!s) return;
        const kills = s.kills ?? s.defeated ?? s.killCount ?? s.monstersDefeated ?? s.totalKills;
        if (typeof kills !== "number") return;
        if (lastKills === null) { lastKills = kills; return; }
        const delta = Math.max(0, kills - lastKills); lastKills = kills;
        if (!delta) return;
        fairyState.battleKills += delta;
        for (let i = 0; i < delta; i++) {
          if (Math.random() < 0.02) {
            const amount = 1 + Math.floor(Math.random() * 100);
            fairyState.magicCoins += amount;
            fairyToast("🪙 魔幣掉落！+" + amount + " 魔幣");
          }
        }
        const need = FAIRY_CAPTURE_AT[Math.min(fairyState.captures, FAIRY_CAPTURE_AT.length - 1)];
        if (fairyState.battleKills >= need && fairyState.captures < 99) {
          fairyState.battleKills = 0;
          fairyTryCapture();
        }
        fairySave(); fairyHud();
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
