// ---------------------------------------------------------------------------
// 복도를 걷다
// 화면에 고정된 3D 복도 안에서, 스크롤한 만큼 앞으로 걸어 들어갑니다.
// 양쪽 벽에 작품이 번갈아 걸려 있고, 서문 문장은 복도 한가운데 떠 있다가 다가옵니다.
// 작품 목록은 ../data.js 의 artists 를 그대로 씁니다.
// ---------------------------------------------------------------------------

const ASSET_ROOT = "../";

// 서문은 몇 줄씩 묶어 복도 공중에 띄웁니다. 첫 묶음은 입구에서 보이는 제목입니다.
const STATEMENT = [
  { title: true, label: "Exhibition Statement", lines: ["계절의 빛을", "그림에 담다."] },
  { lines: ["꽃은 피고 지며", "나무는 계절을 품습니다."] },
  { lines: ["오르빛 회원들이 바라본", "일상의 풍경을", "작품으로 이어드립니다."] },
  { lines: ["익어가는 과일의 빛,", "햇살에 흔들리는 나뭇잎,"] },
  { lines: ["고요한 장미와 들꽃의 여백 속에서", "기억과 따뜻함을", "만나보시기 바랍니다."] }
];

const stage = document.getElementById("stage");
const world = document.getElementById("world");
const track = document.getElementById("track");
const rail = document.getElementById("rail");
const railFill = document.getElementById("rail-fill");
const hint = document.getElementById("hint");
if (window.matchMedia("(hover: none) and (pointer: coarse)").matches) {
  hint.innerHTML = `화면을 아래로 당기면 복도 안으로 걸어 들어가요 <span aria-hidden="true">↓</span>`;
}
const near = document.getElementById("near");
const viewer = document.getElementById("viewer");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 모든 작품을 작가 순서대로 한 줄로 늘어놓습니다.
const works = artists.flatMap((artist) =>
  artist.works.map((work, i) => ({ ...work, artist: artist.name, lead: i === 0 }))
);

let geo = null;          // 화면 크기에 맞춘 복도 치수
let camZ = 0;            // 지금 걸어 들어간 거리
let targetZ = 0;         // 스크롤이 가리키는 거리
let rafId = 0;
let look = 0;            // 바라보는 쪽: -1 왼쪽 벽, 0 앞, 1 오른쪽 벽
let turn = 0;            // 고개를 돌린 정도(-1 ~ 1), look을 부드럽게 따라갑니다
let turnedOnce = false;
const placed = { works: [], words: [], dots: [], segs: [] };

// ---------------------------------------------------------------------------
// 치수: 화면이 좁을수록 복도를 좁고 길쭉하게 봅니다.
// d(카메라에서 떨어진 거리)에 있는 물체는 P / d 배 크기로 보입니다.
// ---------------------------------------------------------------------------
function measure() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const portrait = vh > vw;
  const P = Math.round(Math.max(560, vh * (portrait ? 0.85 : 0.9)));
  const W = Math.round(Math.min(1250, Math.max(540, vw * (portrait ? 1.45 : 0.85))));
  const floorY = Math.round(vh * 0.44);
  const ceilY = -Math.round(vh * 0.62);
  const paintH = Math.round(Math.min(W * (portrait ? 0.27 : 0.3), vh * (portrait ? 0.27 : 0.3)));
  const step = Math.round(W * (portrait ? 0.95 : 0.8));
  // 벽이 화면 가장자리에 닿는 거리. 이보다 가까운 벽의 작품은 화면 밖입니다.
  const edgeD = (W / 2) * P / (vw / 2);
  const firstZ = -P * 0.55;
  const workZ = (i) => firstZ - step * (i + 1);
  const lastZ = workZ(works.length - 1);
  const endZ = lastZ - step * 1.35;
  // 끝 벽이 화면 너비에 꼭 맞게 보이는 거리에서 멈춥니다.
  const endD = Math.max(P * 0.95, (W * P) / (vw * 0.98), ((floorY - ceilY) * P) / (vh * 0.98));
  const maxCam = P - endZ - endD;
  return { vw, vh, P, W, floorY, ceilY, paintH, step, edgeD, firstZ, workZ, endZ, endD, maxCam,
           startZ: P + 80 };
}

// 요소를 복도 안 (x, y, z)에 놓습니다. rot는 벽에 붙일 때의 회전입니다.
// scale을 주면 요소를 그만큼 작게 만들어 두고 키워서 놓습니다(벽·바닥처럼 큰 면).
function place(el, x, y, z, rot = "", scale = 1) {
  const s = scale === 1 ? "" : ` scale(${scale})`;
  el.style.transform = `translate3d(${x}px, ${y}px, ${z}px) ${rot}${s} translate(-50%, -50%)`;
}

// 바닥·천장·벽은 무늬가 단순해서, 1/4 크기로 그린 뒤 4배로 키웁니다.
// 아이폰 사파리는 3D 면마다 화면 배율(3배)로 그림을 따로 들고 있어서,
// 원래 크기로 그리면 메모리가 넘쳐 "문제가 발생했다"며 페이지를 다시 엽니다.
const PLANE_SCALE = 4;

function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html != null) node.innerHTML = html;
  return node;
}

// ---------------------------------------------------------------------------
// 복도 짓기
// ---------------------------------------------------------------------------
function build() {
  geo = measure();
  const { P, W, floorY, ceilY, paintH, step, startZ, endZ, workZ, firstZ } = geo;
  const H = floorY - ceilY;
  const midY = (floorY + ceilY) / 2;

  world.textContent = "";
  placed.works = [];
  placed.words = [];
  stage.style.perspective = `${P}px`;
  document.documentElement.style.setProperty("--paint-h", `${paintH}px`);
  document.documentElement.style.setProperty("--corridor-w", `${W}px`);
  // 고개 돌리기 상자: 눈에서 화면까지 = 화면 너비의 절반(90도 시야)이면 두 면이 모서리에서 꼭 맞습니다.
  document.documentElement.style.setProperty("--cube", `${Math.round(geo.vw / 2)}px`);
  // 정면 벽 화면에서의 그림 높이
  document.documentElement.style.setProperty("--wall-h", `${Math.round(Math.min(geo.vh * 0.34, geo.vw * 0.42))}px`);

  // 바닥 · 천장 · 양쪽 벽. 한 장으로 길게 만들면 카메라를 지나는 면이 깨져 보여서,
  // 걸음 한 칸 길이의 조각으로 나눠 이어 붙이고 지나간 조각은 숨깁니다.
  placed.segs = [];
  const segLen = Math.round(step);
  for (let z0 = startZ; z0 > endZ; z0 -= segLen) {
    const len = Math.min(segLen, z0 - endZ);
    const zc = z0 - len / 2;
    const parts = [
      ["floor", W, len + 1, 0, floorY, "rotateX(90deg)"],
      ["ceiling", W, len + 1, 0, ceilY, "rotateX(-90deg)"],
      ["wall wall-left", len + 1, H, -W / 2, midY, "rotateY(90deg)"],
      ["wall wall-right", len + 1, H, W / 2, midY, "rotateY(-90deg)"]
    ];
    for (const [cls, w, h, x, y, rot] of parts) {
      const seg = el("div", `plane ${cls}`);
      seg.style.width = `${w / PLANE_SCALE}px`;
      seg.style.height = `${h / PLANE_SCALE}px`;
      place(seg, x, y, zc, rot, PLANE_SCALE);
      world.append(seg);
      placed.segs.push({ el: seg, near: z0, far: z0 - len });
    }
  }

  // 천장 조명
  for (let z = startZ - step * 0.6; z > endZ + step * 0.3; z -= step * 0.75) {
    const lamp = el("div", "lamp");
    lamp.style.width = `${(W * 0.3) / PLANE_SCALE}px`;
    lamp.style.height = `${(step * 0.3) / PLANE_SCALE}px`;
    place(lamp, 0, ceilY + 1, z, "rotateX(-90deg)", PLANE_SCALE);
    world.append(lamp);
  }

  // 작품: 왼쪽 · 오른쪽 벽에 번갈아
  works.forEach((work, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const art = el("button", "art");
    art.type = "button";
    art.setAttribute("aria-label", `${work.artist}, ${work.title} 크게 보기`);
    art.innerHTML = `
      <span class="art-glow" aria-hidden="true"></span>
      <span class="art-frame"><img src="${ASSET_ROOT}${work.src}" alt="" decoding="async"></span>
      <span class="art-plate"><b>${work.artist}</b><span>${work.title}</span></span>`;
    const z = workZ(i);
    work.side = side;
    place(art, side * (W / 2 - 3), -paintH * 0.08, z, side < 0 ? "rotateY(90deg)" : "rotateY(-90deg)");
    art.addEventListener("click", () => openViewer(work));
    // 키보드(Tab)로 작품에 왔을 때만 그 앞으로 걸어갑니다. 크게 보기를 닫을 때 포커스가 돌아오며
    // 걸어가 버리던 문제(감상하고 나오면 한 칸 앞으로 가 있음)를 막습니다.
    art.addEventListener("focus", () => { if (art.matches(":focus-visible")) goTo(viewZ(i)); });
    world.append(art);
    placed.works.push({ el: art, z, work });
  });

  // 서문: 복도 한가운데 공중에
  STATEMENT.forEach((chunk, i) => {
    const words = el("div", chunk.title ? "words words-title" : "words");
    words.innerHTML =
      (chunk.label ? `<small>${chunk.label}</small>` : "") +
      (chunk.title ? `<h1>${chunk.lines.join("<br>")}</h1>` : `<p>${chunk.lines.join("<br>")}</p>`);
    const z = chunk.title ? firstZ : workZ(i * 2 - 1) - step * 0.5;
    place(words, 0, -geo.vh * 0.1, z);
    world.append(words);
    placed.words.push({ el: words, z, title: !!chunk.title });
  });

  // 끝 벽: 「색을 담다」
  const end = el("section", "end-wall");
  end.setAttribute("aria-label", "전시 안내");
  end.style.width = `${W}px`;
  end.style.height = `${H}px`;
  const cover = works.find((w) => w.artist === "박정숙") || works[0];
  end.innerHTML = `
    <div class="end-inner">
      <small>Orbit Exhibition 2026</small>
      <span class="end-frame"><img src="${ASSET_ROOT}${cover.src}" alt="${cover.artist}의 ${cover.title}"></span>
      <h2>제3회 오르빛회원전<br>「색을 담다」</h2>
      <p>2026. 12. 22.(화) – 12. 27.(일)<br>금강문화관 세종보 갤러리</p>
      <div class="end-actions">
        <a href="../#info">전시 안내 보기</a>
        <button type="button" data-restart>처음부터 다시 걷기</button>
      </div>
    </div>`;
  place(end, 0, midY, endZ);
  placed.endInner = end.querySelector(".end-inner");
  end.querySelector("[data-restart]").addEventListener("click", () => goTo(0));
  world.append(end);

  // 길 표시 점
  rail.querySelectorAll(".rail-dot").forEach((d) => d.remove());
  placed.dots = works.map((work, i) => {
    const dot = el("button", "rail-dot");
    dot.type = "button";
    dot.setAttribute("aria-label", `${work.artist} · ${work.title} 앞으로 가기`);
    // 폰은 아래로 당겨 들어가므로 길 표시도 아래(입구)에서 위(끝)로 갑니다.
    const pos = viewZ(i) / geo.maxCam;
    dot.style.top = `${(pullToWalk ? 1 - pos : pos) * 100}%`;
    if (work.lead) dot.classList.add("is-lead");
    dot.addEventListener("click", () => {
      if (look !== 0) setLook(works[i].side, false);
      goTo(viewZ(i));
    });
    rail.append(dot);
    return dot;
  });

  track.style.height = `${geo.vh + geo.maxCam}px`;
}

// i번째 작품이 옆 벽에서 잘 보이는 지점까지 걸어간 거리
// 고개를 돌린 상태라면 그 작품이 바로 정면에 오는 지점입니다.
function viewZ(i) {
  if (look !== 0) return Math.max(0, Math.min(geo.maxCam, geo.P - geo.workZ(i)));
  const d = geo.edgeD * 1.25 + geo.step * 0.15;
  return Math.max(0, Math.min(geo.maxCam, geo.P - geo.workZ(i) - d));
}

// 폰(터치 화면)에서는 스크롤 방향을 뒤집어, 화면을 아래로 당길수록 안으로 걸어 들어갑니다.
// 그래서 폰에서는 페이지 맨 아래에서 시작하고, 위로 올라갈수록 복도 끝에 가까워집니다.
const pullToWalk = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
const toScroll = (z) => (pullToWalk ? geo.maxCam - z : z);
const fromScroll = (y) => (pullToWalk ? geo.maxCam - y : y);

function goTo(z) {
  window.scrollTo({ top: toScroll(z), behavior: reduceMotion ? "auto" : "smooth" });
}

// ---------------------------------------------------------------------------
// 매 프레임: 걸음을 부드럽게 따라가고, 문장을 거리에 따라 드러냅니다.
// ---------------------------------------------------------------------------
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function render() {
  const { P, maxCam, edgeD } = geo;
  // 고개 돌리기: 앞을 본 복도 화면과 옆 벽을 정면으로 본 화면을, 눈을 가운데 둔 상자의 두 면처럼 놓고
  // 함께 90도 돌립니다. 실제로 고개를 돌릴 때처럼 앞 화면은 반대쪽으로 비켜나고 벽이 원근을 띠며 돌아 들어옵니다.
  // (3D 복도 자체를 90도 돌리면 아이폰이 무거워하고 면 사이가 비어 보여서, 면 두 장을 돌리는 방식입니다.)
  const W = geo.W;
  const a = Math.abs(turn);
  world.style.transform = `translate3d(0, 0, ${camZ}px)`;
  stage.style.transform = a < 0.001 ? "" : `rotateY(${(turn * 90).toFixed(3)}deg)`;
  const behind = -2;
  renderWallView(a);

  // 카메라 뒤로 완전히 지나간 바닥·벽 조각은 숨깁니다.
  for (const sg of placed.segs) {
    const hide = sg.far + camZ > P + behind;
    if (sg.hidden !== hide) { sg.hidden = hide; sg.el.style.display = hide ? "none" : ""; }
  }

  // 서문 문장: 멀리서 떠올랐다가, 바로 앞에 오면 옅어지며 지나갑니다.
  for (const w of placed.words) {
    const d = P - (w.z + camZ);
    const appear = w.title ? 1 : smooth(P * 2.3, P * 1.7, d);
    const leave = smooth(P * 0.7, P * 1.15, d);
    const o = appear * leave * (1 - Math.abs(turn));
    w.el.style.opacity = o.toFixed(3);
    w.el.style.visibility = o < 0.01 ? "hidden" : "visible";
  }

  // 옆을 지나는 작품 이름을 화면 아래에 보여 줍니다(폰에서 벽 글씨가 작아서).
  let best = null;
  let bestScore = Infinity;
  for (const p of placed.works) {
    const d = P - (p.z + camZ);
    const off = d < -behind;
    if (p.off !== off) { p.off = off; p.el.style.display = off ? "none" : ""; }
    if (look !== 0) {
      // 옆을 볼 때: 그쪽 벽에서 정면에 가장 가까운 작품
      if (p.work.side !== look || Math.abs(d) > W * 0.6) continue;
      const score = Math.abs(d);
      if (score < bestScore) { bestScore = score; best = p; }
      continue;
    }
    if (d < edgeD * 0.75 || d > edgeD * 2.4) continue;
    const score = Math.abs(d - edgeD * 1.3);
    if (score < bestScore) { bestScore = score; best = p; }
  }
  const nearText = best ? `${best.work.artist} · ${best.work.title}` : "";
  if (near.dataset.text !== nearText) {
    near.dataset.text = nearText;
    near.innerHTML = best ? `<b>${best.work.artist}</b> ${best.work.title} <span>· 눌러서 크게 보기</span>` : "";
    near.classList.toggle("is-on", !!best);
    near.onclick = best ? () => openViewer(best.work) : null;
  }

  // 끝 벽 글씨는 가까워져야 떠오릅니다(멀리서 서문과 겹치지 않게).
  const endDist = P - (geo.endZ + camZ);
  const eo = smooth(geo.endD * 1.6, geo.endD * 1.1, endDist);
  placed.endInner.style.opacity = eo.toFixed(3);
  placed.endInner.style.visibility = eo < 0.01 ? "hidden" : "visible";

  const t = maxCam ? camZ / maxCam : 0;
  railFill.style.transform = `scaleY(${t.toFixed(4)})`;
  railFill.style.transformOrigin = pullToWalk ? "bottom" : "top";
  hint.classList.toggle("is-gone", camZ > 40);
  document.body.classList.toggle("at-start", camZ <= 40);
  swipeHint.classList.toggle("is-on", !turnedOnce && look === 0 && !!best && t < 0.985);
  document.body.dataset.look = String(look);
  document.body.classList.toggle("at-end", t > 0.985);
}

function tick() {
  const diff = targetZ - camZ;
  camZ = reduceMotion || Math.abs(diff) < 0.3 ? targetZ : camZ + diff * 0.12;
  const dt = look - turn;
  turn = reduceMotion || Math.abs(dt) < 0.002 ? look : turn + dt * 0.1;
  render();
  rafId = camZ === targetZ && turn === look ? 0 : requestAnimationFrame(tick);
}

// 정면 벽 화면: 바라보는 쪽 벽의 작품만 평면으로 늘어놓고, 걸어간 거리만큼 옆으로 흘려 보냅니다.
const wallView = document.getElementById("wall-view");
const wallTrack = document.getElementById("wall-track");
let wallSide = 0;
let wallItems = [];

function fillWallView(side) {
  wallSide = side;
  wallTrack.textContent = "";
  wallItems = [];
  works.forEach((work, i) => {
    if (work.side !== side) return;
    const item = el("button", "wall-art");
    item.type = "button";
    item.setAttribute("aria-label", `${work.artist}, ${work.title} 크게 보기`);
    item.innerHTML = `
      <span class="art-frame"><img src="${ASSET_ROOT}${work.src}" alt="" decoding="async"></span>
      <span class="art-plate"><b>${work.artist}</b><span>${work.title}</span></span>`;
    item.addEventListener("click", () => openViewer(work));
    wallTrack.append(item);
    wallItems.push({ el: item, z: geo.workZ(i) });
  });
}

function renderWallView(a) {
  const on = a > 0.001;
  wallView.style.visibility = on ? "visible" : "hidden";
  wallView.classList.toggle("is-on", a > 0.6);
  if (!on) return;
  // 옆 벽 면: 다 돌았을 때(turn = wallSide) 정면
  wallView.style.transform = `rotateY(${((turn - wallSide) * 90).toFixed(3)}deg)`;
  // 화면에서의 거리 비율: 벽 그림 높이 / 복도 속 그림 높이
  const k = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--wall-h")) / geo.paintH;
  const cx = geo.vw / 2;
  for (const it of wallItems) {
    const d = geo.P - (it.z + camZ);         // 앞쪽(+) / 뒤쪽(-)
    // 왼쪽 벽을 보면 앞쪽이 오른편, 오른쪽 벽을 보면 앞쪽이 왼편
    const x = cx + d * k * (wallSide < 0 ? 1 : -1);
    const show = Math.abs(x - cx) < geo.vw * 1.5;
    it.el.style.display = show ? "" : "none";
    if (show) it.el.style.transform = `translate(${(x).toFixed(1)}px, 0) translateX(-50%)`;
  }
}

function kick() {
  if (!rafId) rafId = requestAnimationFrame(tick);
}

// ---------------------------------------------------------------------------
// 옆으로 밀어 벽 보기
// 손가락을 왼쪽으로 밀면 오른쪽 벽을, 오른쪽으로 밀면 왼쪽 벽을 봅니다(파노라마처럼).
// 벽을 보는 동안 스크롤하면 그림 앞을 따라 옆걸음으로 지나갑니다.
// ---------------------------------------------------------------------------
function setLook(next, snap = true) {
  next = Math.max(-1, Math.min(1, next));
  if (next === look) return;
  look = next;
  if (look !== 0) {
    turnedOnce = true;
    if (look !== wallSide) fillWallView(look);
    if (snap) {
      // 돌리기 직전 그쪽 벽에서 화면에 가장 가깝게(크게) 보이던 작품이 정면에 오도록 걸어갑니다.
      // 벽이 화면 가장자리에 닿는 거리(edgeD)보다 가까운 작품은 이미 화면 밖이라 건너뜁니다.
      let bestI = -1;
      let bestD = Infinity;
      let fallbackI = -1;
      let fallbackD = Infinity;
      works.forEach((w, i) => {
        if (w.side !== look) return;
        const d = geo.P - (geo.workZ(i) + targetZ);
        if (d >= geo.edgeD * 0.7 && d < bestD) { bestD = d; bestI = i; }
        if (Math.abs(d) < fallbackD) { fallbackD = Math.abs(d); fallbackI = i; }
      });
      if (bestI < 0) bestI = fallbackI;
      if (bestI >= 0) goTo(viewZ(bestI));
    }
  }
  turnBtns.forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.dir) === look)));
  kick();
}

const swipeHint = document.getElementById("swipe-hint");
const turnBtns = [...document.querySelectorAll(".turn")];
turnBtns.forEach((b) => b.addEventListener("click", () => {
  const dir = Number(b.dataset.dir);
  setLook(look === dir ? 0 : look === -dir ? 0 : dir);
}));

let touch = null;
window.addEventListener("touchstart", (e) => {
  if (e.touches.length !== 1 || viewer.open) { touch = null; return; }
  touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, done: false };
}, { passive: true });
window.addEventListener("touchmove", (e) => {
  if (!touch || touch.done) return;
  const dx = e.touches[0].clientX - touch.x;
  const dy = e.touches[0].clientY - touch.y;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    touch.done = true;
    setLook(look + (dx < 0 ? 1 : -1));
  }
}, { passive: true });
window.addEventListener("touchend", () => { touch = null; }, { passive: true });

window.addEventListener("keydown", (e) => {
  if (viewer.open || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.key === "ArrowLeft") { e.preventDefault(); setLook(look - 1); }
  if (e.key === "ArrowRight") { e.preventDefault(); setLook(look + 1); }
});

function onScroll() {
  targetZ = Math.max(0, Math.min(geo.maxCam, fromScroll(window.scrollY)));
  kick();
}

// ---------------------------------------------------------------------------
// 작품 크게 보기
// ---------------------------------------------------------------------------
function openViewer(work) {
  document.getElementById("viewer-img").src = `${ASSET_ROOT}${work.src}`;
  document.getElementById("viewer-img").alt = `${work.artist}의 ${work.title}`;
  document.getElementById("viewer-artist").textContent = work.artist + (work.lead ? " · 대표작품" : "");
  document.getElementById("viewer-title").textContent = work.title;
  document.getElementById("viewer-size").textContent = [work.size, work.medium].filter(Boolean).join(" · ");
  document.getElementById("viewer-desc").textContent = work.description || "";
  // 누른 버튼에 포커스가 남아 있으면 닫을 때 그 버튼으로 포커스가 돌아오므로 미리 풀어 둡니다.
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  viewer.showModal();
}
viewer.querySelector(".viewer-close").addEventListener("click", () => viewer.close());
viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });

// ---------------------------------------------------------------------------
// 시작
// ---------------------------------------------------------------------------
let lastW = 0;
let lastH = 0;
function relayout() {
  // 폰 주소창이 들어갔다 나올 때마다 다시 짓지 않도록, 높이는 크게 바뀔 때만 반영합니다.
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w === lastW && Math.abs(h - lastH) < 120) return;
  const progress = geo && geo.maxCam ? camZ / geo.maxCam : 0;
  lastW = w;
  lastH = h;
  build();
  if (wallSide) fillWallView(wallSide);
  targetZ = camZ = progress * geo.maxCam;
  window.scrollTo(0, toScroll(camZ));
  render();
}

if ("scrollRestoration" in history) history.scrollRestoration = "manual";
relayout();
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", relayout);
