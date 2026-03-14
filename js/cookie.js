/**
 * cookie.js — Physics engine for the Oreo projectile
 *
 * Responsabilidades:
 *  - Capturar gestos de drag (mouse + touch)
 *  - Calcular vector de velocidad inicial
 *  - Simular física frame a frame (gravedad, rotación, rebotes)
 *  - Emitir eventos del ciclo de vida del lanzamiento
 */

class CookiePhysics {
  constructor(opts = {}) {
    this.GRAVITY      = opts.gravity      ?? 0.45;   // px/frame²
    this.DAMPING      = opts.damping      ?? 0.62;   // rebote vertical
    this.DRAG_COEF    = opts.drag         ?? 0.0018; // rozamiento aéreo
    this.MAX_POWER    = opts.maxPower     ?? 28;     // velocidad máxima
    this.MIN_LAUNCH   = opts.minLaunch    ?? 4;      // mínimo para lanzar
    this.COOKIE_SIZE  = opts.cookieSize   ?? 90;

    // Estado interno
    this._dragging    = false;
    this._flying      = false;
    this._startX      = 0;
    this._startY      = 0;
    this._currentX    = 0;
    this._currentY    = 0;

    // Posición y velocidad del proyectil
    this.pos          = { x: 0, y: 0 };
    this.vel          = { x: 0, y: 0 };
    this.angle        = 0;   // grados acumulados de rotación visual
    this.angularVel   = 0;

    // Callbacks
    this.onDragStart  = null;
    this.onDragMove   = null;
    this.onDragEnd    = null;
    this.onFlight     = null;  // (pos, angle) → llamado cada frame
    this.onLand       = null;  // cuando toca el suelo
    this.onOutOfBounds = null; // cuando sale por arriba/lados
  }

  /** Asocia el elemento DOM de la galleta base */
  attach(wrapperEl, canvasEl) {
    this.wrapper = wrapperEl;
    this.canvas  = canvasEl;
    this._bindEvents();
  }

  _bindEvents() {
    const el = this.wrapper;
    el.addEventListener('mousedown',  e => this._onStart(e.clientX, e.clientY));
    el.addEventListener('touchstart', e => {
      e.preventDefault();
      this._onStart(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: false });

    window.addEventListener('mousemove',  e => this._onMove(e.clientX, e.clientY));
    window.addEventListener('touchmove',  e => {
      if (this._dragging) e.preventDefault();
      this._onMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: false });

    window.addEventListener('mouseup',   () => this._onEnd());
    window.addEventListener('touchend',  () => this._onEnd());
  }

  _onStart(cx, cy) {
    if (this._flying) return;
    this._dragging = true;
    this._startX   = cx;
    this._startY   = cy;
    this._currentX = cx;
    this._currentY = cy;
    this.wrapper.classList.add('dragging');
    this.onDragStart?.({ x: cx, y: cy });
  }

  _onMove(cx, cy) {
    if (!this._dragging) return;
    this._currentX = cx;
    this._currentY = cy;

    const dx = cx - this._startX;
    const dy = cy - this._startY;  // positivo = hacia abajo (estirar)

    this.onDragMove?.({ dx, dy, cx, cy, startX: this._startX, startY: this._startY });
  }

  _onEnd() {
    if (!this._dragging) return;
    this._dragging = false;
    this.wrapper.classList.remove('dragging');

    const dx = this._currentX - this._startX;
    const dy = this._currentY - this._startY;  // si arrastra hacia abajo → lanza hacia arriba

    // Solo lanzar si hay suficiente movimiento hacia abajo (para simular estirar como honda)
    if (dy < this.MIN_LAUNCH) {
      this.onDragEnd?.({ cancelled: true });
      return;
    }

    // Velocidad proporcional al arrastre, invertida (hacia arriba + lateral opuesto)
    const power = Math.min(Math.sqrt(dx * dx + dy * dy) * 0.22, this.MAX_POWER);
    const angle = Math.atan2(-dy, -dx);  // invertimos dirección

    this.vel.x = Math.cos(angle) * power;
    this.vel.y = Math.sin(angle) * power;
    this.angularVel = (dx > 0 ? 1 : -1) * power * 1.2;

    // Posición inicial = centro del wrapper
    const rect = this.wrapper.getBoundingClientRect();
    this.pos.x = rect.left + rect.width  / 2 - this.COOKIE_SIZE / 2;
    this.pos.y = rect.top  + rect.height / 2 - this.COOKIE_SIZE / 2;
    this.angle = 0;

    this._flying = true;
    this.onDragEnd?.({ cancelled: false, power, vel: { ...this.vel } });
    this._loop();
  }

  _loop() {
    if (!this._flying) return;

    // Aplicar rozamiento aéreo
    this.vel.x *= (1 - this.DRAG_COEF);
    this.vel.y *= (1 - this.DRAG_COEF);

    // Gravedad
    this.vel.y += this.GRAVITY;

    // Actualizar posición
    this.pos.x += this.vel.x;
    this.pos.y += this.vel.y;

    // Rotación visual
    this.angle += this.angularVel;
    this.angularVel *= 0.99;  // amortiguación de giro

    // Límites laterales (rebote)
    const halfW = this.COOKIE_SIZE / 2;
    if (this.pos.x < -halfW) {
      this.pos.x = -halfW;
      this.vel.x = Math.abs(this.vel.x) * this.DAMPING;
    }
    if (this.pos.x + this.COOKIE_SIZE > window.innerWidth + halfW) {
      this.pos.x = window.innerWidth + halfW - this.COOKIE_SIZE;
      this.vel.x = -Math.abs(this.vel.x) * this.DAMPING;
    }

    // Suelo
    const ground = window.innerHeight - this.COOKIE_SIZE - 60;
    if (this.pos.y >= ground) {
      this.pos.y = ground;
      const speed = Math.abs(this.vel.y);

      if (speed < 1.5) {
        // Parar
        this._flying = false;
        this.vel = { x: 0, y: 0 };
        this.onLand?.({ pos: { ...this.pos }, maxHeight: this._maxHeight });
        return;
      }
      this.vel.y = -speed * this.DAMPING;
      this.vel.x *=  0.85;
    }

    // Salida por arriba o muy lejos lateralmente
    if (this.pos.y < -window.innerHeight * 0.5) {
      this._flying = false;
      this.onOutOfBounds?.({ pos: { ...this.pos } });
      return;
    }

    // Rastrear altura máxima (en píxeles desde abajo)
    const heightFromBottom = window.innerHeight - this.pos.y;
    if (!this._maxHeight || heightFromBottom > this._maxHeight) {
      this._maxHeight = heightFromBottom;
    }

    this.onFlight?.({ pos: { ...this.pos }, angle: this.angle, vel: { ...this.vel } });
    requestAnimationFrame(() => this._loop());
  }

  /** Reiniciar estado para siguiente lanzamiento */
  reset() {
    this._flying    = false;
    this._dragging  = false;
    this._maxHeight = 0;
    this.vel        = { x: 0, y: 0 };
    this.angle      = 0;
  }

  get isDragging() { return this._dragging; }
  get isFlying()   { return this._flying;   }
}
