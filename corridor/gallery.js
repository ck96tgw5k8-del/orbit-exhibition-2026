// ---------------------------------------------------------------------------
// 전시 둘러보기: 네 벽으로 둘러싸인 고전 미술관
// 처음에는 전시장을 위에서 내려다본 평면도와 서문이 뜨고, 가운데 '입장하기'를 누르면
// 첫 벽 앞 눈높이로 내려갑니다. 작품은 주제에 따라 네 벽에 나뉘어 걸려 있고,
// 한 벽을 다 보면 모서리에서 오른쪽으로 90도 돌아 다음 벽을 봅니다.
// 벽과 작품은 CSS 3D로 방 안에 세워 두고, 카메라(보는 사람)만 옮깁니다.
// 작품 목록은 ../data.js 의 artists 입니다.
// ---------------------------------------------------------------------------

const ASSET_ROOT = "../";

// 작품의 결에 따라 나눈 네 벽. 순서대로 돌며 봅니다.
const WALLS = [
  { no: "I", theme: "피어나다", note: "장미와 들꽃, 피어나는 순간", titles: ["수줍게 피어나다", "그대 그리고 나"] },
  { no: "II", theme: "봄과 여름", note: "꽃 피는 봄, 바람 부는 여름", titles: ["봄 「화개 花開」", "여름 「청풍 靑風」"] },
  { no: "III", theme: "가을과 겨울", note: "물드는 가을, 눈 덮인 겨울", titles: ["가을 「단영 丹影」", "겨울 「설야 雪野」"] },
  { no: "IV", theme: "결실", note: "햇살 아래 익어가는 열매", titles: ["햇살의 흔적", "달콤한 계절", "풍요를 꿈꾸며"] }
];
const WALL_LEN = 3; // 벽 길이(칸 수). 네 벽이 같아 정사각형 방이 됩니다.

const STATEMENT_TITLE = ["계절의 빛을", "그림에 담다."];
const STATEMENT = [
  ["꽃은 피고 지며 나무는 계절을 품습니다.", "오르빛 회원들이 바라본 일상의 풍경을", "작품으로 이어드립니다."],
  ["익어가는 과일의 빛,", "햇살에 흔들리는 나뭇잎,", "고요한 장미와 들꽃의 여백 속에서", "기억과 따뜻함을 만나보시기 바랍니다."]
];

const stage = document.getElementById("stage");
const world = document.getElementById("world");
const entry = document.getElementById("entry");
const plan = document.getElementById("plan");
const countEl = document.getElementById("count");
const prevBtn = document.getElementById("prev");
const nextBtn = document.getElementById("next");
const hint = document.getElementById("hint");
const viewer = document.getElementById("viewer");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const allWorks = artists.flatMap((artist) =>
  artist.works.map((work, i) => ({ ...work, artist: artist.name, lead: i === 0 }))
);
const byTitle = new Map(allWorks.map((w) => [w.title, w]));

function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html != null) node.innerHTML = html;
  return node;
}

// 벽 방향: 바닥을 위에서 본 x(오른쪽), z(보는 사람 쪽). 벽 s는 d 방향으로 뻗고 n 쪽(방 안)을 봅니다.
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const NORMS = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const ORIGINS = [[0, 0], [WALL_LEN, 0], [WALL_LEN, WALL_LEN], [0, WALL_LEN]]; // 칸 단위

// 멈춰 서는 자리: 작품마다 하나. 두 점 벽은 칸 사이를 넓혀 겁니다.
const stops = [];
WALLS.forEach((wall, s) => {
  const list = wall.titles.map((t) => byTitle.get(t)).filter(Boolean);
  const spots = list.length === 3 ? [0.5, 1.5, 2.5] : list.length === 2 ? [0.85, 2.15] : [1.5];
  list.forEach((work, k) => stops.push({ s, k, at: spots[k], work, count: list.length }));
});

// ---------------------------------------------------------------------------
// 방 짓기: 벽 칸, 벽 제목, 작품
// ---------------------------------------------------------------------------
const things = []; // { el, s, a0, a1, off } a0~a1: 벽을 따라 차지하는 구간(칸 단위)

for (let s = 0; s < 4; s++) {
  for (let k = 0; k < WALL_LEN; k++) {
    const seg = el("div", "seg" + (k === 0 ? " corner-l" : "") + (k === WALL_LEN - 1 ? " corner-r" : ""));
    seg.setAttribute("aria-hidden", "true");
    world.append(seg);
    things.push({ el: seg, s, a0: k, a1: k + 1, off: 0, seg: true });
  }
  const title = el("div", "wall-title", `<small>${WALLS[s].no}</small><b>${WALLS[s].theme}</b>`);
  title.setAttribute("aria-hidden", "true");
  world.append(title);
  things.push({ el: title, s, a0: 1, a1: 2, off: 1, title: true });
}

stops.forEach((stop, i) => {
  const { work } = stop;
  const node = el("section", "work");
  const size = [work.size, work.medium].filter(Boolean).join(" · ");
  node.innerHTML = `
    <div class="piece">
      <button class="art" type="button" aria-label="${work.artist}, ${work.title} 크게 보기">
        <span class="frame"><img src="${ASSET_ROOT}${work.src}" alt="${work.artist}의 ${work.title}" decoding="async"></span>
      </button>
      <div class="caption">
        <b>${work.artist}</b>
        <span>${work.title}</span>
        ${size ? `<small>${size}</small>` : ""}
        ${work.lead ? `<em>대표작품</em>` : ""}
      </div>
    </div>`;
  node.querySelector(".art").addEventListener("click", () => {
    if (swiped) return;
    // 가운데가 아닌 작품을 누르면 그 앞으로, 가운데 작품을 누르면 크게 봅니다.
    if (current !== i) goTo(i);
    else openViewer(work, node.querySelector("img"));
  });
  world.append(node);
  stop.el = node;
  things.push({ el: node, s: stop.s, a0: stop.at - 0.5, a1: stop.at + 0.5, off: 2, work: true });
});

// ---------------------------------------------------------------------------
// 위에서 내려다본 평면도
// ---------------------------------------------------------------------------
function buildPlan() {
  const room = plan.querySelector(".plan-room");
  WALLS.forEach((wall, s) => {
    const label = el("button", `plan-wall w${s}`, `<small>${wall.no}</small><b>${wall.theme}</b><span>${wall.note}</span>`);
    label.type = "button";
    label.addEventListener("click", () => enter(stops.findIndex((st) => st.s === s)));
    room.append(label);
  });
  stops.forEach((stop, i) => {
    // 벽 위 작품 자리: 금빛 막대와 번호. 누르면 그 작품 앞으로 들어갑니다.
    const mark = el("button", `plan-art w${stop.s}`, `<i></i><span>${i + 1}</span>`);
    mark.type = "button";
    mark.style.setProperty("--at", (stop.at / WALL_LEN) * 100 + "%");
    mark.setAttribute("aria-label", `${stop.work.artist}, ${stop.work.title}부터 보기`);
    mark.addEventListener("click", () => enter(i));
    room.append(mark);
  });
  plan.querySelector(".plan-text").innerHTML = `
    <small>Exhibition Statement</small>
    <h1>${STATEMENT_TITLE.join("<br>")}</h1>
    ${STATEMENT.map((p) => `<p>${p.join("<br>")}</p>`).join("")}
    <button class="enter" type="button">입장하기</button>
    <em>네 벽을 오른쪽으로 돌며 아홉 점을 봅니다</em>`;
  plan.querySelector(".enter").addEventListener("click", () => enter(0));
}
buildPlan();

// ---------------------------------------------------------------------------
// 카메라: 칸 너비(pw)와 거리(1.5칸)로 방 안에 서서 작품을 정면으로 봅니다.
// ---------------------------------------------------------------------------
let geo = null;
let cam = { x: 0, z: 0, yaw: 0 };
let current = 0;
let anim = 0;

function measure() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pw = vw <= 700 ? vw * 0.8 : Math.min(vw * 0.8, 640);
  const ceilB = document.querySelector(".ceiling").getBoundingClientRect().bottom;
  const floorT = document.querySelector(".floor").getBoundingClientRect().top;
  const wallH = floorT - ceilB;
  const eyeY = ceilB + wallH * 0.42;
  const P = pw * 1.5;
  geo = { vw, vh, pw, P, wallH, eyeY, top: ceilB - eyeY };
  stage.style.perspective = P + "px";
  stage.style.perspectiveOrigin = `50% ${eyeY}px`;
  world.style.top = eyeY + "px";
  document.documentElement.style.setProperty("--pw", pw + "px");
  document.documentElement.style.setProperty("--wall-h", wallH + "px");
  // 방 안 자리 잡기
  things.forEach((t) => {
    const [ox, oz] = ORIGINS[t.s];
    const [dx, dz] = DIRS[t.s];
    const [nx, nz] = NORMS[t.s];
    const x = (ox + dx * t.a0) * pw + nx * t.off;
    const z = (oz + dz * t.a0) * pw + nz * t.off;
    const w = (t.a1 - t.a0) * pw + (t.seg ? 1 : 0);
    t.el.style.width = w + "px";
    if (!t.title) t.el.style.height = wallH + "px";
    t.el.style.transform = `translate3d(${x}px, ${geo.top}px, ${z}px) rotateY(${-90 * t.s}deg)`;
    t.ends = [[x, z], [x + dx * w, z + dz * w]];
  });
}

function camFor(i) {
  const st = stops[i];
  const { pw, P } = geo;
  const [ox, oz] = ORIGINS[st.s];
  const [dx, dz] = DIRS[st.s];
  const [nx, nz] = NORMS[st.s];
  return { x: (ox + dx * st.at) * pw + nx * P, z: (oz + dz * st.at) * pw + nz * P, yaw: 90 * st.s };
}

function render() {
  const { P } = geo;
  world.style.transform = `translateZ(${P}px) rotateY(${cam.yaw}deg) translate3d(${-cam.x}px, 0, ${-cam.z}px)`;
  // 보는 사람 뒤로 넘어가는 면은 숨깁니다(3D 면이 카메라를 지나면 깨져 보여서).
  const r = (cam.yaw * Math.PI) / 180;
  const fx = Math.sin(r);
  const fz = -Math.cos(r);
  things.forEach((t) => {
    const d0 = (t.ends[0][0] - cam.x) * fx + (t.ends[0][1] - cam.z) * fz;
    const d1 = (t.ends[1][0] - cam.x) * fx + (t.ends[1][1] - cam.z) * fz;
    const show = Math.min(d0, d1) > 4;
    if (t.shown !== show) {
      t.el.style.display = show ? "" : "none";
      t.shown = show;
    }
  });
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function moveCam(to, ms) {
  cancelAnimationFrame(anim);
  if (reduceMotion || ms === 0) {
    cam = to;
    render();
    return;
  }
  const from = { ...cam };
  const t0 = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - t0) / ms);
    const e = ease(t);
    cam = { x: from.x + (to.x - from.x) * e, z: from.z + (to.z - from.z) * e, yaw: from.yaw + (to.yaw - from.yaw) * e };
    render();
    if (t < 1) anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
}

function goTo(i, ms) {
  i = Math.max(0, Math.min(stops.length - 1, i));
  const turning = stops[i].s !== stops[current].s;
  current = i;
  moveCam(camFor(i), ms ?? (turning ? 1300 : 700));
  light();
}

function light() {
  const st = stops[current];
  stops.forEach((x, k) => x.el.classList.toggle("is-lit", k === current));
  countEl.textContent = `${WALLS[st.s].no} ${WALLS[st.s].theme} · ${current + 1}/${stops.length} · ${st.work.artist} · ${st.work.title}`;
  prevBtn.disabled = current === 0;
  nextBtn.setAttribute("aria-label", current === stops.length - 1 ? "전시장 위로 나가기" : "다음 작품");
  nextBtn.classList.toggle("is-exit", current === stops.length - 1);
  if (current > 0) hint.classList.add("is-gone");
}

// ---------------------------------------------------------------------------
// 입장 · 나가기
// ---------------------------------------------------------------------------
function enter(i) {
  goTo(i, 0);
  document.body.classList.add("is-inside");
  entry.setAttribute("aria-hidden", "true");
  entry.inert = true;
  hint.textContent = WALLS[stops[i].s].no + " " + WALLS[stops[i].s].theme + " · 옆으로 넘기며 한 점씩 감상해요";
}
function leave() {
  document.body.classList.remove("is-inside");
  entry.removeAttribute("aria-hidden");
  entry.inert = false;
}

prevBtn.addEventListener("click", () => goTo(current - 1));
nextBtn.addEventListener("click", () => (current === stops.length - 1 ? leave() : goTo(current + 1)));
document.getElementById("to-plan").addEventListener("click", leave);

// 손가락으로 옆으로 밀기
let downX = null;
let downY = 0;
let swiped = false;
stage.addEventListener("pointerdown", (e) => { downX = e.clientX; downY = e.clientY; swiped = false; });
stage.addEventListener("pointerup", (e) => {
  if (downX == null) return;
  const dx = e.clientX - downX;
  const dy = e.clientY - downY;
  downX = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
    swiped = true;
    setTimeout(() => (swiped = false), 50);
    if (dx < 0 && current < stops.length - 1) goTo(current + 1);
    if (dx > 0) goTo(current - 1);
  }
});

// 컴퓨터: 휠 한 번에 한 점, 키보드 ←/→
let wheelLock = 0;
stage.addEventListener("wheel", (e) => {
  e.preventDefault();
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  const now = Date.now();
  if (now < wheelLock || Math.abs(delta) < 4) return;
  wheelLock = now + 500;
  if (delta > 0 && current < stops.length - 1) goTo(current + 1);
  if (delta < 0) goTo(current - 1);
}, { passive: false });
window.addEventListener("keydown", (e) => {
  if (viewer.open || !document.body.classList.contains("is-inside")) return;
  if (e.key === "ArrowRight" && current < stops.length - 1) { e.preventDefault(); goTo(current + 1); }
  if (e.key === "ArrowLeft") { e.preventDefault(); goTo(current - 1); }
  if (e.key === "Escape") leave();
});

// ---------------------------------------------------------------------------
// 크게 보기: 벽의 그림 자리에서 화면 가운데로 다가가듯 커집니다.
// ---------------------------------------------------------------------------
const viewerImg = document.getElementById("viewer-img");

function openViewer(work, fromImg) {
  viewerImg.src = `${ASSET_ROOT}${work.src}`;
  viewerImg.alt = `${work.artist}의 ${work.title}`;
  document.getElementById("viewer-artist").textContent = work.artist + (work.lead ? " · 대표작품" : "");
  document.getElementById("viewer-title").textContent = work.title;
  document.getElementById("viewer-size").textContent = [work.size, work.medium].filter(Boolean).join(" · ");
  document.getElementById("viewer-desc").textContent = work.description || "";
  // 닫을 때 포커스가 돌아오며 화면이 움직이지 않도록 미리 풀어 둡니다.
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  viewer.showModal();
  if (reduceMotion || !fromImg) return;
  const a = fromImg.getBoundingClientRect();
  const b = viewerImg.getBoundingClientRect();
  if (!b.width) return;
  const s = a.width / b.width;
  viewerImg.animate([
    { transform: `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${s})` },
    { transform: "none" }
  ], { duration: 420, easing: "cubic-bezier(.3, .7, .2, 1)" });
}
viewer.querySelector(".viewer-close").addEventListener("click", () => viewer.close());
viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });

measure();
cam = camFor(0);
render();
light();
window.addEventListener("resize", () => { measure(); cam = camFor(current); render(); });
