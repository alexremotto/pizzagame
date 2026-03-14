/**
 * main.js — Bootstrap Pizza edition
 */

(function () {
  // ─── BRASAS DE FONDO ─────────────────────────────────────
  const embersEl = document.getElementById('embers');
  for (let i = 0; i < 60; i++) {
    const e = document.createElement('div');
    e.className = 'ember';
    const size = 2 + Math.random() * 5;
    e.style.cssText = `
      width:${size}px; height:${size}px;
      left:${Math.random() * 100}%;
      top:${40 + Math.random() * 60}%;
      --d:${3 + Math.random() * 5}s;
      animation-delay:${Math.random() * 5}s;
    `;
    embersEl.appendChild(e);
  }

  // ─── INSTANCIAS ──────────────────────────────────────────
  const physics = new CookiePhysics({ gravity: 0.42, damping: 0.58, maxPower: 28, cookieSize: 120 });
  const game    = new OreogGame();

  const wrapperEl = document.getElementById('cookieWrapper');
  const canvasEl  = document.getElementById('guideCanvas');

  // Proyectil (clon de la pizza, position: fixed)
  const projectileEl = document.createElement('div');
  projectileEl.className = 'cookie-projectile';
  projectileEl.innerHTML = wrapperEl.querySelector('.cookie').outerHTML;
  document.body.appendChild(projectileEl);
  projectileEl.style.display = 'none';

  // ─── CENTRO DEL WRAPPER ──────────────────────────────────
  let wrapperCenterX, wrapperCenterY;

  function updateWrapperCenter() {
    const r = wrapperEl.getBoundingClientRect();
    wrapperCenterX = r.left + r.width  / 2;
    wrapperCenterY = r.top  + r.height / 2;
  }

  updateWrapperCenter();
  window.addEventListener('resize', updateWrapperCenter);

  physics.attach(wrapperEl, canvasEl);

  // ─── AUTO-SCROLL ─────────────────────────────────────────
  let _launchScrollY = 0;
  let _launchPosY    = 1;
  let _isScrolling   = false;

  function autoScroll(posY) {
    if (!_isScrolling) return;
    const pct = Math.max(0, Math.min(1, posY / _launchPosY));
    window.scrollTo(0, Math.round(pct * _launchScrollY));
  }

  // ─── DRAG START ──────────────────────────────────────────
  physics.onDragStart = () => {
    updateWrapperCenter();
    wrapperEl.querySelector('.cookie').style.animation = 'none';
  };

  // ─── DRAG MOVE ───────────────────────────────────────────
  physics.onDragMove = ({ dx, dy }) => {
    const clampedDx = Math.max(-100, Math.min(100, dx));
    const clampedDy = Math.max(0,    Math.min(140, dy));
    wrapperEl.style.transform = `translate(${clampedDx * 0.4}px, ${clampedDy * 0.5}px)`;
    game.drawGuide(wrapperCenterX, wrapperCenterY, dx, dy);
  };

  // ─── DRAG END ────────────────────────────────────────────
  physics.onDragEnd = ({ cancelled }) => {
    wrapperEl.style.transform = '';

    if (cancelled) {
      game.clearGuide();
      wrapperEl.querySelector('.cookie').style.animation = '';
      return;
    }

    _launchScrollY = window.scrollY;
    _launchPosY    = Math.max(1, physics.pos.y + 60);
    _isScrolling   = true;

    game.clearGuide();
    game.onThrow();

    wrapperEl.style.opacity = '0';
    projectileEl.style.display = 'block';
    projectileEl.style.left = physics.pos.x + 'px';
    projectileEl.style.top  = physics.pos.y + 'px';
  };

  // ─── EN VUELO ────────────────────────────────────────────
  physics.onFlight = ({ pos, angle, vel }) => {
    projectileEl.style.left      = pos.x + 'px';
    projectileEl.style.top       = pos.y + 'px';
    projectileEl.style.transform = `rotate(${angle}deg)`;

    if (_isScrolling) {
      if (vel.y < 0) {
        autoScroll(pos.y + 60);
      } else {
        _isScrolling = false;
      }
    }

    game.checkCollisions(pos, 120);
  };

  // ─── ATERRIZAJE ───────────────────────────────────────────
  physics.onLand = ({ pos, maxHeight }) => {
    _isScrolling = false;
    game.burstOnLand(pos.x + 60, pos.y + 60);
    game.onLand(maxHeight || 0);

    projectileEl.style.animation = 'cookieLand 0.4s ease-out forwards';

    setTimeout(() => {
      projectileEl.style.display   = 'none';
      projectileEl.style.animation = '';
      wrapperEl.style.opacity      = '1';
      wrapperEl.querySelector('.cookie').style.animation = '';
      physics.reset();

      document.getElementById('launcher').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 500);
  };

  // ─── FUERA DE PANTALLA ────────────────────────────────────
  physics.onOutOfBounds = () => {
    _isScrolling = false;
    game.showToast('¡Al horno! 🍕');
    game._addScore(100, window.innerWidth / 2, window.innerHeight * 0.3);
    game._burst(window.innerWidth / 2, window.innerHeight * 0.2, 30,
      ['#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#fdf6e3']);

    projectileEl.style.display   = 'none';
    wrapperEl.style.opacity      = '1';
    wrapperEl.querySelector('.cookie').style.animation = '';
    physics.reset();
    game.onLand(window.innerHeight * 1.2);

    setTimeout(() => {
      document.getElementById('launcher').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 900);
  };

  // ─── PARALLAX BRASAS EN SCROLL ───────────────────────────
  window.addEventListener('scroll', () => {
    embersEl.style.transform = `translateY(${window.scrollY * 0.25}px)`;
  }, { passive: true });

})();
