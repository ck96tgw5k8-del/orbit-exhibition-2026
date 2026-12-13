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
        src: "assets/sim-inhee-you-and-me.jpeg?v=2",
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
  ".artist-row, .info-panel, .qr-panel"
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

function preload(src) {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  return (img.decode ? img.decode() : whenLoaded(img)).then(() => img, () => null);
}

// 첫 화면 글씨: 위에서부터 차례로 떠오릅니다. 화면 밖에 있는 줄은 숨어 있다가
// 스크롤해서 화면에 들어올 때 같은 방식으로 떠오릅니다.
let heroTextStarted = false;
function showHeroText() {
  if (heroTextStarted || !hero) return;
  heroTextStarted = true;
  hero.classList.add("show-text");
  const reveal = (els) => els.forEach((el, i) => {
    el.style.setProperty("--d", `${(i * 0.3).toFixed(2)}s`);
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

  // 부제부터: 폰에서는 스크롤해서 화면에 들어올 때, PC에서는 제목에 이어서
  const moreItems = [...hero.querySelectorAll(".hero-more > *")];
  if (window.innerWidth > 780) {
    setTimeout(() => reveal(moreItems), 900);
  } else {
    const moreIo = new IntersectionObserver((entries) => {
      const entering = entries.filter((e) => e.isIntersecting).map((e) => e.target)
        .sort((a, b) => moreItems.indexOf(a) - moreItems.indexOf(b));
      entering.forEach((el) => moreIo.unobserve(el));
      reveal(entering);
    }, { threshold: 0.6, rootMargin: "0px 0px -8% 0px" });
    // 첫 화면에 걸쳐 보이더라도, 스크롤을 시작한 뒤에야 떠오릅니다.
    const startWatching = () => {
      if (window.scrollY < 8) return;
      window.removeEventListener("scroll", startWatching);
      moreItems.forEach((el) => moreIo.observe(el));
    };
    window.addEventListener("scroll", startWatching, { passive: true });
    startWatching();
  }
}

if (hero && bleedCanvas) {
  // 설계 좌표(500×425)에서 물방울 자리를 정하고, 실제 화면 크기에 '꽉 채우기'로 맞춥니다.
  const W = 500, H = 425;
  // 페이지를 열 때마다 대표작품 하나를 무작위로 골라 그대로 둡니다.
  const pick = artists[Math.floor(Math.random() * artists.length)];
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
  const TEXT_AT = END - 0.15; // 번짐이 더 이어질 곳 없이 다 차오른 뒤, 제목이 위에서부터 서서히 떠오릅니다.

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
  const soft = (rgb, l = 0.72) => {
    const [h, sat] = rgbToHsl(rgb);
    return css(hslToRgb([h, Math.min(0.55, Math.max(0.25, sat)), l]));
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
    ctx.imageSmoothingQuality = "high";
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
      hero.dispatchEvent(new Event("bled")); // 다 번진 그림을 「찢어져 떨어지는 그림」에 알립니다.
    };
    // 화면 크기가 바뀌면 다 번진 모양으로 다시 그립니다.
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (done) { fit(3); draw(END); hero.dispatchEvent(new Event("bled")); } }, 150);
    });

    if (reduceMotion.matches) {
      showHeroText();
      finish();
      return;
    }

    const start = performance.now();
    const frame = (now) => {
      const sec = (now - start) / 1000;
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
// 찢어져 떨어지는 그림
// 표지에서 다 번진 그림이, 스크롤을 내리면 아래 가장자리부터 조각조각 찢어져
// 꽃잎처럼 팔랑이며 떨어집니다. 스크롤을 올리면 다시 제자리로 붙습니다.
// 조각은 다 번진 그림에서 한 번만 잘라 두고, 화면에 보일 때만 겹쳐 그립니다.
// ---------------------------------------------------------------------------
if (hero && bleedCanvas && !reduceMotion.matches) {
  const overlay = document.createElement("canvas");
  overlay.className = "petal-layer";
  overlay.setAttribute("aria-hidden", "true");
  document.body.append(overlay);
  const octx = overlay.getContext("2d");
  let pieces = [];
  let origin = null;     // 그림의 페이지 위치(CSS px)
  let firstTear = 0;
  let lastFall = 0;
  let ticking = false;
  let showing = false;

  const rnd = (a, b) => a + Math.random() * (b - a);

  // 찢긴 가장자리: 두 점 사이를 몇 번 꺾어, 이웃 조각과 똑같은 선을 나눠 씁니다.
  function tornEdge(a, b, cell) {
    const pts = [a];
    const n = 4;
    const nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const len = Math.hypot(nx, ny) || 1;
    for (let i = 1; i < n; i += 1) {
      const t = i / n;
      const j = rnd(-0.09, 0.09) * cell;
      pts.push([a[0] + (b[0] - a[0]) * t + (nx / len) * j, a[1] + (b[1] - a[1]) * t + (ny / len) * j]);
    }
    pts.push(b);
    return pts;
  }

  function build() {
    const rect = bleedCanvas.getBoundingClientRect();
    if (!rect.width || !bleedCanvas.width) return;
    origin = { x: rect.left + window.scrollX, y: rect.top + window.scrollY, w: rect.width, h: rect.height };
    const k = bleedCanvas.width / rect.width;            // 그림 캔버스의 화소 배율
    const alpha = bleedCanvas.getContext("2d").getImageData(0, 0, bleedCanvas.width, bleedCanvas.height).data;
    const cols = Math.max(4, Math.round(rect.width / 62));
    const rows = Math.max(4, Math.round(rect.height / 58));
    const cw = rect.width / cols, ch = rect.height / rows;
    const cell = Math.min(cw, ch);

    // 격자 꼭짓점을 흔들어 조각마다 모양이 다르게 합니다(테두리 꼭짓점은 테두리에 둡니다).
    const V = [];
    for (let r = 0; r <= rows; r += 1) {
      V.push([]);
      for (let c = 0; c <= cols; c += 1) {
        const ex = c === 0 || c === cols ? 0 : rnd(-0.32, 0.32) * cw;
        const ey = r === 0 || r === rows ? 0 : rnd(-0.32, 0.32) * ch;
        V[r].push([c * cw + ex, r * ch + ey]);
      }
    }
    const H = V.map((row, r) => row.slice(0, -1).map((p, c) => tornEdge(p, V[r][c + 1], cell)));
    const Vt = [];
    for (let r = 0; r < rows; r += 1) Vt.push(V[r].map((p, c) => tornEdge(p, V[r + 1][c], cell)));

    pieces = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const poly = [
          ...H[r][c],
          ...Vt[r][c + 1].slice(1),
          ...H[r + 1][c].slice().reverse().slice(1),
          ...Vt[r][c].slice().reverse().slice(1, -1)
        ];
        const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
        const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
        const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
        // 물감이 거의 닿지 않은 조각은 건너뜁니다.
        const sample = (x, y) => alpha[(Math.min(bleedCanvas.height - 1, Math.round(y * k)) * bleedCanvas.width + Math.min(bleedCanvas.width - 1, Math.round(x * k))) * 4 + 3];
        const ink = [[cx, cy], [minX + 4, minY + 4], [maxX - 4, minY + 4], [minX + 4, maxY - 4], [maxX - 4, maxY - 4]]
          .reduce((sum, [x, y]) => sum + (sample(x, y) > 40 ? 1 : 0), 0);
        if (ink < 2) continue;

        const sprite = document.createElement("canvas");
        sprite.width = Math.ceil((maxX - minX) * k) + 2;
        sprite.height = Math.ceil((maxY - minY) * k) + 2;
        const sctx = sprite.getContext("2d");
        sctx.beginPath();
        poly.forEach(([x, y], i) => (i ? sctx.lineTo : sctx.moveTo).call(sctx, (x - minX) * k + 1, (y - minY) * k + 1));
        sctx.closePath();
        sctx.clip();
        sctx.drawImage(bleedCanvas, -minX * k + 1, -minY * k + 1);

        const fromBottom = rows - 1 - r;
        pieces.push({
          sprite, k,
          w: sprite.width / k, h: sprite.height / k,
          cx, cy, ox: minX - cx, oy: minY - cy,
          tear: 12 + fromBottom * 34 + rnd(0, 70),      // 이만큼 스크롤하면 찢어져 떨어지기 시작
          fall: rnd(0.28, 0.62),                          // 화면에서 내려가는 빠르기
          drift: rnd(-0.18, 0.18),                        // 옆으로 흘러가는 정도
          sway: rnd(12, 34), swayRate: rnd(0.008, 0.016), phase: rnd(0, 6.3),
          spin: rnd(-0.006, 0.006), flip: rnd(0.012, 0.026), flipPhase: rnd(0, 6.3)
        });
      }
    }
    firstTear = Math.min(...pieces.map((p) => p.tear));
    lastFall = Math.max(...pieces.map((p) => p.tear)) + window.innerHeight * 1.6;
    resize();
    update();
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    overlay.width = Math.round(window.innerWidth * dpr);
    overlay.height = Math.round(window.innerHeight * dpr);
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function update() {
    ticking = false;
    if (!origin) return;
    const s = window.scrollY;
    const vh = window.innerHeight;
    const torn = s > firstTear - 24 && s < lastFall;
    if (torn !== showing) {
      showing = torn;
      bleedCanvas.style.visibility = torn ? "hidden" : "";
      heroCaption.style.opacity = torn ? "0" : "";
      if (!torn) octx.clearRect(0, 0, overlay.width, overlay.height);
    }
    if (!torn) return;
    octx.clearRect(0, 0, window.innerWidth, vh);
    const left = origin.x - window.scrollX;
    for (const p of pieces) {
      const d = s - p.tear;
      let x = left + p.cx;
      let y = origin.y + p.cy - s;
      let rot = 0, sx = 1, sc = 1, alpha = 1;
      if (d > -24 && d < 0) {
        // 찢어지기 직전: 살짝 들썩입니다.
        const q = (d + 24) / 24;
        x += Math.sin(p.phase + s * 0.3) * q * 1.2;
        y += q * 1.5;
      } else if (d >= 0) {
        // 찢어진 뒤: 화면 아래로 천천히 떨어지며 좌우로 흔들리고, 꽃잎처럼 뒤집히며 돕니다.
        const ease = Math.min(1, d / 90);
        y = origin.y + p.cy - p.tear + d * p.fall + d * d * 0.00012 * vh;
        x += Math.sin(d * p.swayRate + p.phase) * p.sway * ease + d * p.drift;
        rot = d * p.spin + Math.sin(d * p.swayRate + p.phase) * 0.35 * ease;
        sx = Math.cos(d * p.flip + p.flipPhase) * ease + (1 - ease);
        if (Math.abs(sx) < 0.12) sx = sx < 0 ? -0.12 : 0.12;
        sc = 1 - Math.min(0.35, d / vh * 0.3);
        alpha = 1 - Math.max(0, Math.min(1, (d - vh * 0.9) / (vh * 0.6)));
        if (alpha <= 0 || y > vh + 120) continue;
      }
      if (y < -200 || y > vh + 200) continue;
      octx.save();
      octx.globalAlpha = alpha;
      octx.translate(x, y);
      octx.rotate(rot);
      octx.scale(sx * sc, sc);
      octx.drawImage(p.sprite, p.ox, p.oy, p.w, p.h);
      octx.restore();
    }
  }

  window.addEventListener("scroll", () => {
    if (!ticking && pieces.length) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener("resize", () => { if (origin) { resize(); update(); } });
  hero.addEventListener("bled", () => { showing = false; bleedCanvas.style.visibility = ""; build(); });
}

// ---------------------------------------------------------------------------
// 전시 서문: 물감이 번진 배경 아래로 문장이 한 줄씩 스며듭니다.
// 서문 칸이 화면에 들어오는 만큼 첫 화면 작품 색의 물감이 번지고,
// 그 아래 문장이 흐릿한 분홍빛에서 또렷한 먹색으로 한 줄씩 떠오릅니다.
// 물감은 작은 캔버스에 계산해 부드럽게 키워 깔고, 번짐이 바뀔 때만 다시 그립니다.
// ---------------------------------------------------------------------------
const statementWash = document.querySelector("#statement-wash");
if (statementWash) {
  const about = document.querySelector("#about");
  const lines = [...about.querySelectorAll(".st-line")];
  const wctx = statementWash.getContext("2d");
  // 물감은 서문 칸 크기의 1/6로 계산해 부드럽게 늘려 씁니다. 좌표는 가로 100 기준입니다.
  let W = 100, H = 160, data = null, grain = null, scale = 1;
  const r = (a, b) => a + Math.random() * (b - a);
  // 물방울: 위쪽은 넓게 번진 물감 덩어리, 아래쪽(글씨 뒤)은 옅은 얼룩. c: 색 번호, at: 번지기 시작하는 진행도.
  const drops = [];
  for (let i = 0; i < 11; i += 1) drops.push({ x: r(0, 100), y: r(16, 50), r: r(12, 22), c: i % 3, at: i * 0.04 });
  for (let i = 0; i < 6; i += 1) drops.push({ x: r(-5, 105), y: r(70, 150), r: r(12, 22), c: (i + 1) % 3, at: 0.18 + i * 0.05, faint: true });
  const waves = Array.from({ length: 7 }, (_, i) => [r(0.05, 0.16) * (i < 4 ? 1 : 2.6), r(0.05, 0.16) * (i < 4 ? 1 : 2.6), r(0, 6.3), r(0, 6.3), i < 4 ? 0.2 : 0.07]);

  function size() {
    const rect = about.getBoundingClientRect();
    const w = Math.max(60, Math.round(rect.width / 6));
    const h = Math.max(80, Math.round(rect.height / 6));
    if (w === statementWash.width && h === statementWash.height) return;
    statementWash.width = w;
    statementWash.height = h;
    scale = w / 100;
    W = w; H = h;
    data = wctx.createImageData(W, H);
    grain = new Float32Array(W * H);
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        let n = 1;
        for (const [fx, fy, px, py, amp] of waves) n += amp * Math.sin((x / scale) * fx + px) * Math.sin((y / scale) * fy + py);
        grain[y * W + x] = n;
      }
    }
    drawnAt = -1;
  }

  function colorsNow() {
    const st = getComputedStyle(document.documentElement);
    return ["--wash-1", "--wash-2", "--wash-3"].map((v, i) => {
      const m = (st.getPropertyValue(v) || ["rgb(207 146 125)", "rgb(233 194 122)", "rgb(155 167 141)"][i]).match(/\d+/g);
      return m ? m.slice(0, 3).map(Number) : [207, 146, 125];
    });
  }

  let drawnAt = -1;
  function paint(p) {
    size();
    const g = Math.round(p * 40) / 40;   // 아주 작은 변화에는 다시 그리지 않습니다.
    if (g === drawnAt) return;
    drawnAt = g;
    const cols = colorsNow();
    const px = data.data;
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const f = [0, 0, 0];
        let faint = 0;
        for (const d of drops) {
          const t = Math.max(0, Math.min(1, (g - d.at) / 0.55));
          if (t <= 0) continue;
          const reach = d.r * (0.25 + 0.75 * (1 - (1 - t) * (1 - t))) * 1.7;
          const q = ((x / scale - d.x) ** 2 + (y / scale - d.y) ** 2) / (reach * reach);
          if (q < 1) { const v = (1 - q) * (1 - q); f[d.c] += v; if (d.faint) faint += v; }
        }
        const i = y * W + x;
        let a = 0;
        for (let c = 0; c < 3; c += 1) {
          const v = Math.max(0, Math.min(1, (f[c] * grain[i] - 0.1) / 0.6));
          if (v > a) a = v;
        }
        const sum = f[0] + f[1] + f[2] || 1;
        // 색이 맞닿는 곳은 서로 섞이고, 아래쪽 얼룩은 더 옅게 둡니다.
        for (let k = 0; k < 3; k += 1) px[i * 4 + k] = Math.round((cols[0][k] * f[0] + cols[1][k] * f[1] + cols[2][k] * f[2]) / sum);
        const soft = a * a * (3 - 2 * a);
        px[i * 4 + 3] = Math.round(soft * (faint > sum * 0.5 ? 120 : 200));
      }
    }
    wctx.putImageData(data, 0, 0);
  }

  let ticking = false;
  function update() {
    ticking = false;
    const rect = about.getBoundingClientRect();
    const vh = window.innerHeight;
    if (rect.bottom < 0 || rect.top > vh) return;
    // 서문 칸 위끝이 화면 아래에 닿을 때 0, 서문 글씨가 화면 가운데쯤 올 때 1
    const p = Math.max(0, Math.min(1, (vh - rect.top) / (vh * 0.95)));
    paint(reduceMotion.matches ? 1 : p);
    lines.forEach((el, i) => {
      const t = reduceMotion.matches ? 1 : Math.max(0, Math.min(1, (p - 0.32 - i * 0.075) / 0.16));
      el.style.setProperty("--t", t.toFixed(3));
    });
  }
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener("resize", update);
  update();
}
