const c = document.getElementById('c'), g = c.getContext('2d');
const hud = document.getElementById('hud'), btn = document.getElementById('start');
const help = document.getElementById('help'), stage = document.getElementById('stage');
const icons = { cow: '🐄', auto: '🛺', dog: '🐕', cart: '🛒' };
const stalls = { puchka: ['PUCHKA', '🥣'], vadapav: ['VADA PAV', '🍔'], chai: ['CHAI', '☕'] };
const types = ['puchka', 'vadapav', 'chai', 'cow', 'auto', 'dog', 'cart', 'barricade', 'pothole'];
const low = ['dog', 'barricade', 'pothole']; // these can be jumped
let audio, muted = false, honk = 1, laneX,
    lane, jump, items, coins, dist = 0, speed, timer, last, running = false, best = 0;
let H = 500; // road height, changes to fill the screen
try { best = Number(localStorage.getItem('galiBest')) || 0; } catch (e) {}

// size the canvas to the free space; the height only changes between rides
function fit(newHeight) {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  if (newHeight) {
    H = Math.max(500, Math.round(420 * h / w));
    c.height = H;
  }
  const s = Math.min(w / 420, h / H);
  c.style.width = 420 * s + 'px';
  c.style.height = H * s + 'px';
}
function mod(n, m) { return ((n % m) + m) % m; }

function reset() {
  lane = 1; laneX = 1; jump = 0; items = []; coins = 0; dist = 0; speed = 220; timer = 0;
}
function emoji(ch, px, py, size, flip) {
  g.save(); g.translate(px, py); if (flip) g.scale(-1, 1);
  g.font = size + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#000'; g.fillText(ch, 0, 0); g.restore();
}
function box(color, px, py, w, h) { g.fillStyle = color; g.fillRect(px, py, w, h); }
function label(text, px, py, color, size) {
  g.fillStyle = color; g.font = 'bold ' + size + 'px system-ui';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, px, py);
}
const walls = ['#f28c8c', '#7ec8c0', '#f6c35b', '#b69ad9', '#8fbf6a'];
const shops = ['चाय', 'मिठाई', 'KIRANA', 'मोबाइल', 'TAILOR'];
const calls = ['Sabzi le lo!', 'Chai, garam chai!', 'PEEP PEEP!', 'Bhaiya, side!', 'Taaza phal!'];
const goods = ['🍅', '🥭', '🍌', '🥻', '🏺', '🌶️'];

function street() {
  box('#565b60', 60, 0, 300, H);                  // road
  for (let y = (dist % 60) - 60; y < H; y += 60) {
    box('#e9e4d4', 158, y, 4, 30); box('#e9e4d4', 258, y, 4, 30);
  }
  // mud patches, pebbles and litter that move with the road
  for (let i = 0; i < Math.round(H * 0.14); i++) {
    const px = 66 + (i * 137) % 285, y = (i * 89 + dist) % (H + 40) - 20;
    if (i % 9 === 0) {
      g.fillStyle = 'rgba(121,85,50,.55)'; g.beginPath(); g.ellipse(px, y, 16, 9, i, 0, 7); g.fill();
    } else box(['#8a6a45', '#3d4145', '#a98f6a', '#6f5a40'][i % 4], px, y, 3 + i % 4, 3);
    if (i % 23 === 5) emoji(['🍂', '🥤'][i % 2], px, y, 14);
  }
  box('rgba(150,110,65,.6)', 60, 0, 9, H); box('rgba(150,110,65,.6)', 351, 0, 9, H); // dusty edges
  const first = Math.floor(dist / 100);
  for (let n = first - Math.ceil(H / 100); n <= first + 1; n++) {
    const y = dist - n * 100, k = mod(n, 5);
    // houses and shops on the left
    box(walls[k], 0, y, 60, 98); box('#7a3f2a', 0, y, 60, 8);
    box('#2f5d73', 8, y + 16, 16, 16); box('#2f5d73', 36, y + 16, 16, 16);
    box('#fff4d6', 2, y + 40, 56, 18); label(shops[k], 30, y + 49, '#a12622', 11);
    for (let j = 0; j < 5; j++) box(j % 2 ? '#fff' : '#d9443a', j * 12, y + 62, 12, 9);
    box('#4a2c20', 18, y + 72, 24, 26);
    // market stalls and people on the right
    box('#c99a6b', 360, y, 60, 100);
    box('#8a5a36', 364, y + 30, 52, 24);
    emoji(goods[mod(n, 6)], 377, y + 40, 20); emoji(goods[mod(n + 1, 6)], 401, y + 40, 20);
    emoji(['🧍', '👳', '👩', '🧔'][mod(n, 4)], 390, y + 78, 32);
  }
}
function stall(px, y, name, food) {
  box('#8a5a36', px - 34, y - 4, 68, 26);                     // counter
  box('#222', px - 30, y + 22, 10, 7); box('#222', px + 20, y + 22, 10, 7); // wheels
  for (let j = 0; j < 6; j++) box(j % 2 ? '#fff' : '#d9443a', px - 36 + j * 12, y - 30, 12, 10); // roof
  emoji(food, px, y - 11, 18);
  box('#fff4d6', px - 32, y + 2, 64, 15); label(name, px, y + 10, '#a12622', 10);
}
function draw() {
  street();
  for (const it of items) {
    const px = 110 + it.lane * 100;
    if (it.type === 'coin') {
      g.fillStyle = '#ffc83d'; g.beginPath(); g.arc(px, it.y, 14, 0, 7); g.fill();
      label('₹', px, it.y, '#7a5200', 16);
    } else if (it.type === 'barricade') {
      box('#ef5b45', px - 38, it.y - 10, 76, 20); box('#fff', px - 20, it.y - 10, 12, 20); box('#fff', px + 10, it.y - 10, 12, 20);
    } else if (it.type === 'pothole') {
      g.fillStyle = '#23262a'; g.beginPath(); g.ellipse(px, it.y, 32, 15, 0, 0, 7); g.fill();
    } else if (stalls[it.type]) stall(px, it.y, ...stalls[it.type]);
    else emoji(icons[it.type], px, it.y, it.type === 'dog' ? 38 : 52);
  }
  const x = 110 + laneX * 100, lift = Math.sin(jump / 0.6 * Math.PI) * 45;
  g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, H - 52, 14, 8, 0, 0, 7); g.fill();
  g.save(); g.translate(x, H - 80 - lift); g.rotate(Math.PI / 2); // point up the road
  emoji('🛵', 0, 0, 50); g.restore();
  const n = Math.floor(dist / 500);
  if (running && dist % 500 < 260) {
    const px = 140 + (n * 77) % 140;
    box('#fff', px - 70, 60, 140, 24); label(calls[n % 5], px, 72, '#14333a', 14);
  }
}
function update(dt) {
  speed += 6 * dt;            // gets faster over time
  dist += speed * dt;
  laneX += (lane - laneX) * Math.min(1, dt * 15);
  jump = Math.max(0, jump - dt);
  timer -= speed * dt;
  if (timer <= 0) {           // one new item at a time, so a path always exists
    const type = Math.random() < 0.3 ? 'coin' : types[Math.floor(Math.random() * types.length)];
    items.push({ type, lane: Math.floor(Math.random() * 3), y: -40 });
    timer = 170;
  }
  honk -= dt;
  if (honk <= 0) { beep(300 + Math.random() * 250, 0.18); honk = 0.6 + Math.random() * 1.5; }
  for (const it of items) {
    it.y += speed * dt;
    if (Math.abs(it.y - (H - 80)) > 30 || Math.abs(it.lane - laneX) > 0.5) continue;
    if (it.type === 'coin') { coins++; it.gone = true; beep(900, 0.1); }
    else if (!(jump > 0 && low.includes(it.type))) running = false;
  }
  items = items.filter(it => !it.gone && it.y < H + 40);
}
function beep(freq, secs) {
  if (muted || !audio) return;
  const o = audio.createOscillator(), v = audio.createGain();
  o.type = 'square'; o.frequency.value = freq; v.gain.value = 0.04;
  o.connect(v); v.connect(audio.destination); o.start(); o.stop(audio.currentTime + secs);
}
function score() { return Math.floor(dist / 20) + coins * 10; }
function loop(now) {
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.05)); last = now;
  update(dt); draw();
  if (running) {
    hud.textContent = 'Score ' + score() + ', coins ' + coins;
    requestAnimationFrame(loop);
  } else {
    best = Math.max(best, score());
    try { localStorage.setItem('galiBest', best); } catch (e) {}
    hud.textContent = 'Crashed! Score ' + score() + ', best ' + best;
    btn.textContent = 'Ride again'; btn.hidden = false;
  }
}
function start() {
  try { audio = audio || new AudioContext(); audio.resume(); } catch (e) {}
  help.hidden = true;   // instructions disappear, road gets their space
  btn.hidden = true; btn.blur();
  reset(); fit(true); running = true;
  last = performance.now(); requestAnimationFrame(loop);
}
function move(dir) {
  if (!running) return;
  if (dir === 'left') lane = Math.max(0, lane - 1);
  if (dir === 'right') lane = Math.min(2, lane + 1);
  if (dir === 'up' && jump === 0) jump = 0.6;
}
btn.onclick = start;
document.getElementById('mute').onclick = e => {
  muted = !muted; e.target.textContent = muted ? 'Sound off' : 'Sound on'; e.target.blur();
};
addEventListener('keydown', e => {
  const dir = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ' ': 'up' }[e.key];
  if (dir && running) { e.preventDefault(); move(dir); }
});
let sx, sy;
c.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
c.addEventListener('pointerup', e => {
  const dy = e.clientY - sy;
  const dx = e.clientX - sx;
  if (Math.abs(dx) > 25 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 'left' : 'right');
  else if (dy < 20) move('up');
});
addEventListener('resize', () => {
  const idle = !running && dist === 0;
  fit(idle);
  if (idle) draw();
});
reset(); fit(true); draw();

