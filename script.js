// 작품 데이터(artists)는 data.js에 있습니다. 전시 둘러보기 전용 작품(corridorOnly)은 여기서 뺍니다.
artists.forEach((a) => { a.works = a.works.filter((w) => !w.corridorOnly); });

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
  ".works .section-heading, .artist-row, .info-panel, .qr-panel"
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
// 첫 화면: 페이지를 열 때 고른 대표작품 하나가 물방울처럼 똑똑 떨어져 번지며 나타납니다.
// SVG 필터 대신 캔버스에 직접 그려 폰에서도 가볍게 돌아갑니다.
// ---------------------------------------------------------------------------
const hero = document.querySelector(".hero");
const bleedCanvas = document.querySelector("#hero-bleed");
const heroCaption = document.querySelector("#hero-caption");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
// 스크롤에 묶인 움직임을 브라우저가 화면 스크롤과 같은 박자로 직접 그리게 할 수 있는지(Safari 26+, Chrome 115+).
// 되면 CSS 스크롤 애니메이션으로, 안 되면 예전처럼 스크립트로 움직입니다. 스크립트로 움직이면 빠르게 스크롤할 때
// 위치 계산이 화면보다 한 박자 늦어 글씨가 떨려 보일 수 있습니다.
const scrollAnim = typeof CSS !== "undefined" && CSS.supports("animation-timeline: scroll()") && CSS.supports("animation-range: 0px 100px");
function setScrollAnimCss(id, css) {
  let el = document.getElementById(id);
  if (!el) { el = document.createElement("style"); el.id = id; document.head.appendChild(el); }
  el.textContent = css;
}
// 폰: 표지 제목이 화면 위로 가려지면 true. 이때 표지 글씨는 위로 올라가며 사라지고 서문 제목이 나타납니다.
let coverGone = false;

function preload(src) {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  return (img.decode ? img.decode() : whenLoaded(img)).then(() => img, () => null);
}

// 첫 화면 글씨: 위에서부터 차례로 떠오릅니다. 화면 밖에 있는 줄은 숨어 있다가
// 스크롤해서 화면에 들어올 때 같은 방식으로 떠오릅니다.
let heroTextStarted = false;
// 첫 화면(그림 번짐·제목 떠오르기) 진행 속도 배율
const INTRO_SPEED = 1.33;   // 그림 번짐이 1.2배일 때보다 0.2초 일찍 끝나게
function showHeroText() {
  if (heroTextStarted || !hero) return;
  heroTextStarted = true;
  hero.classList.add("show-text");
  const reveal = (els) => els.forEach((el, i) => {
    el.style.setProperty("--d", `${(i * 0.3 / INTRO_SPEED).toFixed(2)}s`);
    el.classList.add("is-in");
  });

  // 제목: 화면에 보이는 줄부터 위에서 차례로
  const titleItems = [...hero.querySelectorAll(".hero-eyebrow, .hero-line")];
  const io = new IntersectionObserver((entries) => {
    const entering = entries.filter((e) => e.isIntersecting).map((e) => e.target)
      .sort((a, b) => titleItems.indexOf(a) - titleItems.indexOf(b));
    entering.forEach((el) => io.unobserve(el));
    reveal(entering);
  }, { threshold: 0.35 });
  titleItems.forEach((el) => io.observe(el));

  // 표지 글씨의 움직임
  // - 제목 묶음은 스크롤을 따라 천천히 내려오는데, 스크롤 위치에 바로 붙지 않고 물에 뜬 듯
  //   부드럽게 뒤따라가 멈춥니다(스크롤을 빠르게 내려도 끊기지 않게).
  // - 부제부터는 스크롤 위치에 묶지 않고, 그림이 반쯤 가려지면 시간에 맞춰 위에서부터 차례로
  //   천천히 떠오릅니다. 초록 선은 부제가 다 떠오른 뒤 그어집니다.
  // - 서문 제목이 나타나면 표지 글씨는 천천히 위로 흐려지고, 되돌아가면 다시 나타납니다.
  const copyBlock = hero.querySelector(".hero-copy");
  const moreBlock = hero.querySelector(".hero-more");
  const moreItems = [...hero.querySelectorAll(".subtitle, .meta-line, .hero-more .primary-button")];
  const rule = hero.querySelector(".hero-rule");
  const heroArt = hero.querySelector(".hero-art");
  const STEP = 0.5 / INTRO_SPEED, FADE = 1.83;   // 줄 사이 간격(초), 한 줄이 떠오르는 시간(초)
  // 부제·기간·장소·버튼은 모두 같은 효과(아래에서 탄력 있게 올라오며 페이드인)로 나타납니다.
  // 초록 선은 부제가 나타나기 시작하고 0.5초 뒤에 빠르게 그어집니다.
  const revealItem = (i, delay = 0) => {
    const el = moreItems[i];
    el.style.setProperty("--d", `${delay.toFixed(2)}s`);
    el.classList.remove("sink");
    el.classList.add("is-in", i === 0 ? "rise" : "rise-soft");
    if (i === 0 && rule) {
      rule.classList.remove("sink");
      rule.style.setProperty("--d", `${(delay + 0.5).toFixed(2)}s`);
      rule.classList.add("is-in");
    }
  };
  const revealMore = () => moreItems.forEach((el, i) => revealItem(i, i * STEP));
  // PC: 스크롤과 상관없이, 제목에 이어 차례로 떠오릅니다.
  if (window.matchMedia("(min-width: 781px)").matches) {
    setTimeout(revealMore, 1200 / INTRO_SPEED);
    return;
  }

  const DRIFT = 0.53;                  // 글씨가 스크롤을 따라 내려오는 비율
  let driftMax = 90;
  const EARLY = 56;   // 부제·정보 줄이 나타나기 시작하는 시점을 앞당기는 스크롤 거리(px, 두 줄쯤)
  const PULL = 0, PULL_SPAN = 180;   // 위로 당겨 올라가는 움직임 없음: 따라 내려오기가 끝나면 스크롤 속도 그대로
  let artEnd = 0;
  const ramp = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
  const smooth01 = (v) => { v = ramp(v); return v * v * (3 - 2 * v); };
  // 꺾이는 곳 없이 부드럽게 꺾이는 min(무릎 폭 k 안에서 곡선으로 이어짐)
  const softMin = (a, b, k) => { const h = Math.abs(a - b); return h >= k ? Math.min(a, b) : Math.min(a, b) - ((k - h) ** 2) / (4 * k); };
  const driftAt = (y) => softMin(softMin(y, artEnd, 160) * DRIFT, driftMax, 90) - PULL * smooth01((y - artEnd * 0.85) / PULL_SPAN);
  const titleEl = hero.querySelector("h1");
  let titleEnd = 0, btnEnd = 0;   // btnEnd: 표지 버튼 아래 끝(움직임 없을 때의 문서 위치)
  const fadeAt = (y) => { const vh = window.innerHeight, b = btnEnd - y + infoAt(y); return (vh * 0.5 - b) / Math.max(120, vh * 0.5 - 60); };   // 버튼 아래 끝이 화면 가운데를 지나면 흐려지기 시작해 화면 위 60px 지점에서 다 사라짐
  // 부제부터는 첫 화면 아래(G px 더 아래)에 놓여 있다가, 화면 아래 3분의 1 지점까지 올라왔을 때 떠오릅니다.
  // 그동안 제목은 부제 쪽으로 끌려 내려와 그 자리에서 만나고, 그다음부터는 둘이 함께 이전과 같이 움직입니다.
  // 전시 정보(기간·장소·버튼)도 같은 방식입니다. 부제보다 G2 px 더 아래에 있다가 스크롤하면 올라오고,
  // 그동안 제목·부제 묶음은 정보 쪽으로 끌려 내려와 만나며, 그다음부터 모두 함께 움직입니다.
  let G = 0, yos = 0, yMeet = 0, itemAt = [];
  let G2 = 0, y2s = 0, yMeet2 = 2;
  const about = document.querySelector("#about");
  const info = hero.querySelector(".hero-info");
  const after = (y) => driftAt(y - G - G2) + G2;   // 정보와 만난 뒤
  const lerpAt = (y, y0, v0, y1, v1) => v0 + (v1 - v0) * ((y - y0) / Math.max(1, y1 - y0));
  // 기본 움직임(직선 구간: 처음 → 부제와 만남 → 정보와 만남 → 그 뒤)
  const linCopy = (y) => (y < yMeet ? (driftAt(yos) + G) * (y / yMeet)
    : y < yMeet2 ? lerpAt(y, yMeet, driftAt(yos) + G, yMeet2, driftAt(y2s) + G + G2) : after(y) + G);
  // 부제는 제목보다 먼저(yT에서) 제목 아래 제자리에 붙고, 그 자리에서 떠오릅니다. 제목의 움직임은 그대로입니다.
  let yT = 1;
  // (고르게 펴는 창의 절반만큼 일찍 붙여, 떠오르기 시작할 때 이미 제자리에 있게 합니다.)
  const linMore = (y) => linCopy(y) - G * Math.min(1, y / Math.max(1, yT - SMOOTH_W / 2));
  // 전시 정보도 부제와 같은 때 부제 아래 제자리에 붙어, 부제와 함께 같은 효과로 떠오릅니다.
  const linInfo = (y) => linMore(y) + G2 * (1 - Math.min(1, y / Math.max(1, yT - SMOOTH_W / 2)));
  // 구간이 바뀌는 곳에서 속도가 '덜컥' 바뀌지 않도록, 위 직선 움직임을 스크롤 SMOOTH_W px 폭으로 고르게 펴 줍니다
  // (이동 평균). 속도는 앞뒤 구간 사이에서 서서히 바뀌고, 어느 구간보다 빨라지거나 거꾸로 가지 않습니다.
  const SMOOTH_W = 260, TAB_STEP = 2;
  let tabEnd = 0, tabs = null;
  const buildTabs = () => {
    tabEnd = yMeet2 + SMOOTH_W * 2;
    const n = Math.ceil(tabEnd / TAB_STEP) + 1;
    tabs = [linCopy, linMore, linInfo].map((fn) => {
      const pre = new Float64Array(n + 1);
      for (let k = 0; k < n; k += 1) pre[k + 1] = pre[k] + fn(k * TAB_STEP);
      return pre;
    });
  };
  const smoothAt = (which, fn, y) => {
    if (!tabs || y >= tabEnd - SMOOTH_W) return fn(y);
    const yy = Math.max(0, y);
    const r = Math.min(SMOOTH_W / 2, yy);   // 맨 위에서는 창을 줄여 첫 화면 위치는 그대로
    const a = Math.round((yy - r) / TAB_STEP), b = Math.round((yy + r) / TAB_STEP);
    const pre = tabs[which];
    return (pre[b + 1] - pre[a]) / (b - a + 1);
  };
  // 표지 글씨는 스크롤을 따라 세 줄쯤(FOLLOW px)만 내려온 뒤 스크롤 그대로 올라갑니다. 부제·정보도 같이 붙어 움직입니다.
  // 사라질 때는 위로 흐려지기만 합니다.
  const STATIC = true, FOLLOW = 84;
  const followAt = (y) => (y <= 0 ? 0 : softMin(y * DRIFT, FOLLOW, 70));
  const copyAt = (y) => (STATIC ? followAt(y) : smoothAt(0, linCopy, y));
  const moreAt = (y) => (STATIC ? followAt(y) : smoothAt(1, linMore, y));
  const infoAt = (y) => (STATIC ? followAt(y) : smoothAt(2, linInfo, y));
  const INFO_SPAN = 150;
  const INFO_EASE = (v) => 1 - (1 - v) ** 2;
  const RULE_SPAN = 120;
  const SUB_RISE = 48;
  let subEnd = 1;
  const measure = () => {
    tabs = null;
    copyBlock.style.transform = moreBlock.style.transform = "";
    if (info) info.style.transform = "";
    // CSS 스크롤 애니메이션이 걸려 있으면 잠시 끄고 잽니다.
    [copyBlock, moreBlock, info, rule, heroArt, ...moreItems].forEach((el) => { if (el) el.style.animation = "none"; });
    if (heroArt) heroArt.style.transform = "";
    moreItems.forEach((el) => { el.style.translate = el.style.filter = ""; });
    moreBlock.style.paddingTop = "";
    if (about) about.style.marginTop = "";
    const sy = window.scrollY, vh = window.innerHeight;
    const lastEl = moreItems[moreItems.length - 1].getBoundingClientRect().bottom;
    // 전시 정보를 두 줄 내린 만큼(drop)은 빼고 재서, 글씨가 따라 내려오는 양은 이전과 같게 둡니다.
    const meta = hero.querySelector(".hero-meta");
    const drop = meta ? parseFloat(getComputedStyle(meta).marginTop) || 0 : 0;
    driftMax = Math.max(60, (hero.getBoundingClientRect().bottom - lastEl - 40 + drop) * 0.8);
    artEnd = document.querySelector(".hero-art").getBoundingClientRect().bottom + sy;
    titleEnd = titleEl.getBoundingClientRect().bottom + sy;
    btnEnd = lastEl + sy;
    const subTop = moreItems[0].getBoundingClientRect().top + sy;
    const stTop0 = about ? about.getBoundingClientRect().top + sy : 0;
    // 이전 배치에서 부제 윗끝이 화면 아래 3분의 1 지점에 닿던 스크롤 위치
    yos = 0;
    while (yos < 20000 && subTop - yos + driftAt(yos) > vh * (2 / 3)) yos += 2;
    // 첫 화면에서 부제가 보이지 않을 만큼 아래로
    G = STATIC ? 0 : Math.max(0, Math.round(vh + 30 - subTop));
    yMeet = Math.max(1, yos + G);
    // 전시 정보: 화면 높이의 28%만큼 더 아래에 두고, 이전 배치에서 정보가 떠오르던 자리에 닿을 때(y2s) 묶음과 만납니다.
    G2 = 0; yMeet2 = yMeet + 1;
    if (info) {
      const infoTop = info.getBoundingClientRect().top + sy;
      G2 = STATIC ? 0 : Math.round(vh * 0.28);
      y2s = yos + 40;
      while (y2s < 20000 && infoTop - y2s + driftAt(y2s) > vh * 0.74 + drop) y2s += 2;
      yMeet2 = y2s + G + G2;
    }
    // 부제가 떠오르는 때: 제목 윗끝이 화면 위에서 57% 지점까지 내려왔을 때
    const titleTop = titleEl.getBoundingClientRect().top + sy;
    yT = 2;
    while (yT < 20000 && titleTop - yT + (STATIC ? copyAt(yT) : linCopy(yT)) > vh * 0.57) yT += 2;
    buildTabs();
    // 각 줄(부제·기간·장소·버튼)은 그 줄 윗끝이 화면 아래 5분의 1 지점에 닿을 때 떠오르기 시작합니다.
    // 전시 정보(기간·장소·버튼)는 조금 더 올라온 화면 아래 4분의 1 지점(0.74)에서 시작해, 부제와 한 박자 떨어져 나타납니다.
    itemAt = moreItems.map((el, i) => {
      const top = el.getBoundingClientRect().top + sy;
      // 정보 줄은 내려간 만큼(drop) 더 아래 위치에서 뜨기 시작합니다. 그래서 나타나는 스크롤 시점은 이전과 같습니다.
      const line = i === 0 ? 0.8 : 0.74 + drop / vh;
      let y = 0;
      const at = i === 0 ? moreAt : infoAt;
      while (y < 20000 && top + G - y + at(y) > vh * line) y += 2;
      // 모든 줄을 스크롤 두 줄(56px)만큼 일찍 시작합니다.
      return Math.max(1, y - EARLY);
    });
    // 부제와 전시 정보(기간·장소·버튼)는 모두 같은 때(제목이 화면 57% 지점에 올 때) 함께 떠오릅니다.
    itemAt = itemAt.map(() => yT);
    // 부제는 아래에서 SUB_RISE px 올라오며 나타나, 제목이 이전에 만나던 높이의 0.8배 지점에 왔을 때 제목 아래 제자리에 닿습니다.
    const titleAt = (y) => titleTop - y + copyAt(y);
    const meetOld = titleAt(yT + INFO_SPAN) * 0.8;
    subEnd = yT + INFO_SPAN;
    while (subEnd < 20000 && titleAt(subEnd) > meetOld) subEnd += 2;
    moreBlock.style.paddingTop = `${(parseFloat(getComputedStyle(moreBlock).paddingTop) || 0) + G}px`;
    // 늘어난 만큼 서문도 정확히 G만큼 아래로(모든 타이밍이 G만큼 뒤로 밀림)
    if (about) {
      const stTop1 = about.getBoundingClientRect().top + window.scrollY;
      const base = parseFloat(getComputedStyle(about).marginTop) || 0;
      // 정보가 G2만큼 늦게 합쳐지므로 서문도 G2만큼 더 내려, 버튼과 서문 사이 간격은 그대로 둡니다.
      about.style.marginTop = `${(base + stTop0 + G + G2 - stTop1).toFixed(0)}px`;
      // 서문 위로 번지는 그림이 표지의 전시 정보(버튼)와 겹치지 않도록, 필요한 만큼 서문을 더 아래로 둡니다.
      // (버튼이 마지막으로 머무는 자리 + 사라지며 내려가는 거리의 절반 + 28px 여유 아래에서 그림이 시작)
      const btn = moreItems[moreItems.length - 1];
      const label = about.querySelector(".section-label");
      if (btn && label) {
        const sy2 = window.scrollY;
        const btnLate = btn.getBoundingClientRect().bottom + sy2 + after(1e5) + SUB_RISE * 0.5;
        const labMid = label.getBoundingClientRect().top + sy2 + label.offsetHeight * 0.5;
        const artH = statementArtH();
        // 겹치지 않을 만큼에 더해, 그림부터 서문 전체를 세 줄쯤(84px) 더 아래로 둡니다.
        const extra = Math.max(0, Math.ceil(btnLate + 28 - (labMid - artH))) + 84;
        if (extra > 0) about.style.marginTop = `${(parseFloat(about.style.marginTop) || 0) + extra}px`;
      }
    }
    [copyBlock, moreBlock, info, rule, heroArt, ...moreItems].forEach((el) => { if (el) el.style.animation = ""; });
    if (typeof buildHeroAnim === "function") buildHeroAnim();
    window.dispatchEvent(new Event("herolayout"));
  };
  measure();
  if (reduceMotion.matches) { revealMore(); return; }

  // 표지 글씨가 사라지는 정도는 시간이 아니라 스크롤 위치로 정합니다(튕기지 않고 스크롤을 그대로 따라감).
  // 제목 아래 끝이 화면 위에서 FADE_FROM px 지점에 오면 흐려지기 시작해, FADE_SPAN px 더 올라가면 다 사라집니다.
  // 표지 글씨가 사라질 때: 부제가 나타날 때와 같은 효과를 반대로(SUB_RISE px 아래로 내려가며 흐려짐). 스크롤 속도 그대로 올라가는 위에 더해집니다.
  const LIFT = 0, FADE_FROM = 160, FADE_SPAN = 340;   // 위치는 그대로, 화면 위로 벗어날 때 흐려지기만
  const ease = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));
  // 전시 정보 줄: 각 줄이 떠오르기 시작하는 스크롤 위치(itemAt)부터 INFO_SPAN px 스크롤하는 동안 다 떠오릅니다.
  const RULE_AT = () => Math.max(itemAt[0] + 60, subEnd - RULE_SPAN);   // 초록 선: 부제가 거의 다 올라왔을 때 그어져 부제와 함께 끝남
  let faded = false, curC = 0, curM = 0, curI = 0, curO = 1, running = false, lastT = 0;
  // CSS 스크롤 애니메이션: 위 움직임(따라 내려옴·끌려 내려옴·위로 흐려짐)을 스크롤 위치별로 미리 계산해 키프레임으로 넘깁니다.
  var buildHeroAnim = () => {
    if (!scrollAnim) return;
    const vh = window.innerHeight;
    let end = yMeet2 + 200;
    while (end < 20000 && ease(fadeAt(end)) < 1) end += 20;
    end += 40;
    const STEP = 8, kc = [], km = [], ki = [], ka = [];
    end = Math.ceil(end / STEP) * STEP;   // 마지막 키프레임(100%)이 꼭 들어가도록
    for (let y = 0; y <= end; y += STEP) {
      const pct = ((y / end) * 100).toFixed(3);
      const f = ease(fadeAt(y));
      const op = (1 - f).toFixed(3);
      const c = copyAt(y) - LIFT * f, m = moreAt(y) - LIFT * f, i = infoAt(y) - LIFT * f;
      kc.push(`${pct}%{transform:translate3d(0,${c.toFixed(1)}px,0);opacity:${op}}`);
      ka.push(`${pct}%{transform:translate3d(0,${c.toFixed(1)}px,0)}`);
      km.push(`${pct}%{transform:translate3d(0,${m.toFixed(1)}px,0);opacity:${op}}`);
      ki.push(`${pct}%{transform:translate3d(0,${(i - m).toFixed(1)}px,0)}`);
    }
    // 부제·기간·장소·버튼은 모두 같은 효과(살짝 떠오르며 또렷해짐)를 스크롤 위치에 묶어서. 초록 선은 부제 다음에 그어짐.
    const infoRules = moreItems.map((el, j) => {
      el.classList.add(`hero-si-${j}`);
      const a = itemAt[j];
      return `.hero-si-${j}{animation:sub-in linear both;animation-timeline:scroll(root block);animation-range:${a}px ${subEnd}px;}`;
      return `.hero-si-${j}{animation:info-in cubic-bezier(.33,.66,.5,1) both;animation-timeline:scroll(root block);animation-range:${a}px ${a + INFO_SPAN}px;}`;
    }).join("") + (rule ? `.hero-rule{animation:rule-in cubic-bezier(.45,0,.3,1) both;animation-timeline:scroll(root block);animation-range:${RULE_AT()}px ${RULE_AT() + RULE_SPAN}px;}` : "");
    const infoKeys = "@keyframes info-in{from{opacity:0;translate:0 22px}to{opacity:1;translate:none}}"
      + `@keyframes sub-in{0%{opacity:0;translate:0 ${SUB_RISE}px;animation-timing-function:cubic-bezier(.3,.5,.6,1)}50%{opacity:1;translate:0 ${Math.round(SUB_RISE * 0.35)}px;animation-timing-function:cubic-bezier(.4,0,.6,1)}100%{opacity:1;translate:none}}`
      + "@keyframes rule-in{from{opacity:1;transform:scaleX(0)}to{opacity:1;transform:scaleX(1)}}";
    const run = (name) => `animation:${name} linear both;animation-timeline:scroll(root block);animation-range:0px ${end}px;`;
    setScrollAnimCss("hero-scroll-anim", `@keyframes hero-copy-k{${kc.join("")}}@keyframes hero-more-k{${km.join("")}}@keyframes hero-info-k{${ki.join("")}}@keyframes hero-art-k{${ka.join("")}}${infoKeys}`
      + `@media (max-width:780px){.hero-copy{${run("hero-copy-k")}}.hero-more{${run("hero-more-k")}}.hero-info{${run("hero-info-k")}}.hero-art{${run("hero-art-k")}}${infoRules}}`);
    copyBlock.style.transform = moreBlock.style.transform = copyBlock.style.opacity = moreBlock.style.opacity = "";
    if (info) info.style.transform = "";
    void vh;
  };
  buildHeroAnim();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - (lastT || now)) / 1000);
    lastT = now;
    const y = window.scrollY;
    if (!scrollAnim) {
      // 부제·기간·장소·버튼과 초록 선은 시간이 아니라 스크롤 위치로 나타납니다(CSS가 맡지 못하면 여기서).
      moreItems.forEach((el, i) => {
        const span = Math.max(1, subEnd - itemAt[i]);
        const v = INFO_EASE(Math.max(0, Math.min(1, (y - itemAt[i]) / span)));
        el.style.opacity = Math.min(1, v / 0.75).toFixed(3);
        el.style.translate = v < 1 ? `0 ${((1 - v) * SUB_RISE).toFixed(1)}px` : "none";
      });
      if (rule) {
        const r = smooth01((y - RULE_AT()) / RULE_SPAN);
        rule.style.opacity = "1";
        rule.style.transform = `scaleX(${r.toFixed(3)})`;
      }
    }
    // 표지 제목이 화면 위쪽에 가까워지면, 표지 글씨 전체가 스크롤에 맞춰 조금씩 위로 올라가며 흐려집니다.
    // 스크롤을 되돌리면 같은 길을 거꾸로 따라 다시 나타납니다.
    const titleBottom = titleEnd - y + copyAt(y);
    const gone = faded ? titleBottom < 40 : titleBottom < 0;
    if (gone !== faded) {
      faded = coverGone = gone;
      window.dispatchEvent(new Event("covergone"));
    }
    const f = ease(fadeAt(y));
    const tC = copyAt(y) - LIFT * f;
    const tM = moreAt(y) - LIFT * f;
    const tI = infoAt(y) - LIFT * f;
    const tO = 1 - f;
    if (scrollAnim) { running = false; lastT = 0; return; }   // 움직임은 CSS가 맡습니다
    // 목표 위치로 부드럽게 다가갑니다(물에 뜬 듯 살짝만 뒤따름).
    const k = 1 - Math.exp(-dt * 6);
    curC += (tC - curC) * k;
    curM += (tM - curM) * k;
    curI += (tI - curI) * k;
    curO += (tO - curO) * k;
    if (Math.abs(tC - curC) < 0.2) curC = tC;
    if (Math.abs(tM - curM) < 0.2) curM = tM;
    if (Math.abs(tI - curI) < 0.2) curI = tI;
    if (Math.abs(tO - curO) < 0.003) curO = tO;
    copyBlock.style.opacity = moreBlock.style.opacity = curO < 1 ? curO.toFixed(3) : "";
    copyBlock.style.transform = curC ? `translate3d(0,${curC.toFixed(2)}px,0)` : "";
    if (heroArt) heroArt.style.transform = copyBlock.style.transform;   // 그림도 제목과 같은 거리만큼 함께 내려옵니다
    moreBlock.style.transform = curM ? `translate3d(0,${curM.toFixed(2)}px,0)` : "";
    if (info) {
      const rel = curI - curM;   // 부제 묶음 기준으로 정보가 더 내려가 있는 거리
      info.style.transform = Math.abs(rel) > 0.05 ? `translate3d(0,${rel.toFixed(2)}px,0)` : "";
    }
    if (curC !== tC || curM !== tM || curI !== tI || curO !== tO) requestAnimationFrame(frame);
    else { running = false; lastT = 0; }
  };
  const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
  window.addEventListener("scroll", kick, { passive: true });
  // 폰 주소창이 나타나고 사라질 때(높이만 바뀔 때)는 다시 재지 않아 글씨가 튀지 않게 합니다.
  let lastW = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    measure(); kick();
  });
  kick();
}

if (hero && bleedCanvas) {
  // 설계 좌표(500×425)에서 물방울 자리를 정하고, 실제 화면 크기에 '꽉 채우기'로 맞춥니다.
  const W = 500, H = 425;
  // 페이지를 열 때마다 대표작품 하나를 무작위로 골라 그대로 둡니다.
  const pick = artists[Math.floor(Math.random() * artists.length)];
  window.heroArtist = pick.name;   // 서문의 번지는 그림은 표지와 다른 작품으로 고릅니다.
  const work = { name: pick.name, title: pick.works[0].title, src: pick.works[0].src };

  // 그림을 끝내 불러오지 못해도 글씨는 보이도록 합니다.
  setTimeout(() => hero.classList.add("is-open"), 2500);
  setTimeout(showHeroText, 6500);

  // 물방울이 여러 곳에 똑, 똑 떨어져 번지다가 서로 맞닿으면 하나로 합쳐집니다.
  // at: 떨어지는 때(초), r: 다 번졌을 때 크기(설계 좌표). 처음 네 방울은 천천히, 그다음은 여기저기 잇달아 떨어집니다.
  // 다 번지고 나면 위와 양옆은 그림이 가득하고, 아래 가장자리는 물이 번진 모양 그대로 남습니다.
  const rand = (a, b) => a + Math.random() * (b - a);
  // 큰 물방울 세 개가 차례로 떨어져 번지다가 맞닿아 하나로 합쳐집니다.
  const DROPS = [
    { x: 135, y: 115, r: 190, at: 0 },
    { x: 375, y: 135, r: 190, at: 0.4 },
    { x: 250, y: 240, r: 150, at: 0.8 }
  ];
  const SPREAD = 1.7;      // 한 방울이 다 번지는 데 걸리는 시간(초)
  const END = Math.max(...DROPS.map((d) => d.at)) + SPREAD;
  const TEXT_AT = 0.71; // 그림이 번지기 시작한 지 0.71초(실제 약 0.59초) 뒤에 제목이 위에서부터 떠오릅니다(그림 진행과 무관한 고정 시간).

  // 물 번짐의 고르지 않은 결: 부드러운 물결 몇 개를 겹쳐 종이에 스미는 정도를 바꿉니다.
  const grain = Array.from({ length: 6 }, (_, i) => ({
    fx: rand(0.012, 0.05) * (i < 4 ? 1 : 2.4),
    fy: rand(0.012, 0.05) * (i < 4 ? 1 : 2.4),
    px: rand(0, 6.3),
    py: rand(0, 6.3),
    amp: i < 4 ? 0.14 : 0.05
  }));

  // 방울이 종이에 닿는 순간 작게 퍼지고(톡), 그다음 물이 스며들듯 천천히 넓어집니다.
  const spread = (u) => {
    if (u <= 0) return 0;
    if (u < 0.06) return (u / 0.06) * 0.22;
    const v = (u - 0.06) / 0.94;
    return 0.22 + 0.78 * (1 - Math.pow(1 - Math.min(1, v), 2.3));
  };

  // 작품 색은 표지와 페이지 배경의 물감 얼룩에 씁니다.
  const soft = (rgb, l = 0.7) => {
    const [h, sat] = rgbToHsl(rgb);
    return css(hslToRgb([h, Math.min(0.68, Math.max(0.35, sat)), l]));
  };

  // 가벼운 방식: 작은 캔버스에 물방울 모양을 칠해 가장자리가 부드럽게 퍼지도록 키워 깔고,
  // 그 모양 안에만 그림을 그립니다. 번짐이 끝나면 더 그리지 않습니다.
  const ctx = bleedCanvas.getContext("2d");
  const maskCanvas = document.createElement("canvas");
  const mctx = maskCanvas.getContext("2d");
  const paper = document.createElement("canvas");
  let img = null;
  let size = null;
  let noise = null;
  let maskData = null;

  function fit(maxDpr = 1.5) {
    const rect = bleedCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const cw = Math.max(1, Math.round(rect.width * dpr));
    const ch = Math.max(1, Math.round(rect.height * dpr));
    bleedCanvas.width = cw;
    bleedCanvas.height = ch;
    maskCanvas.width = Math.max(1, Math.round(cw / 5));
    maskCanvas.height = Math.max(1, Math.round(ch / 5));
    const scale = Math.max(cw / W, ch / H);
    size = { cw, ch, scale, ox: (cw - W * scale) / 2, oy: (ch - H * scale) / 2 };
    // 물 번짐 결을 작은 마스크 크기에 맞춰 한 번만 계산해 둡니다.
    const mw = maskCanvas.width, mh = maskCanvas.height, m = mw / cw;
    noise = new Float32Array(mw * mh);
    for (let y = 0; y < mh; y += 1) {
      for (let x = 0; x < mw; x += 1) {
        const dx = (x / m - size.ox) / scale, dy = (y / m - size.oy) / scale;
        let n = 1;
        for (const g of grain) n += g.amp * Math.sin(dx * g.fx + g.px) * Math.sin(dy * g.fy + g.py);
        noise[y * mw + x] = n;
      }
    }
    maskData = mctx.createImageData(mw, mh);
    // 그림은 화면 크기에 맞춰 한 번만 줄여 두고, 매 프레임에는 그대로 옮겨 그립니다.
    paper.width = cw;
    paper.height = ch;
    const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
    paper.getContext("2d").drawImage(img, (cw - iw) / 2, (ch - ih) / 2, iw, ih);
  }

  // 방울마다 둘레로 갈수록 옅어지는 물기를 더해, 물기가 일정 이상인 곳에 그림이 스며듭니다.
  // 가까운 방울끼리는 물기가 합쳐져 자연스럽게 이어지고, 경계는 물 많은 붓처럼 흐릿하게 남습니다.
  const REACH = 1.7;                                 // 방울 크기의 몇 배까지 물기가 닿는지
  const LEVEL = Math.pow(1 - 1 / (REACH * REACH), 2); // 방울 한 개의 가장자리 물기
  const LO = LEVEL * 0.5, HI = LEVEL * 1.35;         // 이 사이가 흐릿한 가장자리
  function draw(sec) {
    const { cw, ch, scale, ox, oy } = size;
    const mw = maskCanvas.width, mh = maskCanvas.height, m = mw / cw;
    const live = [];
    for (const d of DROPS) {
      const g = spread((sec - d.at) / SPREAD);
      if (g <= 0) continue;
      const reach = d.r * g * scale * m * REACH;
      live.push({ x: (ox + d.x * scale) * m, y: (oy + d.y * scale) * m, rr: reach * reach });
    }
    const px = maskData.data;
    for (let y = 0; y < mh; y += 1) {
      for (let x = 0; x < mw; x += 1) {
        let field = 0;
        for (const d of live) {
          const dx = x - d.x, dy = y - d.y;
          const q = (dx * dx + dy * dy) / d.rr;
          if (q < 1) field += (1 - q) * (1 - q);
        }
        const i = y * mw + x;
        const v = (field * noise[i] - LO) / (HI - LO);
        px[i * 4 + 3] = v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * v * (3 - 2 * v) * 255);
      }
    }
    mctx.putImageData(maskData, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, cw, ch);
    // 번지는 동안은 빠른 확대로, 마지막 한 장만 곱게 확대합니다.
    ctx.imageSmoothingQuality = sec >= END ? "high" : "low";
    ctx.drawImage(maskCanvas, 0, 0, cw, ch);
    ctx.globalCompositeOperation = "source-in";
    ctx.drawImage(paper, 0, 0);
    ctx.globalCompositeOperation = "source-over";
  }

  async function show() {
    img = await preload(work.src);
    if (!img) { hero.classList.add("is-open"); showHeroText(); return; }
    const colors = readColors(img);
    if (colors) {
      const root = document.documentElement.style;
      root.setProperty("--wash-1", soft(colors.accent));
      root.setProperty("--wash-2", soft(colors.title));
      root.setProperty("--wash-3", soft(colors.deep));
    }
    hero.classList.add("is-open");
    bleedCanvas.setAttribute("aria-label", `${work.name}의 ${work.title}`);
    fit();

    let done = false;
    const finish = () => {
      done = true;
      // 번지는 동안은 가볍게 그리고, 다 번진 뒤에 한 번만 선명하게 다시 그립니다.
      fit(3);
      draw(END);
      heroCaption.innerHTML = `<b>${escapeHtml(work.name)}</b>${escapeHtml(work.title)}`;
      heroCaption.classList.remove("is-hidden");
    };
    // 화면 크기가 바뀌면 다 번진 모양으로 다시 그립니다.
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (done) { fit(3); draw(END); } }, 150);
    });

    if (reduceMotion.matches) {
      showHeroText();
      finish();
      return;
    }

    const start = performance.now();
    const frame = (now) => {
      const sec = (now - start) / 1000 * INTRO_SPEED;   // 첫 화면 효과는 1.2배 빠르게
      draw(Math.min(sec, END));
      if (sec > TEXT_AT) showHeroText();
      if (sec < END) requestAnimationFrame(frame);
      else finish();
    };
    requestAnimationFrame(frame);
  }

  show();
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
// 전시 서문: 수채 물감이 번진 바탕 한가운데, 하얗게 번져 남은 자리에 서문을 씁니다.
// 서문 칸이 화면에 들어오는 만큼 첫 화면 작품 색의 물감이 번지고,
// 문장은 흐릿한 분홍빛에서 또렷한 먹색으로 한 줄씩 떠오릅니다.
// 물감은 칸 크기의 1/6로 계산해 부드럽게 늘려 깔고, 번짐이 바뀔 때만 다시 그립니다.
// ---------------------------------------------------------------------------
// 서문 진행도(0~1): 서문 제목이 화면 아래 3분의 1 지점에 닿을 때 0, 서문 글 묶음의 가운데가 화면 가운데에 올 때 1.
// 표지 글씨가 사라지는 때와 서문 글이 드러나는 때를 이 값 하나로 맞춥니다.
// 폰: 서문은 화면에 고정된 채(그림·제목·본문이 한 화면에) 본문이 한 줄씩 나타날 때까지 기다립니다.
// 그래서 서문 그림 높이는 '그림 + 제목 + 본문'이 한 화면에 들어가도록 줄어들 수 있습니다.
const ST_PIN_TOP = 16, ST_PIN_BOTTOM = 24;   // 고정됐을 때 그림 위·본문 아래 여백(px)
function statementPinOn() {
  return window.matchMedia("(max-width: 780px)").matches && !reduceMotion.matches;
}
function statementArtH() {
  const vh = window.innerHeight;
  const w = Math.min(document.documentElement.clientWidth, 960);
  const base = Math.round(Math.min(vh * 0.5, w * 1.05, 540));
  const copy = document.querySelector("#about .statement-copy");
  if (!copy || !statementPinOn()) return base;
  const label = copy.querySelector(".section-label"), body = copy.querySelector(".statement");
  const labMid = label.offsetTop + label.offsetHeight * 0.5;
  const bodyBot = body.offsetTop + body.offsetHeight;
  return Math.round(Math.max(vh * 0.28, Math.min(base, vh - ST_PIN_TOP - ST_PIN_BOTTOM - (bodyBot - labMid))));
}
function statementProgress() {
  const title = document.querySelector("#about-title");
  const body = document.querySelector("#about .statement");
  if (!title || !body) return 1;
  const vh = window.innerHeight;
  const t = title.getBoundingClientRect().top;
  const mid = (t + body.getBoundingClientRect().bottom) / 2;
  const start = vh * (2 / 3);
  // 지금 제목 위치에서, 글 묶음 가운데가 화면 가운데로 오려면 얼마나 더 올라가야 하는지
  const toCenter = mid - vh / 2;
  const travel = (start - t) + toCenter;   // 시작점부터 가운데까지의 전체 거리(스크롤과 무관하게 일정)
  if (travel <= 0) return 1;
  return Math.max(0, Math.min(1, (start - t) / travel));
}

const statementWash = document.querySelector("#statement-wash");
if (statementWash) {
  const about = document.querySelector("#about");
  const copy = about.querySelector(".statement-copy");
  const lines = [...about.querySelectorAll(".st-line")];
  const wctx = statementWash.getContext("2d");
  // 폰에서는 물감 바탕도 서문 글 묶음 안에 넣어, 서문이 화면에 고정된 동안 글과 함께 머뭅니다.
  const washInCopy = statementPinOn();
  const placeWash = () => {
    if (!washInCopy) return;
    statementWash.style.left = `${Math.round(-copy.getBoundingClientRect().left)}px`;
    statementWash.style.width = `${document.documentElement.clientWidth}px`;
  };
  if (washInCopy) { copy.prepend(statementWash); placeWash(); }
  const PAPER = [251, 249, 243];
  const WHITE_K = washInCopy ? 0.3 : 1;
  const r = (a, b) => a + Math.random() * (b - a);
  const waves = Array.from({ length: 7 }, (_, i) => [r(0.05, 0.16) * (i < 4 ? 1 : 2.6), r(0.05, 0.16) * (i < 4 ? 1 : 2.6), r(0, 6.3), r(0, 6.3), i < 4 ? 0.2 : 0.07]);
  // 좌표는 가로 100 기준. 세로 길이는 칸 비율에 따라 정해집니다.
  let W = 0, H = 0, scale = 1, data = null, grain = null, drops = [], reserve = [];
  let drawnAt = -1;

  function size() {
    // 캔버스는 서문 칸보다 위아래로 28vh씩 더 큽니다(CSS와 같은 값).
    const sec = (washInCopy ? copy : about).getBoundingClientRect();
    const ext = window.innerHeight * 0.28;
    const rect = washInCopy
      ? { left: 0, top: sec.top - ext, width: document.documentElement.clientWidth, height: sec.height + ext * 2 }
      : { left: sec.left, top: sec.top - ext, width: sec.width, height: sec.height + ext * 2 };
    const w = Math.max(48, Math.round(rect.width / 8));
    const h = Math.max(64, Math.round(rect.height / 8));
    if (w === W && h === H) return;
    W = statementWash.width = w;
    H = statementWash.height = h;
    scale = w / 100;
    const tall = h / scale;
    data = wctx.createImageData(W, H);
    grain = new Float32Array(W * H);
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        let n = 1;
        for (const [fx, fy, px, py, amp] of waves) n += amp * Math.sin((x / scale) * fx + px) * Math.sin((y / scale) * fy + py);
        grain[y * W + x] = n;
      }
    }
    // 물방울: 칸 전체에 고르게 흩어 떨어뜨립니다. c: 색 번호, at: 번지기 시작하는 진행도.
    drops = [];
    const rows = Math.max(3, Math.round(tall / 34));
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        drops.push({ x: col * 33 + r(-10, 10), y: (row + 0.5) * (tall / rows) + r(-10, 10), r: r(16, 26), c: (row + col) % 3, at: Math.min(0.45, row * 0.08 + r(0, 0.08)) });
      }
    }
    // 하얗게 남길 자리: 서문 글씨를 넉넉히 감싸는 물방울 몇 개(가장자리는 물이 번진 듯 흐릿하게).
    const top = copy.firstElementChild.getBoundingClientRect();
    const bottom = copy.lastElementChild.getBoundingClientRect();
    const box = { left: Math.min(top.left, bottom.left), width: Math.max(top.width, bottom.width), top: top.top, height: bottom.bottom - top.top };
    const bx = (box.left - rect.left) / rect.width * 100;
    const bw = box.width / rect.width * 100;
    const by = (box.top - rect.top) / rect.width * 100;
    const bh = box.height / rect.width * 100;
    reserve = [];
    const across = 3, down = Math.max(2, Math.round(bh / 30));
    for (let yy = 0; yy < down; yy += 1) {
      for (let xx = 0; xx < across; xx += 1) {
        reserve.push({
          x: bx + bw * ((xx + 0.5) / across) + r(-4, 4),
          y: by + bh * ((yy + 0.5) / down) + r(-4, 4),
          r: Math.max(bw / across, bh / down) * r(0.62, 0.78)
        });
      }
    }
    drawnAt = -1;
  }

  // 서문 그림에서 뽑은 물감색 세 가지(그림이 불러와지면 채워집니다). 없으면 표지 작품 색을 씁니다.
  let artCols = null;
  function extractColors(img) {
    const c = document.createElement("canvas");
    const n = 48;
    c.width = c.height = n;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, n, n);
    let d;
    try { d = g.getImageData(0, 0, n, n).data; } catch (e) { return null; }
    // 색상(hue)을 12칸으로 나눠, 채도가 있는 픽셀을 칸마다 모읍니다(채도가 높을수록 무게를 더 줌).
    const bins = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
    for (let i = 0; i < d.length; i += 4) {
      const R = d[i], G = d[i + 1], B = d[i + 2];
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
      const sat = mx ? (mx - mn) / mx : 0;
      if (sat < 0.18 || mx < 60 || mn > 235) continue;
      let h;
      if (mx === R) h = ((G - B) / (mx - mn)) % 6; else if (mx === G) h = (B - R) / (mx - mn) + 2; else h = (R - G) / (mx - mn) + 4;
      const k = Math.floor(((h * 60 + 360) % 360) / 30);
      const w = sat * sat;
      bins[k].w += w; bins[k].r += R * w; bins[k].g += G * w; bins[k].b += B * w;
    }
    const order = bins.map((b, k) => ({ ...b, k })).filter((b) => b.w > 0).sort((a, b) => b.w - a.w);
    const pick = [];
    for (const b of order) {
      if (pick.every((p) => Math.min(Math.abs(p.k - b.k), 12 - Math.abs(p.k - b.k)) >= 2)) pick.push(b);
      if (pick.length === 3) break;
    }
    for (const b of order) { if (pick.length >= 3) break; if (!pick.includes(b)) pick.push(b); }
    if (!pick.length) return null;
    while (pick.length < 3) pick.push(pick[pick.length - 1]);
    // 종이에 옅게 스민 물감처럼 조금 밝게
    return pick.map((b) => [b.r, b.g, b.b].map((v, j) => Math.round((v / b.w) * 0.78 + PAPER[j] * 0.22)));
  }
  function colorsNow() {
    if (artCols) return artCols;
    const st = getComputedStyle(document.documentElement);
    return ["--wash-1", "--wash-2", "--wash-3"].map((v, i) => {
      const m = (st.getPropertyValue(v) || ["rgb(207 146 125)", "rgb(233 194 122)", "rgb(155 167 141)"][i]).match(/\d+/g);
      return m ? m.slice(0, 3).map(Number) : [207, 146, 125];
    });
  }

  const field = (list, x, y, grow) => {
    let f = 0;
    for (const d of list) {
      const reach = d.r * grow(d) * 1.7;
      if (reach <= 0) continue;
      const q = ((x - d.x) ** 2 + (y - d.y) ** 2) / (reach * reach);
      if (q < 1) f += (1 - q) * (1 - q);
    }
    return f;
  };
  const smooth = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));

  // p: 서문 칸이 화면에 들어온 정도(물감 번짐), b: 본문이 드러나는 정도(가운데 하얀 자리가 밝아짐)
  function paint(p, b) {
    size();
    const g = Math.round(p * 40) / 40;   // 아주 작은 변화에는 다시 그리지 않습니다.
    const gb = Math.round(b * 40) / 40;
    if (g * 100 + gb === drawnAt) return;
    drawnAt = g * 100 + gb;
    const cols = colorsNow();
    const px = data.data;
    const growDrop = (d) => {
      const t = Math.max(0, Math.min(1, (g - d.at) / 0.5));
      return t <= 0 ? 0 : 0.25 + 0.75 * (1 - (1 - t) * (1 - t));
    };
    const growWhite = () => 0.4 + 0.25 * smooth((g - 0.15) / 0.5) + 0.35 * smooth(gb);
    for (let y = 0; y < H; y += 1) {
      const dy = y / scale;
      for (let x = 0; x < W; x += 1) {
        const dx = x / scale;
        const i = y * W + x;
        const f = [0, 0, 0];
        for (const d of drops) {
          const reach = d.r * growDrop(d) * 1.7;
          if (reach <= 0) continue;
          const q = ((dx - d.x) ** 2 + (dy - d.y) ** 2) / (reach * reach);
          if (q < 1) f[d.c] += (1 - q) * (1 - q);
        }
        const sum = f[0] + f[1] + f[2];
        const paint = smooth((sum * grain[i] - 0.02) / 1.15);
        const white = smooth((field(reserve, dx, dy, growWhite) * (2 - grain[i]) - 0.02) / 1.1) * WHITE_K;   // 폰: 글 뒤로도 그림 색 얼룩이 비치게 하얀 자리를 옅게
        let rr = PAPER[0], gg = PAPER[1], bb = PAPER[2];
        if (sum > 0) {
          rr = (cols[0][0] * f[0] + cols[1][0] * f[1] + cols[2][0] * f[2]) / sum;
          gg = (cols[0][1] * f[0] + cols[1][1] * f[1] + cols[2][1] * f[2]) / sum;
          bb = (cols[0][2] * f[0] + cols[1][2] * f[1] + cols[2][2] * f[2]) / sum;
        }
        // 물감 위로 하얀 자리가 흐릿하게 번져 덮습니다(경계가 드러나지 않게).
        px[i * 4] = Math.round(rr + (PAPER[0] - rr) * white);
        px[i * 4 + 1] = Math.round(gg + (PAPER[1] - gg) * white);
        px[i * 4 + 2] = Math.round(bb + (PAPER[2] - bb) * white);
        px[i * 4 + 3] = Math.round(Math.max(paint * 210 * (1 - 0.92 * white), white * 150));
      }
    }
    soften(px);
    wctx.putImageData(data, 0, 0);
  }

  // 넓게 흐리기(가로·세로 상자 흐림 두 번 = 화면에서 약 16px 흐림)와
  // 위아래 끝을 옅게 사라지게 하기(위 32%·아래 30%). CSS filter·mask 대신 여기서 처리합니다.
  let tmp = null;
  function soften(px) {
    const n = W * H * 4;
    if (!tmp || tmp.length !== n) tmp = new Float32Array(n);
    const R = 2;
    const pass = (src, dst, len, count, stride, step) => {
      for (let k = 0; k < count; k += 1) {
        const base = k * stride;
        for (let c = 0; c < 4; c += 1) {
          for (let i = 0; i < len; i += 1) {
            let acc = 0, m = 0;
            for (let j = i - R; j <= i + R; j += 1) {
              if (j < 0 || j >= len) continue;
              acc += src[base + j * step + c]; m += 1;
            }
            dst[base + i * step + c] = acc / m;
          }
        }
      }
    };
    for (let t = 0; t < 2; t += 1) {
      pass(px, tmp, W, H, W * 4, 4);     // 가로
      pass(tmp, px, H, W, 4, W * 4);     // 세로
    }
    for (let y = 0; y < H; y += 1) {
      const v = y / (H - 1);
      const fade = v < 0.32 ? v / 0.32 : v > 0.7 ? (1 - v) / 0.3 : 1;
      for (let x = 0; x < W; x += 1) px[(y * W + x) * 4 + 3] *= fade;
    }
  }

  // ---------------------------------------------------------------------------
  // 서문 위로 번져 나오는 그림(수채 번짐): 스크롤을 내리면 물방울 몇 개가 떨어지고,
  // 그 자리에서 출품작이 물감처럼 번져 나와 서문 제목 위를 채웁니다. 되돌리면 같은 길로 줄어듭니다.
  // 그림은 한 점, 표지와 다른 작가의 대표작에서 고릅니다.
  // 좌표는 캔버스 기준 비율(x·y는 가로·세로, r은 가로 기준)입니다.
  // ---------------------------------------------------------------------------
  const artCanvas = copy.querySelector(".statement-art");
  const art = (() => {
    if (!artCanvas || typeof artists === "undefined") return null;
    // 대표작(각 작가의 첫 작품)을 뺀 나머지 작품 가운데서 무작위로 한 점
    const pool = artists.flatMap((a) => a.works.slice(1));
    if (!pool.length) return null;
    const pickWork = pool[Math.floor(Math.random() * pool.length)];
    const LAYERS = [
      { src: pickWork.src, box: [-0.04, -0.06, 1.08, 1.04], drops: [
        { x: 0.30, y: 0.30, r: 0.30, at: 0 },
        { x: 0.70, y: 0.24, r: 0.28, at: 0.08 },
        { x: 0.50, y: 0.58, r: 0.22, at: 0.2 },
        { x: 0.12, y: 0.62, r: 0.15, at: 0.3 },
        { x: 0.88, y: 0.50, r: 0.13, at: 0.26 },
        { x: 0.84, y: 0.68, r: 0.14, at: 0.4 }
      ] }
    ];
    const SPREAD = 0.6;                                  // 한 방울이 다 번지는 데 드는 진행도
    const REACH = 1.7;
    const LEVEL = Math.pow(1 - 1 / (REACH * REACH), 2);
    const LO = LEVEL * 0.55, HI = LEVEL * 1.0;           // 그림이 또렷한 가장자리
    const HALO_LO = LEVEL * 0.18;                        // 그 바깥으로 옅게 번진 물기
    const spread = (u) => {
      if (u <= 0) return 0;
      if (u < 0.06) return (u / 0.06) * 0.22;            // 똑 떨어지며 작게 퍼지고
      return 0.22 + 0.78 * (1 - Math.pow(1 - Math.min(1, (u - 0.06) / 0.94), 2.3));   // 천천히 스밉니다
    };
    const actx = artCanvas.getContext("2d");
    const layers = LAYERS.map((L) => {
      const img = new Image();
      img.decoding = "async";
      img.src = L.src;
      const waves = Array.from({ length: 7 }, (_, i) => [r(0.04, 0.12) * (i < 4 ? 1 : 3.5), r(0.04, 0.12) * (i < 4 ? 1 : 3.5), r(0, 6.3), r(0, 6.3), i < 4 ? 0.16 : 0.11]);
      const L2 = { ...L, img, waves, paper: document.createElement("canvas"), mask: document.createElement("canvas"), layer: document.createElement("canvas") };
      img.onload = () => { L2.ready = true; at = -1; artCols = extractColors(img) || artCols; drawnAt = -1; place(); if (reduceMotion.matches) draw(1); else kick(); };
      return L2;
    });
    let cw = 0, ch = 0, at = -1;
    function place() {
      // 너비는 화면 가득(PC는 최대 960px), 옅어지는 아래 끝이 'Exhibition Statement' 글자에 살짝 걸치게 둡니다.
      const vw = document.documentElement.clientWidth;
      const w = Math.min(vw, 960);
      const h = statementArtH();
      artCanvas.style.width = `${w}px`;
      artCanvas.style.height = `${h}px`;
      artCanvas.style.left = `${Math.round((copy.clientWidth - w) / 2)}px`;
      const label = copy.querySelector(".section-label") || title;
      artCanvas.style.top = `${Math.round(label.offsetTop + label.offsetHeight * 0.5 - h)}px`;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = Math.round(w * dpr), nh = Math.round(h * dpr);
      if (nw === cw && nh === ch) return;
      cw = artCanvas.width = nw;
      ch = artCanvas.height = nh;
      for (const L of layers) {
        L.layer.width = cw; L.layer.height = ch;
        L.mask.width = Math.max(1, Math.round(cw / 4));
        L.mask.height = Math.max(1, Math.round(ch / 4));
        L.maskData = L.mask.getContext("2d").createImageData(L.mask.width, L.mask.height);
        const mw = L.mask.width, mh = L.mask.height, u = 100 / mw;
        L.noise = new Float32Array(mw * mh);
        for (let y = 0; y < mh; y += 1) {
          for (let x = 0; x < mw; x += 1) {
            let n = 1;
            for (const [fx, fy, px, py, amp] of L.waves) n += amp * Math.sin(x * u * fx + px) * Math.sin(y * u * fy + py);
            L.noise[y * mw + x] = n;
          }
        }
        L.painted = false;
      }
      at = -1;
    }
    function paintPaper(L) {
      // 그림은 크기에 맞춰 한 번만 줄여 두고, 매번 그대로 옮겨 그립니다.
      L.paper.width = cw; L.paper.height = ch;
      const [bx, by, bw, bh] = L.box;
      const dw = bw * cw, dh = bh * ch;
      const s = Math.max(dw / L.img.naturalWidth, dh / L.img.naturalHeight);
      const iw = L.img.naturalWidth * s, ih = L.img.naturalHeight * s;
      const g = L.paper.getContext("2d");
      g.save();
      g.beginPath(); g.rect(bx * cw, by * ch, dw, dh); g.clip();
      g.drawImage(L.img, bx * cw + (dw - iw) / 2, by * ch + (dh - ih) / 2, iw, ih);
      g.restore();
      L.painted = true;
    }
    const sm = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));
    function draw(s) {
      if (!cw) place();
      const q = Math.round(s * 400);
      if (q === at) return;
      at = q;
      actx.clearRect(0, 0, cw, ch);
      for (const L of layers) {
        if (!L.ready) continue;
        if (!L.painted) paintPaper(L);
        const mw = L.mask.width, mh = L.mask.height;
        const live = [];
        for (const d of L.drops) {
          const g = spread((s - d.at) / SPREAD);
          if (g <= 0) continue;
          const reach = d.r * mw * g * REACH;
          live.push({ x: d.x * mw, y: d.y * mh, rr: reach * reach });
        }
        if (!live.length) continue;
        const px = L.maskData.data;
        for (let y = 0; y < mh; y += 1) {
          // 위아래 끝에서는 물기가 줄어, 그림 가장자리가 곧은 선 대신 물이 번진 모양으로 끝납니다.
          const fy = y / (mh - 1);
          const fade = sm(fy / 0.16) * sm((1 - fy) / 0.24);
          for (let x = 0; x < mw; x += 1) {
            let f = 0;
            for (const d of live) {
              const dx = x - d.x, dy = y - d.y;
              const k = (dx * dx + dy * dy) / d.rr;
              if (k < 1) f += (1 - k) * (1 - k);
            }
            const i = y * mw + x;
            const v = f * L.noise[i] * fade;
            const a = Math.max(sm((v - LO) / (HI - LO)), 0.26 * sm((v - HALO_LO) / (LO - HALO_LO)));
            px[i * 4 + 3] = Math.round(a * 255);
          }
        }
        L.mask.getContext("2d").putImageData(L.maskData, 0, 0);
        const lc = L.layer.getContext("2d");
        lc.globalCompositeOperation = "source-over";
        lc.clearRect(0, 0, cw, ch);
        lc.imageSmoothingQuality = "high";
        lc.drawImage(L.mask, 0, 0, cw, ch);
        lc.globalCompositeOperation = "source-in";
        lc.drawImage(L.paper, 0, 0);
        actx.drawImage(L.layer, 0, 0);
      }
    }
    return { draw, place, ready: () => layers.some((L) => L.ready) };
  })();
  let aNow = 0;

  // 서문은 스크롤 위치에 바로 묶지 않고, 정해진 자리에 이르면 시간에 맞춰 천천히 나타납니다.
  // - 물감 번짐(p)은 스크롤을 부드럽게 뒤따라갑니다.
  // - 제목: 표지 제목이 화면 위로 가려져 표지 글씨가 사라질 때(PC는 서문 제목이 화면 아래 3분의 1 지점에 올 때) 1초 동안 또렷해집니다.
  // - 본문: 조금 더 올라오면(진행도 0.45), 뒤 배경이 밝아지는 것과 함께 3초 동안
  //   아래에서 살짝 당겨 올라오며 나타납니다. 스크롤을 되돌리면 천천히 다시 사라집니다.
  const title = lines[0];
  const phone = window.matchMedia("(max-width: 780px)").matches;
  const body = about.querySelector(".statement");
  const TITLE_IN = 1.0, TITLE_OUT = 1.0;
  // 위로 되돌아갈 때는 나타날 때와 같은 길을 거꾸로: 본문은 아래로 내려가며 흐려지고(배경도 다시 물감색으로),
  // 제목은 다시 번지듯 흐려집니다. 본문은 스크롤 위치에 묶여 드러납니다(아래 bTarget).
  // 폰: 서문 고정. 글 묶음(그림 위 16px ~ 본문 아래 24px)이 한 화면에 들어오는 자리에 오면 화면에 멈추고(sticky),
  // 본문이 위에서부터 한 줄씩(LINE_STEP px 스크롤마다 한 줄, 한 줄은 LINE_DUR px 동안) 블러가 걷히며 올라오듯 나타납니다.
  // 다 나타나고 HOLD px 더 스크롤하면 다시 스크롤을 따라 올라갑니다.
  const pinOn = statementPinOn();
  const bodyLines = lines.slice(1);
  const LINE_STEP = 42, LINE_DUR = 120, HOLD = 80;
  let pinY = 0, pinLen = 0, artSpan = 300, spacer = null;
  function setupPin() {
    if (!pinOn) return;
    const vh = window.innerHeight;
    pinLen = (bodyLines.length - 1) * LINE_STEP + LINE_DUR + HOLD;
    if (!spacer) { spacer = document.createElement("div"); spacer.setAttribute("aria-hidden", "true"); copy.after(spacer); }
    spacer.style.height = `${pinLen}px`;
    const bodyBot = body.offsetTop + body.offsetHeight;
    const pinTop = Math.round(vh - ST_PIN_BOTTOM - bodyBot);
    copy.style.position = "sticky";
    copy.style.top = `${pinTop}px`;
    // 고정되기 시작하는 스크롤 위치(서문 칸 윗끝 = 글 묶음 윗끝이 pinTop에 닿을 때)
    pinY = Math.round(about.getBoundingClientRect().top + window.scrollY - pinTop);
    // 그림은 이전과 같은 거리만큼 번지다가, 서문이 멈추는 순간 다 번집니다.
    const travel = vh / 6 + (bodyBot - title.offsetTop) / 2;
    artSpan = Math.max(120, 0.85 * 0.88 * travel + 60);
    window.__stBodyAfterPin = Math.round(about.getBoundingClientRect().top + window.scrollY + body.offsetTop + pinLen);
  }
  window.__stSetupPin = setupPin;
  if (pinOn) body.classList.add("by-line");
  let lpNow = -1, lastLines = "";
  let bShift = 0, pNow = 0, tNow = 0, bNow = 0, titleOn = false, bodyOn = false;
  let running = false, lastT = 0, lastTitle = "", lastBody = "";
  const easeOut = (v) => 1 - (1 - v) ** 3;
  const easeInOut = (v) => (v < 0.5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2);
  function frame(now) {
    const dt = Math.min(0.05, (now - (lastT || now)) / 1000);
    lastT = now;
    const rect = about.getBoundingClientRect();
    const vh = window.innerHeight;
    const pTarget = Math.max(0, Math.min(1, (vh - rect.top) / (vh * 0.95)));
    const P = statementProgress();
    // 그림 번짐 진행(sRaw): 그림 맨 윗줄(칠해지는 윗끝)이 화면 맨 위에 닿을 때 1. 1을 넘어서도 계속 늘어납니다(본문 타이밍에 씀).
    let sRaw = null;
    if (pinOn) sRaw = (window.scrollY - (pinY - artSpan)) / artSpan;
    else if (artCanvas) {
      const ar = artCanvas.getBoundingClientRect();
      const tt0 = title.getBoundingClientRect().top;
      const mid = (tt0 + body.getBoundingClientRect().bottom) / 2;
      const travel = vh / 6 + (mid - tt0);
      const atEnd = -ar.height * 0.05 - 60;   // 다 번지는 때를 스크롤 60px(약 0.2초)만큼 늦게
      const atStart = atEnd + 0.85 * 0.88 * travel;
      if (atStart - atEnd > 40) sRaw = (atStart - ar.top) / (atStart - atEnd);
    }
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    // 폰: 서문 제목은 그림과 같은 속도·같은 진행으로, 물감이 번지듯 흐릿한 데서 또렷해집니다.
    let tTarget = null;
    if (phone && !reduceMotion.matches) {
      if (sRaw !== null) tTarget = clamp01(sRaw / 0.5);   // 그림이 반쯤 번졌을 때 제목은 다 또렷해짐
      else { const tt = title.getBoundingClientRect().top; tTarget = clamp01((vh * 0.92 - tt) / (vh * 0.26)); }
      titleOn = tTarget > 0;
    } else if (P > 0.02) titleOn = true; else if (P <= 0) titleOn = false;
    pNow += (pTarget - pNow) * (1 - Math.exp(-dt * 3));
    if (Math.abs(pTarget - pNow) < 0.002) pNow = pTarget;
    if (tTarget !== null) {
      tNow += (tTarget - tNow) * (1 - Math.exp(-dt * 14));
      if (Math.abs(tTarget - tNow) < 0.002) tNow = tTarget;
    } else tNow = titleOn ? Math.min(1, tNow + dt / TITLE_IN) : Math.max(0, tNow - dt / TITLE_OUT);
    // 본문은 시간이 아니라 스크롤 위치로 드러납니다: 진행도 0.1에서 시작해 0.6이면 다 드러남.
    // 빠르게 넘기면 빠르게, 천천히 넘기면 천천히 나타나고, 되돌리면 같은 길로 사라집니다.
    // 폰: 본문은 제목보다 늦게, 제목이 70% 또렷해졌을 때부터 떠올라 제목이 다 된 뒤 조금 더 스크롤하면 다 나타납니다.
    // 폰: 본문 윗끝(움직이기 전 자리)이 화면 위에서 73% 지점에 오면 아래에서 올라오며 흐림이 걷히고 나타나, 화면 높이의 14% + 90px(약 0.3초 더) 스크롤하면 다 나타납니다.
    const bodyTop = body.getBoundingClientRect().top - bShift;
    let bTarget = phone && !reduceMotion.matches ? clamp01((vh * 0.73 - bodyTop) / (vh * 0.14 + 90)) : clamp01((P - 0.1) / 0.5);
    let lpT = -1;
    if (pinOn) {
      lpT = Math.max(-1, Math.min(pinLen, window.scrollY - pinY));
      lpNow += (lpT - lpNow) * (1 - Math.exp(-dt * 14));
      if (Math.abs(lpT - lpNow) < 0.5) lpNow = lpT;
      bTarget = clamp01(lpT / (pinLen - HOLD));
      const vals = bodyLines.map((el, i) => easeOut(clamp01((lpNow - i * LINE_STEP) / LINE_DUR)));
      const key = vals.map((v) => v.toFixed(3)).join();
      if (key !== lastLines) {
        lastLines = key;
        bodyLines.forEach((el, i) => { el.style.setProperty("--t", vals[i].toFixed(3)); el.classList.toggle("is-clear", vals[i] >= 1); });
      }
    }
    bNow += (bTarget - bNow) * (1 - Math.exp(-dt * 14));
    if (Math.abs(bTarget - bNow) < 0.002) bNow = bTarget;
    bodyOn = bTarget > 0;
    const eB = easeOut(bNow);
    if (rect.bottom > -vh && rect.top < vh * 2) paint(pNow, easeInOut(bNow));
    // 그림 번짐: 진행도 0.02에서 떨어지기 시작해 0.9면 다 번집니다.
    // 그림 맨 윗줄(칠해지는 윗끝)이 화면 맨 위에 닿을 때 다 번지고, 번지는 거리는 이전의 0.85배입니다.
    const aTarget = sRaw !== null ? clamp01(sRaw) : clamp01((P - 0.02) / 0.88);
    aNow += (aTarget - aNow) * (1 - Math.exp(-dt * 10));
    if (Math.abs(aTarget - aNow) < 0.002) aNow = aTarget;
    if (art && rect.bottom > -vh && rect.top < vh * 2) art.draw(aNow);
    const tv = easeInOut(tNow).toFixed(3);
    if (tv !== lastTitle) {
      lastTitle = tv;
      title.style.setProperty("--t", tv);
      title.classList.toggle("is-clear", tNow >= 1);   // 다 될 때까지 번지듯 흐릿했다가 또렷해짐
    }
    const bv = eB.toFixed(3);
    if (!pinOn && bv !== lastBody) {
      lastBody = bv;
      body.style.opacity = bv;
      bShift = eB < 1 ? (1 - eB) * (phone ? 48 : 22) : 0;
      body.style.transform = bShift ? `translate3d(0,${bShift.toFixed(1)}px,0)` : "";
      body.style.filter = phone && eB < 1 ? `blur(${((1 - eB) * 8).toFixed(1)}px)` : "";
    }
    const done = pNow === pTarget && tNow === (tTarget !== null ? tTarget : titleOn ? 1 : 0) && bNow === bTarget && aNow === aTarget && lpNow === lpT;
    if (done) { running = false; lastT = 0; } else requestAnimationFrame(frame);
  }
  const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
  if (!pinOn) lines.slice(1).forEach((el) => { el.style.setProperty("--t", "1"); el.classList.add("is-clear"); });
  else bodyLines.forEach((el) => { el.style.setProperty("--t", "0"); el.classList.remove("is-clear"); });
  if (reduceMotion.matches) {
    paint(1, 1);
    title.style.setProperty("--t", "1");
    title.classList.add("is-clear");
  } else {
    if (!pinOn) body.style.opacity = "0";
    setupPin();
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("covergone", kick);
    window.addEventListener("resize", () => { W = 0; drawnAt = -1; placeWash(); if (art) art.place(); setupPin(); kick(); });
    window.addEventListener("herolayout", () => { placeWash(); if (art) art.place(); setupPin(); W = 0; kick(); });
    window.addEventListener("load", () => { if (art) art.place(); setupPin(); W = 0; kick(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => window.dispatchEvent(new Event("resize")));
    kick();
  }
}

// ---------------------------------------------------------------------------
// 폰: 서문을 지나 더 내려가면, 표지 글씨가 사라질 때와 같은 효과·속도로 서문 글이 화면에서 빠집니다.
// 본문의 위쪽 3분의 2가 화면 위 160px 선을 넘으면 흐려지기 시작해, 340px 더 스크롤하는 동안
// 70px 살짝 올라가며 사라집니다. 되돌리면 같은 길로 다시 나타납니다.
// ---------------------------------------------------------------------------
{
  const stCopy = document.querySelector("#about .statement-copy");
  const stBody = document.querySelector("#about .statement");
  if (stCopy && stBody && window.matchMedia("(max-width: 780px)").matches && !reduceMotion.matches) {
    const LIFT = 70, FADE_FROM = 160, FADE_SPAN = 340;
    const ease = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));
    let cur = 0, running = false, lastT = 0;
    const target = () => {
      // 이동 중인 값(cur*LIFT)을 빼고 본래 자리 기준으로 잽니다.
      const r = stBody.getBoundingClientRect();
      const mark = r.top + r.height * (2 / 3) + cur * LIFT;
      return ease((FADE_FROM - mark) / FADE_SPAN);
    };
    const frame = (now) => {
      const dt = Math.min(0.05, (now - (lastT || now)) / 1000);
      lastT = now;
      const t = target();
      cur += (t - cur) * (1 - Math.exp(-dt * 6));
      if (Math.abs(t - cur) < 0.003) cur = t;
      stCopy.style.opacity = cur > 0 ? (1 - cur).toFixed(3) : "";
      stCopy.style.translate = cur > 0 ? `0 ${(-LIFT * cur).toFixed(2)}px` : "";
      if (cur !== t) requestAnimationFrame(frame);
      else { running = false; lastT = 0; }
    };
    const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
    if (scrollAnim) {
      // CSS 스크롤 애니메이션: 시작점(본문 3분의 2가 160px 선에 닿는 스크롤 위치)부터 340px 동안
      const build = () => {
        stCopy.style.opacity = stCopy.style.translate = "";
        // 움직임(transform)에 흔들리지 않는 문서상 위치로 잽니다.
        let top = 0;
        for (let el = stBody; el; el = el.offsetParent) top += el.offsetTop;
        if (window.__stSetupPin) window.__stSetupPin();
        // 서문이 화면에 고정됐다 풀린 뒤의 자리로 잽니다.
        if (window.__stBodyAfterPin) top = window.__stBodyAfterPin;
        const start = Math.max(0, Math.round(top + stBody.offsetHeight * (2 / 3) - FADE_FROM));
        setScrollAnimCss("statement-scroll-anim", `@keyframes st-out-k{from{opacity:1;translate:0 0}to{opacity:0;translate:0 ${-LIFT}px}}`
          + `@media (max-width:780px){#about .statement-copy{animation:st-out-k cubic-bezier(.45,0,.55,1) both;animation-timeline:scroll(root block);animation-range:${start}px ${start + FADE_SPAN}px;}}`);
      };
      build();
      window.addEventListener("herolayout", build);
      window.addEventListener("load", build);
      let lastW = window.innerWidth;
      window.addEventListener("resize", () => { if (window.innerWidth !== lastW) { lastW = window.innerWidth; build(); } });
    } else {
      window.addEventListener("scroll", kick, { passive: true });
      kick();
    }
  }
}
