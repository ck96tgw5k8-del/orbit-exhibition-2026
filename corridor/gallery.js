// ---------------------------------------------------------------------------
// 전시 둘러보기: 네 벽으로 둘러싸인 고전 미술관
// 처음에는 전시실 입구 앞(로비) 눈높이에 서서 문 옆 벽의 서문을 봅니다. 위로 스크롤하면
// (폰은 화면을 아래로 당기면) 문을 지나 방 한가운데에 섭니다. 한가운데서는 옆으로 밀어 네 벽을
// 돌아보고, 한 번 더 당기면 바라보는 벽 가운데 작품 앞으로 갑니다. 작품 앞에서는 양쪽으로
// 끝없이 이어 보고, 밀면 한가운데로 돌아옵니다. 입구(III 벽)를 보며 당기면 밖으로 나갑니다.
// 벽과 작품은 CSS 3D로 방 안에 세워 두고, 카메라(보는 사람)만 옮깁니다.
// 작품 목록은 ../data.js 의 artists 입니다.
// ---------------------------------------------------------------------------

const ASSET_ROOT = "../";

// 작품의 결에 따라 나눈 네 벽. 순서대로 돌며 봅니다.
const WALLS = [
  { no: "I", theme: "분홍빛 속삭임", note: "연분홍 꽃잎과 장미, 마음을 건네는 선물", titles: ["수줍게 피어나다", "그대 그리고 나", "선물1", "선물2"] },
  { no: "II", theme: "햇살과 바람", note: "바람에 흔들리는 수국, 해를 닮은 해바라기, 햇살 머금은 감, 볕에 모인 빨래집게", titles: ["바람의 노래", "태양을 닮은 너", "햇살의 흔적", "집착"] },
  // 입구 벽: 왼쪽 작품들 | 입구 | 오른쪽 작품들. 연작은 입구 바로 옆에 붙여 겁니다.
  { no: "III", theme: "계절이 지나는 자리", note: "입구 옆 네 칸으로 걸린 봄·여름·가을·겨울, 촛불과 트리", titles: ["그대를 위해 2", "봄·여름·가을·겨울", "Merry Christmas"] },
  { no: "IV", theme: "달콤한 결실", note: "상자 가득한 과일, 바구니 속 사과, 가지 끝 붉은 사과, 알알이 익은 포도", titles: ["달콤한 계절", "햇살 바구니", "풍요를 꿈꾸며", "달콤하게 앙상블"] }
];
// 한 칸에 모아 거는 연작. 벽 목록에서는 title 하나로 부르고, 멈춰 서는 자리도 하나입니다.
// cols 줄로 나눠(2면 봄·여름 / 가을·겨울 네 칸) 실제 크기의 scale배로, 액자는 얇게(5cm) 겁니다.
// 한가운데는 바닥에서 hang cm(없으면 다른 작품과 같은 높이).
const SERIES = [
  {
    title: "봄·여름·가을·겨울",
    titles: ["봄 「화개 花開」", "여름 「청풍 靑風」", "가을 「단영 丹影」", "겨울 「설야 雪野」"],
    sub: "화개 · 청풍 · 단영 · 설야",
    cols: 2,
    scale: 1.4
  }
];
const SERIES_FRAME = 5 + 2.5; // 얇은 액자 + 안틀(cm, 한쪽)
const SERIES_GAP = 6; // 작품 사이(cm, 위아래·좌우)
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
const LOBBY_CM = 300; // 시작할 때 입구 벽에서 물러선 거리(최소)
const LOBBY_DEEP = 900; // 로비 깊이(입구 벽에서 맞은편 벽까지)
const SEG_CM = 75; // 벽 한 칸 폭. 비스듬한 큰 면은 크롬에서 모서리 쪽이 잘려 그려져 잘게 나눕니다

const STATEMENT_TITLE = ["계절의 빛을", "그림에 담다."];
const STATEMENT = [
  ["꽃은 피고 지며 나무는 계절을 품습니다.", "오르빛 다섯 회원이 저마다의 눈으로", "바라본 일상의 풍경을 한데 모았습니다."],
  ["개나리 흐드러진 봄 개울에서", "눈 덮인 겨울 마을까지,", "가지마다 익어가는 과일의 빛과", "햇살을 머금은 꽃송이,", "한 해 끝을 밝히는 성탄의 불빛."],
  ["물과 색이 스미고 번지며 남긴", "그 계절의 빛 속에서", "저마다의 기억과 따뜻함을", "만나보시기 바랍니다."]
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
SERIES.forEach((sr) => {
  const members = sr.titles.map((t) => byTitle.get(t)).filter(Boolean);
  if (!members.length) return;
  const m = /([\d.]+)\s*[×x]\s*([\d.]+)/.exec(members[0].size || "");
  const w = (m ? +m[1] : 53) * sr.scale;
  const h = (m ? +m[2] : 33.4) * sr.scale;
  const cols = sr.cols || 1;
  const rows = Math.ceil(members.length / cols);
  const gridW = cols * (w + SERIES_FRAME * 2) + (cols - 1) * SERIES_GAP;
  const stackH = rows * (h + SERIES_FRAME * 2) + (rows - 1) * SERIES_GAP;
  byTitle.set(sr.title, {
    artist: members[0].artist, title: sr.title, sub: sr.sub, series: members, hang: sr.hang,
    cols, memberW: w, // 한 점의 걸린 그림 폭(cm)
    size: members[0].size ? `각 ${members[0].size}` : "", medium: "", src: members[0].src,
    // 걸린 폭·높이(cm)를 HANG_SCALE로 나눠 두어 다른 작품과 같은 계산을 탑니다.
    real: { w: gridW / HANG_SCALE, h: stackH / HANG_SCALE }
  });
});

function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html != null) node.innerHTML = html;
  return node;
}

// 작품 실제 크기: "65.1 × 53.0cm" → 가로 65.1cm. 크기가 없으면 20호(72.7cm)로 둡니다.
function realSize(work) {
  if (work.real) return work.real;
  const m = /([\d.]+)\s*[×x]\s*([\d.]+)/.exec(work.size || "");
  return m ? { w: +m[1], h: +m[2] } : { w: 72.7, h: 53 };
}
// 벽에서 작품 하나가 차지하는 폭(cm): 걸린 그림 + 액자·안틀 양쪽 + 오른쪽 명제표
const boxWidth = (work) => realSize(work).w * HANG_SCALE + 24 + 30;

// 네 벽에 이름이 없는 새 작품은 작품이 가장 적은 벽 끝에 붙입니다.
const wallWorks = WALLS.map((wall) => wall.titles.map((t) => byTitle.get(t)).filter(Boolean));
const placed = new Set(wallWorks.flat().flatMap((w) => w.series || [w]));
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
      // 양쪽 작품 사이, 입구 앞에도 멈춰 서는 칸을 둡니다(여기서 당기면 밖으로 나갑니다).
      if (h === 1) stops.push({ s, door: true, at: ROOM_CM / 2, box: DOOR_BOX });
      let from = h === 0 ? 0 : d0 + DOOR_BOX;
      let span = d0;
      // 연작은 입구 바로 옆(입구 자리에서 10cm)에 겁니다. 나머지는 남은 벽에 고르게.
      const series = side.find((w) => w.series);
      if (series) {
        const bw = boxWidth(series);
        const at = h === 0 ? d0 - 10 - bw / 2 : d0 + DOOR_BOX + 10 + bw / 2;
        const rest = side.filter((w) => w !== series);
        const restStops = [];
        span = d0 - bw - 10;
        if (h === 1) from = d0 + DOOR_BOX + 10 + bw;
        const used = rest.reduce((sum, w) => sum + boxWidth(w), 0);
        const space = (span - used) / (rest.length + 1);
        let x = from + space;
        rest.forEach((work) => { const b = boxWidth(work); restStops.push({ s, k: 0, at: x + b / 2, box: b, work, count: list.length }); x += b + space; });
        const me = { s, k: 0, at, box: bw, work: series, count: list.length };
        // 방을 도는 순서대로(벽 왼쪽 → 오른쪽)
        stops.push(...(h === 0 ? [...restStops, me] : [me, ...restStops]));
        return;
      }
      const used = side.reduce((sum, w) => sum + boxWidth(w), 0);
      const space = (span - used) / (side.length + 1);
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
// 로비를 둘러싼 맞은편 벽과 양옆 벽(나갈 때 돌아서면 보입니다)
const LOBBY_G = [
  { O: [ROOM_CM + EXT_SPAN, ROOM_CM + THICK_CM + LOBBY_DEEP], d: [-1, 0], n: [0, -1], th: -180, L: ROOM_CM + EXT_SPAN * 2 },
  { O: [-EXT_SPAN, ROOM_CM + THICK_CM + LOBBY_DEEP], d: [0, -1], n: [1, 0], th: -270, L: LOBBY_DEEP },
  { O: [ROOM_CM + EXT_SPAN, ROOM_CM + THICK_CM], d: [0, 1], n: [-1, 0], th: -90, L: LOBBY_DEEP }
];
LOBBY_G.forEach((g) => addWall("seg ext", g, 0, g.L));
const doorX0 = (ROOM_CM - DOOR_W) / 2; // 입구 왼쪽 끝 x(cm, 로비에서 보아)
const doorX1 = doorX0 + DOOR_W;
addPiece("jamb", { O: [doorX0, ROOM_CM + THICK_CM], d: [0, -1], n: [1, 0], th: 90 }, 0, THICK_CM, { y: WALL_CM - DOOR_H, h: DOOR_H });
addPiece("jamb", { O: [doorX1, ROOM_CM], d: [0, 1], n: [-1, 0], th: -90 }, 0, THICK_CM, { y: WALL_CM - DOOR_H, h: DOOR_H });

// 로비 벽, 입구 왼쪽에 전시 안내판과 서문을 담은 세로로 긴 안내 패널 하나(누르면 같은 모양으로 크게 펼쳐집니다).
const BOARD_W = 105; // 패널 폭(cm)
const TEXT_A1 = EXT_DOOR0 - 30; // 패널 오른쪽 끝(입구에서 30cm)
const TEXT_A0 = TEXT_A1 - BOARD_W;
const NOTICE_HTML = `
  <div class="notice-plate">
    <small>Orbit Exhibition 2026</small>
    <b>제3회 오르빛회원전<br>「색을 담다」</b>
    <span>2026. 12. 22.(화) – 12. 27.(일)<br>금강문화관 세종보 갤러리</span>
  </div>
  <div class="notice-text">
    <small>Exhibition Statement</small>
    <h2>${STATEMENT_TITLE.join("<br>")}</h2>
    ${STATEMENT.map((p) => `<p>${p.join("<br>")}</p>`).join("")}
  </div>`;
const statement = el("section", "ext-text board", `<i class="pool"></i><div class="ext-body">${NOTICE_HTML}</div>`);
world.append(statement);
things.push({ el: statement, g: EXT_G, a0: TEXT_A0, a1: TEXT_A1, off: 1, y: 0, h: WALL_CM, text: true });

const WORK_COUNT = stops.filter((st) => !st.door).length;
stops.filter((st) => !st.door).forEach((st, n) => (st.no = n + 1));
stops.forEach((stop, i) => {
  if (stop.door) return;
  const { work } = stop;
  const node = el("section", "work");
  const size = [work.size, work.medium].filter(Boolean).join(" · ");
  stop.real = realSize(work);
  const members = work.series || [work];
  node.innerHTML = `
    <i class="pool"></i>
    <div class="piece${work.series ? " series" : ""}"${work.cols > 1 ? ` style="grid-template-columns: repeat(${work.cols}, auto)"` : ""}>
      ${members.map((m) => `<button class="art" type="button" aria-label="${m.artist}, ${m.title} 크게 보기">
        <span class="frame"><img src="${ASSET_ROOT}${m.src}" alt="${m.artist}의 ${m.title}" decoding="async"></span>
      </button>`).join("")}
      <div class="caption">
        <b>${work.artist}</b>
        <span>${work.title}</span>
        ${work.sub ? `<small>${work.sub}</small>` : ""}
        ${size ? `<small>${size}</small>` : ""}
        ${work.lead ? `<em>대표작품</em>` : ""}
      </div>
    </div>`;
  // 크기는 "긴 변 × 짧은 변"으로 적힌 작품도 있어(예: 세로 그림 53.0 × 40.9cm),
  // 사진이 세로인데 가로가 더 길게 적혔으면 가로·세로를 바꿔 겁니다.
  const img = node.querySelector("img");
  if (!work.series) img.addEventListener("load", () => {
    const r = stop.real;
    if (img.naturalHeight > img.naturalWidth !== r.h > r.w) { stop.real = { w: r.h, h: r.w }; measure(); }
  }, { once: true });
  node.querySelectorAll(".art").forEach((art, j) => art.addEventListener("click", () => {
    if (swiped) return;
    // 로비나 한가운데서 누르면 그 작품 앞으로 걸어가고,
    // 작품 앞에서는 옆 작품을 누르면 그 앞으로, 보고 있는 작품을 누르면 크게 봅니다(연작은 누른 한 점).
    if (depth >= 1.999) {
      if (current !== i) goTo(i);
      else openViewer(members[j], art.querySelector("img"));
    } else if (depth < 0.02 || (depth > 0.98 && depth < 1.02)) {
      if (depth < 0.02) { faceYaw = faceYawGoal = near(90 * stops[i].s, 0); doorYaw = 0; }
      aimAt(i);
      move = { from: depth, to: 2 };
      glideDepth(2, 2000);
    }
  }));
  world.append(node);
  stop.el = node;
  things.push({ el: node, g: WALL_G[stop.s], a0: stop.at - stop.box / 2 - 20, a1: stop.at + stop.box / 2 + 20, off: 2, y: 0, h: WALL_CM, work: true, stop });
});

// ---------------------------------------------------------------------------
// 카메라: 눈높이 160cm, 작품에서 2.5m 물러나 정면으로 봅니다.
// 들어가기 전에는 로비에서 입구 옆 서문 앞에 섭니다. depth(0~1)가 그 사이 걸음을 잇습니다.
// ---------------------------------------------------------------------------
let geo = null;
let cam = { x: 0, z: 0, yaw: 0 }; // 작품 앞 자리(작품 사이를 오갈 때 움직임)
let view = cam; // 실제로 그리는 카메라 = 로비 ↔ 한가운데 ↔ 작품 앞을 depth로 이은 걸음
const ceilingEl = document.querySelector(".ceiling");
const floorEl = document.querySelector(".floor");
let current = 0;
let depth = 0; // 0: 로비(입구 앞), 1: 방 한가운데, 2: 작품 앞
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
      // 작품 한가운데를 바닥에서 150cm에(연작은 정한 높이에)
      const rw = t.stop.real.w * HANG_SCALE;
      const cy = wallH - k * (t.stop.work.hang || HANG_CM);
      const piece = t.el.querySelector(".piece");
      piece.style.top = cy + "px";
      const iw = t.stop.work.memberW || rw; // 연작은 한 점 폭으로
      t.el.querySelectorAll("img").forEach((img) => (img.style.width = iw * k + "px"));
      const pool = t.el.querySelector(".pool");
      pool.style.top = cy + "px";
      pool.style.width = k * (rw + 90) + "px"; // 빛 웅덩이는 그림보다 사방 45cm쯤 넓게
      pool.style.height = k * (t.stop.real.h * HANG_SCALE + 80) + "px";
    }
    t.ends = [[x, z], [x + d[0] * w, z + d[1] * w]];
    t.n = n;
  });
}

// 로비에서 서는 자리: 안내 패널과 입구가 한눈에 들어오도록 가운데에 서고,
// 화면이 좁으면(폰) 그만큼 뒤로 물러섭니다(보는 거리 2.5m에서 1cm = k px).
function lobbyCam() {
  const { k, vw } = geo;
  const left = TEXT_A0 - 15;
  const right = EXT_DOOR1 + 15;
  const back = Math.min(LOBBY_DEEP - 60, Math.max(LOBBY_CM, ((right - left) * k * VIEW_CM) / vw));
  return { x: (EXT_G.O[0] + (left + right) / 2) * k, z: (ROOM_CM + THICK_CM + back) * k };
}
// 입구 바로 바깥(로비 쪽), 입구를 막 지난 자리(방 안), 방 한가운데
const doorCam = () => ({ x: (ROOM_CM / 2) * geo.k, z: (ROOM_CM + THICK_CM + 110) * geo.k });
const inCam = () => ({ x: (ROOM_CM / 2) * geo.k, z: (ROOM_CM - 120) * geo.k });
// 넓게 보는 자리: 전시실 바닥을 2×2로 나눈 네 칸의 한가운데(0: 안쪽 왼편, 1: 안쪽 오른편, 2: 입구 쪽 왼편, 3: 입구 쪽 오른편).
// 왼쪽·오른쪽은 I 벽을 바라보고 섰을 때입니다. 들어오면 방 한가운데(-1)에 서고, 칸을 고르면 그리로 걸어가 네 벽을 돌아봅니다.
const SPOT_FR = [0.27, 0.73];
const SPOT_NAMES = ["안쪽 왼편", "안쪽 오른편", "입구 쪽 왼편", "입구 쪽 오른편"];
const spotAt = (c) => (c < 0 ? { x: ROOM_CM / 2, z: ROOM_CM / 2 } : { x: ROOM_CM * SPOT_FR[c % 2], z: ROOM_CM * SPOT_FR[Math.floor(c / 2)] });
let spotCell = -1;
let spot = spotAt(-1); // 지금 선 자리(cm). 자리를 옮기는 동안 그 사이를 지납니다
const centerCam = () => ({ x: spot.x * geo.k, z: spot.z * geo.k });

// 작품 앞 자리: 그림에서 2.5m 물러서서 정면으로
function camFor(i) {
  const st = stops[i];
  const { k, P } = geo;
  const [ox, oz] = ORIGINS[st.s];
  const [dx, dz] = DIRS[st.s];
  const [nx, nz] = NORMS[st.s];
  return { x: (ox + dx * st.at) * k + nx * P, z: (oz + dz * st.at) * k + nz * P, yaw: 90 * st.s };
}
const near = (yaw, ref, step = 360) => yaw + step * Math.round((ref - yaw) / step); // ref에 가장 가까운 같은 방향
const wallOf = (yaw) => (((Math.round(yaw / 90) % 4) + 4) % 4);

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// 걸음 구간: 스크롤/손가락을 움직이자마자 따라오도록 출발이 굼뜨지 않게(직선 70% + 부드러운 곡선 30%)
const walk = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return 0.7 * t + 0.3 * t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

// 시선이 닿는 가장 먼 벽까지의 거리(cm). 천장·마루 판을 그만큼 늘이는 데 씁니다.
// 벽은 바닥에서 본 선분이고, 입구 자리(gap)는 지나갑니다.
const RAY_WALLS = [
  ...[0, 1, 2, 3].map((s) => ({ O: ORIGINS[s], d: DIRS[s], L: ROOM_CM, gap: s === DOOR_WALL ? [DOOR_A0, DOOR_A1] : null })),
  { O: EXT_G.O, d: EXT_G.d, L: ROOM_CM + EXT_SPAN * 2, gap: [EXT_DOOR0, EXT_DOOR1] },
  ...LOBBY_G.map((g) => ({ O: g.O, d: g.d, L: g.L, gap: null }))
];
function reach(px, pz, a) {
  const rx = Math.sin(a);
  const rz = -Math.cos(a);
  let best = Infinity;
  for (const w of RAY_WALLS) {
    const alongX = w.d[0] !== 0;
    const r = alongX ? rz : rx;
    if (Math.abs(r) < 1e-6) continue;
    const t = alongX ? (w.O[1] - pz) / rz : (w.O[0] - px) / rx;
    if (t <= 0.5 || t >= best) continue;
    const u = alongX ? (px + t * rx - w.O[0]) * w.d[0] : (pz + t * rz - w.O[1]) * w.d[1];
    if (u < 0 || u > w.L) continue;
    if (w.gap && u > w.gap[0] && u < w.gap[1]) continue;
    best = t;
  }
  return Number.isFinite(best) ? best : VIEW_CM;
}

// ---------------------------------------------------------------------------
// 걸음: depth 0 로비 → 1 방 한가운데 → 2 작품 앞.
// 한가운데서는 faceYaw(바라보는 벽)만 돌리고, 작품 앞에서는 cam이 작품 사이를 옮겨 다닙니다.
// ---------------------------------------------------------------------------
let faceYaw = 0; // 한가운데서 바라보는 방향(0: I 벽, 90: II, 180: III 입구 쪽, 270: IV). 돌수록 누적됩니다
let doorYaw = 0; // 입구를 지날 때 바라보는 방향: 들어올 때 0, 입구 쪽을 보고 나갈 때 180
let lastF = -1;
let viaDoor = false; // 입구 앞 칸에서 바로 나가는 중: 한가운데 대신 그 칸을 지납니다

function render() {
  const { P, k, eyeY, ceilB, floorT, vh, vw } = geo;
  const base = doorYaw + 360 * Math.round((faceYaw - doorYaw) / 360); // 입구를 지날 때의 방향(지금 바라보는 쪽과 가깝게)
  const lerp = (a, b, t) => a + (b - a) * t;
  let x, z, yaw;
  if (depth <= 1) {
    const legs = [
      [0, 0.35, lobbyCam(), doorCam(), near(0, base), base],
      [0.35, 0.6, doorCam(), inCam(), base, base],
      [0.6, 1, inCam(), viaDoor ? camFor(current) : centerCam(), base, faceYaw]
    ];
    const [a, b, from, to, y0, y1] = legs.find(([, b0]) => depth <= b0);
    const t = walk(a, b, depth);
    x = lerp(from.x, to.x, t);
    z = lerp(from.z, to.z, t);
    yaw = lerp(y0, y1, t);
  } else {
    const c = centerCam();
    const t = walk(1, 2, depth);
    const ty = near(cam.yaw, faceYaw);
    x = lerp(c.x, cam.x, t);
    z = lerp(c.z, cam.z, t);
    yaw = lerp(faceYaw, ty, t);
  }
  view = { x, z, yaw };
  world.style.transform = `translateZ(${P}px) rotateY(${yaw}deg) translate3d(${-x}px, 0px, ${-z}px)`;
  // 보는 사람 뒤로 넘어가는 면, 등을 보이는 벽은 숨깁니다.
  const ry = (yaw * Math.PI) / 180;
  const fx = Math.sin(ry);
  const fz = -Math.cos(ry);
  things.forEach((t) => {
    const d0 = (t.ends[0][0] - x) * fx + (t.ends[0][1] - z) * fz;
    const d1 = (t.ends[1][0] - x) * fx + (t.ends[1][1] - z) * fz;
    const facing = (x - t.ends[0][0]) * t.n[0] + (z - t.ends[0][1]) * t.n[1] > 0;
    const show = facing && Math.min(d0, d1) > 4;
    if (t.shown !== show) {
      t.el.style.display = show ? "" : "none";
      t.shown = show;
    }
  });
  // 천장과 마루 판은 작품 앞(정면 벽까지 2.5m)에 맞춰 그려 두었습니다. 시선이 닿는 벽이 더 멀면
  // 원근만큼 천장은 아래로, 마루는 위로 늘여 먼 벽의 위아래 끝까지 덮습니다(가까운 벽은 그 위에 그려집니다).
  const atWork = depth > 1.98 && !moving;
  const half = Math.atan(vw / 2 / P);
  const rays = atWork ? [0] : [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((s) => s * half);
  const far = Math.max(...rays.map((da) => reach(x / k, z / k, ry + da) * Math.cos(da)));
  const f = Math.min(1, VIEW_CM / Math.max(1, far));
  if (Math.abs(f - lastF) > 1e-4) {
    lastF = f;
    ceilingEl.style.transform = f < 1 ? `scaleY(${(ceilB + (1 - f) * (eyeY - ceilB)) / ceilB})` : "";
    floorEl.style.transform = f < 1 ? `scaleY(${(vh - floorT + (1 - f) * (floorT - eyeY)) / (vh - floorT)})` : "";
  }
  // 안에 들어서면 넘기기 버튼이, 작품 앞에 서면 스포트라이트와 벤치가 나타나고, 로비의 스크롤 안내는 사라집니다.
  const root = document.documentElement.style;
  root.setProperty("--nav", smooth(0.8, 1, depth).toFixed(3));
  root.setProperty("--eye", smooth(1.6, 1.98, depth).toFixed(3));
  root.setProperty("--out", (1 - smooth(0, 0.2, depth)).toFixed(3));
  statement.classList.toggle("is-lit", depth < 0.3);
  document.body.classList.toggle("is-inside", depth > 0.98);
  document.body.classList.toggle("at-work", depth > 1.6);
  document.body.classList.toggle("at-center", depth > 0.98 && depth < 1.02);
  document.body.classList.toggle("at-door", !!stops[current].door && depth > 1.6);
}

// 작품 사이 옮겨 가기
let moving = false;
function moveCam(to, ms) {
  cancelAnimationFrame(anim);
  if (reduceMotion || ms === 0) {
    cam = to;
    moving = false;
    render();
    return;
  }
  const from = { ...cam };
  const t0 = performance.now();
  moving = true;
  const step = (now) => {
    const t = Math.min(1, (now - t0) / ms);
    const e = ease(t);
    cam = { x: from.x + (to.x - from.x) * e, z: from.z + (to.z - from.z) * e, yaw: from.yaw + (to.yaw - from.yaw) * e };
    if (t >= 1) moving = false;
    render();
    if (t < 1) anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
}
// 한가운데서 돌아보기
function turnTo(yaw, ms = 1100) {
  cancelAnimationFrame(anim);
  const from = faceYaw;
  if (reduceMotion) { faceYaw = yaw; render(); light(); return; }
  const t0 = performance.now();
  moving = true;
  const step = (now) => {
    const t = Math.min(1, (now - t0) / ms);
    faceYaw = from + (yaw - from) * ease(t);
    if (t >= 1) moving = false;
    render();
    if (t < 1) anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
  faceYawGoal = yaw;
  light();
}
let faceYawGoal = 0;

// 작품은 순서 없이 양쪽으로 이어집니다(마지막 다음은 처음, 모서리에서는 90도 돌아 옆 벽으로).
function goTo(i, ms) {
  const n = stops.length;
  i = ((i % n) + n) % n;
  const turning = stops[i].s !== stops[current].s;
  if (i !== current) walked = true;
  current = i;
  const to = camFor(i);
  to.yaw = near(to.yaw, cam.yaw);
  moveCam(to, ms ?? (turning ? 1300 : 700));
  faceYaw = faceYawGoal = to.yaw;
  light();
}
// 바라보는 벽에서 지금 선 자리 바로 앞에 가장 가까운 작품
function middleStop(s) {
  const along = [spot.x, spot.z, ROOM_CM - spot.x, ROOM_CM - spot.z][s]; // 벽 s의 왼쪽 끝에서 잰 내 자리
  let best = -1;
  stops.forEach((st, i) => {
    if (st.s === s && !st.door && (best < 0 || Math.abs(st.at - along) < Math.abs(stops[best].at - along))) best = i;
  });
  return best;
}
// 작품 앞으로 갈 자리를 정해 둡니다(한가운데서 그쪽으로 걸어갑니다).
function aimAt(i) {
  current = i;
  cam = camFor(i);
  cam.yaw = near(cam.yaw, faceYaw);
  light();
}

let walked = false; // 작품 사이를 한 번 옮겨 보면 안내 글을 감춥니다
const coarse = window.matchMedia("(pointer: coarse)").matches;
const PULL = coarse ? "아래로 당기면" : "위로 스크롤하면";
const PUSH = coarse ? "위로 밀면" : "아래로 스크롤하면";
function light() {
  const st = stops[current];
  stops.forEach((x, k) => x.el && x.el.classList.toggle("is-lit", k === current));
  const inCenter = depth < 1.5;
  const face = wallOf(faceYawGoal);
  spotBtns.forEach((b, c) => b.classList.toggle("is-here", c === spotCell));
  spotArrow.style.transform = `rotate(${faceYawGoal}deg)`;
  // 화살표 자리: 평면도 안에서 선 칸 가운데(한가운데면 평면도 가운데)
  spotArrow.style.left = (spotCell < 0 ? 50 : [27, 73][spotCell % 2]) + "%";
  spotArrow.style.top = `calc(${spotCell < 0 ? 50 : [27, 73][Math.floor(spotCell / 2)]}% - 1.5px)`;
  if (inCenter) {
    countEl.textContent = `${WALLS[face].no} ${WALLS[face].theme} · ${face === DOOR_WALL ? "입구 쪽 · " : ""}${spotCell < 0 ? "전시실 가운데" : SPOT_NAMES[spotCell]}`;
    hint.textContent = face === DOOR_WALL ? `입구 쪽이에요. ${PULL} 밖으로 나가요` : `옆으로 밀어 둘러보고, ${PULL} 이 벽 작품 앞으로 가요`;
  } else if (st.door) {
    countEl.textContent = `${WALLS[st.s].no} ${WALLS[st.s].theme} · 입구`;
    hint.textContent = `입구 앞이에요. ${PULL} 밖으로 나가요`;
  } else {
    countEl.textContent = `${WALLS[st.s].no} ${WALLS[st.s].theme} · ${st.no}/${WORK_COUNT} · ${st.work.artist} · ${st.work.title}`;
    hint.textContent = walked ? "" : `옆으로 밀면 양쪽으로 이어 보고, ${PUSH} 가운데로 돌아가요`;
  }
  prevBtn.disabled = nextBtn.disabled = false;
}

// ---------------------------------------------------------------------------
// 당기기(위로 스크롤, 폰은 아래로 당기기)와 밀기: 지금 선 자리에 따라 갈 곳이 정해집니다.
//  로비: 당기면 한가운데로 / 한가운데: 당기면 그 벽 작품 앞으로, 입구 쪽이면 밖으로, 밀면 밖으로
//  작품 앞: 밀면 한가운데로
// ---------------------------------------------------------------------------
let depthAnim = 0;
let settleTimer = 0;
let move = null; // { from, to, sign }: 이번 손짓이 depth를 어디서 어디로, 어느 쪽으로 옮기는지

function setDepth(d) {
  depth = Math.min(2, Math.max(0, d));
  render();
}
function glideDepth(to, ms = 2600, curve = ease) {
  cancelAnimationFrame(depthAnim);
  const done = () => arrive();
  if (reduceMotion) { setDepth(to); return done(); }
  const from = depth;
  const t0 = performance.now();
  const dur = ms * Math.abs(to - from) + 120;
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    setDepth(from + (to - from) * curve(t)); // 버튼·키는 천천히 출발해 멈추고, 손짓을 이어 갈 때는 바로 이어서 천천히 멈춥니다
    if (t < 1) depthAnim = requestAnimationFrame(step);
    else done();
  };
  depthAnim = requestAnimationFrame(step);
}
// 멈춰 선 자리에 맞춰 정리합니다.
function arrive() {
  move = null;
  if (depth <= 0.001) { faceYaw = faceYawGoal = 0; doorYaw = 0; viaDoor = false; spotCell = -1; spot = spotAt(-1); } // 로비로 나오면 다시 입구를 보고, 다음엔 한가운데로 들어갑니다
  if (viaDoor && depth >= 0.999) { viaDoor = false; depth = 2; } // 나가다 되돌아오면 다시 입구 앞 칸에
  if (depth >= 1.999) { faceYaw = faceYawGoal = cam.yaw; }
  render();
  light();
}
// 손짓 시작: pull이면 당기기, 아니면 밀기. 갈 곳이 없으면 null
function startMove(pull) {
  cancelAnimationFrame(depthAnim);
  if (depth < 0.999) return { from: 0, to: 1, lo: 0, hi: 1, sign: 1 };
  if (depth > 1.001 && depth < 1.999) return { from: 1, to: 2, lo: 1, hi: 2, sign: 1 };
  if (depth >= 1.999) {
    if (pull && stops[current].door) {
      // 입구 앞 칸에서 당기면 한가운데를 거치지 않고 바로 문으로 걸어 나갑니다.
      viaDoor = true;
      faceYaw = faceYawGoal = cam.yaw;
      doorYaw = 180;
      depth = 1;
      return { from: 1, to: 0, lo: 0, hi: 1, sign: -1 };
    }
    return pull ? null : { from: 2, to: 1, lo: 1, hi: 2, sign: 1 };
  }
  // 한가운데
  const face = wallOf(faceYawGoal);
  if (pull && face !== DOOR_WALL) {
    aimAt(middleStop(face));
    return { from: 1, to: 2, lo: 1, hi: 2, sign: 1 };
  }
  // 나가기: 입구 쪽을 보고 있으면 그대로 걸어 나가고, 아니면 들어온 방향으로 돌아 나갑니다.
  doorYaw = face === DOOR_WALL ? 180 : 0;
  return { from: 1, to: 0, lo: 0, hi: 1, sign: pull ? -1 : 1 };
}
// 손을 떼거나 스크롤이 멈추면: 조금이라도 가던 쪽으로 움직였으면 끝까지, 아니면 제자리로
function finish() {
  if (!move) return;
  const went = Math.abs(depth - move.from);
  glideDepth(went > 0.05 ? move.to : move.from, 2400, easeOut); // 이미 움직이던 걸음을 끊김 없이 이어 갑니다
}
function nudge(amount) {
  // amount > 0: 당기는 쪽
  if (!move) return;
  setDepth(Math.min(move.hi, Math.max(move.lo, depth + move.sign * amount)));
}
function goAll(pull, ms) {
  move = startMove(pull);
  if (move) glideDepth(move.to, ms);
}
function side(dir) {
  // dir > 0: 오른쪽으로
  if (depth >= 1.999) goTo(current + dir);
  else if (depth > 0.98 && depth < 1.02) turnTo(faceYawGoal + 90 * dir);
}

// 네 칸 평면도: 누르면 그 자리로 걸어갑니다. 작품 앞이나 로비에서 누르면 그 자리로 바로 나옵니다.
const spotMap = document.getElementById("spots");
const spotArrow = el("i", "spot-arrow");
const spotBtns = SPOT_NAMES.map((name, c) => {
  const b = el("button", "spot-cell");
  b.type = "button";
  b.setAttribute("aria-label", `${name}에 서기`);
  b.addEventListener("click", () => goSpot(c));
  spotMap.append(b);
  return b;
});
let spotAnim = 0;
function goSpot(c) {
  if (c === spotCell && depth > 0.98 && depth < 1.02) c = -1; // 선 칸을 다시 누르면 한가운데로
  const to = spotAt(c);
  spotCell = c;
  cancelAnimationFrame(spotAnim);
  if (depth < 0.98 || depth > 1.02) {
    // 작품 앞·로비에서는 자리만 바꿔 두고 그 자리로 걸어 나옵니다.
    spot = to;
    if (depth > 1.02) { move = { from: depth, to: 1 }; glideDepth(1, 2600); }
    else { doorYaw = 0; move = { from: depth, to: 1 }; glideDepth(1, 3200); }
    light();
    return;
  }
  const from = { ...spot };
  const dist = Math.hypot(to.x - from.x, to.z - from.z);
  light();
  if (reduceMotion || dist < 1) { spot = to; render(); return; }
  const t0 = performance.now();
  const dur = 900 + dist * 2.2; // 1m에 0.22초쯤
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    const e = ease(t);
    spot = { x: from.x + (to.x - from.x) * e, z: from.z + (to.z - from.z) * e };
    render();
    if (t < 1) spotAnim = requestAnimationFrame(step);
  };
  spotAnim = requestAnimationFrame(step);
}
spotBtns[0].parentNode.append(spotArrow);

prevBtn.addEventListener("click", () => side(-1));
nextBtn.addEventListener("click", () => side(1));
document.getElementById("to-plan").addEventListener("click", () => {
  if (depth > 1.5) { move = { from: 2, to: 1 }; glideDepth(1, 2600); }
  else { doorYaw = wallOf(faceYawGoal) === DOOR_WALL ? 180 : 0; move = { from: 1, to: 0 }; glideDepth(0, 3000); }
});

// 손가락: 위아래로 밀면 걸어 들어가고 나오기, 옆으로 밀면 돌아보기(한가운데) 또는 옆 작품으로(작품 앞)
let downX = null;
let downY = 0;
let downDepth = 0;
let mode = "";
let swiped = false;
stage.addEventListener("pointerdown", (e) => {
  downX = e.clientX; downY = e.clientY; downDepth = depth; mode = ""; swiped = false;
});
stage.addEventListener("pointermove", (e) => {
  if (downX == null) return;
  const dx = e.clientX - downX;
  const dy = e.clientY - downY;
  if (!mode && Math.hypot(dx, dy) > 10) {
    mode = Math.abs(dy) > Math.abs(dx) ? "v" : "h";
    if (mode === "v") { move = startMove(dy > 0); downDepth = depth; }
  }
  if (mode === "v" && move) setDepth(Math.min(move.hi, Math.max(move.lo, downDepth + (move.sign * dy) / (geo.vh * 0.9))));
});
stage.addEventListener("pointerup", (e) => {
  if (downX == null) return;
  const dx = e.clientX - downX;
  downX = null;
  if (mode === "v") {
    swiped = true;
    setTimeout(() => (swiped = false), 50);
    finish();
  } else if (mode === "h" && Math.abs(dx) > 40) {
    swiped = true;
    setTimeout(() => (swiped = false), 50);
    side(dx < 0 ? 1 : -1);
  } else if (!mode && onDoor(e.clientX, e.clientY)) {
    goAll(true, 3200); // 로비에서 문 쪽을 누르면 걸어 들어갑니다
  }
});
// 로비에서 입구(문틀 안쪽) 자리인지: 바깥벽 상인방의 화면 위치로 문 폭과 위끝을, 눈높이 비례로 바닥 끝을 잡습니다.
const extLintel = things.find((t) => t.el.classList.contains("ext") && t.el.classList.contains("lintel")).el;
function onDoor(x, y) {
  if (depth > 0.02 || notice.open || viewer.open) return false;
  const r = extLintel.getBoundingClientRect();
  if (!r.width) return false;
  const eye = geo.eyeY;
  const bottom = eye + ((eye - r.bottom) * EYE_CM) / (DOOR_H - EYE_CM);
  return x >= r.left && x <= r.right && y >= r.bottom && y <= bottom;
}
stage.addEventListener("mousemove", (e) => {
  if (downX != null) return;
  stage.style.cursor = onDoor(e.clientX, e.clientY) ? "pointer" : "";
});
stage.addEventListener("pointercancel", () => { downX = null; finish(); });

// 컴퓨터: 휠을 올리면 당기기, 내리면 밀기. 가로 휠(트랙패드)이나 ←/→로 옆으로
let wheelLock = 0;
let wheelAt = 0;
window.addEventListener("wheel", (e) => {
  if (viewer.open || notice.open) return;
  e.preventDefault();
  const now = Date.now();
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
    if (now < wheelLock || Math.abs(e.deltaX) < 4) return;
    wheelLock = now + 600;
    side(e.deltaX > 0 ? 1 : -1);
    return;
  }
  if (Math.abs(e.deltaY) < 1) return;
  if (!move || now - wheelAt > 400) move = startMove(e.deltaY < 0);
  wheelAt = now;
  if (!move) return;
  cancelAnimationFrame(depthAnim);
  nudge(-Math.max(-120, Math.min(120, e.deltaY)) / 1000);
  clearTimeout(settleTimer);
  settleTimer = setTimeout(finish, 180);
}, { passive: false });
window.addEventListener("keydown", (e) => {
  if (viewer.open || notice.open) return;
  if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "Enter" || e.key === " ") { e.preventDefault(); goAll(true, 3200); }
  if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "Escape") { e.preventDefault(); goAll(false, 2800); }
  if (e.key === "ArrowRight") { e.preventDefault(); side(1); }
  if (e.key === "ArrowLeft") { e.preventDefault(); side(-1); }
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

// 로비 안내판과 서문 크게 보기: 벽의 글 칸 자리에서 화면 가운데로 다가가듯 펼쳐집니다.
const notice = document.getElementById("notice");
const noticeCard = document.getElementById("notice-card");
noticeCard.innerHTML = NOTICE_HTML;
function openNotice() {
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  notice.showModal();
  if (reduceMotion) return;
  const a = statement.querySelector(".ext-body").getBoundingClientRect();
  const b = noticeCard.getBoundingClientRect();
  if (!b.width || !a.width) return;
  const from = a;
  const s = (from.right - from.left) / b.width;
  noticeCard.animate([
    { transform: `translate(${(from.left + from.right) / 2 - (b.left + b.width / 2)}px, ${(from.top + from.bottom) / 2 - (b.top + b.height / 2)}px) scale(${s})`, opacity: 0.4 },
    { transform: "none", opacity: 1 }
  ], { duration: 460, easing: "cubic-bezier(.3, .7, .2, 1)" });
}
statement.querySelector(".ext-body").addEventListener("click", () => {
  if (swiped || depth > 0.05) return;
  openNotice();
});
notice.querySelector(".viewer-close").addEventListener("click", () => notice.close());
notice.addEventListener("click", (e) => { if (e.target === notice || e.target.closest(".notice-card")) notice.close(); });
viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });

measure();
cam = camFor(0);
render();
light();
window.addEventListener("resize", () => {
  measure();
  const yaw = cam.yaw;
  cam = camFor(current);
  cam.yaw = near(cam.yaw, yaw);
  lastF = -1;
  render();
});
