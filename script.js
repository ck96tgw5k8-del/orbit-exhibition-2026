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
// 첫 화면: 무작위 대표작품
// ---------------------------------------------------------------------------
const hero = document.querySelector(".hero");
const heroArtImage = document.querySelector("#hero-art-image");
if (hero && heroArtImage) {
  // Pick a random artist's work, then start the opening animation once it has loaded.
  let opened = false;
  const openCover = () => {
    if (opened) return;
    opened = true;
    hero.classList.add("is-open");
  };
  heroArtImage.addEventListener("load", openCover, { once: true });
  heroArtImage.addEventListener("error", openCover, { once: true });
  setTimeout(openCover, 2500);
  const pick = artists[Math.floor(Math.random() * artists.length)];
  heroArtImage.alt = `${pick.name}의 ${pick.works[0].title}`;
  heroArtImage.src = pick.works[0].src;
}

// ---------------------------------------------------------------------------
// 작가 상세 보기: 작품을 옆으로 밀어 넘겨 봅니다.
// ---------------------------------------------------------------------------
const dialog = document.querySelector("#work-dialog");
const workTrack = document.querySelector("#work-track");
const workDots = document.querySelector("#work-dots");
const workPrev = document.querySelector("#work-prev");
const workNext = document.querySelector("#work-next");
const dialogCopy = document.querySelector(".dialog-copy");
const dialogTitle = document.querySelector("#dialog-title");
const dialogArtist = document.querySelector("#dialog-artist");
const dialogDescription = document.querySelector("#dialog-description");
const dialogSize = document.querySelector("#dialog-size");
const artistWorks = document.querySelector("#artist-works");
let currentArtist = null;
let currentIndex = -1;
let showToken = 0;

function applyDialogColors(colors) {
  dialog.style.setProperty("--art-bg", css(colors.bg));
  dialog.style.setProperty("--art-title", css(colors.title));
  dialog.style.setProperty("--art-accent", css(colors.accent));
  dialog.style.setProperty("--art-muted", css(colors.muted));
  document.documentElement.style.setProperty("--art-backdrop", css(colors.deep, 0.8));
  if (themeColorMeta) themeColorMeta.content = hex(colors.deep);
}

function writeCopy(artist, work) {
  dialogTitle.textContent = work.title;
  dialogArtist.textContent = artist.name;
  dialogDescription.textContent = work.description || "";
  dialogDescription.hidden = !dialogDescription.textContent;
  dialogSize.textContent = [work.size, work.medium].filter(Boolean).join(" · ");
  dialogSize.hidden = !dialogSize.textContent;
}

async function showWork(index, { instant = false } = {}) {
  if (!currentArtist || index === currentIndex) return;
  const artist = currentArtist;
  const work = artist.works[index];
  const token = ++showToken;
  currentIndex = index;

  if (instant) {
    writeCopy(artist, work);
  } else {
    // 글은 살짝 사라졌다가 새 작품 이야기로 다시 떠오릅니다.
    dialogCopy.classList.add("is-changing");
    setTimeout(() => {
      if (token !== showToken) return;
      writeCopy(artist, work);
      dialogCopy.classList.remove("is-changing");
    }, 220);
  }

  workDots.querySelectorAll("button").forEach((dot, i) => {
    dot.classList.toggle("is-active", i === index);
    dot.setAttribute("aria-current", i === index ? "true" : "false");
  });
  workPrev.disabled = index === 0;
  workNext.disabled = index === artist.works.length - 1;

  const img = workTrack.children[index].querySelector("img");
  if (!(await whenLoaded(img)) || token !== showToken) return;
  const colors = readColors(img);
  if (colors) applyDialogColors(colors);
}

function goTo(index) {
  const slide = workTrack.children[index];
  if (slide) {
    const left = slide.offsetLeft - (workTrack.clientWidth - slide.offsetWidth) / 2;
    workTrack.scrollTo({ left, behavior: "smooth" });
  }
}

// 가운데에 가장 가까이 온 그림을 찾습니다.
function nearestSlide() {
  const center = workTrack.scrollLeft + workTrack.clientWidth / 2;
  let best = 0;
  let bestDistance = Infinity;
  [...workTrack.children].forEach((slide, i) => {
    const distance = Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - center);
    if (distance < bestDistance) { bestDistance = distance; best = i; }
  });
  return best;
}

// 넘기는 동안 가운데 그림은 또렷하게, 양옆 그림은 흐리게 둡니다.
function markCentered() {
  const index = nearestSlide();
  [...workTrack.children].forEach((slide, i) => slide.classList.toggle("is-center", i === index));
}

// 손가락을 떼고 넘김이 멈춘 자리의 작품을 보여 줍니다.
let scrollTimer = null;
workTrack.addEventListener("scroll", () => {
  requestAnimationFrame(markCentered);
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => {
    showWork(nearestSlide());
  }, 90);
}, { passive: true });
workPrev.addEventListener("click", () => goTo(currentIndex - 1));
workNext.addEventListener("click", () => goTo(currentIndex + 1));
dialog.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") goTo(currentIndex - 1);
  if (event.key === "ArrowRight") goTo(currentIndex + 1);
});

function openArtist(artist) {
  currentArtist = artist;
  currentIndex = -1;
  const many = artist.works.length > 1;
  dialog.classList.toggle("has-many", many);

  workTrack.innerHTML = artist.works.map((work, i) => `
    <figure class="work-slide" aria-label="${artist.works.length}점 중 ${i + 1}번째">
      <img src="${work.src}" alt="${artist.name}의 ${work.title}" ${i ? 'loading="lazy"' : ""}>
    </figure>`).join("");
  workDots.innerHTML = many
    ? artist.works.map((work, i) =>
        `<button type="button" aria-label="${work.title} 보기" data-index="${i}"></button>`).join("")
    : "";
  workDots.querySelectorAll("button").forEach((dot) => {
    dot.addEventListener("click", () => goTo(Number(dot.dataset.index)));
  });
  artistWorks.innerHTML = many ? "" : `<p>${artist.name} 작가의 다른 작품이 곧 이곳에 함께 걸립니다.</p>`;
  artistWorks.hidden = many;

  dialog.showModal();
  workTrack.scrollLeft = 0;
  markCentered();
  showWork(0, { instant: true });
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
