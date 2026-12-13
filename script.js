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
// 그림을 작게 줄여 주된 색과 분위기를 읽고, 그 분위기를 배경에 차오르게 합니다.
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

  const tint = mix(dominant.rgb, PAPER, 0.78);
  const result = {
    tint,
    accent: readableOn(vivid.rgb, tint),
    heroAccent: readableOn(vivid.rgb, PAPER, 3.2),
    deep: mix(dominant.rgb, [18, 18, 16], 0.8),
    mood: paintMood(img)
  };
  colorCache.set(key, result);
  return result;
}

// 작품의 분위기 그림: 그림을 손톱만 하게 줄였다가 여러 번에 걸쳐 키워
// 형태는 사라지고 색의 흐름만 남은, 물에 풀린 듯한 배경을 만듭니다.
// 미리 흐리게 만들어 두므로 화면에서는 CSS blur 없이 가볍게 움직입니다.
function paintMood(img) {
  const ratio = img.naturalWidth / img.naturalHeight;
  let w = 9;
  let h = Math.max(6, Math.round(w / ratio));
  let canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  let ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, w, h);

  // 색을 조금 더 머금게 채도를 살짝 올립니다.
  const px = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < px.data.length; i += 4) {
    const [hh, s, l] = rgbToHsl([px.data[i], px.data[i + 1], px.data[i + 2]]);
    const [r, g, b] = hslToRgb([hh, Math.min(1, s * 1.18), l]);
    px.data[i] = r; px.data[i + 1] = g; px.data[i + 2] = b;
  }
  ctx.putImageData(px, 0, 0);

  while (w < 220) {
    const next = document.createElement("canvas");
    next.width = w * 2;
    next.height = h * 2;
    const nctx = next.getContext("2d");
    nctx.imageSmoothingEnabled = true;
    nctx.imageSmoothingQuality = "high";
    nctx.drawImage(canvas, 0, 0, next.width, next.height);
    canvas = next;
    w = next.width;
    h = next.height;
  }
  return canvas.toDataURL("image/jpeg", 0.82);
}

function whenLoaded(img) {
  return new Promise((resolve) => {
    if (img.complete && img.naturalWidth) return resolve(true);
    img.addEventListener("load", () => resolve(true), { once: true });
    img.addEventListener("error", () => resolve(false), { once: true });
  });
}

// 배경 그림 한 겹을 만들어 container에 얹고, 아래에서부터 차오르게 합니다.
// 이전 겹은 새 겹이 다 차오른 뒤 치웁니다.
function fillMood(container, colors, delay = 0) {
  const layer = document.createElement("span");
  layer.className = "mood-layer";
  layer.style.backgroundImage = `url("${colors.mood}")`;
  layer.style.setProperty("--veil", css(colors.tint));
  container.append(layer);
  const older = [...container.querySelectorAll(".mood-layer")].slice(0, -1);
  setTimeout(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add("is-filled")));
    setTimeout(() => older.forEach((old) => old.remove()), 2600);
  }, delay);
}

const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const defaultThemeColor = themeColorMeta ? themeColorMeta.content : "#f3eee6";

// ---------------------------------------------------------------------------
// 스크롤 등장 효과 + 작가 목록: 작품 분위기가 이름 칸에 차오릅니다.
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

const moodObserver = new IntersectionObserver((entries) => {
  entries.forEach(async (entry) => {
    if (!entry.isIntersecting) return;
    moodObserver.unobserve(entry.target);
    const img = entry.target.querySelector(".artist-image");
    if (!(await whenLoaded(img))) return;
    const colors = readColors(img);
    if (colors) fillMood(entry.target.querySelector(".mood"), colors, 300);
  });
}, { threshold: 0.45 });

document.querySelectorAll(".artist-row").forEach((row) => {
  const mood = document.createElement("span");
  mood.className = "mood";
  mood.setAttribute("aria-hidden", "true");
  row.querySelector(".artist-meta").prepend(mood);
  moodObserver.observe(row);
});

// ---------------------------------------------------------------------------
// 첫 화면: 무작위 대표작품이 펼쳐진 뒤, 그 작품의 분위기가 화면에 차오릅니다.
// ---------------------------------------------------------------------------
const hero = document.querySelector(".hero");
const heroArtImage = document.querySelector("#hero-art-image");
const heroMood = document.querySelector("#hero-mood");
if (hero && heroArtImage) {
  let opened = false;
  const openCover = () => {
    if (opened) return;
    opened = true;
    hero.classList.add("is-open");
  };
  const pick = artists[Math.floor(Math.random() * artists.length)];
  const work = pick.works[0];
  heroArtImage.alt = `${pick.name}의 ${work.title}`;
  heroArtImage.src = work.src;
  whenLoaded(heroArtImage).then((ok) => {
    const colors = ok && readColors(heroArtImage);
    if (colors) {
      hero.style.setProperty("--hero-accent", css(colors.heroAccent));
      if (heroMood) fillMood(heroMood, colors, 1300);
    }
    openCover();
  });
  setTimeout(openCover, 2500);
}

// ---------------------------------------------------------------------------
// 작가 상세 보기: 작품을 옆으로 밀어 넘겨 봅니다.
// ---------------------------------------------------------------------------
const dialog = document.querySelector("#work-dialog");
const workTrack = document.querySelector("#work-track");
const workDots = document.querySelector("#work-dots");
const workPrev = document.querySelector("#work-prev");
const workNext = document.querySelector("#work-next");
const dialogMood = document.querySelector("#dialog-mood");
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
  dialog.style.setProperty("--art-tint", css(colors.tint));
  dialog.style.setProperty("--art-accent", css(colors.accent));
  document.documentElement.style.setProperty("--art-backdrop", css(colors.deep, 0.8));
  fillMood(dialogMood, colors, 60);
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
  if (slide) workTrack.scrollTo({ left: slide.offsetLeft, behavior: "smooth" });
}

// 손가락을 떼고 넘김이 멈춘 자리의 작품을 보여 줍니다.
let scrollTimer = null;
workTrack.addEventListener("scroll", () => {
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => {
    const index = Math.round(workTrack.scrollLeft / workTrack.clientWidth);
    showWork(Math.max(0, Math.min(index, workTrack.children.length - 1)));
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
  artistWorks.innerHTML = many
    ? `<p>${artist.name} 작가의 작품 ${artist.works.length}점 · 그림을 옆으로 넘겨 보세요</p>`
    : `<p>${artist.name} 작가의 다른 작품이 곧 이곳에 함께 걸립니다.</p>`;

  dialogMood.replaceChildren();
  dialog.showModal();
  workTrack.scrollLeft = 0;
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
