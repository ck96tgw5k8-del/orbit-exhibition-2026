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
const INTRO_SPEED = 1.8;
const INFO_ART_EXTRA = 190;   // 표지 버튼과 서문 그림 사이에 더 띄우는 거리(px): 약 380px 간격
const ART_LIFT = 52;   // 서문 그림을 원래 자리(옅어지는 아래 끝이 'Exhibition Statement'에 걸침)보다 위로 올리는 거리(px)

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
  const STEP = 0.5, FADE = 1.83;   // 줄 사이 간격(초), 한 줄이 떠오르는 시간(초)
  // 부제·기간·장소·버튼은 모두 같은 효과(아래에서 탄력 있게 올라오며 페이드인)로 나타납니다.
  // 초록 선은 부제가 나타나기 시작하고 0.5초 뒤에 빠르게 그어집니다.
  const revealItem = (i, delay = 0) => {
    const el = moreItems[i];
    el.style.setProperty("--d", `${delay.toFixed(2)}s`);
    el.classList.remove("sink");
    el.classList.add("is-in", "rise");   // 부제와 전시 정보 모두 같은 효과(아래에서 올라오며 페이드인)
    if (i === 0 && rule) {
      rule.classList.remove("sink");
      rule.style.setProperty("--d", `${(delay + 0.5).toFixed(2)}s`);
      rule.classList.add("is-in");
    }
  };
  // 위로 되돌아가 맨 위에 가까워지면, 나타났던 줄은 아래로 살짝 내려가며 사라집니다(다시 내려오면 또 떠오름).
  const hideItem = (i) => {
    const el = moreItems[i];
    el.style.removeProperty("--d");
    el.classList.remove("is-in", "rise", "rise-soft");
    el.classList.add("sink");
    if (i === 0 && rule) { rule.classList.remove("is-in"); rule.classList.add("sink"); }
  };
  const revealMore = () => moreItems.forEach((el, i) => revealItem(i, i * STEP));
  // PC: 스크롤과 상관없이, 제목에 이어 차례로 떠오릅니다.
  if (window.matchMedia("(min-width: 781px)").matches) {
    setTimeout(revealMore, 1200);
    return;
  }

  const DRIFT = 0.53;                  // 글씨가 스크롤을 따라 내려오는 비율
  let driftMax = 90;
  const EARLY = 56;   // 부제·정보 줄이 나타나기 시작하는 시점을 앞당기는 스크롤 거리(px, 두 줄쯤)
  const PULL = 48, PULL_SPAN = 180;
  let artEnd = 0;
  const ramp = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
  const driftAt = (y) => Math.min(Math.min(y, artEnd) * DRIFT, driftMax) - PULL * ramp((y - artEnd * 0.85) / PULL_SPAN);
  const titleEl = hero.querySelector("h1");
  let titleEnd = 0;   // 표지 제목 아래 끝(움직임 없을 때의 문서 위치)
  // 부제부터는 첫 화면 아래(G px 더 아래)에 놓여 있다가, 화면 아래 3분의 1 지점까지 올라왔을 때 떠오릅니다.
  // 그동안 제목은 부제 쪽으로 끌려 내려와 그 자리에서 만나고, 그다음부터는 둘이 함께 이전과 같이 움직입니다.
  // 전시 정보(기간·장소·버튼)도 같은 방식입니다. 부제보다 G2 px 더 아래에 있다가 스크롤하면 올라오고,
  // 그동안 제목·부제 묶음은 정보 쪽으로 끌려 내려와 만나며, 그다음부터 모두 함께 움직입니다.
  let G = 0, yos = 0, yMeet = 0, itemAt = [], itemStart = [], itemTop = [], ruleTop = 0;
  const FADE_TOP = 40;   // 글씨 윗끝이 화면 위끝에서 이만큼에 닿으면 사라지기 시작
  const ITEM_SPAN = 150, ITEM_GAP = 45, ITEM_RISE = 44;   // 한 줄이 떠오르는 스크롤 길이(0.5배 속도로 150px)
  // 한 줄이 떠오르는 정도(0~1)에 따른 모습: 아래에서 올라오며 흐림이 걷히고 페이드인
  const itemLook = (v) => {
    const e = 1 - (1 - v) ** 3;
    return { op: e, ty: (1 - e) * ITEM_RISE, bl: (1 - e) * 5 };
  };
  // 표지 그림: 제목과 같은 거리를 유지하며 따라 내려오다가, 제목 묶음이 전시 정보와 만나는 때(yMeet2)부터는 멈춰 스크롤과 함께 올라갑니다.
  const artAt = () => 0;   // 표지 그림도 고정
  let G2 = 0, y2s = 0, yMeet2 = 2;
  const about = document.querySelector("#about");
  const info = hero.querySelector(".hero-info");
  const lerpAt = (y, y0, v0, y1, v1) => v0 + (v1 - v0) * ((y - y0) / Math.max(1, y1 - y0));
  const after = (y) => driftAt(y - G - G2) + G2;   // 정보와 만난 뒤
  // 표지 글씨 위치는 고정합니다(스크롤을 따라 내려오거나 끌려가지 않고 페이지와 함께 그대로 올라감).
  // 전시 정보만 처음 배치대로 G2만큼 아래에 둡니다.
  const copyAt = () => 0;
  const moreAt = () => 0;
  const infoAt = () => G2;
  const measure = () => {
    copyBlock.style.transform = moreBlock.style.transform = "";
    if (info) info.style.transform = "";
    if (heroArt) heroArt.style.transform = "";
    // CSS 스크롤 애니메이션이 걸려 있으면 잠시 끄고 잽니다.
    [copyBlock, moreBlock, info, heroArt, rule, ...moreItems].forEach((el) => { if (el) el.style.animation = "none"; });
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
    const subTop = moreItems[0].getBoundingClientRect().top + sy;
    const stTop0 = about ? about.getBoundingClientRect().top + sy : 0;
    // 이전 배치에서 부제 윗끝이 화면 아래 3분의 1 지점에 닿던 스크롤 위치
    yos = 0;
    while (yos < 20000 && subTop - yos + driftAt(yos) > vh * (2 / 3)) yos += 2;
    // 첫 화면에서 부제가 보이지 않을 만큼 아래로
    // 부제는 제목 바로 아래 제자리에 두고(숨겨 둠), 스크롤을 시작하자마자 아래에서 올라오며 나타납니다.
    G = 0;
    yMeet = Math.max(1, yos + G);
    // 전시 정보: 화면 높이의 28%만큼 더 아래에 두고, 이전 배치에서 정보가 떠오르던 자리에 닿을 때(y2s) 묶음과 만납니다.
    G2 = 0; yMeet2 = yMeet + 1;
    if (info) {
      const infoTop = info.getBoundingClientRect().top + sy;
      // 부제와 전시 정보 사이 간격을 이전(G2 = 화면 14%)의 절반으로: 초록 선 위아래 여백(약 82px)까지 합친 간격이 반이 되게
      G2 = Math.max(0, Math.round(vh * 0.07 - 41));
      y2s = yos + 40;
      while (y2s < 20000 && infoTop - y2s + driftAt(y2s) > vh * 0.74 + drop) y2s += 2;
      yMeet2 = y2s + G + G2;
    }
    // 각 줄(부제·기간·장소·버튼)은 그 줄 윗끝이 화면 아래 5분의 1 지점에 닿을 때 떠오르기 시작합니다.
    // 전시 정보(기간·장소·버튼)는 조금 더 올라온 화면 아래 4분의 1 지점(0.74)에서 시작해, 부제와 한 박자 떨어져 나타납니다.
    itemAt = moreItems.map((el, i) => {
      const top = el.getBoundingClientRect().top + sy;
      // 정보 줄은 내려간 만큼(drop) 더 아래 위치에서 뜨기 시작합니다. 그래서 나타나는 스크롤 시점은 이전과 같습니다.
      const line = i === 0 ? 0.8 : 0.74 + (drop + 84) / vh;   // 전시 정보: 이전보다 세 줄쯤(84px) 아래에서 시작
      let y = 0;
      const at = i === 0 ? moreAt : infoAt;
      while (y < 20000 && top + G - y + at(y) > vh * line) y += 2;
      // 모든 줄을 스크롤 두 줄(56px)만큼 일찍 시작합니다.
      return Math.max(1, y - EARLY);
    });
    itemAt[0] = 1;   // 부제: 스크롤을 시작하자마자
    // 줄마다 사라지기 시작하는 스크롤 위치: 그 줄 윗끝이 화면 위끝에서 FADE_TOP px에 닿을 때
    itemTop = moreItems.map((el) => el.getBoundingClientRect().top + sy + (info && info.contains(el) ? G2 : 0));
    ruleTop = rule ? rule.getBoundingClientRect().top + sy : 0;
    moreBlock.style.paddingTop = `${(parseFloat(getComputedStyle(moreBlock).paddingTop) || 0) + G}px`;
    // 늘어난 만큼 서문도 정확히 G만큼 아래로(모든 타이밍이 G만큼 뒤로 밀림)
    if (about) {
      const stTop1 = about.getBoundingClientRect().top + window.scrollY;
      const base = parseFloat(getComputedStyle(about).marginTop) || 0;
      // 정보가 G2만큼 늦게 합쳐지므로 서문도 G2만큼 더 내려, 버튼과 서문 사이 간격은 그대로 둡니다.
      about.style.marginTop = `${(base + stTop0 + G + G2 - stTop1).toFixed(0)}px`;
      // 서문 위로 번지는 그림이 표지 버튼(마지막으로 머무는 자리)과 겹치지 않도록, 필요한 만큼 서문을 더 아래로 둡니다.
      const btn = moreItems[moreItems.length - 1];
      const label = about.querySelector(".section-label");
      if (btn && label) {
        const sy2 = window.scrollY;
        const btnLate = btn.getBoundingClientRect().bottom + sy2 + infoAt(1e5);
        const labMid = label.getBoundingClientRect().top + sy2 + label.offsetHeight * 0.5;
        const w = Math.min(document.documentElement.clientWidth, 960);
        const artH = Math.round(Math.min(vh * 0.5, w * 1.05, 540));
        const extra = Math.max(0, Math.ceil(btnLate + 28 - (labMid - artH - ART_LIFT)));
        if (extra > 0) about.style.marginTop = `${(parseFloat(about.style.marginTop) || 0) + extra}px`;
        // 전시 정보(버튼)와 서문 그림 사이를 약 380px로 띄웁니다.
        about.style.marginTop = `${(parseFloat(about.style.marginTop) || 0) + INFO_ART_EXTRA}px`;
      }
    }
    [copyBlock, moreBlock, info, heroArt, rule, ...moreItems].forEach((el) => { if (el) el.style.animation = ""; });
    // 부제·전시 정보 줄이 스크롤에 맞춰 떠오르는 구간: 부제는 스크롤을 시작하자마자(0px부터),
    // 정보 줄은 각자 자리에 닿을 때부터, 앞 줄보다 최소 ITEM_GAP px 뒤에 차례로 ITEM_SPAN px 동안 떠오릅니다.
    // 부제도 전시 정보와 같은 효과로, 전시 정보가 나타나는 때에 맞춰 맨 앞 줄로 차례에 섞여 나타납니다.
    itemStart = itemAt.map((v, i) => (i === 0 ? (itemAt[1] !== undefined ? itemAt[1] : 0) : v));
    for (let i = 1; i < itemStart.length; i += 1) itemStart[i] = Math.max(itemStart[i], itemStart[i - 1] + ITEM_GAP);
    if (typeof buildHeroAnim === "function") buildHeroAnim();
    window.dispatchEvent(new Event("herolayout"));
  };
  measure();
  if (reduceMotion.matches) { revealMore(); return; }

  // 표지 글씨가 사라지는 정도는 시간이 아니라 스크롤 위치로 정합니다(튕기지 않고 스크롤을 그대로 따라감).
  // 제목 아래 끝이 화면 위에서 FADE_FROM px 지점에 오면 흐려지기 시작해, FADE_SPAN px 더 올라가면 다 사라집니다.
  // 표지 글씨는 제자리에 고정되어 페이지와 함께 올라가다가, 각 줄 윗끝이 화면 위끝에서 40px쯤에 닿으면
  // 위로 살짝(30px) 올라가며 흐려지기 시작해, 170px 더 스크롤하면 다 사라집니다(제목, 부제, 정보 줄마다 따로).
  const LIFT = 30, FADE_SPAN = 170;
  const FADE_FROM = titleEl.offsetHeight + FADE_TOP;
  const ease = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));
  const shownItem = moreItems.map(() => false);
  let lastStart = -10;
  const HIDE_BACK = 90;   // 나타난 자리보다 이만큼 더 위로 되돌아가면 사라짐
  let faded = false, curC = 0, curM = 0, curI = 0, curO = 1, running = false, lastT = 0;
  // CSS 스크롤 애니메이션: 위 움직임(따라 내려옴·끌려 내려옴·위로 흐려짐)을 스크롤 위치별로 미리 계산해 키프레임으로 넘깁니다.
  var buildHeroAnim = () => {
    if (!scrollAnim) return;
    const vh = window.innerHeight;
    let end = yMeet2 + 200;
    while (end < 20000 && ease((FADE_FROM - (titleEnd - end + copyAt(end))) / FADE_SPAN) < 1) end += 20;
    end += 40;
    const STEP = 8, kc = [], km = [], ki = [], ka = [];
    end = Math.ceil(end / STEP) * STEP;   // 마지막 키프레임(100%)이 꼭 들어가도록
    for (let y = 0; y <= end; y += STEP) {
      const pct = ((y / end) * 100).toFixed(3);
      const f = ease((FADE_FROM - (titleEnd - y + copyAt(y))) / FADE_SPAN);
      const op = (1 - f).toFixed(3);
      const c = copyAt(y) - LIFT * f;
      kc.push(`${pct}%{transform:translate3d(0,${c.toFixed(1)}px,0);opacity:${op}}`);
      km.push(`${pct}%{transform:translate3d(0,${moreAt(y).toFixed(1)}px,0)}`);
      ki.push(`${pct}%{transform:translate3d(0,${(infoAt(y) - moreAt(y)).toFixed(1)}px,0)}`);
      ka.push(`${pct}%{transform:translate3d(0,${artAt(y).toFixed(1)}px,0)}`);
    }
    // 부제·정보 줄: 줄마다 자기 구간(itemStart ~ +ITEM_SPAN)에서 떠오릅니다.
    const kf = [];
    for (let k = 0; k <= 10; k += 1) {
      const L = itemLook(k / 10);
      // 떠오를 때의 투명도는 filter로 줍니다(opacity는 사라질 때 씀).
      kf.push(`${k * 10}%{transform:translate3d(0,${L.ty.toFixed(1)}px,0);filter:blur(${L.bl.toFixed(2)}px) opacity(${L.op.toFixed(3)})}`);
    }
    moreItems.forEach((el, n) => el.setAttribute("data-hi", n));
    const outAt = (top) => Math.max(0, Math.round(top - FADE_TOP));
    const tl = "scroll(root block)";
    const itemRules = moreItems.map((el, n) => `[data-hi="${n}"]{animation:hero-item-k linear both,hero-out-k linear both;animation-timeline:${tl},${tl};animation-range:${itemStart[n]}px ${itemStart[n] + ITEM_SPAN}px,${outAt(itemTop[n])}px ${outAt(itemTop[n]) + FADE_SPAN}px;}`).join("")
      + `.hero-rule{animation:hero-rule-k linear both,hero-out-k linear both;animation-timeline:${tl},${tl};animation-range:${itemStart[0] + ITEM_SPAN * 0.3}px ${itemStart[0] + ITEM_SPAN}px,${outAt(ruleTop)}px ${outAt(ruleTop) + FADE_SPAN}px;}`;
    const ko = [];
    for (let k = 0; k <= 10; k += 1) { const f = ease(k / 10); ko.push(`${k * 10}%{opacity:${(1 - f).toFixed(3)};translate:0 ${(-LIFT * f).toFixed(1)}px}`); }
    const run = (name) => `animation:${name} linear both;animation-timeline:scroll(root block);animation-range:0px ${end}px;`;
    setScrollAnimCss("hero-scroll-anim", `@keyframes hero-copy-k{${kc.join("")}}@keyframes hero-more-k{${km.join("")}}@keyframes hero-info-k{${ki.join("")}}@keyframes hero-art-k{${ka.join("")}}`
      + `@keyframes hero-item-k{${kf.join("")}}@keyframes hero-out-k{${ko.join("")}}@keyframes hero-rule-k{from{filter:opacity(0);transform:scaleX(0)}to{filter:opacity(1);transform:scaleX(1)}}`
      + `@media (max-width:780px){.hero-copy{${run("hero-copy-k")}}.hero-more{${run("hero-more-k")}}.hero-info{${run("hero-info-k")}}.hero-art{${run("hero-art-k")}}${itemRules}}`);
    copyBlock.style.transform = moreBlock.style.transform = copyBlock.style.opacity = moreBlock.style.opacity = "";
    if (info) info.style.transform = "";
    void vh;
  };
  buildHeroAnim();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - (lastT || now)) / 1000);
    lastT = now;
    const y = window.scrollY;
    // 부제·정보 줄은 스크롤 위치에 맞춰 떠오릅니다(CSS 스크롤 애니메이션이 없으면 여기서 직접).
    if (!scrollAnim) {
      moreItems.forEach((el, i) => {
        const v = Math.max(0, Math.min(1, (y - itemStart[i]) / ITEM_SPAN));
        const L = itemLook(v);
        const fo = ease((FADE_TOP - (itemTop[i] - y)) / FADE_SPAN);   // 이 줄이 화면 위끝에 닿아 사라지는 정도
        el.style.opacity = (L.op * (1 - fo)).toFixed(3);
        el.style.transform = L.ty > 0.05 || fo > 0 ? `translate3d(0,${(L.ty - LIFT * fo).toFixed(1)}px,0)` : "";
        el.style.filter = L.bl > 0.02 ? `blur(${L.bl.toFixed(2)}px)` : "";
      });
      if (rule) {
        const v = Math.max(0, Math.min(1, (y - itemStart[0] - ITEM_SPAN * 0.3) / (ITEM_SPAN * 0.7)));
        rule.style.opacity = (v * (1 - ease((FADE_TOP - (ruleTop - y)) / FADE_SPAN))).toFixed(3);
        rule.style.transform = `scaleX(${v.toFixed(3)})`;
      }
      if (heroArt) heroArt.style.transform = `translate3d(0,${artAt(y).toFixed(1)}px,0)`;
    }
    // 표지 제목이 화면 위쪽에 가까워지면, 표지 글씨 전체가 스크롤에 맞춰 조금씩 위로 올라가며 흐려집니다.
    // 스크롤을 되돌리면 같은 길을 거꾸로 따라 다시 나타납니다.
    const titleBottom = titleEnd - y + copyAt(y);
    const gone = faded ? titleBottom < 40 : titleBottom < 0;
    if (gone !== faded) {
      faded = coverGone = gone;
      window.dispatchEvent(new Event("covergone"));
    }
    const f = ease((FADE_FROM - titleBottom) / FADE_SPAN);
    const tC = copyAt(y) - LIFT * f;
    const tM = moreAt(y);   // 부제·정보는 줄마다 따로 사라집니다(위)
    const tI = infoAt(y);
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
    copyBlock.style.opacity = curO < 1 ? curO.toFixed(3) : "";
    copyBlock.style.transform = curC ? `translate3d(0,${curC.toFixed(2)}px,0)` : "";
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
  const TEXT_AT = 0.95; // 그림이 번지기 시작한 지 0.95초 뒤에 제목이 위에서부터 떠오릅니다(그림 진행과 무관한 고정 시간).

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
      const sec = (now - start) / 1000 * INTRO_SPEED;   // 첫 화면 효과 1.8배 빠르게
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
  const PAPER = [251, 249, 243];
  const WHITE_K = 0.55;
  const r = (a, b) => a + Math.random() * (b - a);
  const waves = Array.from({ length: 7 }, (_, i) => [r(0.05, 0.16) * (i < 4 ? 1 : 2.6), r(0.05, 0.16) * (i < 4 ? 1 : 2.6), r(0, 6.3), r(0, 6.3), i < 4 ? 0.2 : 0.07]);
  // 좌표는 가로 100 기준. 세로 길이는 칸 비율에 따라 정해집니다.
  let W = 0, H = 0, scale = 1, data = null, grain = null, drops = [], reserve = [];
  let drawnAt = -1;

  function size() {
    // 캔버스는 서문 칸보다 위아래로 28vh씩 더 큽니다(CSS와 같은 값).
    const sec = about.getBoundingClientRect();
    const ext = window.innerHeight * 0.28;
    const rect = { left: sec.left, top: sec.top - ext, width: sec.width, height: sec.height + ext * 2 };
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
      for (let col = 0; col < 3; col += 1) {
        drops.push({ x: col * 50 + r(-10, 10), y: (row + 0.5) * (tall / rows) + r(-10, 10), r: r(16, 26), c: (row + col) % 3, at: Math.min(0.45, row * 0.08 + r(0, 0.08)) });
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

  // 서문 글 뒤 물감: 서문 그림에서 뽑은 세 가지 색(그림이 불러와지면 채워집니다)으로 진하게 번집니다.
  let artCols = null;
  function extractColors(img) {
    const c = document.createElement("canvas");
    const n = 48;
    c.width = c.height = n;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, n, n);
    let d;
    try { d = g.getImageData(0, 0, n, n).data; } catch (e) { return null; }
    // 색상을 12칸으로 나눠, 채도가 있는 픽셀을 칸마다 모읍니다(채도가 높을수록 무게를 더 줌).
    const bins = Array.from({ length: 12 }, (_, k) => ({ k, w: 0, r: 0, g: 0, b: 0 }));
    for (let i = 0; i < d.length; i += 4) {
      const R = d[i], G = d[i + 1], B = d[i + 2];
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
      const sat = mx ? (mx - mn) / mx : 0;
      if (sat < 0.2 || mx < 60 || mn > 235) continue;
      let h;
      if (mx === R) h = ((G - B) / (mx - mn)) % 6; else if (mx === G) h = (B - R) / (mx - mn) + 2; else h = (R - G) / (mx - mn) + 4;
      const b = bins[Math.floor(((h * 60 + 360) % 360) / 30)];
      const w = sat * sat;
      b.w += w; b.r += R * w; b.g += G * w; b.b += B * w;
    }
    const order = bins.filter((b) => b.w > 0).sort((a, b) => b.w - a.w);
    const pick = [];
    for (const b of order) {
      if (pick.every((p) => Math.min(Math.abs(p.k - b.k), 12 - Math.abs(p.k - b.k)) >= 2)) pick.push(b);
      if (pick.length === 3) break;
    }
    for (const b of order) { if (pick.length >= 3) break; if (!pick.includes(b)) pick.push(b); }
    if (!pick.length) return null;
    while (pick.length < 3) pick.push(pick[pick.length - 1]);
    return pick.map((b) => [b.r / b.w, b.g / b.w, b.b / b.w].map(Math.round));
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
        const white = smooth((field(reserve, dx, dy, growWhite) * (2 - grain[i]) - 0.02) / 1.1);
        let rr = PAPER[0], gg = PAPER[1], bb = PAPER[2];
        if (sum > 0) {
          // 세 색이 서로 섞여 중간색이 많이 생기지 않도록, 더 진한 쪽 색이 또렷하게 남게 섞습니다.
          const w0 = f[0] ** 3, w1 = f[1] ** 3, w2 = f[2] ** 3, ws = w0 + w1 + w2;
          rr = (cols[0][0] * w0 + cols[1][0] * w1 + cols[2][0] * w2) / ws;
          gg = (cols[0][1] * w0 + cols[1][1] * w1 + cols[2][1] * w2) / ws;
          bb = (cols[0][2] * w0 + cols[1][2] * w1 + cols[2][2] * w2) / ws;
        }
        // 물감 위로 하얀 자리가 흐릿하게 번져 덮습니다(경계가 드러나지 않게).
        const wk = white * WHITE_K;   // 글 뒤 하얀 자리는 옅게만: 물감색이 글 뒤로도 진하게 비칩니다
        px[i * 4] = Math.round(rr + (PAPER[0] - rr) * wk);
        px[i * 4 + 1] = Math.round(gg + (PAPER[1] - gg) * wk);
        px[i * 4 + 2] = Math.round(bb + (PAPER[2] - bb) * wk);
        px[i * 4 + 3] = Math.round(Math.max(paint * 150 * (1 - WHITE_K * white), white * 120));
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
    // 표지 그림과 같은 번짐: 큰 물방울 세 개가 차례로 떨어져 번지다가 맞닿아 하나로 합쳐집니다.
    // 좌표는 표지와 같은 설계 좌표(500×425)이고, 캔버스에 '꽉 채우기'로 맞춥니다.
    const DW = 500, DH = 425;
    const LAYERS = [
      { src: pickWork.src, drops: [
        { x: 135, y: 115, r: 190, at: 0 },
        { x: 375, y: 135, r: 190, at: 0.4 },
        { x: 250, y: 240, r: 150, at: 0.8 }
      ] }
    ];
    const SPREAD = 1.7;                                  // 한 방울이 다 번지는 시간(표지와 같은 단위)
    const END = 0.8 + SPREAD;                            // 진행도 1 = 표지 번짐이 끝나는 때
    const REACH = 1.7;
    const LEVEL = Math.pow(1 - 1 / (REACH * REACH), 2);
    const LO = LEVEL * 0.5, HI = LEVEL * 1.35;           // 표지와 같은 가장자리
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
      const waves = Array.from({ length: 6 }, (_, i) => [r(0.012, 0.05) * (i < 4 ? 1 : 2.4), r(0.012, 0.05) * (i < 4 ? 1 : 2.4), r(0, 6.3), r(0, 6.3), i < 4 ? 0.14 : 0.05]);
      const L2 = { ...L, img, waves, paper: document.createElement("canvas"), mask: document.createElement("canvas"), layer: document.createElement("canvas") };
      img.onload = () => { L2.ready = true; at = -1; artCols = extractColors(img) || artCols; drawnAt = -1; place(); if (reduceMotion.matches) draw(1); else kick(); };
      return L2;
    });
    let cw = 0, ch = 0, at = -1;
    function place() {
      // 너비는 화면 가득(PC는 최대 960px), 옅어지는 아래 끝이 'Exhibition Statement' 글자에 살짝 걸치게 둡니다.
      const vw = document.documentElement.clientWidth;
      const w = Math.min(vw, 960);
      const h = Math.round(Math.min(window.innerHeight * 0.5, w * 1.05, 540));
      artCanvas.style.width = `${w}px`;
      artCanvas.style.height = `${h}px`;
      artCanvas.style.left = `${Math.round((copy.clientWidth - w) / 2)}px`;
      const label = copy.querySelector(".section-label") || title;
      artCanvas.style.top = `${Math.round(label.offsetTop + label.offsetHeight * 0.5 - h - ART_LIFT)}px`;   // 서문 제목과의 간격을 두 배로(그림을 ART_LIFT px 위로)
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
        const mw = L.mask.width, mh = L.mask.height;
        const sc = Math.max(mw / DW, mh / DH);
        L.fit = { sc, ox: (mw - DW * sc) / 2, oy: (mh - DH * sc) / 2 };
        L.noise = new Float32Array(mw * mh);
        for (let y = 0; y < mh; y += 1) {
          for (let x = 0; x < mw; x += 1) {
            let n = 1;
            const dx = (x - L.fit.ox) / sc, dy = (y - L.fit.oy) / sc;
            for (const [fx, fy, px, py, amp] of L.waves) n += amp * Math.sin(dx * fx + px) * Math.sin(dy * fy + py);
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
      const s = Math.max(cw / L.img.naturalWidth, ch / L.img.naturalHeight);
      const iw = L.img.naturalWidth * s, ih = L.img.naturalHeight * s;
      L.paper.getContext("2d").drawImage(L.img, (cw - iw) / 2, (ch - ih) / 2, iw, ih);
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
        // 표지와 같은 시간 흐름: 진행도 0~1을 표지 번짐의 0~END초에 맞춥니다.
        const sec = s * END;
        const { sc, ox, oy } = L.fit;
        for (const d of L.drops) {
          const g = spread((sec - d.at) / SPREAD);
          if (g <= 0) continue;
          const reach = d.r * sc * g * REACH;
          live.push({ x: ox + d.x * sc, y: oy + d.y * sc, rr: reach * reach });
        }
        if (!live.length) continue;
        const px = L.maskData.data;
        for (let y = 0; y < mh; y += 1) {
          // 표지 그림은 윗끝이 화면 위끝이라 곧은 선이 보이지 않지만, 서문 그림은 화면 가운데서 보이므로
          // 윗끝도 아래 끝처럼 물기가 줄어 물이 번진 모양으로 끝나게 합니다.
          const fy = y / (mh - 1);
          const topWet = sm(fy / 0.22);
          for (let x = 0; x < mw; x += 1) {
            let f = 0;
            for (const d of live) {
              const dx = x - d.x, dy = y - d.y;
              const k = (dx * dx + dy * dy) / d.rr;
              if (k < 1) f += (1 - k) * (1 - k);
            }
            const i = y * mw + x;
            const v = (f * topWet * L.noise[i] - LO) / (HI - LO);
            px[i * 4 + 3] = v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * v * (3 - 2 * v) * 255);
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
  let aNow = 0, artGo = false;
  const ART_DUR = 2;   // 서문 그림이 다 번지는 시간(초)

  // 서문은 스크롤 위치에 바로 묶지 않고, 정해진 자리에 이르면 시간에 맞춰 천천히 나타납니다.
  // - 물감 번짐(p)은 스크롤을 부드럽게 뒤따라갑니다.
  // - 제목: 표지 제목이 화면 위로 가려져 표지 글씨가 사라질 때(PC는 서문 제목이 화면 아래 3분의 1 지점에 올 때) 1초 동안 또렷해집니다.
  // - 본문: 조금 더 올라오면(진행도 0.45), 뒤 배경이 밝아지는 것과 함께 3초 동안
  //   아래에서 살짝 당겨 올라오며 나타납니다. 스크롤을 되돌리면 천천히 다시 사라집니다.
  const title = lines[0];
  const phone = window.matchMedia("(max-width: 780px)").matches;
  const body = about.querySelector(".statement");
  const TITLE_IN = 1.0, BODY_IN = 3.0, TITLE_OUT = 1.0, BODY_OUT = 1.8;
  // 위로 되돌아갈 때는 나타날 때와 같은 길을 거꾸로: 본문은 아래로 내려가며 흐려지고(배경도 다시 물감색으로),
  // 제목은 다시 번지듯 흐려집니다. 본문은 스크롤 위치에 묶여 드러납니다(아래 bTarget).
  let pNow = 0, tNow = 0, bNow = 0, titleOn = false, bodyOn = false, bodyShown = false;
  // 제목 위에 떨어지는 물방울(제목 상자 기준 비율, r은 가로 기준). 그림과 같은 번짐 곡선을 씁니다.
  const T_DROPS = [
    { x: 0.08, y: 0.28, r: 0.15, at: 0 },
    { x: 0.42, y: 0.24, r: 0.15, at: 0.06 },
    { x: 0.26, y: 0.30, r: 0.13, at: 0.16 },
    { x: 0.62, y: 0.30, r: 0.13, at: 0.22 },
    { x: 0.14, y: 0.76, r: 0.15, at: 0.1 },
    { x: 0.40, y: 0.74, r: 0.14, at: 0.2 },
    { x: 0.66, y: 0.78, r: 0.14, at: 0.3 },
    { x: 0.86, y: 0.50, r: 0.14, at: 0.4 }
  ];
  const T_SPREAD = 0.6, T_REACH = 1.7;
  const tSpread = (u) => {
    if (u <= 0) return 0;
    if (u < 0.06) return (u / 0.06) * 0.22;
    return 0.22 + 0.78 * (1 - Math.pow(1 - Math.min(1, (u - 0.06) / 0.94), 2.3));
  };
  function titleMask(s) {
    if (s >= 1) return "none";
    const w = title.offsetWidth || 300;
    const parts = T_DROPS.map((d) => {
      const g = tSpread((s - d.at) / T_SPREAD);
      const R = Math.max(0.01, d.r * w * g * T_REACH);
      return `radial-gradient(circle ${R.toFixed(1)}px at ${(d.x * 100).toFixed(0)}% ${(d.y * 100).toFixed(0)}%, #000 45%, rgba(0,0,0,.35) 75%, transparent 100%)`;
    });
    return parts.join(",");
  }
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
    let sRaw = null, sTitle = null;
    if (artCanvas) {
      const ar = artCanvas.getBoundingClientRect();
      const tt0 = title.getBoundingClientRect().top;
      const mid = (tt0 + body.getBoundingClientRect().bottom) / 2;
      const travel = vh / 6 + (mid - tt0);
      // 시작 자리는 이전과 같고, 다 번지는 때는 그림의 옅어지는 위끝(14%)이 화면 위로 넘어가 그림 윗선이 화면 위끝에 맞을 때입니다.
      // 시작 자리: 이전보다 절반 더 아래(그림 윗끝이 화면 위에서 약 190px → 285px일 때)
      const atStart = 1.75 * (-ar.height * 0.05 - 60 + 0.85 * 0.88 * travel);
      const atEndOld = -ar.height * 0.14;
      if (atStart - atEndOld > 40) sTitle = (atStart - ar.top) / (atStart - atEndOld);
      // 그림은 본문이 반쯤 나올 때(가운데 줄의 원래 자리가 화면 아래 끝에 닿을 때)까지 천천히 다 번집니다.
      const midLine = bodyLines[Math.floor(bodyLines.length / 2)];
      const offMid = copy.getBoundingClientRect().top + midLine.offsetTop - ar.top;
      const atEnd0 = Math.min(atStart - 60, vh * ART_REF - offMid);
      // 퍼지는 속도는 0.6배: 다 번지는 데 드는 스크롤을 1/0.6배로 늘립니다.
      sRaw = (atStart - ar.top) / ((atStart - atEnd0) / ART_SPEED);
    }
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    // 글씨는 PR 61 때와 같이: 제목은 표지 글씨가 사라지는 순간(PC는 진행도 0.02) 1초 동안 또렷해지고,
    // 본문은 진행도 0.45를 지나면 3초 동안 아래에서 당겨 올라오며 나타납니다.
    if (phone && !reduceMotion.matches) titleOn = coverGone;   // 폰: 표지 글씨가 사라지는 순간 함께
    else if (P > 0.02) titleOn = true; else if (P <= 0) titleOn = false;
    // 서문 제목: 그림과 같은 번짐을 그림의 0.5배 속도로(그림이 다 번지는 데 드는 스크롤의 두 배 동안) 드러냅니다.
    // 서문 그림·제목: 스크롤로 시작 자리에 닿으면 시작하고, 그다음은 스크롤과 상관없이 0.5초 동안 끝까지 번집니다.
    // 시작 자리 위로 되돌아가면 같은 0.5초 동안 거꾸로 줄어듭니다.
    const sGo = sRaw !== null ? sRaw : (P - 0.02) / 0.88;
    if (!artGo && sGo > 0) artGo = true; else if (artGo && sGo < -0.02) artGo = false;
    const tTarget = artGo ? 1 : 0;
    tNow = artGo ? Math.min(1, tNow + dt / ART_DUR) : Math.max(0, tNow - dt / ART_DUR);
    // 본문은 제목이 다 나타났을 때 나타납니다(조금 되돌아가면 다시 숨김).
    pNow += (pTarget - pNow) * (1 - Math.exp(-dt * 3));
    if (Math.abs(pTarget - pNow) < 0.002) pNow = pTarget;
    bNow = bodyOn ? Math.min(1, bNow + dt / BODY_IN) : Math.max(0, bNow - dt / BODY_OUT);
    const eB = easeOut(bNow);
    if (rect.bottom > -vh && rect.top < vh * 2) paint(pNow, easeInOut(bNow));
    // 그림 번짐: 진행도 0.02에서 떨어지기 시작해 0.9면 다 번집니다.
    // 그림 맨 윗줄(칠해지는 윗끝)이 화면 맨 위에 닿을 때 다 번지고, 번지는 거리는 이전의 0.85배입니다.
    const aTarget = artGo ? 1 : 0;
    aNow = artGo ? Math.min(1, aNow + dt / ART_DUR) : Math.max(0, aNow - dt / ART_DUR);
    if (art && rect.bottom > -vh && rect.top < vh * 2) art.draw(aNow);
    // 서문 제목: 그림과 같은 물방울 번짐으로, 그림과 같은 진행(aNow)에 맞춰 드러납니다.
    // 서문 제목: 본문 줄과 같은 효과(아래에서 올라오며 0.5초 페이드인)로, 같은 자리에서 나타나고 되돌리면 거꾸로 사라집니다.
    // 서문 본문: 줄마다 원래 자리(윗끝)가 화면 아래 끝에 들어오면 0.3초 동안 아래에서 올라오며 나타나고,
    // 되돌려 그 자리 아래로 내려가면 같은 효과를 거꾸로 하며 사라집니다.
    const copyTop = copy.getBoundingClientRect().top;
    {
      const top = copyTop + title.offsetTop;
      if (!titleLineOn && top <= vh * LINE_AT) { titleLineOn = true; title.classList.add("st-on"); }
      else if (titleLineOn && top > vh * LINE_AT + 12) { titleLineOn = false; title.classList.remove("st-on"); }
    }
    // 서문 본문: 줄마다 화면 위 84% 지점보다 LINE_RUN px 아래에서 떠오르기 시작해, 84% 지점에 오면 다 나타납니다.
    // 효과 길이가 줄 간격(약 34px)보다 길어서, 앞 줄이 다 나타나기 전에 다음 줄이 이어서 겹쳐 시작됩니다.
    bodyLines.forEach((el, i) => {
      const top = copyTop + el.offsetTop;
      const v = Math.max(0, Math.min(1, (vh * LINE_AT + LINE_RUN - top) / LINE_RUN));
      const e = 1 - (1 - v) ** 3;
      if (lineP[i] === e) return;
      lineP[i] = e;
      lineOn[i] = e > 0;
      el.style.opacity = e.toFixed(3);
      el.style.translate = e >= 1 ? "none" : `0 ${((1 - e) * 36).toFixed(1)}px`;
    });
    const nOn = lineOn.filter(Boolean).length;
    bodyOn = nOn > 0;
    const done = pNow === pTarget && bNow === (bodyOn ? 1 : 0) && aNow === aTarget && tNow === tTarget;
    if (done) { running = false; lastT = 0; } else requestAnimationFrame(frame);
  }
  const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
  lines.forEach((el) => { el.style.setProperty("--t", "1"); el.classList.add("is-clear"); });
  const bodyLines = lines.slice(1);
  const ART_REF = 0.97, ART_SPEED = 0.6;
  const LINE_AT = 0.84;   // 서문 제목·본문 줄: 원래 자리가 화면 위에서 84% 지점(이전 80%에서 한 줄 아래)에 오면 나타납니다
  let titleLineOn = false;
  const lineOn = bodyLines.map(() => false);
  const lineP = bodyLines.map(() => -1);
  const LINE_RUN = 100;   // 본문 한 줄이 떠오르는 스크롤 길이(px, 0.5초짜리 효과의 두 배쯤 길게)
  if (reduceMotion.matches) {
    paint(1, 1);
    title.style.setProperty("--t", "1");
    title.classList.add("is-clear");
  } else {
    body.classList.add("by-line");
    title.classList.add("st-fade");
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("covergone", kick);
    window.addEventListener("resize", () => { W = 0; drawnAt = -1; if (art) art.place(); kick(); });
    window.addEventListener("herolayout", () => { if (art) art.place(); });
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
    // 서문 글이 빠지는 효과(이전 표지와 같은 값)
    const LIFT = 70, FADE_FROM = 320, FADE_SPAN = 170;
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
