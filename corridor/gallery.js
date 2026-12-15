// ---------------------------------------------------------------------------
// 전시 둘러보기: 미술관 벽 앞에 선 눈높이
// 벽과 나무 바닥, 앞쪽 벤치는 그대로 있고 벽에 걸린 작품만 옆으로 흘러갑니다.
// 가운데 온 작품에만 천장 조명이 들어오고, 나머지는 어둑하게 둡니다.
// 칸 순서: 서문 → 작품(작가 순서) → 전시 안내. 작품 목록은 ../data.js 의 artists 입니다.
// ---------------------------------------------------------------------------

const ASSET_ROOT = "../";

const STATEMENT_TITLE = ["계절의 빛을", "그림에 담다."];
const STATEMENT = [
  ["꽃은 피고 지며 나무는 계절을 품습니다.", "오르빛 회원들이 바라본 일상의 풍경을", "작품으로 이어드립니다."],
  ["익어가는 과일의 빛,", "햇살에 흔들리는 나뭇잎,", "고요한 장미와 들꽃의 여백 속에서", "기억과 따뜻함을 만나보시기 바랍니다."]
];

const track = document.getElementById("track");
const countEl = document.getElementById("count");
const prevBtn = document.getElementById("prev");
const nextBtn = document.getElementById("next");
const hint = document.getElementById("hint");
const viewer = document.getElementById("viewer");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const works = artists.flatMap((artist) =>
  artist.works.map((work, i) => ({ ...work, artist: artist.name, lead: i === 0 }))
);

function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html != null) node.innerHTML = html;
  return node;
}

// ---------------------------------------------------------------------------
// 벽에 걸기
// ---------------------------------------------------------------------------
const panels = [];

function addPanel(node, label) {
  // 칸마다 천장 조명(조명 기구 + 빛 줄기)을 하나씩 달아 둡니다. 켜지는 건 가운데 칸뿐입니다.
  node.prepend(el("span", "lamp", "<i></i>"));
  track.append(node);
  panels.push({ el: node, label });
}

const intro = el("section", "panel panel-text");
intro.innerHTML = `
  <div class="wall-text">
    <small>Exhibition Statement</small>
    <h1>${STATEMENT_TITLE.join("<br>")}</h1>
    ${STATEMENT.map((p) => `<p>${p.join("<br>")}</p>`).join("")}
  </div>`;
addPanel(intro, "서문");

works.forEach((work, i) => {
  const panel = el("section", "panel panel-art");
  const size = [work.size, work.medium].filter(Boolean).join(" · ");
  panel.innerHTML = `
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
  panel.querySelector(".art").addEventListener("click", () => {
    // 가운데가 아닌 작품을 누르면 먼저 그 앞으로, 가운데 작품을 누르면 크게 봅니다.
    if (current !== i + 1) goTo(i + 1);
    else openViewer(work, panel.querySelector("img"));
  });
  addPanel(panel, `${work.artist} · ${work.title}`);
});

const outro = el("section", "panel panel-text");
outro.innerHTML = `
  <div class="wall-text">
    <small>Orbit Exhibition 2026</small>
    <h1>제3회 오르빛회원전<br>「색을 담다」</h1>
    <p>2026. 12. 22.(화) – 12. 27.(일)<br>금강문화관 세종보 갤러리</p>
    <div class="actions">
      <a href="../#info">전시 안내 보기</a>
      <button type="button" data-restart>처음부터 다시</button>
    </div>
  </div>`;
outro.querySelector("[data-restart]").addEventListener("click", () => goTo(0));
addPanel(outro, "전시 안내");

// ---------------------------------------------------------------------------
// 넘기기와 조명
// ---------------------------------------------------------------------------
let current = -1;

const panelStep = () => panels[1].el.offsetLeft - panels[0].el.offsetLeft;
const nearestIndex = () => Math.max(0, Math.min(panels.length - 1, Math.round(track.scrollLeft / panelStep())));

function goTo(i, smooth = true) {
  i = Math.max(0, Math.min(panels.length - 1, i));
  track.scrollTo({ left: i * panelStep(), behavior: smooth && !reduceMotion ? "smooth" : "auto" });
}

function light() {
  const i = nearestIndex();
  if (i === current) return;
  current = i;
  panels.forEach((p, k) => p.el.classList.toggle("is-lit", k === i));
  const n = works.length;
  countEl.textContent = i === 0 || i === panels.length - 1 ? panels[i].label : `${i} / ${n} · ${panels[i].label}`;
  prevBtn.disabled = i === 0;
  nextBtn.disabled = i === panels.length - 1;
  if (i > 0) hint.classList.add("is-gone");
}

track.addEventListener("scroll", () => requestAnimationFrame(light), { passive: true });
prevBtn.addEventListener("click", () => goTo(current - 1));
nextBtn.addEventListener("click", () => goTo(current + 1));

// 컴퓨터: 휠 한 번에 한 점, 키보드 ←/→
let wheelLock = 0;
track.addEventListener("wheel", (e) => {
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // 트랙패드 가로 밀기는 그대로
  e.preventDefault();
  const now = Date.now();
  if (now < wheelLock || Math.abs(e.deltaY) < 4) return;
  wheelLock = now + 450;
  goTo(current + (e.deltaY > 0 ? 1 : -1));
}, { passive: false });
window.addEventListener("keydown", (e) => {
  if (viewer.open) return;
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

light();
window.addEventListener("resize", () => goTo(current, false));
