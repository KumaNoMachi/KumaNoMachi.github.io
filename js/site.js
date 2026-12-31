/* The moving parts of the page: the race courses, the horse builder, the
   lamp that shows what a normal map does and the pixel-art effect. The course and builder logic comes
   from Steven's September portfolio, cut down to what this page needs. */
{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* One switch for everything that moves. It starts off if the visitor's
     system asks for less motion. */
  let moving = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const listeners = [];
  const setMoving = (on) => {
    moving = on;
    document.documentElement.classList.toggle("still", !on);
    $$("[data-motion]").forEach((b) => { b.textContent = on ? "Pause" : "Play"; });
    listeners.forEach((f) => f(on));
  };
  $$("[data-motion]").forEach((b) => b.addEventListener("click", () => setMoving(!moving)));

  /* Runs step(dt) while the element is on screen and motion is on. */
  const loop = (el, step) => {
    let raf = 0, last = 0, seen = false;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      step(dt);
      raf = seen && moving ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (seen && moving && !raf) { last = 0; raf = requestAnimationFrame(tick); } };
    new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; wake(); }).observe(el);
    listeners.push(wake);
  };

  /* ---- weather clip ---- */
  const clip = $("#weather");
  let clipSeen = false;
  const playClip = () => { if (moving && clipSeen) clip.play().catch(() => {}); else clip.pause(); };
  new IntersectionObserver((e) => { clipSeen = e[e.length - 1].isIntersecting; playClip(); }, { threshold: 0.2 }).observe(clip);
  listeners.push(playClip);

  /* ---- race courses ---- */
  {
    const stage = $("#course"), bar = $("#course-buttons");
    const WORLD = 552, SPEED = 130, SPOTS = [0.13, 0.37, 0.6, 0.84];
    const mod = (a, n) => ((a % n) + n) % n;
    let S = 1, on = 0, cam = 300, t = 0;

    const worlds = HRM.builds.map((b, i) => {
      const box = document.createElement("div");
      box.className = "world";
      const layers = b.layers.map((l) => {
        const el = document.createElement("div");
        el.className = "band";
        box.append(el);
        return { l, el };
      });
      stage.append(box);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = b.name;
      btn.addEventListener("click", () => show(i));
      bar.append(btn);
      return { box, layers, btn, name: b.name };
    });
    const runners = HRM.runners.map((src, i) => {
      const el = document.createElement("div");
      el.className = "runner";
      el.innerHTML = `<i class="shade" style="background-image:url('${src}')"></i><i style="background-image:url('${src}')"></i>`;
      el.style.setProperty("--dur", `${0.5 + i * 0.03}s`);
      el.style.setProperty("--delay", `${-i * 0.13}s`);
      stage.append(el);
      return el;
    });

    const draw = () => {
      worlds[on].layers.forEach(({ l, el }) => {
        const x = mod(cam * l.scroll + l.drift * t, l.w) * S;
        el.style.transform = `translateX(${-Math.round(x)}px)`;
      });
      runners.forEach((el, i) => el.style.setProperty("--x", `${Math.round(Math.sin(t * 0.55 + i * 1.7) * 14) * S}px`));
    };
    const layout = () => {
      const w = stage.clientWidth, h = stage.clientHeight;
      S = w < 700 ? 1 : w < 2200 ? 2 : 3;
      const top = h - WORLD * S;
      worlds.forEach(({ layers }) => layers.forEach(({ l, el }) => {
        el.style.cssText += `;top:${top + l.y * S}px;height:${l.h * S}px;width:${w + l.w * S}px;background-size:${l.w * S}px ${l.h * S}px`;
      }));
      const spots = w < 700 ? [0.24, 0.72, 2, 2] : SPOTS;
      runners.forEach((el, i) => {
        el.style.setProperty("--s", S);
        el.style.top = `${top + (505 + i * 8 - 91) * S}px`;
        el.style.left = `${Math.round(w * spots[i] - 60 * S)}px`;
      });
      draw();
    };
    const show = (i) => {
      on = i;
      worlds.forEach((o, j) => {
        o.box.classList.toggle("on", j === i);
        o.btn.setAttribute("aria-pressed", j === i);
        /* pictures load only when a course is first shown */
        if (j === i) o.layers.forEach(({ l, el }) => { el.style.backgroundImage = `url("${l.src}")`; });
      });
      stage.setAttribute("aria-label", `Four horses racing, ${worlds[i].name} course`);
      draw();
    };
    layout();
    show(0);
    addEventListener("resize", layout);
    loop(stage, (dt) => { t += dt; cam += dt * SPEED; draw(); });
  }

  /* ---- horse builder ---- */
  {
    const G = HRM.groups, FRAMES = 6;
    const ORDER = ["coat", "face", "leg_left_back", "leg_right_back", "leg_left_front", "leg_right_front", "pattern", "tail", "mane", "bridle", "blinker", "pad", "saddle", "number", "jockey", "shirt", "helmet"];
    const RIDER = ["pad", "saddle", "number", "jockey", "shirt", "helmet"];
    const LEGS = ["leg_left_back", "leg_right_back", "leg_left_front", "leg_right_front"];
    const STAGES = [["Coat", ["coat"]], ["Pattern", ["pattern"]], ["Markings", ["face", ...LEGS]], ["Mane and tail", ["tail", "mane"]], ["Tack", ["bridle", "blinker"]], ["Rider", RIDER]];
    const FIELDS = [["coat", "Coat"], ["pattern", "Pattern", 1], ["face", "Face", 1], ["leg_left_back", "Legs", 1], ["mane", "Mane and tail"], ["blinker", "Blinkers", 1], ["shirt", "Silks"], ["helmet", "Cap"]];
    const byLabel = (g, label) => (G[g].options.find((o) => o[1] === label) || [""])[0];
    const state = { bridle: "black_bridle", pad: "03", saddle: "brown_saddle", number: "04", jockey: "default_jockey" };
    const start = { coat: byLabel("coat", "Seal brown"), pattern: byLabel("pattern", "Spotted blanket"), face: byLabel("face", "Star"), leg_left_back: "", mane: byLabel("mane", "Black"), blinker: "", shirt: byLabel("shirt", "Silks 02"), helmet: byLabel("helmet", "Cap 02") };
    let gait = "gallop";

    const form = $("#horse-form"), horse = $("#horse"), steps = $("#horse-steps"), box = $("#horse-box");
    form.innerHTML = FIELDS.map(([g, label, none]) =>
      `<label>${label}<select data-g="${g}">${none ? `<option value="">None</option>` : ""}${G[g].options.map((o) => `<option value="${o[0]}">${o[1]}</option>`).join("")}</select></label>`).join("");
    const selects = $$("select", form);

    const layer = (g, how, still) => {
      const o = state[g] && G[g].options.find((x) => x[0] === state[g]);
      if (!o || !o[3].includes(how)) return "";
      return `<i class="${still ? "" : "run"}" style="--row:${o[2]};background-image:url('media/hrm/${G[g].atlas}-${how}.png')"></i>`;
    };
    const render = () => {
      selects.forEach((s) => { state[s.dataset.g] = s.value; });
      state.tail = state.mane;
      LEGS.forEach((g) => { state[g] = state.leg_left_back; });
      const all = ORDER.filter((g) => gait === "gallop" || !RIDER.includes(g)).map((g) => layer(g, gait)).join("");
      horse.innerHTML = `<span class="shade">${all}</span>${all}`;
      horse.style.setProperty("--dur", gait === "gallop" ? "0.46s" : "0.9s");
      const so_far = [];
      steps.innerHTML = STAGES.map(([name, gs]) => {
        so_far.push(...gs);
        return `<figure><div class="sprite">${ORDER.filter((g) => so_far.includes(g)).map((g) => layer(g, "gallop", true)).join("")}</div><figcaption>${name}</figcaption></figure>`;
      }).join("");
    };
    const fit = () => horse.style.setProperty("--s", Math.max(2, Math.min(6, Math.floor((box.clientWidth - 24) / 121))));
    const pick = (a) => a[Math.floor(Math.random() * a.length)];

    selects.forEach((s) => { s.value = start[s.dataset.g]; s.addEventListener("change", render); });
    $$("[data-gait]").forEach((b) => b.addEventListener("click", () => {
      gait = b.dataset.gait;
      $$("[data-gait]").forEach((x) => x.setAttribute("aria-pressed", x === b));
      render();
    }));
    $("#horse-random").addEventListener("click", () => {
      selects.forEach((s) => { s.value = pick(Array.from(s.options)).value; });
      render();
    });
    fit();
    render();
    addEventListener("resize", fit);
  }

  /* ---- the lamp ---- */
  {
    const canvas = $("#lamp"), box = canvas.parentElement, FW = LAMP.width, FH = LAMP.height, H = 66;
    let W = 88, X0 = 16;
    const Y0 = H - FH - 6;
    const ctx = canvas.getContext("2d");
    const read = (src) => new Promise((ok, no) => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement("canvas");
        c.width = im.width; c.height = im.height;
        const x = c.getContext("2d", { willReadFrequently: true });
        x.drawImage(im, 0, 0);
        try { ok(x.getImageData(0, 0, im.width, im.height)); } catch (e) { no(e); }
      };
      im.onerror = no;
      im.src = src;
    });
    let view = "lit", lamp = { x: 74, y: 14 }, held = false, clock = 0, frame = 0, sprite = null, map = null;

    /* the dog sits idle twice, then barks once, at the game's own speed:
       0.2 s a frame for idle, 0.1 s for the bark */
    const plays = [];
    for (let i = 0; i < LAMP.idle * 4; i++) plays.push((i >> 1) % LAMP.idle);
    for (let i = 0; i < LAMP.bark; i++) plays.push(LAMP.idle + i);

    /* whole-number pixels: the canvas is as wide as the box, in steps of k */
    const fit = () => {
      const k = Math.max(3, Math.round(box.clientWidth / 84));
      W = Math.ceil(box.clientWidth / k);
      X0 = Math.round((W - FW) / 2);
      canvas.width = W; canvas.height = H;
      canvas.style.width = `${W * k}px`; canvas.style.height = `${H * k}px`;
    };

    const paint = () => {
      if (!sprite) return;
      const out = ctx.createImageData(W, H), o = out.data, A = sprite.data, N = map.data, sw = sprite.width;
      const lit = view === "lit";
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = (y * W + x) * 4;
        let r = 32, g = 36, b = 52;
        const dx = lamp.x - x, dy = lamp.y - y, d2 = dx * dx + dy * dy;
        if (lit) {
          const glow = Math.round(26 / (1 + d2 / 90)) * 3;
          r += glow; g += glow * 0.72; b += glow * 0.32;
        }
        const u = x - X0, v = y - Y0;
        if (u >= 0 && u < FW && v >= 0 && v < FH) {
          const s = (v * sw + u + frame * FW) * 4;
          if (A[s + 3] > 127) {
            if (view === "map") { r = N[s]; g = N[s + 1]; b = N[s + 2]; }
            else if (view === "flat") { r = A[s]; g = A[s + 1]; b = A[s + 2]; }
            else {
              const nx = N[s] / 127.5 - 1, ny = N[s + 1] / 127.5 - 1, nz = N[s + 2] / 127.5 - 1;
              const dz = 14, len = Math.sqrt(d2 + dz * dz) || 1;
              const dot = Math.max(0, (nx * dx - ny * dy + nz * dz) / len);
              const L = Math.round(Math.min(1, dot * 1.4 / (1 + d2 / 3000)) * 8) / 8;
              r = A[s] * (0.2 + L * 0.84); g = A[s + 1] * (0.23 + L * 0.73); b = A[s + 2] * (0.36 + L * 0.5);
            }
          }
        }
        if (lit && (Math.round(lamp.x) - x) ** 2 + (Math.round(lamp.y) - y) ** 2 < 5) { r = 255; g = 236; b = 178; }
        o[k] = r; o[k + 1] = g; o[k + 2] = b; o[k + 3] = 255;
      }
      ctx.putImageData(out, 0, 0);
    };
    const move = (e) => {
      const r = canvas.getBoundingClientRect();
      lamp = { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
      held = true;
      paint();
    };
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", move);
    canvas.addEventListener("pointerleave", () => { held = false; });
    canvas.addEventListener("keydown", (e) => {
      const step = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
      if (!step) return;
      e.preventDefault();
      held = true;
      lamp = { x: Math.max(0, Math.min(W, lamp.x + step[0])), y: Math.max(0, Math.min(H, lamp.y + step[1])) };
      paint();
    });
    canvas.addEventListener("blur", () => { held = false; });
    $$("[data-view]").forEach((b) => b.addEventListener("click", () => {
      view = b.dataset.view;
      $$("[data-view]").forEach((x) => x.setAttribute("aria-pressed", x === b));
      paint();
    }));
    Promise.all([read(LAMP.drawing), read(LAMP.normal)]).then(([a, b]) => {
      sprite = a; map = b;
      fit();
      paint();
      addEventListener("resize", () => { fit(); paint(); });
      loop(canvas, (dt) => {
        clock += dt;
        frame = plays[Math.floor(clock * 10) % plays.length];
        if (!held) lamp = { x: W / 2 + Math.cos(clock * 0.7) * W * 0.42, y: H * 0.34 + Math.sin(clock * 1.1) * H * 0.26 };
        paint();
      });
    }).catch((e) => console.error("lamp demo", e));
  }

  /* ---- the effect out of VFX Pixel Render ---- */
  {
    const canvas = $("#fx"), box = canvas.parentElement, ctx = canvas.getContext("2d");
    const W = 90, H = 68, COLS = 6, FRAMES = 30, FPS = 24, TALLEST = 560;
    const sheet = new Image();
    let clock = 0.38;   /* a still page shows a full moment */

    const paint = () => {
      if (!sheet.complete || !sheet.naturalWidth) return;
      const f = Math.floor(clock * FPS) % FRAMES;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(sheet, (f % COLS) * W, Math.floor(f / COLS) * H, W, H, 0, 0, W, H);
    };
    /* every drawn pixel covers the same whole number of screen pixels */
    const fit = () => {
      const d = devicePixelRatio || 1, k = Math.max(1, Math.floor(Math.min(box.clientWidth / W, TALLEST / H) * d)) / d;
      canvas.style.width = `${W * k}px`; canvas.style.height = `${H * k}px`;
    };
    canvas.width = W; canvas.height = H;
    sheet.onload = paint;
    sheet.src = "media/vfx-puff.png";
    fit();
    addEventListener("resize", fit);
    loop(canvas, (dt) => { clock += dt; paint(); });
  }

  setMoving(moving);
}
