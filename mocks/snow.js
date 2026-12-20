// Falling snow over an element + a little snowflake burst for taps.
(function () {
  function Snow(host, opt) {
    opt = Object.assign({ count: 70, color: "255,255,255", wind: 0.3, max: 3.2, z: 45 }, opt || {});
    const cv = document.createElement("canvas");
    cv.style.cssText = `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:${opt.z}`;
    host.appendChild(cv);
    const ctx = cv.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, flakes = [], bursts = [], t = 0;

    function size() {
      w = host.clientWidth; h = host.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function flake(top) {
      const r = 0.8 + Math.random() * opt.max;
      return { x: Math.random() * w, y: top ? -10 : Math.random() * h, r, vy: 0.3 + r * 0.28, ph: Math.random() * 6.28, a: 0.45 + Math.random() * 0.5 };
    }
    size();
    for (let i = 0; i < opt.count; i++) flakes.push(flake(false));
    window.addEventListener("resize", size);

    function star(x, y, r, rot, alpha) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.strokeStyle = `rgba(${opt.color},${alpha})`; ctx.lineWidth = Math.max(1, r / 4); ctx.lineCap = "round";
      for (let k = 0; k < 6; k++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r);
        ctx.moveTo(0, -r * 0.55); ctx.lineTo(r * 0.25, -r * 0.75);
        ctx.moveTo(0, -r * 0.55); ctx.lineTo(-r * 0.25, -r * 0.75);
        ctx.stroke();
      }
      ctx.restore();
    }

    function loop() {
      t += 0.01;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy;
        f.x += Math.sin(t * 2 + f.ph) * 0.35 + opt.wind * f.r * 0.15;
        if (f.y > h + 6) Object.assign(f, flake(true));
        if (f.x > w + 6) f.x = -6;
        if (f.x < -6) f.x = w + 6;
        if (f.r > 3.3) star(f.x, f.y, f.r * 1.6, t + f.ph, f.a);
        else {
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283);
          ctx.fillStyle = `rgba(${opt.color},${f.a})`; ctx.fill();
        }
      }
      bursts = bursts.filter((b) => b.life > 0);
      for (const b of bursts) {
        b.x += b.vx; b.y += b.vy; b.vy += 0.12; b.rot += b.vr; b.life -= 0.018;
        star(b.x, b.y, b.r, b.rot, Math.max(b.life, 0));
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    return {
      burst(x, y, color) {
        const box = host.getBoundingClientRect();
        for (let i = 0; i < 14; i++) {
          const a = Math.random() * 6.283, sp = 1.5 + Math.random() * 3.5;
          bursts.push({ x: x - box.left, y: y - box.top, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, r: 4 + Math.random() * 5, rot: a, vr: (Math.random() - 0.5) * 0.3, life: 1 });
        }
      }
    };
  }
  window.Snow = Snow;
})();
