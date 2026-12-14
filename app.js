"use strict";

const byId = (id) => document.getElementById(id);
const canvas = byId("sky");
const scene = byId("scene");
const context = canvas.getContext("2d", { alpha: false });
const tau = 2 * Math.PI;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const between = (min, max) => min + Math.random() * (max - min);
const mix = (from, to, amount) => from + (to - from) * amount;
const defaultGreeting = "Merry Christmas";
const defaultWish = "愿你想念的人，都在灯光可及的地方。";

const themes = {
  gold: { accent: "#ffd580", ink: "#fff2d6", sky: "#13131c", fog: "#845031", colors: ["#ffe8a3", "#ffc34e", "#eaaa49", "#f96054", "#6ea48c", "#fff8e4"] },
  ice: { accent: "#9ce9ff", ink: "#e2f8ff", sky: "#10192a", fog: "#355e96", colors: ["#ddfaff", "#9ce7ff", "#5daee9", "#a0b7ff", "#4a91ac", "#f0feff"] },
  rose: { accent: "#ffb5d6", ink: "#ffe8f3", sky: "#1d1425", fog: "#803d70", colors: ["#ffe3ef", "#ffb6d8", "#fc83b8", "#dc497d", "#8d6ac4", "#fff4f7"] },
  aurora: { accent: "#9ef4ce", ink: "#ddfff1", sky: "#101e25", fog: "#326a67", colors: ["#d0ffef", "#98f5ca", "#67c9b5", "#b37dfa", "#629ca6", "#effffa"] }
};

let themeName = "gold";
let theme = themes.gold;
let sprites = [];
let width = 1;
let height = 1;
let ratio = 1;
let rotation = -.34;
let elevation = .06;
let zoom = 1;
let separation = 0;
let chosenMode = "tree";
let hiddenUi = false;
let time = 0;
let lastFrame = 0;
const dragging = new Map();
let toastTimer;
let selectedPhoto = 0;
let photoRequest = 0;
let projectedPhotos = [];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function restorePreferences() {
  try {
    const preferences = JSON.parse(localStorage.getItem("winter-starlight-settings")) || {};
    byId("greetingInput").value = preferences.title ?? defaultGreeting;
    byId("wishInput").value = preferences.wish ?? defaultWish;
    setTheme(Object.hasOwn(themes, preferences.theme) ? preferences.theme : "gold");
  } catch {
    byId("greetingInput").value = defaultGreeting;
    byId("wishInput").value = defaultWish;
    setTheme("gold");
  }
  updateWords();
}

function persistPreferences() {
  try {
    localStorage.setItem("winter-starlight-settings", JSON.stringify({ theme: themeName, title: byId("greetingInput").value, wish: byId("wishInput").value }));
  } catch { /* The current scene still works when browser storage is disabled. */ }
}

function updateWords() {
  byId("greeting").textContent = byId("greetingInput").value.trim() || defaultGreeting;
  byId("wish").textContent = byId("wishInput").value.trim();
}

function showToast(message) {
  const toast = byId("toast");
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3800);
}

function lightSprite(hue, glitter) {
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 64;
  const pen = stamp.getContext("2d");
  const glow = pen.createRadialGradient(32, 32, 1, 32, 32, 32);
  glow.addColorStop(0, "#fff9e9");
  glow.addColorStop(.16, hue);
  glow.addColorStop(.36, `${hue}b0`);
  glow.addColorStop(.62, `${hue}2c`);
  glow.addColorStop(1, `${hue}00`);
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 64, 64);
  if (glitter) {
    pen.fillStyle = "#fff9ede0";
    pen.beginPath();
    pen.moveTo(32, 4);
    pen.quadraticCurveTo(34, 29, 57, 32);
    pen.quadraticCurveTo(34, 35, 32, 60);
    pen.quadraticCurveTo(29, 35, 7, 32);
    pen.quadraticCurveTo(29, 29, 32, 4);
    pen.fill();
  }
  return stamp;
}

function setTheme(name) {
  themeName = name;
  theme = themes[name];
  document.documentElement.style.setProperty("--accent", theme.accent);
  document.documentElement.style.setProperty("--ink", theme.ink);
  sprites = theme.colors.map((color) => [lightSprite(color, false), lightSprite(color, true)]);
  document.querySelectorAll("[data-theme]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.theme === name)));
}

function particleCloud() {
  return Array.from({ length: 2350 }, (_, index) => {
    const ribbon = index >= 1930;
    const level = ribbon ? (index - 1930) / 420 : Math.random() ** 1.16;
    const angle = ribbon ? level * tau * 4.45 + .45 + between(-.055, .055) : between(0, tau);
    const layers = .9 + .1 * Math.sin(level * tau * 6.8);
    const radius = (1 - level) * 1.03 * (ribbon ? between(1, 1.055) : (.36 + .64 * Math.random() ** .36) * layers);
    const spread = 2.64 * Math.sqrt(Math.random());
    const orbit = angle + spread * 1.5;
    const colorPool = ribbon ? [0, 1, 1, 5] : [0, 0, 0, 1, 1, 2, 2, 3, 4, 5];
    const color = colorPool[Math.floor(Math.random() * colorPool.length)];
    return {
      x: radius * Math.cos(angle), y: -1.1 + 2.33 * level + between(-.024, .024), z: radius * Math.sin(angle),
      sx: Math.cos(orbit) * spread, sy: between(-.38, .38) * (1 + spread * .2), sz: Math.sin(orbit) * spread * .82,
      light: color, phase: between(0, tau), size: ribbon ? between(1.3, 2.8) : between(.85, 2.65), glitter: Math.random() < .075
    };
  });
}

const particles = particleCloud();
const ornaments = Array.from({ length: 52 }, (_, index) => {
  const level = between(.025, .83);
  const angle = index * 2.39996;
  const radius = (1 - level) * between(.89, 1.06);
  return { x: Math.cos(angle) * radius, y: -1.08 + level * 2.33, z: Math.sin(angle) * radius, angle, radius, size: between(3.1, 6.9) * (1 - level * .45), light: [1, 2, 3, 4, 5][index % 5] };
});
const stars = Array.from({ length: 114 }, () => ({ u: Math.random(), v: Math.random(), size: between(.3, 1.2), phase: between(0, tau) }));
const snow = Array.from({ length: 96 }, () => ({ u: Math.random(), v: Math.random(), size: between(.4, 2.15), rate: between(.014, .048), phase: between(0, tau) }));

function makePhoto(title, subtext, color, index) {
  const art = document.createElement("canvas");
  art.width = 640;
  art.height = 710;
  const pen = art.getContext("2d");
  const gradient = pen.createLinearGradient(0, 0, 600, 710);
  gradient.addColorStop(0, "#101425");
  gradient.addColorStop(1, color);
  pen.fillStyle = gradient;
  pen.fillRect(0, 0, 640, 710);
  pen.strokeStyle = "#fff0bb80";
  pen.lineWidth = 2;
  pen.strokeRect(31, 31, 578, 648);
  for (let point = 0; point < 54; point += 1) {
    const x = 48 + (point * 151 + index * 47) % 544;
    const y = 53 + (point * 103 + index * 31) % 600;
    pen.fillStyle = point % 7 === 0 ? "#fff5cfbb" : "#fff5cf44";
    pen.fillRect(x, y, point % 7 === 0 ? 3 : 2, point % 7 === 0 ? 3 : 2);
  }
  pen.textAlign = "center";
  pen.fillStyle = "#fff1ce";
  pen.font = "75px Georgia, serif";
  pen.fillText("✧", 320, 308);
  pen.font = "italic 56px Georgia, serif";
  pen.fillText(title, 320, 403);
  pen.font = "20px system-ui, sans-serif";
  pen.fillText(subtext, 320, 451);
  return { drawable: art, src: art.toDataURL("image/png"), label: `${title} ${subtext}` };
}

const samples = [
  ["First Snow", "今夜有雪", "#254166"], ["Warm Lights", "为你留灯", "#65402e"],
  ["Winter Wish", "冬日星愿", "#324e46"], ["Starry Night", "晚安星空", "#443960"],
  ["With Love", "有你就好", "#66324c"], ["Home Again", "灯火可亲", "#3b4659"]
].map(([title, label, color], index) => makePhoto(title, label, color, index));
let photos = samples;

function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  ratio = Math.min(window.devicePixelRatio || 1, width < 650 ? 1.5 : 1.85);
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function makeCamera(w, h, heading, tilt, magnification, center = .548) {
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);
  const scale = Math.min(h * .223, w * .385) * magnification;
  return (x, y, z) => {
    const depth = x * sin + z * cos;
    const size = 4.75 / (4.75 - (depth * cosTilt - y * sinTilt));
    return { x: w / 2 + (x * cos - z * sin) * scale * size, y: h * center - (y * cosTilt + depth * sinTilt) * scale * size, size, depth };
  };
}

function drawBackground(pen, w, h, elapsed) {
  pen.globalAlpha = 1;
  const sky = pen.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#070910");
  sky.addColorStop(.62, theme.sky);
  sky.addColorStop(1, "#080a10");
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  const haze = pen.createRadialGradient(w / 2, h * .68, 0, w / 2, h * .68, Math.min(w * .56, h * .59));
  haze.addColorStop(0, `${theme.fog}77`);
  haze.addColorStop(.55, `${theme.fog}26`);
  haze.addColorStop(1, `${theme.fog}00`);
  pen.fillStyle = haze;
  pen.fillRect(0, 0, w, h);
  for (const star of stars) {
    pen.globalAlpha = .24 + .25 * (.5 + Math.sin(elapsed * .85 + star.phase) / 2);
    pen.fillStyle = star.phase > 3 ? "#eef4ff" : theme.ink;
    pen.fillRect(star.u * w, star.v * h, star.size, star.size);
  }
  pen.globalAlpha = 1;
}

function drawSnow(pen, w, h, elapsed) {
  pen.fillStyle = "#eef3ff";
  for (const flake of snow) {
    const y = ((flake.v + elapsed * flake.rate) % 1.08 - .04) * h;
    const x = flake.u * w + Math.sin(elapsed * .63 + flake.phase) * (7 + flake.size * 8);
    pen.globalAlpha = .18 + flake.size * .16;
    pen.beginPath();
    pen.arc(x, y, flake.size, 0, tau);
    pen.fill();
  }
  pen.globalAlpha = 1;
}

function drawStar(pen, point, scale, elapsed, amount) {
  if (amount >= .97) return;
  const outer = clamp(scale * .033, 7, 31);
  pen.save();
  pen.translate(point.x, point.y);
  pen.globalAlpha = 1 - amount;
  pen.drawImage(sprites[0][0], -outer * 3, -outer * 3, outer * 6, outer * 6);
  pen.strokeStyle = `${theme.accent}a0`;
  pen.lineWidth = Math.max(1, outer * .065);
  pen.beginPath();
  pen.ellipse(0, 0, outer * 1.43, outer * .56, -.5 + Math.sin(elapsed * .6) * .18, 0, tau);
  pen.stroke();
  pen.fillStyle = "#fff5ce";
  pen.beginPath();
  for (let index = 0; index < 10; index += 1) {
    const angle = index * Math.PI / 5 - Math.PI / 2;
    const radius = index % 2 ? outer * .43 : outer;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) pen.moveTo(x, y);
    else pen.lineTo(x, y);
  }
  pen.closePath();
  pen.fill();
  pen.restore();
}

function drawCard(pen, photo, point, cardWidth, turn) {
  const actualWidth = cardWidth * turn;
  const cardHeight = cardWidth * 1.19;
  pen.save();
  pen.translate(point.x, point.y);
  pen.rotate((turn - .78) * -.18);
  pen.fillStyle = "#c59b5c";
  pen.fillRect(-actualWidth / 2 - 1, -cardHeight / 2 - 1, actualWidth + 2, cardHeight + 2);
  pen.fillStyle = "#fff7e3";
  pen.fillRect(-actualWidth / 2, -cardHeight / 2, actualWidth, cardHeight);
  const border = Math.max(2, actualWidth * .082);
  const innerWidth = Math.max(1, actualWidth - border * 2);
  const innerHeight = cardHeight * .79;
  const sourceWidth = photo.drawable.width || photo.drawable.naturalWidth;
  const sourceHeight = photo.drawable.height || photo.drawable.naturalHeight;
  const cropRatio = (cardWidth * .84) / innerHeight;
  const cropWidth = Math.min(sourceWidth, sourceHeight * cropRatio);
  const cropHeight = Math.min(sourceHeight, sourceWidth / cropRatio);
  pen.drawImage(photo.drawable, (sourceWidth - cropWidth) / 2, (sourceHeight - cropHeight) / 2, cropWidth, cropHeight, -actualWidth / 2 + border, -cardHeight / 2 + border, innerWidth, innerHeight);
  pen.restore();
}

function sceneCards(pen, project, w, h, elapsed, amount, front) {
  const baseWidth = clamp(Math.min(w, h) * .058, 27, 64);
  for (const [index, photo] of photos.entries()) {
    const fraction = index / Math.max(photos.length - 1, 1);
    const level = .12 + fraction * .66;
    const radius = (1 - level) * 1.03 + .13;
    const angle = index * 2.299 + .3;
    const wideRadius = .65 + fraction * 1.48;
    const wideAngle = index * 2.39996 + elapsed * .045;
    const point = project(mix(Math.cos(angle) * radius, Math.cos(wideAngle) * wideRadius, amount), mix(-1.10 + level * 2.33, Math.sin(angle) * .49, amount), mix(Math.sin(angle) * radius, Math.sin(wideAngle) * wideRadius, amount));
    if ((point.depth >= 0) !== front) continue;
    const cardWidth = baseWidth * point.size;
    const turn = .55 + .45 * Math.abs(Math.sin(angle + rotation));
    pen.globalAlpha = front ? 1 : .41;
    drawCard(pen, photo, point, cardWidth, turn);
    if (front) projectedPhotos.push({ index, x: point.x, y: point.y, depth: point.depth, w: cardWidth * turn, h: cardWidth * 1.19 });
  }
  pen.globalAlpha = 1;
}

function render(pen, w, h, elapsed, amount, heading, tilt, magnification, poster = false) {
  drawBackground(pen, w, h, elapsed);
  const project = makeCamera(w, h, heading, tilt, magnification, poster ? .568 : .55);
  const unit = Math.min(w, h);
  const density = unit < 420 ? .79 : 1;
  projectedPhotos = [];
  sceneCards(pen, project, w, h, elapsed, amount, false);
  for (let index = 0; index < particles.length; index += 1) {
    if (density < 1 && index % 5 === 0 && index < 1930) continue;
    const particle = particles[index];
    const drift = Math.sin(particle.phase + elapsed * .55) * amount * .075;
    const point = project(mix(particle.x, particle.sx, amount), mix(particle.y, particle.sy, amount) + drift, mix(particle.z, particle.sz, amount));
    const size = particle.size * point.size * clamp(unit / 580, .78, 1.58) * (particle.glitter ? 6.2 : 4.4);
    pen.globalAlpha = (.71 + .27 * Math.sin(particle.phase + elapsed * 1.4)) * (point.depth >= -.1 ? 1 : .64);
    pen.drawImage(sprites[particle.light][Number(particle.glitter)], point.x - size / 2, point.y - size / 2, size, size);
  }
  pen.globalAlpha = 1;
  for (const ornament of ornaments) {
    const distant = ornament.radius + .56;
    const point = project(mix(ornament.x, Math.cos(ornament.angle) * distant, amount), mix(ornament.y, 0, amount), mix(ornament.z, Math.sin(ornament.angle) * distant, amount));
    if (point.depth < -.04) continue;
    const size = ornament.size * point.size * clamp(unit / 620, .68, 1.55);
    const gradient = pen.createRadialGradient(point.x - size * .34, point.y - size * .4, size * .04, point.x, point.y, size);
    gradient.addColorStop(0, "#fff7e7");
    gradient.addColorStop(.25, theme.colors[ornament.light]);
    gradient.addColorStop(1, theme.sky);
    pen.fillStyle = gradient;
    pen.beginPath();
    pen.arc(point.x, point.y, size, 0, tau);
    pen.fill();
  }
  sceneCards(pen, project, w, h, elapsed, amount, true);
  drawStar(pen, project(0, 1.33, 0), unit, elapsed, amount);
  drawSnow(pen, w, h, elapsed);
}

function syncPhotoTargets() {
  const host = byId("photoTargets");
  for (const [index, button] of [...host.children].entries()) {
    const point = projectedPhotos.find((card) => card.index === index);
    button.style.visibility = point ? "visible" : "hidden";
    if (!point) continue;
    button.style.width = `${Math.max(point.w, 25)}px`;
    button.style.height = `${point.h}px`;
    button.style.transform = `translate(${point.x - Math.max(point.w, 25) / 2}px,${point.y - point.h / 2}px)`;
    button.style.zIndex = String(Math.round(10 + point.depth * 3));
  }
}

function animate(timestamp) {
  const dt = lastFrame ? Math.min((timestamp - lastFrame) / 1000, .05) : 0;
  lastFrame = timestamp;
  const goal = chosenMode === "tree" ? 0 : 1;
  if (reduceMotion.matches) {
    separation = goal;
  } else {
    time += dt;
    separation = mix(separation, goal, 1 - Math.exp(-dt * 3.8));
    if (!dragging.size && !handVisible && !byId("gallery").open) rotation += dt * (goal ? .09 : .16);
  }
  render(context, width, height, time, separation, rotation, elevation + separation * .14, zoom);
  if (!hiddenUi) syncPhotoTargets();
  requestAnimationFrame(animate);
}

function setMode(mode) {
  chosenMode = mode;
  byId("treeMode").setAttribute("aria-pressed", String(mode === "tree"));
  byId("scatterMode").setAttribute("aria-pressed", String(mode === "scatter"));
}

function rebuildPhotoTargets() {
  const host = byId("photoTargets");
  host.replaceChildren(...photos.map((photo, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "photo-target";
    button.style.visibility = "hidden";
    button.setAttribute("aria-label", `查看相片 ${index + 1} · ${photo.label}`);
    button.addEventListener("click", () => openGallery(index));
    return button;
  }));
}

function setPhotos(album, isSample) {
  for (const photo of photos) {
    if (photo.src.startsWith("blob:")) URL.revokeObjectURL(photo.src);
  }
  photos = album;
  selectedPhoto = 0;
  byId("photoCount").textContent = `${photos.length} 张${isSample ? "示例相片" : "自己的照片"}`;
  rebuildPhotoTargets();
  if (byId("gallery").open) showPhoto(0);
}

async function importPhoto(file) {
  const originalUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = originalUrl;
    await image.decode();
    const factor = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight));
    const copy = document.createElement("canvas");
    copy.width = Math.max(1, Math.round(image.naturalWidth * factor));
    copy.height = Math.max(1, Math.round(image.naturalHeight * factor));
    copy.getContext("2d").drawImage(image, 0, 0, copy.width, copy.height);
    const blob = await new Promise((resolve) => copy.toBlob(resolve, "image/webp", .9));
    if (!blob) throw new Error("Could not decode photo");
    return { drawable: copy, src: URL.createObjectURL(blob), label: file.name };
  } finally {
    URL.revokeObjectURL(originalUrl);
  }
}

async function selectPhotos(files) {
  if (!files.length) return;
  const request = ++photoRequest;
  const album = [];
  for (const file of files.slice(0, 24)) {
    if (request !== photoRequest) break;
    try { album.push(await importPhoto(file)); } catch { /* A damaged photo should not prevent other uploads. */ }
  }
  if (request !== photoRequest) {
    album.forEach((photo) => URL.revokeObjectURL(photo.src));
    return;
  }
  if (!album.length) {
    showToast("没能打开这些照片，试试 JPG、PNG 或 WebP。");
    return;
  }
  setPhotos(album, false);
  const extra = files.length > 24 ? "，仅处理前 24 张" : "";
  const failed = Math.min(files.length, 24) - album.length;
  showToast(`已挂上 ${album.length} 张照片${failed ? `，${failed} 张无法打开` : ""}${extra}。`);
}

function showPhoto(index) {
  selectedPhoto = (index + photos.length) % photos.length;
  const photo = photos[selectedPhoto];
  byId("activePhoto").src = photo.src;
  byId("activePhoto").alt = photo.label;
  byId("photoPosition").textContent = `${selectedPhoto + 1} / ${photos.length}`;
  byId("previous").disabled = byId("next").disabled = photos.length < 2;
}

function openGallery(index) {
  if (hiddenUi) return;
  const gallery = byId("gallery");
  showPhoto(index);
  if (!gallery.open) gallery.showModal();
}

function setWorkshop(open, restoreFocus = true) {
  byId("workshop").hidden = !open;
  byId("settings").setAttribute("aria-expanded", String(open));
  if (open) byId("closeSettings").focus();
  else if (restoreFocus) byId("settings").focus();
}

function setClean(on) {
  hiddenUi = on;
  if (on) setWorkshop(false, false);
  scene.classList.toggle("clean", on);
  byId("showUi").hidden = !on;
  if (on) byId("showUi").focus();
}

function posterLine(pen, value, w, y, fontSize, minSize, font, color) {
  if (!value) return y;
  const maxWidth = w * .86;
  let size = fontSize;
  pen.font = font(size);
  while (pen.measureText(value).width > maxWidth && size > minSize) {
    size -= 2;
    pen.font = font(size);
  }
  const lines = [];
  let line = "";
  for (const character of value) {
    if (line && pen.measureText(line + character).width > maxWidth) {
      lines.push(line.trim());
      line = "";
    }
    line += character;
  }
  if (line.trim()) lines.push(line.trim());
  pen.fillStyle = color;
  pen.textAlign = "center";
  for (const [index, text] of lines.entries()) pen.fillText(text, w / 2, y + index * size * 1.3);
  return y + (lines.length - 1) * size * 1.3;
}

function savePoster() {
  const image = document.createElement("canvas");
  image.width = 1080;
  image.height = 1440;
  const pen = image.getContext("2d");
  const photoPositions = projectedPhotos;
  render(pen, image.width, image.height, time, chosenMode === "tree" ? 0 : 1, rotation, chosenMode === "tree" ? .045 : .22, .99, true);
  projectedPhotos = photoPositions;
  const titleBottom = posterLine(pen, byId("greeting").textContent, image.width, 235, 106, 46, (size) => `italic ${size}px Georgia, 'Songti SC', serif`, theme.ink);
  posterLine(pen, byId("wish").textContent, image.width, titleBottom + 66, 35, 24, (size) => `${size}px 'Microsoft YaHei', 'PingFang SC', sans-serif`, theme.ink);
  image.toBlob((blob) => {
    if (!blob) { showToast("海报未能保存，请重试。"); return; }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "掌心星愿-圣诞海报.png";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    showToast("已生成 1080 × 1440 海报。");
  }, "image/png");
}

const tune = [[64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.4], [62, .6], [64, 4], [65, 1], [65, 1], [65, 1.4], [65, .6], [65, 1], [64, 1], [64, 1], [64, .6], [64, .6], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2], [64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.4], [62, .6], [64, 4], [65, 1], [65, 1], [65, 1.4], [65, .6], [65, 1], [64, 1], [64, 1], [64, .6], [64, .6], [67, 1], [67, 1], [65, 1], [62, 1], [60, 4]];
let audioContext;
let audioBus;
let musicTimer;
let activeMusic = false;
let musicRequest = 0;
const customAudio = new Audio();
customAudio.loop = true;
customAudio.volume = .55;

function bell(note, when, volume) {
  const pitch = 440 * 2 ** ((note - 69) / 12);
  for (const [multiplier, strength, duration] of [[1, 1, 1.14], [2.01, .18, .54], [3, .075, .32]]) {
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    oscillator.frequency.value = pitch * multiplier;
    envelope.gain.setValueAtTime(.0001, when);
    envelope.gain.exponentialRampToValueAtTime(volume * strength, when + .015);
    envelope.gain.exponentialRampToValueAtTime(.0001, when + duration);
    oscillator.connect(envelope).connect(audioBus);
    oscillator.start(when);
    oscillator.stop(when + duration + .03);
  }
}

function playTune() {
  if (!activeMusic || customAudio.hasAttribute("src")) return;
  const beat = .285;
  let offset = 0;
  const start = audioContext.currentTime + .03;
  for (const [index, [note, duration]] of tune.entries()) {
    bell(note, start + offset, .088);
    if (index % 4 === 0) bell(index % 8 === 0 ? 48 : 55, start + offset, .041);
    offset += beat * duration;
  }
  musicTimer = setTimeout(playTune, (offset + .85) * 1000);
}

function updateMusicUi() {
  byId("music").setAttribute("aria-pressed", String(activeMusic));
  byId("musicLabel").textContent = activeMusic ? "关音乐" : "音乐";
}

async function setMusic(enabled) {
  const request = ++musicRequest;
  clearTimeout(musicTimer);
  activeMusic = enabled;
  updateMusicUi();
  if (audioBus) audioBus.disconnect();
  customAudio.pause();
  if (!enabled) return;
  try {
    if (customAudio.hasAttribute("src")) {
      await customAudio.play();
    } else {
      audioContext ??= new AudioContext();
      await audioContext.resume();
      if (request !== musicRequest) return;
      audioBus = audioContext.createGain();
      audioBus.gain.value = .62;
      audioBus.connect(audioContext.destination);
      playTune();
    }
  } catch {
    if (request !== musicRequest) return;
    activeMusic = false;
    updateMusicUi();
    showToast("这段音乐无法播放，可以选择其他音频文件。");
  }
}

const video = byId("video");
let stream;
let trackerPromise;
let cameraRequest = 0;
let cameraPending = false;
let handVisible = false;
let gestureCandidate = "";
let stableFrames = 0;
let lastGesture = "";
let lastHandX = null;

async function fetchGestureFile(url, fallbackUrl) {
  const response = await fetch(url, { cache: "force-cache" });
  if (response.status === 404 && fallbackUrl) return fetchGestureFile(fallbackUrl);
  if (!response.ok) throw new Error(`Gesture asset unavailable (${response.status})`);
  return response;
}

async function loadGestureRuntime(assetRoot) {
  const { HandLandmarker, FilesetResolver } = await import(`${assetRoot}vision_bundle.mjs`);
  const fileset = await FilesetResolver.forVisionTasks(`${assetRoot}wasm`);
  const wasm = await fetchGestureFile(fileset.wasmBinaryPath);
  return { HandLandmarker, fileset, binary: await wasm.blob() };
}

async function loadTracker() {
  const assetRoot = new URL("vendor/", document.baseURI).href;
  const [model, { HandLandmarker, fileset, binary }] = await Promise.all([
    fetchGestureFile(`${assetRoot}hand_landmarker_lite.task`, `${assetRoot}hand_landmarker.task`).then((response) => response.arrayBuffer()),
    loadGestureRuntime(assetRoot)
  ]);
  const wasmBinaryPath = URL.createObjectURL(binary);
  try {
    return await HandLandmarker.createFromOptions({ ...fileset, wasmBinaryPath }, {
      baseOptions: { modelAssetBuffer: new Uint8Array(model), delegate: "CPU" },
      runningMode: "VIDEO", numHands: 1, minHandDetectionConfidence: .55, minTrackingConfidence: .55
    });
  } finally {
    URL.revokeObjectURL(wasmBinaryPath);
  }
}

function stopCamera() {
  cameraRequest += 1;
  cameraPending = handVisible = false;
  lastHandX = null;
  gestureCandidate = lastGesture = "";
  stableFrames = 0;
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
  video.srcObject = null;
  byId("cameraPreview").hidden = true;
  byId("camera").setAttribute("aria-pressed", "false");
  byId("cameraLabel").textContent = "开启手势";
}

function nearestPhoto(handX, handY) {
  const distance = (card) => Math.hypot(card.x / width - handX, card.y / height - handY);
  return projectedPhotos.reduce((best, card) => (!best || distance(card) < distance(best) ? card : best), null)?.index ?? selectedPhoto;
}

function detectGesture(hand) {
  if (!hand) {
    handVisible = false;
    lastHandX = null;
    gestureCandidate = lastGesture = "";
    stableFrames = 0;
    byId("gestureStatus").textContent = "把一只手伸进镜头";
    return;
  }
  handVisible = true;
  const aspect = (video.videoWidth || 4) / (video.videoHeight || 3);
  const dist = (a, b) => Math.hypot((hand[a].x - hand[b].x) * aspect, hand[a].y - hand[b].y);
  const palm = Math.max(dist(0, 9), dist(5, 17), .025);
  const extended = [8, 12, 16, 20].map((tip) => dist(0, tip) > dist(0, tip - 2) + palm * .16);
  const openFingers = extended.filter(Boolean).length;
  const gesture = openFingers === 4 ? "open" : openFingers === 0 ? "fist" : openFingers === 1 && extended[0] ? "point" : "neutral";
  stableFrames = gesture === gestureCandidate ? stableFrames + 1 : 1;
  gestureCandidate = gesture;
  if (stableFrames < 3) return;
  const handX = 1 - hand[9].x;
  if (gesture !== lastGesture) {
    if (gesture === "open") {
      if (byId("gallery").open) byId("gallery").close();
      setMode("scatter");
    } else if (gesture === "fist") {
      if (byId("gallery").open) byId("gallery").close();
      setMode("tree");
    } else if (gesture === "point") {
      openGallery(nearestPhoto(1 - hand[8].x, hand[8].y));
    }
    lastGesture = gesture;
  }
  if (gesture === "open" && lastHandX !== null) rotation += clamp(handX - lastHandX, -.07, .07) * 5.8;
  lastHandX = gesture === "open" ? handX : null;
  byId("gestureStatus").textContent = { point: "食指 · 放大相片", open: "张掌 · 星云", fist: "握拳 · 圣诞树", neutral: "已识别手掌" }[gesture];
}

function runTracker(tracker, request) {
  let lastInference = 0;
  let lastVideoTime = -1;
  function sample(timestamp) {
    if (request !== cameraRequest || !stream) return;
    if (timestamp - lastInference >= 56 && video.readyState >= 2 && lastVideoTime !== video.currentTime) {
      lastInference = timestamp;
      lastVideoTime = video.currentTime;
      try {
        detectGesture(tracker.detectForVideo(video, timestamp).landmarks[0]);
      } catch {
        stopCamera();
        showToast("手势识别中断，可以重新开启或使用下方按钮。");
        return;
      }
    }
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
}

async function showCameraPreview(request) {
  const webcam = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" } });
  if (request !== cameraRequest) {
    webcam.getTracks().forEach((track) => track.stop());
    return;
  }
  stream = webcam;
  video.srcObject = webcam;
  await video.play();
  if (request !== cameraRequest) return;
  byId("cameraPreview").hidden = false;
  byId("gestureStatus").textContent = "正在加载手势识别…";
  byId("cameraLabel").textContent = "准备手势…";
  return webcam;
}

async function toggleCamera() {
  if (stream || cameraPending) { stopCamera(); return; }
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast("当前页面无法使用摄像头，请在浏览器中以 HTTPS 或 localhost 打开。");
    return;
  }
  const request = ++cameraRequest;
  cameraPending = true;
  byId("cameraLabel").textContent = "连接中…";
  try {
    trackerPromise ??= loadTracker().catch((error) => { trackerPromise = undefined; throw error; });
    const [webcam, tracker] = await Promise.all([showCameraPreview(request), trackerPromise]);
    if (request !== cameraRequest) return;
    cameraPending = false;
    byId("camera").setAttribute("aria-pressed", "true");
    byId("cameraLabel").textContent = "关闭手势";
    byId("gestureStatus").textContent = "把一只手伸进镜头";
    webcam.getVideoTracks()[0]?.addEventListener("ended", () => { if (request === cameraRequest) stopCamera(); }, { once: true });
    runTracker(tracker, request);
  } catch (error) {
    if (request !== cameraRequest) return;
    stopCamera();
    const message = error.name === "NotAllowedError" ? "摄像头权限未开启，可在地址栏允许访问。" : error.name === "NotFoundError" ? "没有检测到摄像头，可以用下方按钮玩。" : "摄像头或手势组件未能启动，可以重试或使用下方按钮。";
    showToast(message);
  }
}

function wireEvents() {
  byId("treeMode").addEventListener("click", () => setMode("tree"));
  byId("scatterMode").addEventListener("click", () => setMode("scatter"));
  byId("viewPhotos").addEventListener("click", () => openGallery(selectedPhoto));
  byId("save").addEventListener("click", savePoster);
  byId("showUi").addEventListener("click", () => setClean(false));
  byId("settings").addEventListener("click", () => setWorkshop(byId("workshop").hidden));
  byId("closeSettings").addEventListener("click", () => setWorkshop(false));
  byId("camera").addEventListener("click", toggleCamera);
  byId("music").addEventListener("click", () => setMusic(!activeMusic));
  byId("previous").addEventListener("click", () => showPhoto(selectedPhoto - 1));
  byId("next").addEventListener("click", () => showPhoto(selectedPhoto + 1));
  byId("closeGallery").addEventListener("click", () => byId("gallery").close());
  byId("gallery").addEventListener("click", (event) => { if (event.target === byId("gallery")) byId("gallery").close(); });
  byId("restore").addEventListener("click", () => { photoRequest += 1; setPhotos(samples, true); });
  byId("photos").addEventListener("change", (event) => {
    selectPhotos([...event.target.files]);
    event.target.value = "";
  });
  byId("musicFile").addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const oldUrl = customAudio.getAttribute("src");
    customAudio.src = URL.createObjectURL(file);
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    byId("track").textContent = file.name;
    event.target.value = "";
    setMusic(true);
  });
  for (const id of ["greetingInput", "wishInput"]) {
    byId(id).addEventListener("input", () => { updateWords(); persistPreferences(); });
  }
  document.querySelectorAll("[data-theme]").forEach((button) => button.addEventListener("click", () => { setTheme(button.dataset.theme); persistPreferences(); }));
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || dragging.size >= 2) return;
    dragging.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    const previous = dragging.get(event.pointerId);
    if (!previous) return;
    const next = { x: event.clientX, y: event.clientY };
    if (dragging.size === 2) {
      const other = [...dragging.entries()].find(([id]) => id !== event.pointerId)[1];
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(next.x - other.x, next.y - other.y);
      zoom = clamp(zoom * Math.max(after, 8) / Math.max(before, 8), .61, 1.55);
    } else {
      rotation += (next.x - previous.x) * .009;
      elevation = clamp(elevation + (next.y - previous.y) * .004, -.44, .55);
    }
    dragging.set(event.pointerId, next);
  });
  canvas.addEventListener("lostpointercapture", (event) => { dragging.delete(event.pointerId); });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    zoom = clamp(zoom * Math.exp(-event.deltaY * .001), .61, 1.55);
  }, { passive: false });
  document.addEventListener("keydown", (event) => {
    if (byId("gallery").open) {
      if (event.key === "ArrowLeft") showPhoto(selectedPhoto - 1);
      if (event.key === "ArrowRight") showPhoto(selectedPhoto + 1);
      return;
    }
    if (event.key === "Escape") {
      if (hiddenUi) setClean(false);
      else if (!byId("workshop").hidden) setWorkshop(false);
      return;
    }
    if (event.target.matches("input, textarea") || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key.toLowerCase() === "h") setClean(!hiddenUi);
    if (event.key.toLowerCase() === "t") setMode("tree");
    if (event.key.toLowerCase() === "s") setMode("scatter");
  });
  window.addEventListener("pagehide", stopCamera);
  window.addEventListener("resize", resize);
}

restorePreferences();
rebuildPhotoTargets();
wireEvents();
resize();
requestAnimationFrame(animate);
