// ---------------------------------------------------------------------------
// 전시 둘러보기: 네 벽으로 둘러싸인 고전 미술관
// 처음에는 실제 전시실을 위에서 비스듬히 내려다보고, 스크롤을 내리면 첫 벽 앞 눈높이로
// 내려가 들어가며, 올리면 다시 위로 빠져나옵니다. 작품은 주제에 따라 네 벽에 나뉘어 걸려 있고,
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
// 실측 기준(cm): 화면의 벽 띠(천장 아래 ~ 마루 위)가 벽 높이 3m가 되도록 1cm당 px(k)를 정합니다.
const MIN_ROOM_CM = 600; // 벽 길이 최소값. 작품이 늘면 가장 붐비는 벽에 맞춰 방이 커집니다(네 벽이 같은 정사각형)
const HANG_SCALE = 1.4; // 작품을 실제 크기의 1.4배로 겁니다(화면에서 보기 좋게)
const GAP_CM = 70; // 이웃한 작품(명제표 포함) 사이 최소 간격
const CORNER_CM = 90; // 모서리에서 첫 작품까지 최소 여백
const WALL_CM = 300; // 벽 높이
const EYE_CM = 160; // 눈높이
const VIEW_CM = 250; // 작품에서 물러서서 보는 거리
const HANG_CM = 150; // 작품 한가운데 높이(미술관 기준)
const DADO_CM = 75; // 판벽 높이
const SEG_CM = 75; // 벽 한 칸 폭. 비스듬한 큰 면은 크롬에서 모서리 쪽이 잘려 그려져 잘게 나눕니다

const STATEMENT_TITLE = ["계절의 빛을", "그림에 담다."];
const STATEMENT = [
  ["꽃은 피고 지며 나무는 계절을 품습니다.", "오르빛 회원들이 바라본 일상의 풍경을", "작품으로 이어드립니다."],
  ["익어가는 과일의 빛,", "햇살에 흔들리는 나뭇잎,", "고요한 장미와 들꽃의 여백 속에서", "기억과 따뜻함을 만나보시기 바랍니다."]
];

const stage = document.getElementById("stage");
const world = document.getElementById("world");
const intro = document.getElementById("intro");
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

// 작품 실제 크기: "65.1 × 53.0cm" → 가로 65.1cm. 크기가 없으면 20호(72.7cm)로 둡니다.
function realSize(work) {
  const m = /([\d.]+)\s*[×x]\s*([\d.]+)/.exec(work.size || "");
  return m ? { w: +m[1], h: +m[2] } : { w: 72.7, h: 53 };
}
// 벽에서 작품 하나가 차지하는 폭(cm): 걸린 그림 + 액자·안틀 양쪽 + 오른쪽 명제표
const boxWidth = (work) => realSize(work).w * HANG_SCALE + 24 + 30;

// 네 벽에 이름이 없는 새 작품은 작품이 가장 적은 벽 끝에 붙입니다.
const wallWorks = WALLS.map((wall) => wall.titles.map((t) => byTitle.get(t)).filter(Boolean));
const placed = new Set(wallWorks.flat());
allWorks.filter((w) => !placed.has(w)).forEach((w) => {
  const s = wallWorks.reduce((best, list, i) => (list.length < wallWorks[best].length ? i : best), 0);
  wallWorks[s].push(w);
});

// 방 크기: 가장 붐비는 벽이 들어가도록
const ROOM_CM = Math.max(
  MIN_ROOM_CM,
  ...wallWorks.map((list) => list.reduce((sum, w) => sum + boxWidth(w), 0) + GAP_CM * (list.length - 1) + CORNER_CM * 2)
);
const SEGS = Math.ceil(ROOM_CM / SEG_CM);

// 벽 방향: 바닥을 위에서 본 x(오른쪽), z(보는 사람 쪽). 벽 s는 d 방향으로 뻗고 n 쪽(방 안)을 봅니다.
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const NORMS = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const ORIGINS = [[0, 0], [ROOM_CM, 0], [ROOM_CM, ROOM_CM], [0, ROOM_CM]]; // cm

// 멈춰 서는 자리: 작품마다 하나(벽 왼쪽 끝에서 cm). 남는 벽은 작품 사이와 양끝에 고르게 나눕니다.
const stops = [];
wallWorks.forEach((list, s) => {
  const used = list.reduce((sum, w) => sum + boxWidth(w), 0);
  const space = (ROOM_CM - used) / (list.length + 1);
  let x = space;
  list.forEach((work, k) => {
    const bw = boxWidth(work);
    stops.push({ s, k, at: x + bw / 2, box: bw, work, count: list.length });
    x += bw + space;
  });
});

// ---------------------------------------------------------------------------
// 방 짓기: 벽 칸, 벽 제목, 작품
// ---------------------------------------------------------------------------
const things = []; // { el, s, a0, a1, off } a0~a1: 벽을 따라 차지하는 구간(cm), off: 벽에서 띄운 거리(px)


for (let s = 0; s < 4; s++) {
  const step = ROOM_CM / SEGS;
  for (let k = 0; k < SEGS; k++) {
    const seg = el("div", "seg" + (k === 0 ? " corner-l" : "") + (k === SEGS - 1 ? " corner-r" : ""));
    seg.setAttribute("aria-hidden", "true");
    world.append(seg);
    things.push({ el: seg, s, a0: k * step, a1: (k + 1) * step, off: 0, seg: true });
  }
  const title = el("div", "wall-title", `<small>${WALLS[s].no}</small><b>${WALLS[s].theme}</b>`);
  title.setAttribute("aria-hidden", "true");
  world.append(title);
  things.push({ el: title, s, a0: ROOM_CM / 2 - 100, a1: ROOM_CM / 2 + 100, off: 1, title: true });
}

stops.forEach((stop, i) => {
  const { work } = stop;
  const node = el("section", "work");
  const size = [work.size, work.medium].filter(Boolean).join(" · ");
  stop.real = realSize(work);
  node.innerHTML = `
    <i class="pool"></i>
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
    // 위에서 보다가 누르면 그 작품 앞으로 내려가고,
    // 안에서는 가운데가 아닌 작품을 누르면 그 앞으로, 가운데 작품을 누르면 크게 봅니다.
    if (depth < 0.98) { goTo(i, 0); glideDepth(1, 1300); }
    else if (current !== i) goTo(i);
    else openViewer(work, node.querySelector("img"));
  });
  world.append(node);
  stop.el = node;
  things.push({ el: node, s: stop.s, a0: stop.at - stop.box / 2 - 20, a1: stop.at + stop.box / 2 + 20, off: 2, work: true, stop });
});

// 바닥, 가운데 벤치, 바깥벽, 유리 천창 지붕: 위에서 내려다볼 때 보이는 것들
const floor3d = el("div", "floor3d");
const bench3d = el("div", "bench3d");
floor3d.setAttribute("aria-hidden", "true");
bench3d.setAttribute("aria-hidden", "true");
world.prepend(floor3d, bench3d);
// 바깥벽: 방 밖에서 보이는 석조 외벽(벽 두께만큼 바깥에, 바깥을 봅니다)
const outers = [0, 1, 2, 3].map(() => {
  const o = el("div", "outer");
  o.setAttribute("aria-hidden", "true");
  world.append(o);
  return o;
});
// 지붕: 석조 테두리와 가운데 유리 천창. 벽 윗부분을 덮고, 유리 너머로 방 안이 보입니다.
const roof = el("div", "roof", "<i></i>");
roof.setAttribute("aria-hidden", "true");
world.append(roof);

intro.innerHTML = `
  <small>Exhibition Statement</small>
  <h1>${STATEMENT_TITLE.join("<br>")}</h1>
  ${STATEMENT.map((p) => `<p>${p.join("<br>")}</p>`).join("")}`;

// ---------------------------------------------------------------------------
// 카메라: 눈높이 160cm, 작품에서 2.5m 물러나 정면으로 봅니다.
// 들어가기 전에는 방 바깥 위에서 비스듬히 내려다봅니다. depth(0~1)가 그 사이를 잇습니다.
// ---------------------------------------------------------------------------
let geo = null;
let cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }; // 눈높이에서 보는 자리(작품 사이를 오갈 때 움직임)
let view = cam; // 실제로 그리는 카메라 = 위 ↔ 눈높이를 depth로 섞은 것
let current = 0;
let depth = 0; // 0: 위에서 내려다봄, 1: 눈높이로 들어옴
let anim = 0;

function measure() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const ceilB = document.querySelector(".ceiling").getBoundingClientRect().bottom;
  const floorT = document.querySelector(".floor").getBoundingClientRect().top;
  const wallH = floorT - ceilB;
  const k = wallH / WALL_CM; // 1cm = k px (보는 거리에서)
  const P = k * VIEW_CM;
  const eyeY = floorT - k * EYE_CM;
  const top = ceilB - eyeY;
  const floorY = top + wallH;
  geo = { vw, vh, k, P, wallH, eyeY, top, floorY };
  stage.style.perspective = P + "px";
  stage.style.perspectiveOrigin = `50% ${eyeY}px`;
  world.style.top = eyeY + "px";
  const root = document.documentElement.style;
  root.setProperty("--k", k + "px");
  root.setProperty("--wall-h", wallH + "px");
  root.setProperty("--dado", floorT - k * DADO_CM + "px");
  // 방 안 자리 잡기
  things.forEach((t) => {
    const [ox, oz] = ORIGINS[t.s];
    const [dx, dz] = DIRS[t.s];
    const [nx, nz] = NORMS[t.s];
    const x = (ox + dx * t.a0) * k + nx * t.off;
    const z = (oz + dz * t.a0) * k + nz * t.off;
    const w = (t.a1 - t.a0) * k + (t.seg && t.a1 < ROOM_CM ? 1 : 0); // 칸 사이 틈만 1px 겹치고, 모서리에서는 옆 벽을 뚫지 않게
    if (t.seg) {
      // 벽 칸은 무늬 없는 그라데이션뿐이라 반 크기로 그려 두 배로 키웁니다(폰 메모리 절약).
      t.el.style.width = w / 2 + "px";
      t.el.style.height = wallH / 2 + "px";
      t.el.style.transform = `translate3d(${x}px, ${top}px, ${z}px) rotateY(${-90 * t.s}deg) scale(2)`;
    } else {
      t.el.style.width = w + "px";
      if (!t.title) t.el.style.height = wallH + "px";
      t.el.style.transform = `translate3d(${x}px, ${top + (t.title ? wallH - k * 262 : 0)}px, ${z}px) rotateY(${-90 * t.s}deg)`;
    }
    if (t.stop) {
      // 작품 한가운데를 바닥에서 150cm에, 실제 크기로
      const rw = t.stop.real.w * HANG_SCALE;
      const cy = wallH - k * HANG_CM;
      const piece = t.el.querySelector(".piece");
      piece.style.top = cy + "px";
      t.el.querySelector("img").style.width = rw * k + "px";
      const pool = t.el.querySelector(".pool");
      pool.style.top = cy + "px";
      pool.style.width = k * (rw + 90) + "px"; // 빛 웅덩이는 그림보다 사방 45cm쯤 넓게
      pool.style.height = k * (t.stop.real.h * HANG_SCALE + 80) + "px";
    }
    t.ends = [[x, z], [x + dx * w, z + dz * w]];
    t.n = NORMS[t.s];
  });
  // 바닥: 반 크기로 그려 두 배로 (위에서 볼 때만 씁니다). 헤링본 한 조각 7 × 35cm
  const room = ROOM_CM * k;
  floor3d.style.width = floor3d.style.height = room / 2 + "px";
  floor3d.style.backgroundSize = `${(k * 49.5) / 2}px ${(k * 9.9) / 2}px`;
  floor3d.style.transform = `translate3d(0, ${floorY}px, 0) rotateX(90deg) scale(2)`;
  // 가운데 벤치(위에서 본 윗면): 160 × 45cm, 높이 45cm
  const bw = k * 160;
  const bd = k * 45;
  bench3d.style.width = bw + "px";
  bench3d.style.height = bd + "px";
  bench3d.style.transform = `translate3d(${room / 2 - bw / 2}px, ${floorY - k * 45}px, ${room / 2 - bd / 2}px) rotateX(90deg)`;
  // 바깥벽: 벽 두께 30cm 바깥에서, 반 크기로 그려 두 배로
  const thick = k * 30;
  outers.forEach((el, s) => {
    const [ox, oz] = ORIGINS[s];
    const [nx, nz] = NORMS[s];
    const [dx, dz] = DIRS[s];
    const len = room + thick * 2;
    const x = ox * k + dx * (room + thick) - nx * thick;
    const z = oz * k + dz * (room + thick) - nz * thick;
    el.style.width = len / 2 + "px";
    el.style.height = (wallH + k * 25) / 2 + "px";
    el.style.transform = `translate3d(${x}px, ${top - k * 25}px, ${z}px) rotateY(${-90 * s + 180}deg) scale(2)`;
  });
  // 지붕: 벽 꼭대기보다 25cm 위, 바깥벽까지 덮습니다(반 크기로 그려 두 배로).
  const rw = room + thick * 2;
  roof.style.width = roof.style.height = rw / 2 + "px";
  roof.style.setProperty("--rim", (rw * 0.13) / 2 + "px");
  roof.style.setProperty("--pane", (k * 75) / 2 + "px");
  roof.style.transform = `translate3d(${-thick}px, ${top - k * 25}px, ${-thick}px) rotateX(90deg) scale(2)`;
}

function camFor(i) {
  const st = stops[i];
  const { k, P } = geo;
  const [ox, oz] = ORIGINS[st.s];
  const [dx, dz] = DIRS[st.s];
  const [nx, nz] = NORMS[st.s];
  return { x: (ox + dx * st.at) * k + nx * P, y: 0, z: (oz + dz * st.at) * k + nz * P, yaw: 90 * st.s, pitch: 0 };
}

// 위에서 내려다보는 자리: 지금 보는 벽의 맞은편 위쪽, 방 전체가 화면에 들어오는 거리
function overFor(s) {
  const { k, P, vw, vh, top, wallH } = geo;
  const room = ROOM_CM * k;
  const pitch = 52;
  const fit = Math.max((room * 1.5 * P) / vw, (room * 1.2 * P) / (vh * 0.5));
  const dist = Math.max(fit, room * 1.1);
  const [nx, nz] = NORMS[s];
  const r = (pitch * Math.PI) / 180;
  // 방 한가운데(바닥에서 조금 위)를 봅니다. 서문 자리는 화면을 아래로 내려 비웁니다(CSS --eye).
  const cx = room / 2;
  const cz = room / 2;
  const cy = top + wallH * 0.75;
  return { x: cx + nx * dist * Math.cos(r), y: cy - dist * Math.sin(r), z: cz + nz * dist * Math.cos(r), yaw: 90 * s, pitch };
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function render() {
  const { P } = geo;
  const over = overFor(stops[current].s);
  const e = ease(depth);
  const mix = (k) => over[k] + (cam[k] - over[k]) * e;
  view = { x: mix("x"), y: mix("y"), z: mix("z"), yaw: mix("yaw"), pitch: mix("pitch") };
  world.style.transform = `translateZ(${P}px) rotateX(${-view.pitch}deg) rotateY(${view.yaw}deg) translate3d(${-view.x}px, ${-view.y}px, ${-view.z}px)`;
  // 보는 사람 뒤로 넘어가는 면, 등을 보이는 벽은 숨깁니다.
  const ry = (view.yaw * Math.PI) / 180;
  const rp = (view.pitch * Math.PI) / 180;
  const fx = Math.sin(ry) * Math.cos(rp);
  const fy = Math.sin(rp);
  const fz = -Math.cos(ry) * Math.cos(rp);
  const midY = geo.top + geo.wallH / 2 - view.y;
  things.forEach((t) => {
    const d0 = (t.ends[0][0] - view.x) * fx + midY * fy + (t.ends[0][1] - view.z) * fz;
    const d1 = (t.ends[1][0] - view.x) * fx + midY * fy + (t.ends[1][1] - view.z) * fz;
    const facing = (view.x - t.ends[0][0]) * t.n[0] + (view.z - t.ends[0][1]) * t.n[1] > 0;
    const show = facing && Math.min(d0, d1) > 4;
    if (t.shown !== show) {
      t.el.style.display = show ? "" : "none";
      t.shown = show;
    }
  });
  // 눈높이에 가까워질수록 화면에 고정된 천장, 마루, 조명, 벤치가 나타나고 서문은 사라집니다.
  const eye = smooth(0.8, 0.98, depth);
  document.documentElement.style.setProperty("--eye", eye.toFixed(3));
  document.documentElement.style.setProperty("--out", (1 - smooth(0, 0.3, depth)).toFixed(3));
  floor3d.style.display = bench3d.style.display = depth > 0.97 ? "none" : "";
  // 지붕과 바깥벽은 천창을 지나 내려가면서 사라집니다.
  const roofFade = 1 - smooth(0.18, 0.45, depth);
  roof.style.opacity = roofFade.toFixed(3);
  roof.style.display = roofFade > 0 ? "" : "none";
  outers.forEach((o) => (o.style.display = depth > 0.6 ? "none" : ""));
  const inside = depth > 0.98;
  document.body.classList.toggle("is-inside", inside);
  intro.inert = inside;
}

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
    cam = {};
    for (const k of Object.keys(to)) cam[k] = from[k] + (to[k] - from[k]) * e;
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
  nextBtn.disabled = current === stops.length - 1;
  hint.textContent = current === 0 ? "옆으로 넘기며 한 점씩, 위로 스크롤하면 나가요" : "";
}

// ---------------------------------------------------------------------------
// 스크롤로 들어가고 나오기: 내리면 내려가 들어가고, 올리면 위로 빠져나옵니다.
// ---------------------------------------------------------------------------
let depthAnim = 0;
let settleTimer = 0;

function setDepth(d) {
  depth = Math.min(1, Math.max(0, d));
  render();
}
function glideDepth(to, ms = 900) {
  cancelAnimationFrame(depthAnim);
  if (reduceMotion) return setDepth(to);
  const from = depth;
  const t0 = performance.now();
  const dur = ms * Math.abs(to - from) + 120;
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    setDepth(from + (to - from) * (1 - Math.pow(1 - t, 3)));
    if (t < 1) depthAnim = requestAnimationFrame(step);
  };
  depthAnim = requestAnimationFrame(step);
}
// 스크롤이 멈추면 가까운 쪽(들어가거나 나오거나)으로 마저 갑니다.
function settle(dir) {
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => glideDepth(dir > 0 ? (depth > 0.15 ? 1 : 0) : (depth < 0.85 ? 0 : 1)), 160);
}

prevBtn.addEventListener("click", () => goTo(current - 1));
nextBtn.addEventListener("click", () => goTo(current + 1));
document.getElementById("to-plan").addEventListener("click", () => glideDepth(0, 1400));

// 손가락: 위아래로 밀면 들어가고 나오기, 안에서 옆으로 밀면 작품 넘기기
let downX = null;
let downY = 0;
let downDepth = 0;
let mode = "";
let swiped = false;
stage.addEventListener("pointerdown", (e) => {
  downX = e.clientX; downY = e.clientY; downDepth = depth; mode = ""; swiped = false;
  cancelAnimationFrame(depthAnim);
});
stage.addEventListener("pointermove", (e) => {
  if (downX == null) return;
  const dx = e.clientX - downX;
  const dy = e.clientY - downY;
  if (!mode && Math.hypot(dx, dy) > 10) mode = Math.abs(dy) > Math.abs(dx) ? "v" : "h";
  if (mode === "v") setDepth(downDepth - dy / (geo.vh * 0.7));
});
stage.addEventListener("pointerup", (e) => {
  if (downX == null) return;
  const dx = e.clientX - downX;
  const dy = e.clientY - downY;
  downX = null;
  if (mode === "v") {
    swiped = true;
    setTimeout(() => (swiped = false), 50);
    glideDepth(dy < 0 ? (depth > 0.12 ? 1 : 0) : (depth < 0.88 ? 0 : 1));
  } else if (mode === "h" && depth > 0.98 && Math.abs(dx) > 40) {
    swiped = true;
    setTimeout(() => (swiped = false), 50);
    if (dx < 0) goTo(current + 1);
    else goTo(current - 1);
  }
});
stage.addEventListener("pointercancel", () => { downX = null; if (depth > 0 && depth < 1) glideDepth(depth > 0.5 ? 1 : 0); });

// 컴퓨터: 휠을 내리면 들어가고 올리면 나옵니다. 안에서는 가로 휠(트랙패드)이나 ←/→로 넘깁니다.
let wheelLock = 0;
window.addEventListener("wheel", (e) => {
  if (viewer.open) return;
  e.preventDefault();
  const now = Date.now();
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
    if (depth < 0.98 || now < wheelLock || Math.abs(e.deltaX) < 4) return;
    wheelLock = now + 500;
    goTo(current + (e.deltaX > 0 ? 1 : -1));
    return;
  }
  if (depth >= 1 && e.deltaY > 0) return; // 이미 들어와 있으면 더 내려가지 않습니다
  cancelAnimationFrame(depthAnim);
  setDepth(depth + Math.max(-120, Math.min(120, e.deltaY)) / 900);
  settle(e.deltaY);
}, { passive: false });
window.addEventListener("keydown", (e) => {
  if (viewer.open) return;
  if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); glideDepth(1); }
  if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "Escape") { e.preventDefault(); glideDepth(0); }
  if (depth < 0.98) return;
  if (e.key === "ArrowRight") { e.preventDefault(); goTo(current + 1); }
  if (e.key === "ArrowLeft") { e.preventDefault(); goTo(current - 1); }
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
