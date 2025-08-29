// Stable, self-contained game with reliable menu/shop/death back behavior.
// Put this file after the HTML (script tag at end of body).

/* ---------- DOM ---------- */
const menuEl = document.getElementById("menu");
const shopEl = document.getElementById("shop");
const deathEl = document.getElementById("deathScreen");
const deathMsg = document.getElementById("deathMessage");
const coinDisplay = document.getElementById("coinDisplay");

const startBtn = document.getElementById("startBtn");
const shopBtn = document.getElementById("shopBtn");
const shopBackBtn = document.getElementById("shopBackBtn");
const deathBackBtn = document.getElementById("deathBackBtn");
const restartBtn = document.getElementById("restartBtn");

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

/* ---------- Canvas sizing ---------- */
function resizeCanvas() {
  canvas.width = Math.floor(window.innerWidth * 0.90);
  canvas.height = Math.floor(window.innerHeight * 0.80);
}
resizeCanvas();
window.addEventListener("resize", () => {
  resizeCanvas();
  // optional: preserve player position clamped to new size later
});

/* ---------- Game State ---------- */
let animId = null;
let gameRunning = false;
let player = null;
let bullets = [];
let enemies = [];
let wave = 1;
let coins = 0;
let keys = {};
let mouse = { x: 0, y: 0 };

/* ---------- Classes ---------- */
class Player {
  constructor() {
    this.x = canvas.width / 2;
    this.y = canvas.height / 2;
    this.radius = 18;
    this.maxHp = 100;
    this.hp = this.maxHp;
    this.speed = 4;
    this.shootCooldown = 400; // ms
    this.lastShot = 0;
  }
  update() {
    if (keys["w"]) this.y -= this.speed;
    if (keys["s"]) this.y += this.speed;
    if (keys["a"]) this.x -= this.speed;
    if (keys["d"]) this.x += this.speed;
    // clamp
    this.x = Math.max(this.radius, Math.min(canvas.width - this.radius, this.x));
    this.y = Math.max(this.radius, Math.min(canvas.height - this.radius, this.y));
  }
  draw() {
    ctx.fillStyle = "cyan";
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  canShoot() {
    return Date.now() - this.lastShot >= this.shootCooldown;
  }
  shoot() {
    if (!this.canShoot()) return;
    const ang = Math.atan2(mouse.y - this.y, mouse.x - this.x);
    bullets.push(new Bullet(this.x, this.y, ang));
    this.lastShot = Date.now();
  }
}

class Bullet {
  constructor(x, y, angle) {
    this.x = x; this.y = y; this.r = 5;
    this.speed = 9; this.dx = Math.cos(angle) * this.speed; this.dy = Math.sin(angle) * this.speed;
  }
  update() { this.x += this.dx; this.y += this.dy; }
  draw() { ctx.fillStyle = "yellow"; ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, Math.PI*2); ctx.fill(); }
}

class Enemy {
  constructor(x, y) {
    this.x = x; this.y = y; this.r = 14; this.hp = 1;
    this.speed = 1.2; this.damage = 2; this.lastAttack = 0; // 2 damage per hit, cooldown
  }
  update() {
    if (!player) return;
    const dx = player.x - this.x, dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    this.x += (dx / dist) * this.speed;
    this.y += (dy / dist) * this.speed;
    // attack with 1s cooldown
    if (dist < this.r + player.radius) {
      const now = Date.now();
      if (now - this.lastAttack >= 1000) {
        player.hp -= this.damage;
        this.lastAttack = now;
      }
    }
  }
  draw() { ctx.fillStyle = "red"; ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, Math.PI*2); ctx.fill(); }
}

/* ---------- Game helpers ---------- */
function spawnWave() {
  const count = Math.max(3, Math.floor(wave * 3));
  for (let i = 0; i < count; i++) {
    // spawn at a random edge
    const side = Math.floor(Math.random()*4);
    let x, y;
    if (side===0){ x = 0; y = Math.random()*canvas.height; }
    else if (side===1){ x = canvas.width; y = Math.random()*canvas.height; }
    else if (side===2){ x = Math.random()*canvas.width; y = 0; }
    else { x = Math.random()*canvas.width; y = canvas.height; }
    enemies.push(new Enemy(x, y));
  }
}

/* ---------- HUD drawing ---------- */
function drawHUD() {
  ctx.fillStyle = "white"; ctx.font = "18px Inter, Arial";
  // Wave
  ctx.fillText(`Wave: ${wave}`, 20, 28);
  // Coins
  ctx.fillText(`Coins: ${coins}`, 20, 52);
  // HP bar background
  const barX = 20, barY = 70, barW = 220, barH = 20;
  ctx.fillStyle = "#444"; ctx.fillRect(barX, barY, barW, barH);
  // HP fill (green)
  const hpRatio = Math.max(0, player.hp / player.maxHp);
  ctx.fillStyle = "limegreen"; ctx.fillRect(barX, barY, barW * hpRatio, barH);
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(barX, barY, barW, barH);
  ctx.fillStyle = "white"; ctx.fillText(`${player.hp} / ${player.maxHp}`, barX + barW + 10, barY + barH - 4);
}

/* ---------- Main loop ---------- */
function loop() {
  if (!gameRunning) return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // update
  player.update();
  // bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.update();
    // remove offscreen
    if (b.x < -20 || b.x > canvas.width +20 || b.y < -20 || b.y > canvas.height +20) {
      bullets.splice(i,1); continue;
    }
    // bullet vs enemy
    for (let j = enemies.length -1; j >=0; j--) {
      const e = enemies[j];
      const dx = b.x - e.x, dy = b.y - e.y;
      if (Math.hypot(dx,dy) < b.r + e.r) {
        e.hp -= 1;
        bullets.splice(i,1);
        if (e.hp <= 0) {
          enemies.splice(j,1);
          coins += 1;
          coinDisplay.textContent = coins;
        }
        break;
      }
    }
  }
  // enemies
  for (let i = enemies.length -1; i >=0; i--) {
    const e = enemies[i];
    e.update();
  }

  // draw
  player.draw();
  bullets.forEach(b => b.draw());
  enemies.forEach(e => e.draw());
  drawHUD();

  // next wave
  if (enemies.length === 0) {
    wave++;
    spawnWave();
  }

  // death
  if (player.hp <= 0) {
    showDeath();
    return;
  }

  animId = requestAnimationFrame(loop);
}

/* ---------- Game flow functions ---------- */
function startGame() {
  // stop any previous loop
  stopGameLoop();

  // hide panels
  menuEl.style.display = "none";
  shopEl.style.display = "none";
  deathEl.style.display = "none";

  // reset state
  bullets = [];
  enemies = [];
  coins = 0;
  wave = 1;
  player = new Player();
  coinDisplay.textContent = coins;

  gameRunning = true;
  spawnWave();
  animId = requestAnimationFrame(loop);
}

function openShop() {
  menuEl.style.display = "none";
  shopEl.style.display = "block";
}

function backToMenu() {
  // stop game loop & return UI to main menu
  stopGameLoop();
  gameRunning = false;
  menuEl.style.display = "block";
  shopEl.style.display = "none";
  deathEl.style.display = "none";
  canvas.style.display = "none";
}

function restartGameFromDeath() {
  // hide death and directly start a new run
  deathEl.style.display = "none";
  startGame();
}

function showDeath() {
  stopGameLoop();
  gameRunning = false;
  canvas.style.display = "none";
  deathEl.style.display = "block";
  deathMsg.textContent = `You reached Wave ${wave} — Coins: ${coins}`;
}

/* ensure animation stopped */
function stopGameLoop() {
  if (animId !== null) {
    cancelAnimationFrame(animId);
    animId = null;
  }
}

/* ---------- Shop actions ---------- */
function buyClass(name, cost) {
  if (coins >= cost) {
    coins -= cost;
    coinDisplay.textContent = coins;
    alert(`Bought ${name}! (effect not implemented in this demo)`);
  } else {
    alert("Not enough coins.");
  }
}

/* ---------- Input ---------- */
window.addEventListener("keydown", (e) => {
  keys[e.key.toLowerCase()] = true;
  // Space to shoot
  if (e.code === "Space") {
    if (player) player.shoot();
  }
});
window.addEventListener("keyup", (e) => keys[e.key.toLowerCase()] = false);

canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
});
canvas.addEventListener("mousedown", (e) => {
  // click to shoot
  if (player) player.shoot();
});

/* ---------- Wire UI buttons ---------- */
startBtn.addEventListener("click", () => {
  canvas.style.display = "block";
  startGame();
});
shopBtn.addEventListener("click", openShop);
shopBackBtn.addEventListener("click", () => {
  shopEl.style.display = "none";
  menuEl.style.display = "block";
});
deathBackBtn.addEventListener("click", backToMenu);
restartBtn.addEventListener("click", restartGameFromDeath);

/* ---------- Safety: keep canvas hidden until game starts ---------- */
canvas.style.display = "none";
coinDisplay.textContent = coins;
