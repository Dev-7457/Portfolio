const byId = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");

// Runs draw(time) every frame, but only while the element is on screen
function animate(element, draw) {
  let frame = 0;
  const loop = (time) => { draw(time); frame = requestAnimationFrame(loop); };
  const observer = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (!entry.isIntersecting) return;
    if (still.matches) draw(0);
    else frame = requestAnimationFrame(loop);
  });
  observer.observe(element);
}
// Keeps a canvas sharp, and calls onSize(ctx, width, height) whenever it changes size
function fitCanvas(canvas, onSize) {
  const ctx = canvas.getContext("2d");
  const observer = new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    const { clientWidth: width, clientHeight: height } = canvas;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    onSize(ctx, width, height);
  });
  observer.observe(canvas);
}

// Navigation
const menu = byId("menu");
const menuButton = byId("menu-button");
function setMenu(open) {
  menu.classList.toggle("open", open);
  menuButton.setAttribute("aria-expanded", String(open));
}
menuButton.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
menu.addEventListener("click", (event) => event.target.closest("a") && setMenu(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.classList.contains("open")) {
    setMenu(false);
    menuButton.focus();
  }
});
const sectionObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const link = menu.querySelector(`a[href="#${entry.target.id}"]`);
    if (entry.isIntersecting) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
}, { rootMargin: "-50% 0px -50% 0px" });
document.querySelectorAll("main section[id]").forEach((section) => sectionObserver.observe(section));
byId("year").textContent = new Date().getFullYear();

// Projects: vertical scroll moves the cards sideways
const projects = byId("projects");
const track = byId("track");
const panels = [...track.children];
const swipeMode = matchMedia("(max-height: 580px), (max-width: 560px) and (max-height: 700px), (prefers-reduced-motion: reduce)");
let slide = 0;
let lastFrame = 0;

function projectProgress() {
  const distance = projects.offsetHeight - innerHeight;
  return Math.min(1, Math.max(0, -projects.getBoundingClientRect().top / distance));
}
animate(projects, (time) => {
  const elapsed = Math.min(1000, time - lastFrame);
  lastFrame = time;
  if (swipeMode.matches) {
    track.style.transform = "";
    slide = 0;
    return;
  }
  const progress = projectProgress();
  const target = progress * (track.scrollWidth - byId("track-window").clientWidth);
  slide += (target - slide) * (1 - Math.exp(-elapsed / 110));
  if (Math.abs(target - slide) < 0.3) slide = target;
  track.style.transform = `translateX(${-slide}px)`;
  const current = Math.round(progress * (panels.length - 1));
  panels.forEach((panel, index) => panel.classList.toggle("active", index === current));
  byId("project-now").textContent = String(current + 1).padStart(2, "0");
  byId("project-bar").style.transform = `scaleX(${0.06 + progress * 0.94})`;
});
// Tabbing to a link in a card brings that card into view
track.addEventListener("focusin", (event) => {
  if (swipeMode.matches || !event.target.matches(":focus-visible")) return;
  byId("track-window").scrollLeft = 0;
  const index = panels.indexOf(event.target.closest(".panel"));
  const top = projects.getBoundingClientRect().top + scrollY;
  scrollTo({ top: top + (index / (panels.length - 1)) * (projects.offsetHeight - innerHeight) });
});

// Hero: columns of code drifting behind the page
const wallCode = [
  `from django.db import models\n\nclass Job(models.Model):\n    title = models.CharField(max_length=120)\n    status = models.CharField(max_length=20)\n    created = models.DateTimeField(auto_now_add=True)\n\n    class Meta:\n        indexes = [models.Index(fields=["status"])]\n`,
  `@shared_task(bind=True, max_retries=3)\ndef send_notification(self, job_id):\n    job = Job.objects.get(pk=job_id)\n    try:\n        notify(job)\n    except NetworkError as error:\n        raise self.retry(exc=error)\n`,
  `class JobViewSet(ModelViewSet):\n    serializer_class = JobSerializer\n    permission_classes = [IsAuthenticated]\n\n    def get_queryset(self):\n        return Job.objects.filter(\n            technician=self.request.user\n        ).select_related("customer")\n`,
  `services:\n  api:\n    build: .\n    env_file: .env\n    depends_on: [db]\n  worker:\n    command: celery -A core worker\n  db:\n    image: postgres\n`,
];
const codeWall = byId("code-wall");
for (let column = 0; column < 3; column++) {
  const blocks = wallCode.map((_, i) => wallCode[(i + column) % wallCode.length]).join("\n") + "\n";
  const pre = document.createElement("pre");
  pre.textContent = blocks.repeat(4); // the drift covers half the height, so it loops without a jump
  codeWall.append(pre);
}

// Hero: glowing data falling above the screens. It is dimmer on the left, behind the text.
const rainCanvas = byId("data-rain");
let rain = null;
fitCanvas(rainCanvas, (ctx, width, height) => {
  const count = Math.min(120, Math.round(width / 11));
  const streaks = Array.from({ length: count }, (_, i) => ({
    x: ((i + Math.random()) / count) * width,
    y: Math.random() * height * 1.4,
    length: height * (0.06 + Math.random() * 0.2),
    speed: 40 + Math.random() * 130,
    size: 0.8 + Math.random() ** 2 * 1.8,
    color: ["255, 90, 31", "255, 138, 60", "255, 190, 110", "226, 48, 24"][i % 4],
  }));
  rain = { ctx, width, height, streaks, last: 0 };
  drawRain(0);
});
function drawRain(time) {
  if (!rain) return;
  const { ctx, width, height, streaks } = rain;
  const step = Math.min(0.05, Math.max(0, (time - rain.last) / 1000));
  rain.last = time;
  ctx.clearRect(0, 0, width, height);
  for (const streak of streaks) {
    streak.y += streak.speed * step;
    if (streak.y - streak.length > height) streak.y = 0;
    const top = streak.y - streak.length;
    const strength = width > 1100 && streak.x > width * 0.56 ? 0.6 : 0.25;
    const fade = ctx.createLinearGradient(0, top, 0, streak.y);
    fade.addColorStop(0, `rgba(${streak.color}, 0)`);
    fade.addColorStop(1, `rgba(${streak.color}, ${strength})`);
    ctx.strokeStyle = fade;
    ctx.beginPath();
    ctx.moveTo(streak.x, top);
    ctx.lineTo(streak.x, streak.y);
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = streak.size * 3.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = streak.size;
    ctx.stroke();
  }
}
animate(rainCanvas, drawRain);

// Work: the light follows the middle of the screen down the timeline
const timeline = byId("timeline");
animate(timeline, () => {
  const box = timeline.getBoundingClientRect();
  const along = Math.min(box.height - 20, Math.max(24, innerHeight / 2 - box.top));
  byId("orb").style.transform = `translateY(${along}px)`;
  byId("line-lit").style.transform = `scaleY(${along / box.height})`;
});

// Skills: a live network over a moving grid. Pulses of data run along the links,
// and nodes near the pointer connect to it.
const techCanvas = byId("tech-bg");
const techSection = byId("skills");
const techColors = ["#35d6e6", "#ff9a4d", "#ffd166", "#ff6a3a"];
const techPointer = { x: -999, y: -999 };
let network = null;
fitCanvas(techCanvas, (ctx, width, height) => {
  const count = Math.round(Math.min(70, Math.max(26, (width * height) / 17000)));
  const nodes = Array.from({ length: count }, (_, i) => ({
    x: Math.random() * width, y: Math.random() * height,
    vx: (Math.random() - 0.5) * 26, vy: (Math.random() - 0.5) * 26,
    size: 1.6 + Math.random() * 2, color: techColors[i % techColors.length],
  }));
  network = { ctx, width, height, nodes, pulses: [], last: 0 };
  drawNetwork(0);
});
function drawNetwork(time) {
  if (!network) return;
  const { ctx, width, height, nodes, pulses } = network;
  const step = Math.min(0.05, Math.max(0, (time - network.last) / 1000));
  network.last = time;
  ctx.clearRect(0, 0, width, height);

  // Grid floor, rolling toward the viewer
  const horizon = height * 0.66;
  const depth = height - horizon;
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#ff7a3a";
  for (let i = 0; i < 14; i++) {
    const near = ((i + (time / 1400) % 1) / 14) ** 2.4;
    ctx.globalAlpha = 0.55 * near + 0.05;
    ctx.beginPath();
    ctx.moveTo(0, horizon + depth * near);
    ctx.lineTo(width, horizon + depth * near);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  for (let i = -16; i <= 16; i++) {
    ctx.moveTo(width / 2 + i * width * 0.035, horizon);
    ctx.lineTo(width / 2 + i * width * 0.16, height);
  }
  ctx.stroke();

  for (const node of nodes) {
    node.x += node.vx * step;
    node.y += node.vy * step;
    if (node.x < 0 || node.x > width) node.vx = Math.abs(node.vx) * (node.x < 0 ? 1 : -1);
    if (node.y < 0 || node.y > height) node.vy = Math.abs(node.vy) * (node.y < 0 ? 1 : -1);
  }
  const reach = 150;
  for (let a = 0; a < nodes.length; a++) {
    const from = nodes[a];
    for (let b = a + 1; b < nodes.length; b++) {
      const to = nodes[b];
      const gap = Math.hypot(from.x - to.x, from.y - to.y);
      if (gap > reach) continue;
      ctx.globalAlpha = (1 - gap / reach) * 0.45;
      ctx.strokeStyle = from.color;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      if (pulses.length < 16 && Math.random() < step * 0.12) pulses.push({ from, to, along: 0 });
    }
    const toPointer = Math.hypot(from.x - techPointer.x, from.y - techPointer.y);
    if (toPointer < 210) {
      ctx.globalAlpha = (1 - toPointer / 210) * 0.9;
      ctx.strokeStyle = "#7fe9ff";
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(techPointer.x, techPointer.y);
      ctx.stroke();
    }
    ctx.fillStyle = from.color;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.arc(from.x, from.y, from.size * 3.4, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.arc(from.x, from.y, from.size, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#fff";
  network.pulses = pulses.filter((pulse) => {
    pulse.along += step * 1.1;
    if (pulse.along >= 1) return false;
    const { from, to, along } = pulse;
    ctx.beginPath();
    ctx.arc(from.x + (to.x - from.x) * along, from.y + (to.y - from.y) * along, 2.4, 0, 7);
    ctx.fill();
    return true;
  });
}
animate(techCanvas, drawNetwork);
techSection.addEventListener("pointermove", (event) => {
  const box = techCanvas.getBoundingClientRect();
  techPointer.x = event.clientX - box.left;
  techPointer.y = event.clientY - box.top;
}, { passive: true });
techSection.addEventListener("pointerleave", () => { techPointer.x = techPointer.y = -999; });

if (!still.matches) {
  // Headline letters wobble under the pointer. Screen readers still get the plain sentence.
  const headline = document.querySelector(".hero h1");
  headline.setAttribute("aria-label", headline.textContent.replace(/\s+/g, " ").trim());
  for (const line of headline.children) {
    line.setAttribute("aria-hidden", "true");
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    for (const text of texts) {
      // <i> keeps each word on one line, <b> holds one letter
      text.replaceWith(...text.data.split(/(\s+)/).filter(Boolean).map((part) => {
        if (!part.trim()) return " ";
        const word = document.createElement("i");
        word.append(...[...part].map((letter) => {
          const span = document.createElement("b");
          span.textContent = letter;
          return span;
        }));
        return word;
      }));
    }
  }

  // The headline types itself, rests, deletes itself and starts again
  const letters = [...headline.querySelectorAll("b")];
  const typeTime = 95, readTime = 3500, eraseTime = 45, emptyTime = 500;
  const eraseFrom = letters.length * typeTime + readTime;
  const loopTime = eraseFrom + letters.length * eraseTime + emptyTime;
  let clock = 0;
  let lastTick = 0;
  let written = -1;
  animate(headline, (time) => {
    clock = (clock + Math.min(100, Math.max(0, time - lastTick))) % loopTime;
    lastTick = time;
    const count = clock < eraseFrom
      ? Math.min(letters.length, Math.floor(clock / typeTime))
      : Math.max(0, letters.length - Math.floor((clock - eraseFrom) / eraseTime));
    if (count === written) return;
    written = count;
    letters.forEach((letter, i) => {
      letter.classList.toggle("untyped", i >= count);
      letter.classList.toggle("caret", i === Math.max(0, count - 1));
    });
  });

  // Ease in blocks that start below the first screen
  const blocks = document.querySelectorAll(".intro > *, .cards, .timeline article, .tech, .honour, .tiles, .contact-card");
  const revealObserver = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.remove("wait");
      revealObserver.unobserve(target);
      setTimeout(() => target.classList.remove("reveal"), 800);
    }
  });
  for (const block of blocks) {
    if (block.getBoundingClientRect().top < innerHeight) continue;
    block.classList.add("wait", "reveal");
    revealObserver.observe(block);
  }
}

if (matchMedia("(pointer: fine)").matches && !still.matches) {
  // Cards tilt toward the pointer and glow under it
  for (const card of document.querySelectorAll(".card")) {
    const most = card.classList.contains("main-card") ? 4 : 9;
    card.addEventListener("pointermove", (event) => {
      const box = card.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      card.style.setProperty("--mx", `${x}px`);
      card.style.setProperty("--my", `${y}px`);
      card.style.transform = `perspective(1000px) rotateX(${(0.5 - y / box.height) * most}deg) rotateY(${(x / box.width - 0.5) * most}deg) scale(1.02)`;
    });
    card.addEventListener("pointerleave", () => { card.style.transform = ""; });
  }

  // Custom cursor: a target sight. Its corners turn slowly around the pointer, then lock
  // onto the edges of any link or button, and squeeze in while the mouse is pressed.
  const dot = document.createElement("div");
  const reticle = document.createElement("div");
  dot.className = "dot";
  reticle.className = "reticle";
  reticle.append(...[1, 2, 3, 4].map(() => document.createElement("i")));
  dot.ariaHidden = reticle.ariaHidden = "true";
  document.body.append(reticle, dot);
  const mouse = { x: 0, y: 0, awake: false, pressed: false, target: null };
  const sight = { x: 0, y: 0, width: 34, height: 34, angle: 0 };
  let lastTurn = 0;
  const show = (on) => {
    mouse.awake = on;
    dot.classList.toggle("awake", on);
    reticle.classList.toggle("awake", on);
  };
  const follow = (time) => {
    const elapsed = Math.min(50, time - lastTurn);
    lastTurn = time;
    let goal = { x: mouse.x, y: mouse.y, width: 34, height: 34 };
    const box = mouse.target?.getBoundingClientRect();
    // Scrolling can carry the link away from a still pointer, so check it is really underneath
    const locked = Boolean(box) && mouse.x >= box.left && mouse.x <= box.right && mouse.y >= box.top && mouse.y <= box.bottom;
    if (locked) goal = { x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width + 14, height: box.height + 14 };
    if (mouse.pressed) {
      goal.width -= 12;
      goal.height -= 12;
    }
    const ease = 1 - Math.exp(-elapsed / 55);
    for (const key of ["x", "y", "width", "height"]) sight[key] += (goal[key] - sight[key]) * ease;
    if (locked) sight.angle += (Math.round(sight.angle / 180) * 180 - sight.angle) * ease;
    else sight.angle = (sight.angle + elapsed * 0.07) % 360;
    reticle.classList.toggle("locked", locked);
    reticle.style.width = `${sight.width}px`;
    reticle.style.height = `${sight.height}px`;
    reticle.style.transform = `translate(${sight.x - sight.width / 2}px, ${sight.y - sight.height / 2}px) rotate(${sight.angle}deg)`;
    if (mouse.awake) requestAnimationFrame(follow);
  };
  addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    dot.style.transform = `translate(${mouse.x}px, ${mouse.y}px)`;
    mouse.target = event.target.closest("a, button");
    const typing = Boolean(event.target.closest("input, textarea"));
    dot.classList.toggle("typing", typing);
    reticle.classList.toggle("typing", typing);
    if (!mouse.awake) {
      document.documentElement.classList.add("has-cursor");
      sight.x = mouse.x;
      sight.y = mouse.y;
      show(true);
      requestAnimationFrame(follow);
    }
  }, { passive: true });
  addEventListener("pointerdown", () => { mouse.pressed = true; });
  for (const end of ["pointerup", "pointercancel", "dragend"]) addEventListener(end, () => { mouse.pressed = false; });
  document.addEventListener("mouseleave", () => show(false));
}

// Contact: a slowly turning cloud of stars
const starCanvas = byId("stars");
const stars = Array.from({ length: 420 }, () => [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1]);
let starSky = null;
function drawStars(time) {
  if (!starSky) return;
  const { ctx, width, height } = starSky;
  const turn = time / 22000;
  const size = Math.max(width, height) * 0.75;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#ffd9bf";
  for (const [x, y, z] of stars) {
    const depth = 1.7 + z * Math.cos(turn) - x * Math.sin(turn);
    const px = width / 2 + ((x * Math.cos(turn) + z * Math.sin(turn)) / depth) * size;
    const py = height / 2 + (y / depth) * size;
    ctx.globalAlpha = Math.min(1, 0.75 / depth);
    ctx.beginPath();
    ctx.arc(px, py, Math.min(2.6, 1.2 / depth), 0, 7);
    ctx.fill();
  }
}
fitCanvas(starCanvas, (ctx, width, height) => {
  starSky = { ctx, width, height };
  drawStars(0);
});
animate(starCanvas, drawStars);

// The 3D planet is a large file, so it loads only when Contact is close
const planetObserver = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  planetObserver.disconnect();
  const script = document.createElement("script");
  script.src = "planet.js";
  document.body.append(script);
}, { rootMargin: "900px" });
planetObserver.observe(byId("planet"));

// New Year celebration: string lights, fireworks and confetti, with the visitor's choice remembered
const partyToggle = byId("party-toggle");
const lights = byId("lights");
const partyCanvas = byId("party");
const greeting = byId("greeting");
const partyColors = ["#ffd166", "#ff7a5c", "#ff9a4d", "#4cc9f0", "#5ee6a8", "#fff3c4"];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// In December the greeting is for the coming year
const today = new Date();
byId("new-year").textContent = today.getFullYear() + (today.getMonth() === 11 ? 1 : 0);

for (let i = 0; i < 26; i++) {
  const bulb = document.createElement("i");
  const color = partyColors[i % partyColors.length];
  const across = i / 25;
  bulb.style.cssText = `left:${across * 100}%;top:${8 + Math.abs(Math.sin(across * Math.PI * 4)) * 14}px;background:${color};box-shadow:0 0 10px 3px ${color};animation-delay:${(i % 7) * -0.4}s`;
  lights.append(bulb);
}

let party = null;
fitCanvas(partyCanvas, (ctx, width, height) => {
  const confetti = Array.from({ length: width < 768 ? 22 : 44 }, () => ({
    x: Math.random() * width, y: Math.random() * height, size: 4 + Math.random() * 4,
    speed: 25 + Math.random() * 35, phase: Math.random() * 6, color: pick(partyColors),
  }));
  party = { ctx, width, height, confetti, rockets: [], sparks: [], nextLaunch: 0, last: 0 };
});

function burst({ x, y, color }) {
  const count = party.width < 768 ? 34 : 56;
  const power = 110 + Math.random() * 90;
  const second = pick(partyColors);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const speed = power * (i % 2 ? 1 : 0.6) * (0.9 + Math.random() * 0.2);
    party.sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color: i % 2 ? color : second });
  }
}

animate(partyCanvas, (time) => {
  if (!party) return;
  const { ctx, width, height, confetti } = party;
  const step = Math.min(0.05, Math.max(0, (time - party.last) / 1000));
  party.last = time;
  ctx.clearRect(0, 0, width, height);

  ctx.globalAlpha = 0.75;
  for (const piece of confetti) {
    piece.y = piece.y > height + 10 ? -10 : piece.y + piece.speed * step;
    const flutter = time / 700 + piece.phase;
    ctx.save();
    ctx.translate(piece.x + Math.sin(flutter / 2) * 18, piece.y);
    ctx.rotate(flutter / 2);
    ctx.scale(1, Math.cos(flutter * 2));
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }

  if (time > party.nextLaunch && !still.matches) {
    party.nextLaunch = time + 1100 + Math.random() * 1300;
    party.rockets.push({ x: width * (0.1 + Math.random() * 0.8), y: height, top: height * (0.14 + Math.random() * 0.3), color: pick(partyColors) });
  }
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  party.rockets = party.rockets.filter((rocket) => {
    rocket.y -= height * 0.75 * step;
    if (rocket.y <= rocket.top) {
      burst(rocket);
      return false;
    }
    ctx.strokeStyle = rocket.color;
    ctx.beginPath();
    ctx.moveTo(rocket.x, rocket.y);
    ctx.lineTo(rocket.x, rocket.y + 16);
    ctx.stroke();
    return true;
  });
  party.sparks = party.sparks.filter((spark) => {
    spark.life -= step / 1.6;
    if (spark.life <= 0) return false;
    const drag = Math.exp(-1.5 * step);
    spark.vx *= drag;
    spark.vy = spark.vy * drag + 60 * step;
    spark.x += spark.vx * step;
    spark.y += spark.vy * step;
    ctx.globalAlpha = spark.life * 0.9;
    ctx.strokeStyle = spark.color;
    ctx.beginPath();
    ctx.moveTo(spark.x, spark.y);
    ctx.lineTo(spark.x - spark.vx * 0.07, spark.y - spark.vy * 0.07);
    ctx.stroke();
    return true;
  });
  ctx.globalAlpha = 1;
});

function setParty(on) {
  lights.hidden = partyCanvas.hidden = greeting.hidden = !on;
  partyToggle.setAttribute("aria-pressed", String(on));
  partyToggle.querySelector("span").textContent = on ? "Fireworks off" : "Fireworks on";
}
let savedParty = null;
try { savedParty = localStorage.getItem("fireworks"); } catch { /* storage is blocked */ }
setParty(savedParty ? savedParty === "on" : !still.matches);
partyToggle.addEventListener("click", () => {
  const on = partyCanvas.hidden;
  setParty(on);
  try { localStorage.setItem("fireworks", on ? "on" : "off"); } catch { /* storage is blocked */ }
});

// Contact form. With the three EmailJS IDs filled in, messages are sent from the page.
// Until then, Send opens the visitor's email app with the message filled in.
const EMAILJS = { service_id: "", template_id: "", user_id: "" };
const INBOX = "durgeshdubey401@gmail.com";
const form = byId("contact-form");
const send = byId("send");
const formStatus = byId("form-status");

function mailLink({ name, email, message }) {
  const subject = encodeURIComponent(`Portfolio message from ${name}`);
  return `mailto:${INBOX}?subject=${subject}&body=${encodeURIComponent(`${message}\n\n${name}\n${email}`)}`;
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(form));
  if (!EMAILJS.service_id) {
    window.location.href = mailLink(fields);
    formStatus.textContent = `Finish sending from your email app. If it did not open, write to ${INBOX}.`;
    return;
  }
  send.disabled = true;
  send.textContent = "Sending...";
  formStatus.textContent = "";
  try {
    const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...EMAILJS,
        template_params: { from_name: fields.name, to_name: "Durgesh", from_email: fields.email, to_email: INBOX, message: fields.message },
      }),
    });
    if (!response.ok) throw new Error(`EmailJS returned ${response.status}`);
    form.reset();
    formStatus.textContent = "Thank you. Your message is sent.";
  } catch (error) {
    console.error(error);
    formStatus.textContent = `Your message was not sent. Try again, or email ${INBOX}.`;
  } finally {
    send.disabled = false;
    send.textContent = "Send";
  }
});
