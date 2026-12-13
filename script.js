const dialog = document.querySelector("#work-dialog");
const dialogArt = document.querySelector("#dialog-art");
const dialogTitle = document.querySelector("#dialog-title");
const dialogArtist = document.querySelector("#dialog-artist");
const dialogDescription = document.querySelector("#dialog-description");
const dialogSize = document.querySelector("#dialog-size");
const artistWorks = document.querySelector("#artist-works");

const imageSources = [
  "assets/kang-mijeong-abundance.jpeg",
  "assets/kang-minyoung-sunlight.jpeg",
  "assets/cropped/park-jeongsook-sweet-season-crop.jpeg",
  "assets/sim-inhee-you-and-me.jpeg",
  "assets/cropped/lee-gyeonghee-bloom-crop.jpeg"
];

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
  heroArtImage.src = imageSources[Math.floor(Math.random() * imageSources.length)];
}

document.querySelectorAll(".artist-row").forEach((card, index) => {
  card.addEventListener("click", () => {
    dialogTitle.textContent = card.dataset.title;
    dialogArtist.textContent = card.dataset.artist;
    dialogDescription.textContent = card.dataset.description;
    dialogSize.textContent = card.dataset.size;
    dialogArt.innerHTML = `<img src="${imageSources[index]}" alt="${card.dataset.title}">`;
    artistWorks.innerHTML = `<img src="${imageSources[index]}" alt="${card.dataset.artist} 대표작품"><p>${card.dataset.artist}의 대표작품입니다. 다른 작품은 추후 추가됩니다.</p>`;
    dialog.showModal();
  });
});

document.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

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
