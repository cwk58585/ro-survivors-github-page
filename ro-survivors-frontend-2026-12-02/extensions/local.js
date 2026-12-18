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
  { id: "firefox", name: "火狐狸", emoji: "🦊" },
  { id: "thunderbird", name: "雷鳥", emoji: "🐦" },
  { id: "snowrabbit", name: "雪兔", emoji: "🐇" },
  { id: "mushroom", name: "蘑菇怪", emoji: "🍄" },
  { id: "bat", name: "洞窟蝙蝠", emoji: "🦇" },
  { id: "wolf", name: "草原狼", emoji: "🐺" },
  { id: "cat", name: "夢幻貓", emoji: "🐱" },
  { id: "owl", name: "超夢幻貓頭鷹", emoji: "🦉" },
  { id: "dragon", name: "幼龍", emoji: "🐲" },
  { id: "unicorn", name: "獨角獸", emoji: "🦄" },
  { id: "panda", name: "竹林熊貓", emoji: "🐼" },
  { id: "penguin", name: "冰原企鵝", emoji: "🐧" },
  { id: "frog", name: "變異毒蛙", emoji: "🐸" },
  { id: "bee", name: "蜂蜜蜂", emoji: "🐝" },
  { id: "butterfly", name: "彩蝶", emoji: "🦋" },
  { id: "turtle", name: "玄武龜", emoji: "🐢" },
  { id: "snake", name: "碧蛇", emoji: "🐍" },
  { id: "boar", name: "野豬王", emoji: "🐗" },
  { id: "deer", name: "森林鹿", emoji: "🦌" },
  { id: "phoenix", name: "鳳凰雛鳥", emoji: "🐦‍🔥" },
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
const FAIRY_CAPTURE_AT = Array.from({length:24},(_,i)=>10+i*50);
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
    { id: "fairy_fire_fox", name: "Fire Fox", level: 8, hp: 204, speed: 70, damage: 13, exp: 34, radius: 17, sprite: "poring" },
    { id: "fairy_thunder_bird", name: "Thunder Bird", level: 10, hp: 240, speed: 82, damage: 15, exp: 40, radius: 18, sprite: "poring" },
    { id: "fairy_snow_rabbit", name: "Snow Rabbit", level: 6, hp: 168, speed: 94, damage: 11, exp: 28, radius: 19, sprite: "poring" },
    { id: "fairy_mushroom", name: "Mushroom Monster", level: 7, hp: 186, speed: 106, damage: 12, exp: 31, radius: 20, sprite: "poring" },
    { id: "fairy_cave_bat", name: "Cave Bat", level: 9, hp: 222, speed: 118, damage: 14, exp: 37, radius: 17, sprite: "poring" },
    { id: "fairy_prairie_wolf", name: "Prairie Wolf", level: 12, hp: 276, speed: 70, damage: 17, exp: 46, radius: 18, sprite: "poring" },
    { id: "fairy_dream_cat", name: "Dream Cat", level: 11, hp: 258, speed: 82, damage: 16, exp: 43, radius: 19, sprite: "poring" },
    { id: "fairy_dream_owl", name: "Dream Owl", level: 14, hp: 312, speed: 94, damage: 19, exp: 52, radius: 20, sprite: "poring" },
    { id: "fairy_baby_dragon", name: "Baby Dragon", level: 18, hp: 384, speed: 106, damage: 23, exp: 64, radius: 17, sprite: "poring" },
    { id: "fairy_unicorn", name: "Unicorn", level: 16, hp: 348, speed: 118, damage: 21, exp: 58, radius: 18, sprite: "poring" },
    { id: "fairy_panda", name: "Bamboo Panda", level: 13, hp: 294, speed: 70, damage: 18, exp: 49, radius: 19, sprite: "poring" },
    { id: "fairy_penguin", name: "Ice Penguin", level: 10, hp: 240, speed: 82, damage: 15, exp: 40, radius: 20, sprite: "poring" },
    { id: "fairy_poison_frog", name: "Poison Frog", level: 8, hp: 204, speed: 94, damage: 13, exp: 34, radius: 17, sprite: "poring" },
    { id: "fairy_honey_bee", name: "Honey Bee", level: 7, hp: 186, speed: 106, damage: 12, exp: 31, radius: 18, sprite: "poring" },
    { id: "fairy_butterfly", name: "Rainbow Butterfly", level: 9, hp: 222, speed: 118, damage: 14, exp: 37, radius: 19, sprite: "poring" },
    { id: "fairy_turtle", name: "Black Turtle", level: 15, hp: 330, speed: 70, damage: 20, exp: 55, radius: 20, sprite: "poring" },
    { id: "fairy_snake", name: "Jade Snake", level: 12, hp: 276, speed: 82, damage: 17, exp: 46, radius: 17, sprite: "poring" },
    { id: "fairy_boar", name: "Boar King", level: 17, hp: 366, speed: 94, damage: 22, exp: 61, radius: 18, sprite: "poring" },
    { id: "fairy_deer", name: "Forest Deer", level: 11, hp: 258, speed: 106, damage: 16, exp: 43, radius: 19, sprite: "poring" },
    { id: "fairy_phoenix", name: "Phoenix Chick", level: 20, hp: 420, speed: 118, damage: 25, exp: 70, radius: 20, sprite: "poring" },
  ],
  soloWaves: [
    { stage: "prontera", wave: 0, monster: "fairy_habi_rabbit" },
    { stage: "prontera", wave: 1, monster: "fairy_bubble_slime" },
    { stage: "prontera", wave: 2, monster: "fairy_star_fox" },
    { stage: "prontera", wave: 3, monster: "fairy_guard_dog" },
    { stage: "prontera", wave: 4, monster: "fairy_fire_fox" },
    { stage: "prontera", wave: 5, monster: "fairy_thunder_bird" },
    { stage: "prontera", wave: 6, monster: "fairy_snow_rabbit" },
    { stage: "prontera", wave: 7, monster: "fairy_mushroom" },
    { stage: "prontera", wave: 8, monster: "fairy_cave_bat" },
    { stage: "prontera", wave: 9, monster: "fairy_prairie_wolf" },
    { stage: "prontera", wave: 10, monster: "fairy_dream_cat" },
    { stage: "prontera", wave: 11, monster: "fairy_dream_owl" },
    { stage: "prontera", wave: 12, monster: "fairy_baby_dragon" },
    { stage: "prontera", wave: 13, monster: "fairy_unicorn" },
    { stage: "prontera", wave: 14, monster: "fairy_panda" },
    { stage: "prontera", wave: 15, monster: "fairy_penguin" },
    { stage: "prontera", wave: 16, monster: "fairy_poison_frog" },
    { stage: "prontera", wave: 17, monster: "fairy_honey_bee" },
    { stage: "prontera", wave: 18, monster: "fairy_butterfly" },
    { stage: "prontera", wave: 19, monster: "fairy_turtle" },
    { stage: "prontera", wave: 20, monster: "fairy_snake" },
    { stage: "prontera", wave: 21, monster: "fairy_boar" },
    { stage: "prontera", wave: 22, monster: "fairy_deer" },
    { stage: "prontera", wave: 23, monster: "fairy_phoenix" },
  ],
  gearSources: { fairy_habi_rabbit: "poring", fairy_bubble_slime: "poring", fairy_star_fox: "poring", fairy_guard_dog: "poring", fairy_fire_fox: "poring", fairy_thunder_bird: "poring", fairy_snow_rabbit: "poring", fairy_mushroom: "poring", fairy_cave_bat: "poring", fairy_prairie_wolf: "poring", fairy_dream_cat: "poring", fairy_dream_owl: "poring", fairy_baby_dragon: "poring", fairy_unicorn: "poring", fairy_panda: "poring", fairy_penguin: "poring", fairy_poison_frog: "poring", fairy_honey_bee: "poring", fairy_butterfly: "poring", fairy_turtle: "poring", fairy_snake: "poring", fairy_boar: "poring", fairy_deer: "poring", fairy_phoenix: "poring" },
  translations: { "zh-TW": { "Habi Rabbit": "哈比兔", "Bubble Slime": "泡泡史萊姆", "Star Fox": "星塵狐", "Gold Silver Guard Dog": "金銀城守衛犬", "Fire Fox": "火狐狸", "Thunder Bird": "雷鳥", "Snow Rabbit": "雪兔", "Mushroom Monster": "蘑菇怪", "Cave Bat": "洞窟蝙蝠", "Prairie Wolf": "草原狼", "Dream Cat": "夢幻貓", "Dream Owl": "超夢幻貓頭鷹", "Baby Dragon": "幼龍", "Unicorn": "獨角獸", "Bamboo Panda": "竹林熊貓", "Ice Penguin": "冰原企鵝", "Poison Frog": "變異毒蛙", "Honey Bee": "蜂蜜蜂", "Rainbow Butterfly": "彩蝶", "Black Turtle": "玄武龜", "Jade Snake": "碧蛇", "Boar King": "野豬王", "Forest Deer": "森林鹿", "Phoenix Chick": "鳳凰雛鳥" } },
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
