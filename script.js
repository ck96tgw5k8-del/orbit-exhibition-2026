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
// 색 추출: 작품을 작게 줄여 픽셀 색을 모은 뒤, 많이 쓰였고 서로 다른 색 다섯 가지를 고릅니다.
// ---------------------------------------------------------------------------
const PAPER = [244, 241, 232];
const paletteCache = new Map();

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
  let [h, s, l] = rgbToHsl(rgb);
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

function extractPalette(img, count = 5) {
  if (paletteCache.has(img.currentSrc || img.src)) return paletteCache.get(img.currentSrc || img.src);
  const scale = 64 / Math.max(img.naturalWidth, img.naturalHeight);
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
    return null; // file:// 등에서 캔버스 읽기가 막히면 기본 색을 유지합니다.
  }

  const bins = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key) || [0, 0, 0, 0];
    bin[0] += r; bin[1] += g; bin[2] += b; bin[3] += 1;
    bins.set(key, bin);
  }

  const candidates = [...bins.values()].map(([r, g, b, n]) => {
    const rgb = [r / n, g / n, b / n].map(Math.round);
    const [, s, l] = rgbToHsl(rgb);
    const tonal = l < 0.12 || l > 0.92 ? 0.25 : 1;
    return { rgb, n, s, score: n * (0.2 + s * 1.5) * tonal };
  }).sort((a, b) => b.score - a.score);

  const picked = [];
  for (const c of candidates) {
    const distinct = picked.every((p) =>
      Math.hypot(p.rgb[0] - c.rgb[0], p.rgb[1] - c.rgb[1], p.rgb[2] - c.rgb[2]) > 52
    );
    if (distinct) picked.push(c);
    if (picked.length === count) break;
  }
  const result = picked.map((p) => ({ rgb: p.rgb, s: p.s }));
  paletteCache.set(img.currentSrc || img.src, result);
  return result;
}

// 추출한 색으로 배경·포인트 색을 정합니다.
function themeFromPalette(palette) {
  const dominant = palette[0].rgb;
  const vivid = [...palette].sort((a, b) => b.s - a.s)[0].rgb;
  const tint = mix(dominant, PAPER, 0.84);
  return {
    swatches: palette.map((p) => p.rgb),
    vivid,
    tint,
    accent: readableOn(vivid, tint),
    glow: mix(vivid, PAPER, 0.35),
    deep: mix(dominant, [18, 18, 16], 0.78)
  };
}

function renderSwatches(container, swatches) {
  container.innerHTML = swatches
    .map((rgb, i) => `<span class="swatch" style="--swatch:${css(rgb)};--i:${i}" title="${hex(rgb)}"></span>`)
    .join("");
  // 다음 프레임에 클래스를 붙여 하나씩 담기는 애니메이션을 시작합니다.
  container.classList.remove("is-filled");
  requestAnimationFrame(() => requestAnimationFrame(() => container.classList.add("is-filled")));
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
// 첫 화면: 무작위 대표작품 + 그 작품에서 담은 색
// ---------------------------------------------------------------------------
const hero = document.querySelector(".hero");
const heroArtImage = document.querySelector("#hero-art-image");
const heroPalette = document.querySelector("#hero-palette");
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
  heroArtImage.addEventListener("load", () => {
    const palette = extractPalette(heroArtImage);
    if (palette && palette.length) {
      const theme = themeFromPalette(palette);
      hero.style.setProperty("--hero-accent", css(readableOn(theme.vivid, PAPER, 3.2)));
      hero.style.setProperty("--hero-glow-1", css(theme.glow, 0.55));
      hero.style.setProperty("--hero-glow-2", css(mix(theme.swatches[1] || theme.glow, PAPER, 0.4), 0.45));
      hero.classList.add("has-palette");
      if (heroPalette) {
        heroPalette.innerHTML = theme.swatches
          .map((rgb, i) => `<span class="swatch" style="--swatch:${css(rgb)};--i:${i}"></span>`)
          .join("");
        heroPalette.setAttribute("aria-label", `${pick.name}의 「${work.title}」에서 담은 색`);
      }
    }
    openCover();
  }, { once: true });
  heroArtImage.addEventListener("error", openCover, { once: true });
  setTimeout(openCover, 2500);
  heroArtImage.src = work.src;
}

// ---------------------------------------------------------------------------
// 작가 상세 보기
// ---------------------------------------------------------------------------
const dialog = document.querySelector("#work-dialog");
const dialogArt = document.querySelector("#dialog-art");
const dialogTitle = document.querySelector("#dialog-title");
const dialogArtist = document.querySelector("#dialog-artist");
const dialogDescription = document.querySelector("#dialog-description");
const dialogSize = document.querySelector("#dialog-size");
const dialogPalette = document.querySelector("#dialog-palette");
const artistWorks = document.querySelector("#artist-works");
let showToken = 0;

function applyDialogTheme(theme) {
  dialog.style.setProperty("--art-tint", css(theme.tint));
  dialog.style.setProperty("--art-accent", css(theme.accent));
  document.documentElement.style.setProperty("--art-backdrop", css(theme.deep, 0.78));
  dialog.classList.add("has-palette");
  renderSwatches(dialogPalette, theme.swatches);
  if (themeColorMeta) themeColorMeta.content = hex(theme.deep);
}

async function showWork(artist, workIndex) {
  const work = artist.works[workIndex];
  const token = ++showToken;
  dialogTitle.textContent = work.title;
  dialogArtist.textContent = artist.name;
  dialogDescription.textContent = work.description || "";
  dialogSize.textContent = [work.size, work.medium].filter(Boolean).join(" · ");
  dialogSize.hidden = !dialogSize.textContent;
  dialogDescription.hidden = !dialogDescription.textContent;

  const img = new Image();
  img.src = work.src;
  img.alt = `${artist.name}의 ${work.title}`;
  dialogArt.replaceChildren(img);

  artistWorks.querySelectorAll(".work-thumb").forEach((thumb, i) => {
    thumb.classList.toggle("is-active", i === workIndex);
    thumb.setAttribute("aria-current", i === workIndex ? "true" : "false");
  });

  if (!(await whenLoaded(img)) || token !== showToken) return;
  const palette = extractPalette(img);
  if (palette && palette.length) applyDialogTheme(themeFromPalette(palette));
}

function openArtist(artist) {
  if (artist.works.length > 1) {
    artistWorks.innerHTML =
      `<p>${artist.name} 작가의 작품 ${artist.works.length}점</p>` +
      artist.works.map((work, i) => `
        <button class="work-thumb" type="button" data-index="${i}" aria-label="${work.title} 보기">
          <img src="${work.src}" alt="" loading="lazy">
          <span>${i === 0 ? "대표작품" : work.title}</span>
        </button>`).join("");
    artistWorks.querySelectorAll(".work-thumb").forEach((thumb) => {
      thumb.addEventListener("click", () => showWork(artist, Number(thumb.dataset.index)));
    });
  } else {
    artistWorks.innerHTML = `<p>${artist.name} 작가의 다른 작품이 곧 이곳에 함께 걸립니다.</p>`;
  }
  dialogPalette.innerHTML = "";
  dialogPalette.classList.remove("is-filled");
  showWork(artist, 0);
  dialog.showModal();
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
