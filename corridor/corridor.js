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
  const paintH = Math.round(Math.min(W * 0.3, vh * (portrait ? 0.27 : 0.3)));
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
    place(art, side * (W / 2 - 3), -paintH * 0.08, z, side < 0 ? "rotateY(90deg)" : "rotateY(-90deg)");
    art.addEventListener("click", () => openViewer(work));
    art.addEventListener("focus", () => goTo(viewZ(i)));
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
    dot.style.top = `${(viewZ(i) / geo.maxCam) * 100}%`;
    if (work.lead) dot.classList.add("is-lead");
    dot.addEventListener("click", () => goTo(viewZ(i)));
    rail.append(dot);
    return dot;
  });

  track.style.height = `${geo.vh + geo.maxCam}px`;
}

// i번째 작품이 옆 벽에서 잘 보이는 지점까지 걸어간 거리
function viewZ(i) {
  const d = geo.edgeD * 1.25 + geo.step * 0.15;
  return Math.max(0, Math.min(geo.maxCam, geo.P - geo.workZ(i) - d));
}

function goTo(z) {
  window.scrollTo({ top: z, behavior: reduceMotion ? "auto" : "smooth" });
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
  world.style.transform = `translate3d(0, 0, ${camZ}px)`;

  // 카메라 뒤로 완전히 지나간 바닥·벽 조각은 숨깁니다.
  for (const sg of placed.segs) {
    const hide = sg.far + camZ > P - 2;
    if (sg.hidden !== hide) { sg.hidden = hide; sg.el.style.display = hide ? "none" : ""; }
  }

  // 서문 문장: 멀리서 떠올랐다가, 바로 앞에 오면 옅어지며 지나갑니다.
  for (const w of placed.words) {
    const d = P - (w.z + camZ);
    const appear = w.title ? 1 : smooth(P * 2.3, P * 1.7, d);
    const leave = smooth(P * 0.7, P * 1.15, d);
    const o = appear * leave;
    w.el.style.opacity = o.toFixed(3);
    w.el.style.visibility = o < 0.01 ? "hidden" : "visible";
  }

  // 옆을 지나는 작품 이름을 화면 아래에 보여 줍니다(폰에서 벽 글씨가 작아서).
  let best = null;
  let bestScore = Infinity;
  for (const p of placed.works) {
    const d = P - (p.z + camZ);
    const off = d < 20;
    if (p.off !== off) { p.off = off; p.el.style.display = off ? "none" : ""; }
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
  hint.classList.toggle("is-gone", camZ > 40);
  document.body.classList.toggle("at-end", t > 0.985);
}

function tick() {
  const diff = targetZ - camZ;
  camZ = reduceMotion || Math.abs(diff) < 0.3 ? targetZ : camZ + diff * 0.12;
  render();
  rafId = camZ === targetZ ? 0 : requestAnimationFrame(tick);
}

function onScroll() {
  targetZ = Math.max(0, Math.min(geo.maxCam, window.scrollY));
  if (!rafId) rafId = requestAnimationFrame(tick);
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
  targetZ = camZ = progress * geo.maxCam;
  window.scrollTo(0, camZ);
  render();
}

if ("scrollRestoration" in history) history.scrollRestoration = "manual";
relayout();
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", relayout);
