// ---------------------------------------------------------------------------
// 전시 둘러보기: 네 벽으로 둘러싸인 고전 미술관
// 처음에는 전시실 입구 앞(로비) 눈높이에 서서 문 옆 벽의 서문을 봅니다. 위로 스크롤하면
// (폰은 화면을 아래로 당기면) 문을 지나 걸어 들어가고, 아래로 스크롤하면 다시 걸어 나옵니다.
// 작품은 주제에 따라 네 벽에 나뉘어 걸려 있고, III 벽 가운데에 입구가 있습니다.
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
const DOOR_W = 130; // 입구 폭
const DOOR_H = 240; // 입구 높이
const THICK_CM = 25; // 벽 두께
const LOBBY_CM = 300; // 시작할 때 입구 벽에서 물러선 거리
const SEG_CM = 75; // 벽 한 칸 폭. 비스듬한 큰 면은 크롬에서 모서리 쪽이 잘려 그려져 잘게 나눕니다

const STATEMENT_TITLE = ["계절의 빛을", "그림에 담다."];
const STATEMENT = [
  ["꽃은 피고 지며 나무는 계절을 품습니다.", "오르빛 회원들이 바라본 일상의 풍경을", "작품으로 이어드립니다."],
  ["익어가는 과일의 빛,", "햇살에 흔들리는 나뭇잎,", "고요한 장미와 들꽃의 여백 속에서", "기억과 따뜻함을 만나보시기 바랍니다."]
];

const stage = document.getElementById("stage");
const world = document.getElementById("world");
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
// 입구는 III 벽 한가운데. 그 벽은 작품 사이에 입구 자리(문 폭 + 양옆 여유)를 둡니다.
const DOOR_WALL = 2;
const DOOR_BOX = DOOR_W + 60;
const wallUse = (list, s) => list.reduce((sum, w) => sum + boxWidth(w), 0) + (s === DOOR_WALL ? DOOR_BOX : 0);
const ROOM_CM = Math.max(
  MIN_ROOM_CM,
  ...wallWorks.map((list, s) => wallUse(list, s) + GAP_CM * (list.length - (s === DOOR_WALL ? 0 : 1)) + CORNER_CM * 2)
);
const SEGS = Math.ceil(ROOM_CM / SEG_CM);

// 벽 방향: 바닥을 위에서 본 x(오른쪽), z(보는 사람 쪽). 벽 s는 d 방향으로 뻗고 n 쪽(방 안)을 봅니다.
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const NORMS = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const ORIGINS = [[0, 0], [ROOM_CM, 0], [ROOM_CM, ROOM_CM], [0, ROOM_CM]]; // cm

// 멈춰 서는 자리: 작품마다 하나(벽 왼쪽 끝에서 cm). 남는 벽은 작품 사이와 양끝에 고르게 나눕니다.
const stops = [];
wallWorks.forEach((list, s) => {
  if (s === DOOR_WALL) {
    // 입구를 가운데 두고 작품을 양쪽으로 나눕니다.
    const half = Math.ceil(list.length / 2);
    const sides = [list.slice(0, half), list.slice(half)];
    const d0 = (ROOM_CM - DOOR_BOX) / 2;
    sides.forEach((side, h) => {
      const from = h === 0 ? 0 : d0 + DOOR_BOX;
      const used = side.reduce((sum, w) => sum + boxWidth(w), 0);
      const space = (d0 - used) / (side.length + 1);
      let x = from + space;
      side.forEach((work) => {
        const bw = boxWidth(work);
        stops.push({ s, k: 0, at: x + bw / 2, box: bw, work, count: list.length });
        x += bw + space;
      });
    });
    return;
  }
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
const things = []; // { el, g, a0, a1, off, y, h } g: 붙은 면, a0~a1: 면을 따라 차지하는 구간(cm), y/h: 벽 위에서 cm
// 붙는 면: O(시작점, cm), d(뻗는 방향), n(앞면이 보는 쪽), th(rotateY 각도)
const WALL_G = [0, 1, 2, 3].map((s) => ({ O: ORIGINS[s], d: DIRS[s], n: NORMS[s], th: -90 * s }));
const DOOR_A0 = (ROOM_CM - DOOR_W) / 2; // III 벽을 따라 입구가 시작하는 자리(cm)
const DOOR_A1 = DOOR_A0 + DOOR_W;
const EXT_SPAN = 450; // 로비 벽이 방 양옆으로 더 뻗는 길이
// 로비 쪽 바깥벽: III 벽 바깥(두께만큼), 로비를 봅니다
const EXT_G = { O: [-EXT_SPAN, ROOM_CM + THICK_CM], d: [1, 0], n: [0, 1], th: 0 };
const EXT_DOOR0 = EXT_SPAN + ROOM_CM - DOOR_A1; // 바깥벽을 따라 입구가 시작하는 자리
const EXT_DOOR1 = EXT_DOOR0 + DOOR_W;

function addPiece(cls, g, a0, a1, extra = {}) {
  const node = el("div", cls);
  node.setAttribute("aria-hidden", "true");
  world.append(node);
  const t = { el: node, g, a0, a1, off: 0, y: 0, h: WALL_CM, seg: true, ...extra };
  things.push(t);
  return t;
}
// a0~a1 구간을 SEG_CM 이하 칸으로 나눠 벽 칸을 붙입니다(입구 자리는 비우고 위쪽 상인방만).
function addWall(cls, g, a0, a1, gap) {
  const ranges = gap ? [[a0, gap[0]], [gap[1], a1]] : [[a0, a1]];
  ranges.forEach(([r0, r1]) => {
    const n = Math.max(1, Math.ceil((r1 - r0) / SEG_CM));
    for (let i = 0; i < n; i++) {
      const p0 = r0 + ((r1 - r0) * i) / n;
      const p1 = r0 + ((r1 - r0) * (i + 1)) / n;
      const edge = (p0 === a0 ? " corner-l" : "") + (p1 === a1 ? " corner-r" : "");
      addPiece(cls + edge, g, p0, p1, { overlap: p1 !== a1 && p1 !== (gap && gap[0]) });
    }
  });
  if (gap) addPiece(cls + " lintel", g, gap[0], gap[1], { h: WALL_CM - DOOR_H });
}

for (let s = 0; s < 4; s++) {
  addWall("seg", WALL_G[s], 0, ROOM_CM, s === DOOR_WALL ? [DOOR_A0, DOOR_A1] : null);
  const title = el("div", "wall-title", `<small>${WALLS[s].no}</small><b>${WALLS[s].theme}</b>`);
  title.setAttribute("aria-hidden", "true");
  world.append(title);
  // 주제 글씨: III 벽은 입구 위 상인방에
  things.push({ el: title, g: WALL_G[s], a0: ROOM_CM / 2 - 100, a1: ROOM_CM / 2 + 100, off: 1, y: s === DOOR_WALL ? 18 : 38, title: true });
}

// 로비: 바깥벽(입구 자리 비움), 입구 양옆 문설주(벽 두께)
addWall("seg ext", EXT_G, 0, ROOM_CM + EXT_SPAN * 2, [EXT_DOOR0, EXT_DOOR1]);
const doorX0 = (ROOM_CM - DOOR_W) / 2; // 입구 왼쪽 끝 x(cm, 로비에서 보아)
const doorX1 = doorX0 + DOOR_W;
addPiece("jamb", { O: [doorX0, ROOM_CM + THICK_CM], d: [0, -1], n: [1, 0], th: 90 }, 0, THICK_CM, { y: WALL_CM - DOOR_H, h: DOOR_H });
addPiece("jamb", { O: [doorX1, ROOM_CM], d: [0, 1], n: [-1, 0], th: -90 }, 0, THICK_CM, { y: WALL_CM - DOOR_H, h: DOOR_H });

// 로비 벽의 서문(입구 왼쪽)과 전시 안내(입구 오른쪽)
const statement = el("section", "ext-text statement", `
  <i class="pool"></i>
  <div class="ext-body">
    <small>Exhibition Statement</small>
    <h1>${STATEMENT_TITLE.join("<br>")}</h1>
    ${STATEMENT.map((p) => `<p>${p.join("<br>")}</p>`).join("")}
  </div>`);
world.append(statement);
things.push({ el: statement, g: EXT_G, a0: EXT_DOOR0 - 60 - 170, a1: EXT_DOOR0 - 60, off: 1, y: 0, h: WALL_CM, text: true });
const plate = el("section", "ext-text plate", `
  <div class="ext-body">
    <small>Orbit Exhibition 2026</small>
    <b>제3회 오르빛회원전<br>「색을 담다」</b>
    <span>2026. 12. 22.(화) – 12. 27.(일)<br>금강문화관 세종보 갤러리</span>
  </div>`);
world.append(plate);
things.push({ el: plate, g: EXT_G, a0: EXT_DOOR1 + 40, a1: EXT_DOOR1 + 40 + 140, off: 1, y: 0, h: WALL_CM, text: true });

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
    // 로비에서 누르면 그 작품 앞으로 걸어 들어가고,
    // 안에서는 가운데가 아닌 작품을 누르면 그 앞으로, 가운데 작품을 누르면 크게 봅니다.
    if (depth < 0.98) { goTo(i, 0); glideDepth(1, 3400); }
    else if (current !== i) goTo(i);
    else openViewer(work, node.querySelector("img"));
  });
  world.append(node);
  stop.el = node;
  things.push({ el: node, g: WALL_G[stop.s], a0: stop.at - stop.box / 2 - 20, a1: stop.at + stop.box / 2 + 20, off: 2, y: 0, h: WALL_CM, work: true, stop });
});

// ---------------------------------------------------------------------------
// 카메라: 눈높이 160cm, 작품에서 2.5m 물러나 정면으로 봅니다.
// 들어가기 전에는 로비에서 입구 옆 서문 앞에 섭니다. depth(0~1)가 그 사이 걸음을 잇습니다.
// ---------------------------------------------------------------------------
let geo = null;
let cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }; // 눈높이에서 보는 자리(작품 사이를 오갈 때 움직임)
let view = cam; // 실제로 그리는 카메라 = 로비 ↔ 작품 앞을 depth로 이은 걸음
const ceilingEl = document.querySelector(".ceiling");
const floorEl = document.querySelector(".floor");
let current = 0;
let depth = 0; // 0: 로비(입구 앞), 1: 전시실 안 작품 앞
let anim = 0;

function measure() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // 천장과 마루는 화면에 고정된 판입니다. 걸을 때 늘이는 변형은 빼고 원래 자리를 잽니다.
  const ceilB = ceilingEl.offsetTop + ceilingEl.offsetHeight;
  const floorT = floorEl.offsetTop;
  const wallH = floorT - ceilB;
  const k = wallH / WALL_CM; // 1cm = k px (보는 거리에서)
  const P = k * VIEW_CM;
  const eyeY = floorT - k * EYE_CM;
  const top = ceilB - eyeY;
  const floorY = top + wallH;
  geo = { vw, vh, k, P, wallH, eyeY, top, floorY, ceilB, floorT };
  stage.style.perspective = P + "px";
  stage.style.perspectiveOrigin = `50% ${eyeY}px`;
  world.style.top = eyeY + "px";
  const root = document.documentElement.style;
  root.setProperty("--k", k + "px");
  root.setProperty("--wall-h", wallH + "px");
  root.setProperty("--dado", floorT - k * DADO_CM + "px");
  // 방과 로비 자리 잡기
  things.forEach((t) => {
    const { O, d, n, th } = t.g;
    const x = (O[0] + d[0] * t.a0) * k + n[0] * t.off;
    const z = (O[1] + d[1] * t.a0) * k + n[1] * t.off;
    const w = (t.a1 - t.a0) * k + (t.overlap ? 3 : 0); // 칸 사이 틈만 조금 겹치고, 모서리에서는 옆 벽을 뚫지 않게
    const y = top + k * t.y;
    if (t.seg) {
      // 벽 칸은 무늬 없는 그라데이션뿐이라 반 크기로 그려 두 배로 키웁니다(폰 메모리 절약).
      t.el.style.width = w / 2 + "px";
      t.el.style.height = (k * t.h) / 2 + "px";
      t.el.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateY(${th}deg) scale(2)`;
    } else {
      t.el.style.width = w + "px";
      if (!t.title) t.el.style.height = k * t.h + "px";
      t.el.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateY(${th}deg)`;
    }
    if (t.stop) {
      // 작품 한가운데를 바닥에서 150cm에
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
    t.ends = [[x, z], [x + d[0] * w, z + d[1] * w]];
    t.n = n;
  });
}

// 로비에서 서는 자리: 서문, 입구, 안내판이 한눈에 들어오도록 가운데에 서고,
// 화면이 좁으면(폰) 그만큼 뒤로 물러섭니다(보는 거리 2.5m에서 1cm = k px).
function lobbyCam() {
  const { k, vw } = geo;
  const left = EXT_DOOR0 - 60 - 170 - 25;
  const right = EXT_DOOR1 + 40 + 140 + 25;
  const back = Math.max(LOBBY_CM, ((right - left) * k * VIEW_CM) / vw);
  return { x: (EXT_G.O[0] + (left + right) / 2) * k, y: 0, z: (ROOM_CM + THICK_CM + back) * k, yaw: 0, pitch: 0 };
}
// 입구 바로 앞(로비 쪽)
function doorCam() {
  const { k } = geo;
  return { x: (ROOM_CM / 2) * k, y: 0, z: (ROOM_CM + THICK_CM + 110) * k, yaw: 0, pitch: 0 };
}
// 입구를 막 지난 자리(방 안)
function inCam() {
  const { k } = geo;
  return { x: (ROOM_CM / 2) * k, y: 0, z: (ROOM_CM - 120) * k, yaw: 0, pitch: 0 };
}

function camFor(i) {
  const st = stops[i];
  const { k, P } = geo;
  const [ox, oz] = ORIGINS[st.s];
  const [dx, dz] = DIRS[st.s];
  const [nx, nz] = NORMS[st.s];
  return { x: (ox + dx * st.at) * k + nx * P, y: 0, z: (oz + dz * st.at) * k + nz * P, yaw: 90 * st.s, pitch: 0 };
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function render() {
  const { P } = geo;
  // 걸음: 로비 → 입구 앞 → 입구 안 → 작품 앞. 구간마다 부드럽게 잇습니다.
  const target = cam;
  const homeYaw = 360 * Math.round(target.yaw / 360); // 돌아 나올 때 가까운 쪽으로 돕니다
  const legs = [
    [0, 0.3, lobbyCam(), doorCam()],
    [0.3, 0.55, doorCam(), inCam()],
    [0.55, 1, inCam(), target]
  ];
  const [a, b, from, to] = legs.find(([a0, b0]) => depth <= b0) || legs[2];
  const t = smooth(a, b, depth);
  const lerp = (k) => from[k] + (to[k] - from[k]) * t;
  view = { x: lerp("x"), y: 0, z: lerp("z"), yaw: 0, pitch: 0 };
  if (depth > 0.55) view.yaw = homeYaw + (target.yaw - homeYaw) * t;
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
  // 천장과 마루 판은 작품 앞(정면 벽까지 2.5m)에 맞춰 그려 두었습니다. 정면 벽이 더 멀면
  // 원근만큼 천장은 아래로, 마루는 위로 늘여 먼 벽의 위아래 끝까지 덮습니다(가까운 벽은 그 위에 그려집니다).
  const { k, eyeY, ceilB, floorT, vh } = geo;
  let far;
  if (view.z > ROOM_CM * k) far = view.z / k; // 로비, 입구: 문 너머 맞은편 벽까지
  else {
    // 방 안: 화면 가운데(걷는 중에는 양옆 끝도) 시선이 닿는 벽 중 가장 먼 곳
    const reach = (a) => {
      const dx = Math.sin(a);
      const dz = -Math.cos(a);
      const hits = [];
      if (dx > 1e-6) hits.push((ROOM_CM * k - view.x) / dx);
      if (dx < -1e-6) hits.push(-view.x / dx);
      if (dz < -1e-6) hits.push(-view.z / dz);
      if (dz > 1e-6) hits.push((ROOM_CM * k - view.z) / dz);
      return Math.min(...hits) / k;
    };
    const side = depth < 0.98 ? [-0.6, 0.6] : [];
    far = Math.max(...[0, ...side].map((da) => reach(ry + da)));
  }
  const f = Math.min(1, VIEW_CM / Math.max(1, far));
  ceilingEl.style.transform = f < 1 ? `scaleY(${(ceilB + (1 - f) * (eyeY - ceilB)) / ceilB})` : "";
  floorEl.style.transform = f < 1 ? `scaleY(${(vh - floorT + (1 - f) * (floorT - eyeY)) / (vh - floorT)})` : "";
  // 안에 들어갈수록 벤치와 넘기기 버튼이 나타나고, 로비의 스크롤 안내는 사라집니다.
  document.documentElement.style.setProperty("--eye", smooth(0.75, 0.98, depth).toFixed(3));
  document.documentElement.style.setProperty("--out", (1 - smooth(0, 0.2, depth)).toFixed(3));
  statement.classList.toggle("is-lit", depth < 0.3);
  const inside = depth > 0.98;
  document.body.classList.toggle("is-inside", inside);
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
  hint.textContent = current === 0 ? "옆으로 넘기며 한 점씩, 아래로 스크롤하면 나가요" : "";
}

// ---------------------------------------------------------------------------
// 스크롤로 들어가고 나오기: 위로 스크롤하면(폰은 아래로 당기면) 걸어 들어가고, 반대로 하면 나옵니다.
// ---------------------------------------------------------------------------
let depthAnim = 0;
let settleTimer = 0;

function setDepth(d) {
  depth = Math.min(1, Math.max(0, d));
  render();
}
function glideDepth(to, ms = 2600) {
  cancelAnimationFrame(depthAnim);
  if (reduceMotion) return setDepth(to);
  const from = depth;
  const t0 = performance.now();
  const dur = ms * Math.abs(to - from) + 120;
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    setDepth(from + (to - from) * ease(t)); // 걷듯이 천천히 출발해 천천히 멈춥니다
    if (t < 1) depthAnim = requestAnimationFrame(step);
  };
  depthAnim = requestAnimationFrame(step);
}
// 스크롤이 멈추면 가까운 쪽(들어가거나 나오거나)으로 마저 갑니다.
function settle(dir) {
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => glideDepth(dir > 0 ? (depth > 0.12 ? 1 : 0) : (depth < 0.88 ? 0 : 1)), 160);
}

prevBtn.addEventListener("click", () => goTo(current - 1));
nextBtn.addEventListener("click", () => goTo(current + 1));
document.getElementById("to-plan").addEventListener("click", () => glideDepth(0, 3000));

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
  if (mode === "v") setDepth(downDepth + dy / (geo.vh * 1.3)); // 아래로 당기면 들어갑니다
});
stage.addEventListener("pointerup", (e) => {
  if (downX == null) return;
  const dx = e.clientX - downX;
  const dy = e.clientY - downY;
  downX = null;
  if (mode === "v") {
    swiped = true;
    setTimeout(() => (swiped = false), 50);
    glideDepth(dy > 0 ? (depth > 0.12 ? 1 : 0) : (depth < 0.88 ? 0 : 1));
  } else if (mode === "h" && depth > 0.98 && Math.abs(dx) > 40) {
    swiped = true;
    setTimeout(() => (swiped = false), 50);
    if (dx < 0) goTo(current + 1);
    else goTo(current - 1);
  }
});
stage.addEventListener("pointercancel", () => { downX = null; if (depth > 0 && depth < 1) glideDepth(depth > 0.5 ? 1 : 0); });

// 컴퓨터: 휠을 올리면 들어가고 내리면 나옵니다. 안에서는 가로 휠(트랙패드)이나 ←/→로 넘깁니다.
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
  if (depth >= 1 && e.deltaY < 0) return; // 이미 들어와 있으면 더 들어가지 않습니다
  if (depth <= 0 && e.deltaY > 0) return;
  cancelAnimationFrame(depthAnim);
  setDepth(depth - Math.max(-120, Math.min(120, e.deltaY)) / 1700);
  settle(-e.deltaY);
}, { passive: false });
window.addEventListener("keydown", (e) => {
  if (viewer.open) return;
  if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "Enter" || e.key === " ") { e.preventDefault(); glideDepth(1, 3200); }
  if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "Escape") { e.preventDefault(); glideDepth(0, 2800); }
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
