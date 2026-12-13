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
// 그림을 작게 줄여 색을 읽고, 가장 선명한 색이 놓인 자리를 찾습니다.
// 흑백으로 놓인 그림은 그 자리에서부터 물감이 번지듯 색이 차오릅니다.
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
    return null; // file:// 등에서 캔버스 읽기가 막히면 기본 연출만 씁니다.
  }

  const bins = new Map();
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key) || { r: 0, g: 0, b: 0, x: 0, y: 0, n: 0 };
    bin.r += r; bin.g += g; bin.b += b;
    bin.x += p % w; bin.y += Math.floor(p / w); bin.n += 1;
    bins.set(key, bin);
  }

  let dominant = null;
  let vivid = null;
  for (const bin of bins.values()) {
    const rgb = [bin.r / bin.n, bin.g / bin.n, bin.b / bin.n].map(Math.round);
    const [, s, l] = rgbToHsl(rgb);
    const tonal = l < 0.14 || l > 0.9 ? 0.2 : 1;
    const c = {
      rgb,
      // 번짐이 시작될 자리: 이 색이 모여 있는 곳의 중심(%)
      x: ((bin.x / bin.n + 0.5) / w) * 100,
      y: ((bin.y / bin.n + 0.5) / h) * 100,
      weight: bin.n * tonal,
      vividness: bin.n ** 0.5 * s * s * tonal
    };
    if (!dominant || c.weight > dominant.weight) dominant = c;
    if (!vivid || c.vividness > vivid.vividness) vivid = c;
  }

  const tint = mix(dominant.rgb, PAPER, 0.8);
  const result = {
    origin: `${vivid.x.toFixed(1)}% ${vivid.y.toFixed(1)}%`,
    tint,
    accent: readableOn(vivid.rgb, tint),
    heroAccent: readableOn(vivid.rgb, PAPER, 3.2),
    glow: mix(vivid.rgb, PAPER, 0.35),
    deep: mix(dominant.rgb, [18, 18, 16], 0.8),
    // 작게 줄인 그림 자체를 흐린 배경 빛으로 씁니다 (가볍습니다).
    blurUrl: canvas.toDataURL("image/jpeg", 0.7)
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

// 그림 위에 같은 그림을 한 장 더 얹고, 아래는 흑백·위는 색으로 둡니다.
// 위 그림의 마스크가 넓어지며 색이 번집니다.
function makeBloom(img) {
  const wrap = document.createElement("span");
  wrap.className = "bloom";
  img.replaceWith(wrap);
  img.classList.add("bloom-base");
  const color = img.cloneNode();
  color.removeAttribute("id");
  color.className = "bloom-color";
  color.alt = "";
  color.setAttribute("aria-hidden", "true");
  wrap.append(img, color);
  return wrap;
}

async function bloomFrom(wrap) {
  const img = wrap.querySelector(".bloom-base");
  if (await whenLoaded(img)) {
    const colors = readColors(img);
    if (colors) wrap.style.setProperty("--origin", colors.origin);
  }
  return wrap;
}

const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const defaultThemeColor = themeColorMeta ? themeColorMeta.content : "#f3eee6";

// ---------------------------------------------------------------------------
// 스크롤 등장 효과 + 작가 목록 그림에 색 담기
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

const colorObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    colorObserver.unobserve(entry.target);
    bloomFrom(entry.target).then((wrap) => {
      setTimeout(() => wrap.classList.add("is-colored"), 350);
    });
  });
}, { threshold: 0.55 });

document.querySelectorAll(".artist-image").forEach((img) => {
  const wrap = makeBloom(img);
  wrap.classList.add("artist-image-bloom");
  colorObserver.observe(wrap);
});

// ---------------------------------------------------------------------------
// 첫 화면: 무작위 대표작품이 흑백으로 펼쳐진 뒤 색이 차오릅니다.
// ---------------------------------------------------------------------------
const hero = document.querySelector(".hero");
const heroArtImage = document.querySelector("#hero-art-image");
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
  const heroBloom = makeBloom(heroArtImage);
  whenLoaded(heroArtImage).then(async (ok) => {
    if (ok) {
      await bloomFrom(heroBloom);
      const colors = readColors(heroArtImage);
      if (colors) {
        hero.style.setProperty("--hero-accent", css(colors.heroAccent));
        hero.style.setProperty("--hero-glow", css(colors.glow, 0.5));
        hero.classList.add("has-color");
      }
    }
    openCover();
    // 펼침 애니메이션이 끝날 즈음 색을 담기 시작합니다.
    setTimeout(() => heroBloom.classList.add("is-colored"), 1500);
  });
  setTimeout(openCover, 2500);
}

// ---------------------------------------------------------------------------
// 작가 상세 보기
// ---------------------------------------------------------------------------
const dialog = document.querySelector("#work-dialog");
const dialogArt = document.querySelector("#dialog-art");
const dialogAmbient = document.querySelector("#dialog-ambient");
const dialogTitle = document.querySelector("#dialog-title");
const dialogArtist = document.querySelector("#dialog-artist");
const dialogDescription = document.querySelector("#dialog-description");
const dialogSize = document.querySelector("#dialog-size");
const artistWorks = document.querySelector("#artist-works");
let showToken = 0;

function applyDialogColors(colors) {
  dialog.style.setProperty("--art-tint", css(colors.tint));
  dialog.style.setProperty("--art-accent", css(colors.accent));
  document.documentElement.style.setProperty("--art-backdrop", css(colors.deep, 0.8));
  const layer = document.createElement("span");
  layer.style.backgroundImage = `url("${colors.blurUrl}")`;
  dialogAmbient.append(layer);
  requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add("is-shown")));
  // 이전 배경은 새 배경이 덮은 뒤 치웁니다.
  [...dialogAmbient.children].slice(0, -1).forEach((old) => {
    old.classList.remove("is-shown");
    setTimeout(() => old.remove(), 1200);
  });
  if (themeColorMeta) themeColorMeta.content = hex(colors.deep);
}

async function showWork(artist, workIndex) {
  const work = artist.works[workIndex];
  const token = ++showToken;
  dialogTitle.textContent = work.title;
  dialogArtist.textContent = artist.name;
  dialogDescription.textContent = work.description || "";
  dialogDescription.hidden = !dialogDescription.textContent;
  dialogSize.textContent = [work.size, work.medium].filter(Boolean).join(" · ");
  dialogSize.hidden = !dialogSize.textContent;

  const img = new Image();
  img.src = work.src;
  img.alt = `${artist.name}의 ${work.title}`;
  dialogArt.replaceChildren(img);
  const wrap = makeBloom(img);

  artistWorks.querySelectorAll(".work-thumb").forEach((thumb, i) => {
    thumb.classList.toggle("is-active", i === workIndex);
    thumb.setAttribute("aria-current", i === workIndex ? "true" : "false");
  });

  if (!(await whenLoaded(img)) || token !== showToken) return;
  await bloomFrom(wrap);
  const colors = readColors(img);
  if (colors) applyDialogColors(colors);
  setTimeout(() => wrap.classList.add("is-colored"), 250);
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
  dialogAmbient.replaceChildren();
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
