// ---------------------------------------------------------------------------
// 작품 데이터
// 작가마다 works 배열에 작품을 추가하면 상세 보기에 자동으로 나타납니다.
// 첫 번째 작품이 대표작품입니다. medium(재료)은 비워 두면 표시되지 않습니다.
// ---------------------------------------------------------------------------
const artists = [
  {
    name: "강미정",
    works: [
      {
        title: "풍요를 꿈꾸며",
        src: "assets/kang-mijeong-abundance.jpeg",
        size: "65.1 × 53.0cm",
        medium: "",
        description: "가지마다 붉게 익은 사과와 푸른 잎사귀가 풍성한 자연의 기운을 전하는 작품입니다."
      },
      { title: "봄 「화개 花開」", src: "assets/kang-mijeong/spring-hwagae.jpeg", size: "", medium: "", description: "" },
      { title: "여름 「청풍 靑風」", src: "assets/kang-mijeong/summer-cheongpung.jpeg", size: "", medium: "", description: "" },
      { title: "가을 「단영 丹影」", src: "assets/kang-mijeong/autumn-danyeong.jpeg", size: "", medium: "", description: "" },
      { title: "겨울 「설야 雪野」", src: "assets/kang-mijeong/winter-seolya.jpeg", size: "", medium: "", description: "" }
    ]
  },
  {
    name: "강민영",
    works: [
      {
        title: "햇살의 흔적",
        src: "assets/kang-minyoung-sunlight.jpeg",
        size: "50 × 40cm",
        medium: "",
        description: "감나무 가지에 스며든 따뜻한 햇살과 오렌지빛 과실의 흔적을 담은 작품입니다."
      }
    ]
  },
  {
    name: "박정숙",
    works: [
      {
        title: "달콤한 계절",
        src: "assets/cropped/park-jeongsook-sweet-season-crop.jpeg",
        size: "90.9 × 72.7cm",
        medium: "",
        description: "수확의 계절을 목재 상자와 과일로 그려낸, 고요하지만 생기 있는 자연의 풍경입니다."
      }
    ]
  },
  {
    name: "심인희",
    works: [
      {
        title: "그대 그리고 나",
        src: "assets/sim-inhee-you-and-me.jpeg",
        size: "53.0 × 40.9cm",
        medium: "",
        description: "함께 피어 있는 장미와 부드러운 잎의 조화를 통해 가까운 이들의 온기를 느끼게 하는 작품입니다."
      }
    ]
  },
  {
    name: "이경희",
    works: [
      {
        title: "수줍게 피어나다",
        src: "assets/cropped/lee-gyeonghee-bloom-crop.jpeg",
        size: "53.0 × 45.5cm",
        medium: "",
        description: "연한 꽃잎과 초록 잎이 부드럽게 어우러진, 피어나는 순간의 설렘을 담은 작품입니다."
      }
    ]
  }
];

// ---------------------------------------------------------------------------
// 「색을 담다」
// 작가 상세 화면에서 작품의 주된 색을 읽어, 그 작품에 어울리는 단색 배경과 제목 색을 만듭니다.
// ---------------------------------------------------------------------------
const PAPER = [244, 241, 232];
const colorCache = new Map();

function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] :
    h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round((v + m) * 255));
}

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// 글자로 써도 읽히도록 배경과의 대비가 충분해질 때까지 어둡게 만듭니다.
function readableOn(rgb, background, ratio = 4.5) {
  const [h, s] = rgbToHsl(rgb);
  let l = rgbToHsl(rgb)[2];
  let out = rgb;
  while (contrast(out, background) < ratio && l > 0.05) {
    l -= 0.03;
    out = hslToRgb([h, Math.min(1, s * 1.04), l]);
  }
  return out;
}

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const css = (rgb, alpha) => alpha === undefined
  ? `rgb(${rgb.join(" ")})`
  : `rgb(${rgb.join(" ")} / ${alpha})`;
const hex = (rgb) => "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");

function readColors(img) {
  const key = img.currentSrc || img.src;
  if (colorCache.has(key)) return colorCache.get(key);
  const scale = 48 / Math.max(img.naturalWidth, img.naturalHeight);
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  let data;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return null; // file:// 등에서 캔버스 읽기가 막히면 기본 배경을 유지합니다.
  }

  const bins = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key) || { r: 0, g: 0, b: 0, n: 0 };
    bin.r += r; bin.g += g; bin.b += b; bin.n += 1;
    bins.set(key, bin);
  }

  let dominant = null;
  let vivid = null;
  for (const bin of bins.values()) {
    const rgb = [bin.r / bin.n, bin.g / bin.n, bin.b / bin.n].map(Math.round);
    const [, s, l] = rgbToHsl(rgb);
    const tonal = l < 0.14 || l > 0.9 ? 0.2 : 1;
    const c = { rgb, weight: bin.n * tonal, vividness: bin.n ** 0.5 * s * s * tonal };
    if (!dominant || c.weight > dominant.weight) dominant = c;
    if (!vivid || c.vividness > vivid.vividness) vivid = c;
  }

  // 배경: 작품의 주된 색을 밝고 차분하게 편 단색
  const [dh, ds] = rgbToHsl(dominant.rgb);
  const bg = hslToRgb([dh, Math.min(0.42, Math.max(0.16, ds * 0.7)), 0.88]);
  // 제목: 같은 색 계열을 깊게 가라앉힌 색
  const title = readableOn(hslToRgb([dh, Math.min(0.5, Math.max(0.2, ds)), 0.3]), bg, 7);
  const result = {
    bg,
    title,
    accent: readableOn(vivid.rgb, bg, 4.5),
    muted: mix(title, bg, 0.35),
    deep: mix(dominant.rgb, [18, 18, 16], 0.8)
  };
  colorCache.set(key, result);
  return result;
}

function whenLoaded(img) {
  return new Promise((resolve) => {
    if (img.complete && img.naturalWidth) return resolve(true);
    img.addEventListener("load", () => resolve(true), { once: true });
    img.addEventListener("error", () => resolve(false), { once: true });
  });
}

const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]
));

const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const defaultThemeColor = themeColorMeta ? themeColorMeta.content : "#f3eee6";

// ---------------------------------------------------------------------------
// 스크롤 등장 효과
// ---------------------------------------------------------------------------
const revealTargets = document.querySelectorAll(
  ".about-grid, .artist-row, .info-panel, .qr-panel"
);
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    entry.target.classList.toggle("is-visible", entry.isIntersecting);
  });
}, { threshold: 0.12 });

revealTargets.forEach((element) => {
  element.classList.add("scroll-reveal");
  revealObserver.observe(element);
});

// ---------------------------------------------------------------------------
// 첫 화면: 대표작품이 무작위 순서로 하나씩, 수채 물감처럼 번지며 나타납니다.
// 번지는 동안에만 SVG 필터를 쓰고, 다 번지면 필터를 떼어 그림만 남깁니다.
// ---------------------------------------------------------------------------
const hero = document.querySelector(".hero");
const bleedSvg = document.querySelector("#hero-bleed");
const heroCaption = document.querySelector("#hero-caption");
const SVG_NS = "http://www.w3.org/2000/svg";
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function shuffled(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function preload(src) {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  return (img.decode ? img.decode() : whenLoaded(img)).then(() => true, () => false);
}

function svgEl(name, attrs) {
  const el = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

if (hero && bleedSvg) {
  const HOLD = 6500;   // 한 작품이 머무는 시간
  const BLEED = 3600;  // 번지는 데 걸리는 시간
  const W = 500, H = 425;
  const works = shuffled(artists.map((a) => ({ name: a.name, title: a.works[0].title, src: a.works[0].src })));
  const noise = bleedSvg.querySelector("#bleed-noise");
  let index = 0;
  let layerId = 0;
  let timer = null;
  let running = false;
  let inView = true;

  setTimeout(() => hero.classList.add("is-open"), 2500);

  async function show(work) {
    running = true;
    await preload(work.src);
    hero.classList.add("is-open");

    const id = `bleed-mask-${layerId++}`;
    const group = svgEl("g", {});
    const image = svgEl("image", { href: work.src, x: 0, y: 0, width: W, height: H, preserveAspectRatio: "xMidYMid slice" });
    group.append(image);
    bleedSvg.setAttribute("aria-label", `${work.name}의 ${work.title}`);
    heroCaption.classList.add("is-hidden");

    const finish = () => {
      image.removeAttribute("mask");
      group.querySelectorAll("mask, .bleed-rim").forEach((el) => el.remove());
      // 아래에 깔린 이전 작품은 정리합니다.
      while (bleedSvg.querySelectorAll(":scope > g").length > 1) bleedSvg.querySelector(":scope > g").remove();
      heroCaption.innerHTML = `<b>${escapeHtml(work.name)}</b>${escapeHtml(work.title)}`;
      heroCaption.classList.remove("is-hidden");
      running = false;
      schedule();
    };

    if (reduceMotion.matches) {
      group.style.opacity = "0";
      group.style.transition = "opacity 1.2s ease";
      bleedSvg.append(group);
      requestAnimationFrame(() => { group.style.opacity = "1"; });
      setTimeout(finish, 1200);
      return;
    }

    // 물방울 세 개가 서로 다른 곳에 떨어져 번지다 하나로 이어집니다.
    noise.setAttribute("seed", String(1 + Math.floor(Math.random() * 90)));
    const cx = W * (0.3 + Math.random() * 0.4);
    const cy = H * (0.3 + Math.random() * 0.4);
    const drops = [
      { x: cx, y: cy, r: 390, delay: 0 },
      { x: W * (0.12 + Math.random() * 0.2), y: H * (0.15 + Math.random() * 0.7), r: 240, delay: 0.12 },
      { x: W * (0.68 + Math.random() * 0.2), y: H * (0.15 + Math.random() * 0.7), r: 240, delay: 0.22 }
    ];
    const mask = svgEl("mask", { id, maskUnits: "userSpaceOnUse", x: -100, y: -100, width: W + 200, height: H + 200 });
    const blobs = svgEl("g", { filter: "url(#bleed-edge)" });
    const rim = svgEl("g", { class: "bleed-rim", filter: "url(#bleed-edge)", fill: "none", stroke: "#5b4636", "stroke-width": 3 });
    const circles = drops.map((d) => {
      blobs.append(svgEl("circle", { cx: d.x, cy: d.y, r: 0, fill: "#fff" }));
      rim.append(svgEl("circle", { cx: d.x, cy: d.y, r: 0 }));
      return d;
    });
    mask.append(blobs);
    group.prepend(mask);
    image.setAttribute("mask", `url(#${id})`);
    group.append(rim);
    bleedSvg.append(group);

    const blobCircles = blobs.querySelectorAll("circle");
    const rimCircles = rim.querySelectorAll("circle");
    const start = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 1.7);
    const frame = (now) => {
      const t = Math.min(1, (now - start) / BLEED);
      circles.forEach((d, i) => {
        const k = ease(Math.max(0, Math.min(1, (t - d.delay) / (1 - d.delay))));
        const r = d.r * k;
        blobCircles[i].setAttribute("r", r.toFixed(1));
        rimCircles[i].setAttribute("r", r.toFixed(1));
      });
      rim.setAttribute("opacity", (0.28 * (1 - t)).toFixed(3));
      if (t < 1) requestAnimationFrame(frame);
      else finish();
    };
    requestAnimationFrame(frame);
  }

  function schedule() {
    clearTimeout(timer);
    if (!inView || document.hidden || works.length < 2) return;
    timer = setTimeout(next, HOLD);
  }

  function next() {
    if (running) return;
    index = (index + 1) % works.length;
    show(works[index]);
  }

  // 첫 화면이 보이지 않을 때는 쉬어 갑니다.
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView && !running) schedule(); else clearTimeout(timer);
  }, { threshold: 0.2 }).observe(bleedSvg);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !running) schedule(); else clearTimeout(timer);
  });

  show(works[0]);
}

// ---------------------------------------------------------------------------
// 작가 상세 보기: 작품마다 창이 하나씩 입체적으로 둘러서 있고,
// 손가락으로 돌리듯 넘깁니다. 가운데 창만 색을 띠고 옆 창은 흑백으로 바랩니다.
// ---------------------------------------------------------------------------
const dialog = document.querySelector("#work-dialog");
const ring = document.querySelector("#ring");
const ringDots = document.querySelector("#ring-dots");
const ringPrev = document.querySelector("#ring-prev");
const ringNext = document.querySelector("#ring-next");
let cards = [];
let current = 0;

function cardHtml(artist, work, i) {
  const img = `<div class="card-art"><img src="${work.src}" alt="${escapeHtml(artist.name)}의 ${escapeHtml(work.title)}" draggable="false"></div>`;
  // 대표작품: 그림 옆에 제목과 설명을 담습니다.
  if (i === 0) {
    const size = [work.size, work.medium].filter(Boolean).join(" · ");
    const note = artist.works.length === 1
      ? `<p class="card-note">${escapeHtml(artist.name)} 작가의 다른 작품이 곧 이곳에 함께 걸립니다.</p>` : "";
    return `
    <article class="ring-card is-lead" data-index="${i}" aria-label="${escapeHtml(work.title)}">
      ${img}
      <div class="card-copy">
        <p class="section-label">${escapeHtml(artist.name)} · 대표작품</p>
        <h2>${escapeHtml(work.title)}</h2>
        ${work.description ? `<p class="card-desc">${escapeHtml(work.description)}</p>` : ""}
        ${size ? `<p class="filename">${escapeHtml(size)}</p>` : ""}
        ${note}
      </div>
    </article>`;
  }
  // 그 밖의 작품: 그림을 창에 가득 담고, 아래에 작가와 작품명을 한 줄로.
  const size = [work.size, work.medium].filter(Boolean).join(" · ");
  return `
    <article class="ring-card is-plain" data-index="${i}" aria-label="${escapeHtml(work.title)}">
      ${img}
      <p class="card-caption"><b>${escapeHtml(artist.name)}</b><span>${escapeHtml(work.title)}</span>${size ? `<small>${escapeHtml(size)}</small>` : ""}</p>
    </article>`;
}

// 창마다 자기 작품의 색으로 칠합니다.
async function paintCard(card) {
  const img = card.querySelector("img");
  if (!(await whenLoaded(img))) return;
  const colors = readColors(img);
  if (!colors) return;
  card.colors = colors;
  card.style.setProperty("--card-bg", css(colors.bg));
  card.style.setProperty("--card-title", css(colors.title));
  card.style.setProperty("--card-accent", css(colors.accent));
  card.style.setProperty("--card-muted", css(colors.muted));
  if (Number(card.dataset.index) === current) applyBackdrop(card);
}

function applyBackdrop(card) {
  if (!card.colors) return;
  document.documentElement.style.setProperty("--art-backdrop", css(card.colors.deep, 0.82));
  if (themeColorMeta) themeColorMeta.content = hex(card.colors.deep);
}

// 옆 창까지의 거리: 창 너비의 일부만큼 비켜서 겹쳐 보이게 합니다.
function ringStep() {
  const width = cards[0] ? cards[0].offsetWidth : ring.clientWidth;
  return width * (window.innerWidth <= 780 ? 0.86 : 0.78);
}

// offset: 가운데에서 몇 칸 떨어졌는지 (드래그 중에는 소수)
function layout(drag = 0) {
  const narrow = window.innerWidth <= 780;
  const step = ringStep();
  cards.forEach((card, i) => {
    const o = i - current + drag;
    const a = Math.abs(o);
    const angle = Math.max(-70, Math.min(70, -o * 42));
    const depth = -Math.min(a, 3) * (narrow ? 180 : 260);
    card.style.transform =
      `translateX(${o * step}px) translateZ(${depth}px) rotateY(${angle}deg)`;
    card.style.opacity = a < 1 ? 1 - a * 0.5 : Math.max(0, 0.5 - (a - 1) * 0.35);
    card.style.filter = `grayscale(${Math.min(1, a * 1.2)}) brightness(${1 - Math.min(a, 1) * 0.08})`;
    card.style.zIndex = String(100 - Math.round(a * 10));
    const centered = i === current && drag === 0;
    card.classList.toggle("is-center", centered);
    card.setAttribute("aria-hidden", i === current ? "false" : "true");
  });
}

function goTo(index) {
  current = Math.max(0, Math.min(index, cards.length - 1));
  layout();
  ringDots.querySelectorAll("button").forEach((dot, i) => {
    dot.classList.toggle("is-active", i === current);
    dot.setAttribute("aria-current", i === current ? "true" : "false");
  });
  ringPrev.disabled = current === 0;
  ringNext.disabled = current === cards.length - 1;
  applyBackdrop(cards[current]);
}

// 끌어서 돌리기
let dragStart = null;
let dragDelta = 0;
let dragged = false;
ring.addEventListener("pointerdown", (event) => {
  if (cards.length < 2 || event.button !== 0) return;
  dragStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
  dragDelta = 0;
  dragged = false;
});
ring.addEventListener("pointermove", (event) => {
  if (!dragStart || event.pointerId !== dragStart.id) return;
  const dx = event.clientX - dragStart.x;
  if (!dragged) {
    if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(event.clientY - dragStart.y)) return;
    dragged = true;
    ring.classList.add("is-dragging");
    ring.setPointerCapture(event.pointerId);
  }
  const step = ringStep();
  dragDelta = dx / step;
  // 양 끝에서는 살짝만 끌리게 합니다.
  const edge = (current === 0 && dragDelta > 0) || (current === cards.length - 1 && dragDelta < 0);
  layout(edge ? dragDelta * 0.3 : dragDelta);
});
function endDrag(event) {
  if (!dragStart || (event && event.pointerId !== dragStart.id)) return;
  dragStart = null;
  ring.classList.remove("is-dragging");
  if (!dragged) return;
  const moves = Math.abs(dragDelta) > 0.18 ? -Math.sign(dragDelta) * Math.max(1, Math.round(Math.abs(dragDelta))) : 0;
  goTo(current + moves);
}
ring.addEventListener("pointerup", endDrag);
ring.addEventListener("pointercancel", endDrag);

ring.addEventListener("click", (event) => {
  if (dragged) { dragged = false; return; }
  const card = event.target.closest(".ring-card");
  if (!card) return dialog.close(); // 창 밖을 누르면 닫습니다.
  const index = Number(card.dataset.index);
  if (index !== current) goTo(index);
});

ringPrev.addEventListener("click", () => goTo(current - 1));
ringNext.addEventListener("click", () => goTo(current + 1));
dialog.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") goTo(current - 1);
  if (event.key === "ArrowRight") goTo(current + 1);
});
window.addEventListener("resize", () => { if (dialog.open) layout(); });

function openArtist(artist) {
  const many = artist.works.length > 1;
  dialog.classList.toggle("has-many", many);
  ring.classList.toggle("is-single", !many);
  ring.innerHTML = artist.works.map((work, i) => cardHtml(artist, work, i)).join("");
  cards = [...ring.children];
  ringDots.innerHTML = many
    ? artist.works.map((work, i) =>
        `<button type="button" aria-label="${escapeHtml(work.title)} 보기" data-index="${i}"></button>`).join("")
    : "";
  ringDots.querySelectorAll("button").forEach((dot) => {
    dot.addEventListener("click", () => goTo(Number(dot.dataset.index)));
  });
  current = 0;
  dialog.showModal();
  // 처음엔 창들이 가운데에 모여 있다가 둘러서며 펼쳐집니다.
  cards.forEach((card) => {
    card.style.transition = "none";
    card.style.transform = "translateZ(-400px)";
    card.style.opacity = "0";
  });
  requestAnimationFrame(() => {
    cards.forEach((card) => { card.style.transition = ""; });
    requestAnimationFrame(() => goTo(0));
  });
  cards.forEach(paintCard);
}

document.querySelectorAll(".artist-row").forEach((card, index) => {
  const count = artists[index].works.length;
  const label = card.querySelector(".artist-meta small");
  if (count > 1 && label) label.textContent += ` · 작품 ${count}점`;
  card.addEventListener("click", () => openArtist(artists[index]));
});

document.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () => {
  if (themeColorMeta) themeColorMeta.content = defaultThemeColor;
});

// ---------------------------------------------------------------------------
// 링크 복사 · QR
// ---------------------------------------------------------------------------
const copyLinkButton = document.querySelector("#copy-link");
copyLinkButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    copyLinkButton.textContent = "복사 완료";
  } catch {
    copyLinkButton.textContent = window.location.href;
  }
  setTimeout(() => {
    copyLinkButton.textContent = "링크 복사";
  }, 2500);
});

window.addEventListener("DOMContentLoaded", () => {
  if (window.QRCode) {
    new QRCode(document.querySelector("#qr-code"), {
      text: window.location.href,
      width: 180,
      height: 180,
      colorDark: "#1d1d1a",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.H
    });
  }
});

// ---------------------------------------------------------------------------
// 전시 서문: 갤러리 복도 걷기
// 서문 칸이 화면에 붙어 있는 동안, 스크롤한 만큼 복도를 걸어 들어갑니다.
// 양쪽 벽에 작품이 걸려 있고(누르면 작가 보기), 서문 문장이 공중에 떠 있다가 다가옵니다.
// 폰 부담을 줄이려고 작은 작품 이미지(assets/corridor)를 쓰고, 화면 근처에 왔을 때만 불러오며,
// 화면에 보일 때만 그립니다. 동작 줄이기 설정에서는 평범한 서문을 그대로 둡니다.
// ---------------------------------------------------------------------------
const about = document.querySelector("#about");
const canCorridor = about
  && !reduceMotion.matches
  && window.CSS && CSS.supports("transform-style", "preserve-3d");

if (canCorridor) {
  const ART = [
    // [작가 번호, 이미지, 작품명, 벽(L/R), 깊이]
    [0, "kang-mijeong-abundance", "풍요를 꿈꾸며", "L", 600],
    [1, "kang-minyoung-sunlight", "햇살의 흔적", "R", 820],
    [3, "sim-inhee-you-and-me", "그대 그리고 나", "L", 1300],
    [4, "lee-gyeonghee-bloom", "수줍게 피어나다", "R", 1800],
    [0, "kang-mijeong-autumn", "가을 「단영 丹影」", "L", 2050],
    [0, "kang-mijeong-summer", "여름 「청풍 靑風」", "R", 2600]
  ];
  const TEXT = [
    [350, '<p class="section-label">Exhibition Statement</p><h2>계절의 빛을<br>그림에 담다.</h2>', 1.25],
    [950, "<p>꽃은 피고 지며<br>나무는 계절을 품습니다.</p>", 1],
    [1550, "<p>오르빛 회원들이 바라본<br>일상의 풍경을 다섯 점의<br>작품으로 이어드립니다.</p>", 1],
    [2250, "<p>익어가는 과일의 빛,<br>햇살에 흔들리는 나뭇잎,<br>고요한 장미와 들꽃의<br>여백 속에서</p>", 1],
    [3080, "<p>기억과 따뜻함을<br>만나보시기 바랍니다.</p>", 1]
  ];
  const END = 3500;      // 끝 벽까지의 깊이
  const CAM_END = 2760;  // 마지막에 멈추는 자리
  const SEG = 400;       // 벽·바닥을 이 길이로 잘라, 지나친 조각은 숨깁니다.

  about.classList.add("is-corridor");
  const stage = document.createElement("div");
  stage.className = "corridor";
  stage.setAttribute("aria-hidden", "true");
  stage.innerHTML = `<div class="corridor-world"></div>
    <div class="corridor-progress"><i></i></div>
    <p class="corridor-hud">스크롤하면 복도를 따라 걸어 들어가요</p>`;
  about.append(stage);
  const world = stage.querySelector(".corridor-world");
  const dot = stage.querySelector(".corridor-progress i");
  const hud = stage.querySelector(".corridor-hud");

  let geo = null;
  let segments = [];
  let arts = [];
  let texts = [];
  let loaded = false;

  const place = (el, w, h, x, y, z, rot = "") => {
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.transform = `translate3d(${x - w / 2}px, ${y - h / 2}px, ${z}px) ${rot}`;
  };

  function build() {
    const W = stage.clientWidth || window.innerWidth;
    const H = stage.clientHeight || window.innerHeight;
    const P = Math.round(Math.max(W, H) * 0.45);
    const s = P / 380;                       // 깊이 단위
    const CW = Math.max(600, Math.min(W * 1.15, H * 1.15)); // 복도 폭
    const CH = Math.max(620, H * 0.74);      // 복도 높이
    const k = Math.max(1, Math.min(1.6, Math.min(W / 390, H / 700)));
    geo = { W, H, P, s, CW, CH };
    stage.style.perspective = `${P}px`;
    world.innerHTML = "";

    // 벽·바닥·천장 조각
    segments = [];
    // 첫 조각은 눈앞까지 이어 붙여, 넓은 화면에서도 복도 입구가 비어 보이지 않게 합니다.
    const count = Math.ceil(END / SEG);
    for (let i = -1; i < count; i += 1) {
      const len = i < 0 ? P * 0.9 : SEG * s;
      const near = i < 0 ? len : -i * len;
      const zc = near - len / 2;
      const add = (cls, w, h, x, y, rot) => {
        const el = document.createElement("div");
        el.className = cls;
        place(el, w, h, x, y, zc, rot);
        world.append(el);
        segments.push({ el, near });
      };
      add("c-wall", len + 1, CH, -CW / 2, 0, "rotateY(90deg)");
      add("c-wall", len + 1, CH, CW / 2, 0, "rotateY(-90deg)");
      add("c-floor", CW, len + 1, 0, CH / 2, "rotateX(90deg)");
      add("c-ceil", CW, len + 1, 0, -CH / 2, "rotateX(-90deg)");
    }

    // 끝 벽
    const end = document.createElement("div");
    end.className = "c-end";
    end.style.fontSize = `${18 * k * s}px`;
    end.style.paddingTop = `${CH * 0.25}px`;
    end.innerHTML = `<p class="section-label">Orbit Exhibition 2026</p><b>「색을 담다」</b>`;
    place(end, CW, CH, 0, 0, -END * s);
    world.append(end);

    // 작품
    const aw = 300 * (CH / 620), ah = 230 * (CH / 620);
    arts = ART.map(([artist, file, title, side, depth]) => {
      const el = document.createElement("button");
      el.type = "button";
      el.tabIndex = -1;
      el.className = "c-art";
      el.dataset.src = `assets/corridor/${file}.jpg`;
      el.innerHTML = `<span><b>${escapeHtml(artists[artist].name)}</b>${escapeHtml(title)}</span>`;
      const z = -depth * s;
      const x = side === "L" ? -CW / 2 + 2 : CW / 2 - 2;
      place(el, aw, ah, x, -CH * 0.05, z, side === "L" ? "rotateY(90deg)" : "rotateY(-90deg)");
      el.addEventListener("click", () => openArtist(artists[artist]));
      world.append(el);
      return { el, z };
    });
    if (loaded) loadImages();

    // 공중에 뜬 서문 문장
    texts = TEXT.map(([depth, html, size]) => {
      const el = document.createElement("div");
      el.className = "c-text";
      el.innerHTML = html;
      el.style.fontSize = `${24 * k * size * s}px`;
      const h2 = el.querySelector("h2");
      if (h2) h2.style.fontSize = "1.5em";
      const label = el.querySelector(".section-label");
      if (label) label.style.fontSize = "0.45em";
      const w = Math.min(CW * 0.9, 470 * k * s);
      place(el, w, 10, 0, -CH * 0.25, -depth * s);
      el.style.height = "auto";
      world.append(el);
      return { el, depth: depth * s };
    });
    update();
  }

  function loadImages() {
    loaded = true;
    arts.forEach(({ el }) => { el.style.backgroundImage = `url(${el.dataset.src})`; });
  }

  function progress() {
    const rect = about.getBoundingClientRect();
    const run = rect.height - stage.clientHeight;
    return Math.max(0, Math.min(1, -rect.top / run));
  }

  function update() {
    if (!geo) return;
    const { P, s } = geo;
    const p = progress();
    const cam = p * CAM_END * s;
    world.style.transform = `translateZ(${cam}px)`;
    // 눈 뒤로 지나간 조각은 숨깁니다(3D가 뒤집혀 보이는 것을 막고, 그릴 양도 줄입니다).
    const eye = -cam + P * 0.95;
    for (const seg of segments) {
      const hide = seg.near > eye;
      if (seg.hidden !== hide) { seg.el.style.visibility = hide ? "hidden" : ""; seg.hidden = hide; }
    }
    for (const art of arts) {
      const hide = art.z > -cam + P * 0.5;
      if (art.hidden !== hide) { art.el.style.visibility = hide ? "hidden" : ""; art.hidden = hide; }
    }
    for (const t of texts) {
      const d = (t.depth - cam) / s; // 기본 단위로 본 거리
      const o = d < 60 ? 0 : d < 220 ? (d - 60) / 160 : d > 850 ? 0 : 1 - Math.max(0, (d - 520) / 330);
      t.el.style.opacity = o.toFixed(3);
      t.el.style.visibility = o <= 0 ? "hidden" : "";
    }
    dot.style.top = `calc(${(p * 100).toFixed(2)}% - 4px)`;
    hud.style.opacity = p > 0.06 ? "0" : "1";
  }

  let ticking = false;
  let active = false;
  const onScroll = () => {
    if (!active || ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  // 가까이 오면 이미지를 불러오고, 보이는 동안만 그립니다.
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !loaded) loadImages();
  }, { rootMargin: "1200px 0px" }).observe(about);
  new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    if (active) update();
  }).observe(about);

  let resizeTimer = null;
  let lastSize = "";
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      // 폰 주소창이 접히는 정도의 높이 변화에는 다시 짓지 않습니다.
      const size = `${window.innerWidth}x${Math.round(window.innerHeight / 120)}`;
      if (size !== lastSize) { lastSize = size; build(); }
    }, 200);
  });
  lastSize = `${window.innerWidth}x${Math.round(window.innerHeight / 120)}`;
  build();
}
