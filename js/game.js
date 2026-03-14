/**
 * game.js — Lógica de gamificación (Pizza edition)
 */

class OreogGame {
  constructor() {
    this.score     = 0;
    this.best      = parseInt(localStorage.getItem('pizza_best') || '0');
    this.throws    = 0;
    this.targets   = [];

    this._scoreEl  = document.getElementById('score');
    this._bestEl   = document.getElementById('best');
    this._throwsEl = document.getElementById('throws');
    this._toastEl  = document.getElementById('scoreToast');
    this._targetsL = document.getElementById('targets');
    this._canvas   = document.getElementById('guideCanvas');
    this._ctx      = this._canvas.getContext('2d');
    this._particles= document.getElementById('particleContainer');
    this._hint     = document.getElementById('launchHint');
    this._heroMsg  = document.getElementById('heroMessage');

    this._resizeCanvas();
    window.addEventListener('resize', () => this._resizeCanvas());

    this._bestEl.textContent = this.best;
    this._spawnTargets(5);
  }

  _resizeCanvas() {
    this._canvas.width  = window.innerWidth;
    this._canvas.height = window.innerHeight;
  }

  // ─── TARGETS ─────────────────────────────────────────────

  _spawnTargets(n = 5) {
    this._targetsL.innerHTML = '';
    this.targets = [];
    const emojis = ['🍅', '🧀', '🫒', '🌶️', '🌿', '🍕', '🎯'];
    const points = [40,   50,   35,   60,    30,   45,   70 ];

    for (let i = 0; i < n; i++) {
      const idx  = Math.floor(Math.random() * emojis.length);
      const xPct = 10 + Math.random() * 80;
      const yPct = 10 + Math.random() * 55;

      const el = document.createElement('div');
      el.className = 'target';
      el.innerHTML = `<div class="target-ring"></div>${emojis[idx]}`;
      el.style.cssText = `
        left: ${xPct}%;
        top:  ${yPct}%;
        animation-delay: ${Math.random() * 2}s;
        animation-duration: ${2.5 + Math.random() * 2}s;
      `;

      this._targetsL.appendChild(el);
      this.targets.push({ el, pts: points[idx], x: xPct, y: yPct, hit: false });
    }
  }

  // ─── COLISIÓN ─────────────────────────────────────────────

  checkCollisions(pos, pizzaSize = 120) {
    const cx = pos.x + pizzaSize / 2;
    const cy = pos.y + pizzaSize / 2;

    this.targets.forEach(t => {
      if (t.hit) return;
      const rect = t.el.getBoundingClientRect();
      const tx   = rect.left + rect.width  / 2;
      const ty   = rect.top  + rect.height / 2;
      const dist = Math.hypot(cx - tx, cy - ty);

      if (dist < pizzaSize / 2 + 28) {
        t.hit = true;
        this._hitTarget(t, tx, ty);
      }
    });
  }

  _hitTarget(target, tx, ty) {
    target.el.style.animation = 'targetHit 0.4s ease-out forwards';
    setTimeout(() => target.el.remove(), 400);

    this._addScore(target.pts, tx, ty);
    // Partículas: rojo tomate, queso, verde albahaca
    this._burst(tx, ty, 14, ['#c0392b', '#f1c40f', '#27ae60', '#fdf6e3', '#e67e22']);

    setTimeout(() => {
      if (!target.el.parentNode) {
        this.targets = this.targets.filter(t => t !== target);
        this._spawnTargets(1);
      }
    }, 2000);
  }

  // ─── PUNTUACIÓN ───────────────────────────────────────────

  _addScore(pts, x, y) {
    this.score += pts;
    this._scoreEl.textContent = this.score;
    this._bump(this._scoreEl);

    if (this.score > this.best) {
      this.best = this.score;
      this._bestEl.textContent = this.best;
      this._bump(this._bestEl);
      localStorage.setItem('pizza_best', this.best);
    }

    this._floatScore(`+${pts}`, x, y);
  }

  _floatScore(text, x, y) {
    const el = document.createElement('div');
    el.className = 'score-float';
    el.textContent = text;
    el.style.cssText = `left:${x - 20}px; top:${y}px;`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  _bump(el) {
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
    setTimeout(() => el.classList.remove('bump'), 200);
  }

  // ─── EVENTOS DE LANZAMIENTO ───────────────────────────────

  onThrow() {
    this.throws++;
    this._throwsEl.textContent = this.throws;
    this._hint.classList.add('hidden');
    this._heroMsg.classList.add('hidden');
  }

  onLand(maxHeight) {
    const pts = Math.floor(maxHeight / window.innerHeight * 50);
    if (pts > 0) this._addScore(pts, window.innerWidth / 2, window.innerHeight / 2);
    this._hint.classList.remove('hidden');
  }

  // ─── GUÍA DE TRAYECTORIA ──────────────────────────────────

  drawGuide(startX, startY, dx, dy) {
    const ctx = this._ctx;
    ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
    if (dy < 4) return;

    const power = Math.min(Math.sqrt(dx * dx + dy * dy) * 0.22, 28);
    const angle = Math.atan2(-dy, -dx);
    let vx = Math.cos(angle) * power;
    let vy = Math.sin(angle) * power;

    ctx.beginPath();
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = 'rgba(232, 168, 48, 0.4)';
    ctx.lineWidth   = 2;
    ctx.moveTo(startX, startY);

    let px = startX, py = startY;
    for (let i = 0; i < 60; i++) {
      vx *= 0.9982;
      vy *= 0.9982;
      vy += 0.45;
      px += vx;
      py += vy;
      if (py > window.innerHeight) break;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(startX, startY, 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(232, 168, 48, 0.65)';
    ctx.fill();
  }

  clearGuide() {
    this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
  }

  // ─── PARTÍCULAS ───────────────────────────────────────────

  _burst(x, y, count = 10, colors = ['#e8a830', '#fdf6e3']) {
    for (let i = 0; i < count; i++) {
      const el    = document.createElement('div');
      el.className = 'particle';
      const size  = 5 + Math.random() * 9;
      const ang   = (Math.PI * 2 / count) * i + Math.random() * 0.5;
      const dist  = 30 + Math.random() * 90;
      const tx    = Math.cos(ang) * dist;
      const ty    = Math.sin(ang) * dist;
      const dur   = 0.5 + Math.random() * 0.6;
      const color = colors[Math.floor(Math.random() * colors.length)];

      el.style.cssText = `
        width:${size}px; height:${size}px;
        left:${x - size/2}px; top:${y - size/2}px;
        background:${color};
        --tx:${tx}px; --ty:${ty}px;
        --dur:${dur}s;
      `;
      this._particles.appendChild(el);
      setTimeout(() => el.remove(), dur * 1000);
    }
  }

  burstOnLand(x, y) {
    this._burst(x, y, 18, ['#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#fdf6e3']);
  }

  // ─── TOAST ────────────────────────────────────────────────

  showToast(msg) {
    const el = this._toastEl;
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 1500);
  }
}
