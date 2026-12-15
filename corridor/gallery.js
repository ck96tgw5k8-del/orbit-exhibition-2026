// ---------------------------------------------------------------------------
// 전시 둘러보기
// 1) 전시실 전체: 직사각형 전시실을 위에서 비스듬히 내려다본 모습. 왼쪽 벽 → 안쪽 벽 → 오른쪽 벽 순서로
//    작품이 걸려 있습니다. 가운데(바닥)를 누르면 처음(서문)부터, 작품을 누르면 그 작품부터 관람을 시작합니다.
// 2) 관람: 벽을 따라 옆으로 넘기며 한 점씩 봅니다. 벽이 바뀌는 곳에는 모서리 그늘이 집니다.
// 작품 목록은 ../data.js 의 artists 를 그대로 씁니다.
// ---------------------------------------------------------------------------

const ASSET_ROOT = "../";

const STATEMENT_TITLE = ["계절의 빛을", "그림에 담다."];
const STATEMENT = [
  "꽃은 피고 지며 나무는 계절을 품습니다.",
  "오르빛 회원들이 바라본 일상의 풍경을",
  "작품으로 이어드립니다.",
  "",
  "익어가는 과일의 빛,",
  "햇살에 흔들리는 나뭇잎,",
  "고요한 장미와 들꽃의 여백 속에서",
  "기억과 따뜻함을 만나보시기 바랍니다."
];

const overview = document.getElementById("overview");
const roomStage = document.getElementById("room-stage");
const roomZoom = document.getElementById("room-zoom");
const room = document.getElementById("room");
const tour = document.getElementById("tour");
const track = document.getElementById("tour-track");
const countEl = document.getElementById("tour-count");
const prevBtn = document.getElementById("tour-prev");
const nextBtn = document.getElementById("tour-next");
const toOverview = document.getElementById("to-overview");
const viewer = document.getElementById("viewer");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 모든 작품을 작가 순서대로 한 줄로
const works = artists.flatMap((artist) =>
  artist.works.map((work, i) => ({ ...work, artist: artist.name, lead: i === 0 }))
);

// 벽 나누기: 왼쪽 → 안쪽 → 오른쪽 (관람 순서도 같음)
const nLeft = Math.ceil(works.length / 3);
const nBack = Math.ceil((works.length - nLeft) / 2);
works.forEach((w, i) => {
  w.wall = i < nLeft ? "left" : i < nLeft + nBack ? "back" : "right";
});

function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html != null) node.innerHTML = html;
  return node;
}

// ---------------------------------------------------------------------------
// 전시실 전체
// ---------------------------------------------------------------------------
function buildRoom() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const portrait = vh > vw;
  const W = Math.round(Math.min(portrait ? vw * 0.6 : vw * 0.5, 720));
  const D = Math.round(W * (portrait ? 1.35 : 0.72));
  const H = Math.round(W * (portrait ? 0.42 : 0.3));
  const tilt = portrait ? 48 : 40;
  const set = (node, x, y, z, rot = "") => {
    node.style.transform = `translate3d(${x}px, ${y}px, ${z}px) ${rot} translate(-50%, -50%)`;
  };

  room.textContent = "";
  room.style.transform = `translateY(${Math.round(H * (portrait ? 0.15 : 0.35))}px) rotateX(${-tilt}deg)`;
  document.documentElement.style.setProperty("--room-h", `${H}px`);
  document.documentElement.style.setProperty("--room-w", `${W}px`);

  // 바닥 + 가운데 "처음부터"
  const floor = el("div", "r-floor");
  floor.style.width = `${W}px`;
  floor.style.height = `${D}px`;
  set(floor, 0, 0, 0, "rotateX(90deg)");
  const start = el("button", "r-start", `<b>처음부터</b><span>둘러보기</span>`);
  start.type = "button";
  start.setAttribute("aria-label", "처음부터 둘러보기");
  start.addEventListener("click", () => enterTour(0, start));
  floor.append(start);
  room.append(floor);

  // 벽: 바닥 가장자리를 경첩 삼아 바깥으로 살짝 젖혀, 위에서 봐도 벽 안쪽 그림이 보이게 합니다(열린 상자처럼).
  const lean = portrait ? 38 : 30;
  // 벽 아래 가운데를 기준점으로, 벽 위의 (u: 벽을 따라, v: 바닥에서 위로) 지점에 요소를 놓습니다.
  const onWall = (wall, u, v, lift = 0) => {
    if (wall === "back") return `translate3d(${u}px, 0, ${-D / 2}px) rotateX(${lean}deg) translate3d(0, ${-v}px, ${lift}px)`;
    if (wall === "left") return `translate3d(${-W / 2}px, 0, ${-u}px) rotateZ(${-lean}deg) rotateY(90deg) translate3d(0, ${-v}px, ${lift}px)`;
    return `translate3d(${W / 2}px, 0, ${u}px) rotateZ(${lean}deg) rotateY(-90deg) translate3d(0, ${-v}px, ${lift}px)`;
  };
  for (const [wall, len] of [["back", W], ["left", D], ["right", D]]) {
    const w = el("div", `r-wall r-${wall}`);
    w.style.width = `${len}px`;
    w.style.height = `${H}px`;
    w.style.transform = `${onWall(wall, 0, H / 2)} translate(-50%, -50%)`;
    room.append(w);
  }

  // 작품: 각 벽에 고르게. 관람 순서는 왼쪽(입구 쪽→안쪽) → 안쪽 벽(왼→오) → 오른쪽(안쪽→입구 쪽)
  const paintH = Math.round(H * 0.42);
  document.documentElement.style.setProperty("--mini-h", `${paintH}px`);
  const byWall = { left: [], back: [], right: [] };
  works.forEach((w, i) => byWall[w.wall].push(i));
  for (const [wall, list] of Object.entries(byWall)) {
    const len = wall === "back" ? W : D;
    list.forEach((i, j) => {
      const t = (j + 0.5) / list.length;
      // 왼쪽 벽은 u가 클수록 안쪽, 오른쪽 벽은 u가 클수록 입구 쪽, 안쪽 벽은 u가 클수록 오른편
      const u = -len / 2 + t * len;
      const work = works[i];
      const mini = el("button", `r-art r-on-${wall}`);
      mini.type = "button";
      mini.setAttribute("aria-label", `${work.artist}, ${work.title}부터 둘러보기`);
      mini.innerHTML = `<span class="r-frame"><img src="${ASSET_ROOT}${work.src}" alt="" decoding="async"></span><span class="r-plate">${work.artist}</span>`;
      mini.style.transform = `${onWall(wall, u, H * 0.52, 2)} translate(-50%, -50%)`;
      mini.addEventListener("click", () => enterTour(i + 1, mini));
      room.append(mini);
    });
  }
}

// ---------------------------------------------------------------------------
// 관람
// 칸 순서: 서문 → 작품들 → 안내
// ---------------------------------------------------------------------------
const panels = [];

function buildTour() {
  track.textContent = "";
  panels.length = 0;

  const intro = el("article", "panel panel-text");
  intro.innerHTML = `
    <div class="wall-text">
      <small>Exhibition Statement</small>
      <h2>${STATEMENT_TITLE.join("<br>")}</h2>
      ${STATEMENT.join("\n").split("\n\n").map((para) => `<p>${para.split("\n").join("<br>")}</p>`).join("")}
    </div>`;
  track.append(intro);
  panels.push({ el: intro, label: "서문" });

  works.forEach((work, i) => {
    const panel = el("article", "panel panel-art");
    if (i > 0 && works[i - 1].wall !== work.wall) panel.classList.add("corner");
    const size = [work.size, work.medium].filter(Boolean).join(" · ");
    panel.innerHTML = `
      <button class="t-art" type="button" aria-label="${work.artist}, ${work.title} 크게 보기">
        <span class="t-frame"><img src="${ASSET_ROOT}${work.src}" alt="${work.artist}의 ${work.title}" loading="lazy" decoding="async"></span>
      </button>
      <div class="t-plate">
        <b>${work.title}</b>
        <span>${work.artist}${work.lead ? " · 대표작품" : ""}</span>
        ${size ? `<small>${size}</small>` : ""}
      </div>`;
    panel.querySelector(".t-art").addEventListener("click", () => openViewer(work));
    track.append(panel);
    panels.push({ el: panel, label: `${work.artist} · ${work.title}` });
  });

  const end = el("article", "panel panel-text corner");
  end.innerHTML = `
    <div class="wall-text end-text">
      <small>Orbit Exhibition 2026</small>
      <h2>제3회 오르빛회원전<br>「색을 담다」</h2>
      <p>2026. 12. 22.(화) – 12. 27.(일)<br>금강문화관 세종보 갤러리</p>
      <div class="end-actions">
        <a href="../#info">전시 안내 보기</a>
        <button type="button" data-overview>전체 보기</button>
      </div>
    </div>`;
  end.querySelector("[data-overview]").addEventListener("click", () => history.back());
  track.append(end);
  panels.push({ el: end, label: "안내" });
}

const panelWidth = () => panels[0].el.getBoundingClientRect().width;
const currentIndex = () => Math.round(track.scrollLeft / panelWidth());

function goPanel(i, smooth = true) {
  i = Math.max(0, Math.min(panels.length - 1, i));
  track.scrollTo({ left: i * panelWidth(), behavior: smooth && !reduceMotion ? "smooth" : "auto" });
}

function updateCount() {
  const i = currentIndex();
  const p = panels[i];
  if (!p) return;
  const n = works.length;
  countEl.textContent = i === 0 || i === panels.length - 1 ? p.label : `${i} / ${n} · ${p.label}`;
  prevBtn.disabled = i === 0;
  nextBtn.disabled = i === panels.length - 1;
}
track.addEventListener("scroll", () => requestAnimationFrame(updateCount), { passive: true });
prevBtn.addEventListener("click", () => goPanel(currentIndex() - 1));
nextBtn.addEventListener("click", () => goPanel(currentIndex() + 1));

// 컴퓨터: 휠 한 번에 한 칸
let wheelLock = 0;
track.addEventListener("wheel", (e) => {
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // 트랙패드 가로 밀기는 그대로
  e.preventDefault();
  const now = Date.now();
  if (now < wheelLock || Math.abs(e.deltaY) < 4) return;
  wheelLock = now + 450;
  goPanel(currentIndex() + (e.deltaY > 0 ? 1 : -1));
}, { passive: false });

// ---------------------------------------------------------------------------
// 화면 전환: 누른 곳으로 확대되며 관람이 열리고, 전체 보기로 돌아오면 다시 물러납니다.
// 폰의 뒤로 가기로도 전체 보기로 돌아옵니다.
// ---------------------------------------------------------------------------
let inTour = false;

function enterTour(index, fromEl) {
  if (inTour) return;
  inTour = true;
  const s = roomStage.getBoundingClientRect();
  const r = fromEl.getBoundingClientRect();
  const dx = s.left + s.width / 2 - (r.left + r.width / 2);
  const dy = s.top + s.height / 2 - (r.top + r.height / 2);
  roomZoom.style.transform = `translate(${dx * 2.4}px, ${dy * 2.4}px) scale(2.4)`;
  overview.classList.add("is-leaving");
  history.pushState({ tour: true }, "", "#tour");
  setTimeout(() => {
    tour.hidden = false;
    toOverview.hidden = false;
    goPanel(index, false);
    updateCount();
    requestAnimationFrame(() => tour.classList.add("is-on"));
    overview.hidden = true;
  }, reduceMotion ? 0 : 560);
}

function leaveTour() {
  if (!inTour) return;
  inTour = false;
  tour.classList.remove("is-on");
  toOverview.hidden = true;
  overview.hidden = false;
  requestAnimationFrame(() => {
    roomZoom.style.transform = "";
    overview.classList.remove("is-leaving");
  });
  setTimeout(() => { if (!inTour) tour.hidden = true; }, reduceMotion ? 0 : 400);
}

toOverview.addEventListener("click", () => history.back());
window.addEventListener("popstate", () => {
  if (location.hash !== "#tour") leaveTour();
});

window.addEventListener("keydown", (e) => {
  if (!inTour || viewer.open) return;
  if (e.key === "ArrowRight") { e.preventDefault(); goPanel(currentIndex() + 1); }
  if (e.key === "ArrowLeft") { e.preventDefault(); goPanel(currentIndex() - 1); }
  if (e.key === "Escape") history.back();
});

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
if (location.hash === "#tour") history.replaceState(null, "", location.pathname);
buildRoom();
buildTour();
let lastW = window.innerWidth;
window.addEventListener("resize", () => {
  if (window.innerWidth === lastW) return; // 폰 주소창 높이 변화는 무시
  lastW = window.innerWidth;
  const i = inTour ? currentIndex() : 0;
  buildRoom();
  if (inTour) goPanel(i, false);
});
