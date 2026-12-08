const palette = {
  black: { label: "Black", hex: "#242424" },
  white: { label: "White", hex: "#f5f3ed" },
  gray: { label: "Gray", hex: "#92958f" },
  navy: { label: "Navy", hex: "#334d65" },
  blue: { label: "Light blue", hex: "#8eafc3" },
  cyan: { label: "Cyan", hex: "#39a9bd" },
  turquoise: { label: "Turquoise", hex: "#38a99b" },
  teal: { label: "Teal", hex: "#287b78" },
  olive: { label: "Olive", hex: "#838344" },
  beige: { label: "Beige", hex: "#d8c6a9" },
  cream: { label: "Cream", hex: "#eee2c9" },
  brown: { label: "Brown", hex: "#79583e" },
  green: { label: "Green", hex: "#54795b" },
  red: { label: "Red", hex: "#bd514a" },
  burgundy: { label: "Burgundy", hex: "#762c46" },
  pink: { label: "Pink", hex: "#d79eaa" },
  magenta: { label: "Magenta", hex: "#c04d91" },
  orange: { label: "Orange", hex: "#d77b3f" },
  yellow: { label: "Yellow", hex: "#d8b63f" },
  purple: { label: "Purple", hex: "#8661a8" },
  multicolor: { label: "Multicolor", hex: "#82947f" },
};

const COLOR_DETECTION_VERSION = 5;
const styleLabels = { all: "Any occasion", casual: "Everyday", work: "Work", formal: "Formal", evening: "Evening", sport: "Sport" };
const seasonLabels = { all: "All seasons", spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter" };
const occasionColors = {
  formal: ["black", "gray", "navy", "brown", "beige", "cream", "white", "burgundy"],
  casual: ["blue", "green", "white", "gray", "beige", "pink", "yellow"],
  work: ["black", "gray", "navy", "blue", "brown", "beige", "cream", "white"],
  evening: ["black", "burgundy", "red", "purple", "magenta", "navy"],
  sport: ["blue", "cyan", "turquoise", "green", "red", "orange", "yellow", "white"],
};
const wardrobe = { tops: [], bottoms: [], shoes: [], dresses: [], jewelry: [], bags: [], outerwear: [] };
const userProfile = { name: "My profile", preferredOccasion: "casual" };
const favoriteOutfits = new Map();
const scheduledOutfits = new Map();
let currentPhotoUrl = null;
let generatedTryOnUrl = null;
let selectedOutfitId = null;
let activeFitTarget = "tops";
let uploadStatusTimer = null;
let personPhotoStatusTimer = null;
let personPhotoRequestId = 0;
let personPhotoProcessing = false;
let savedPersonPhotoReady = false;
let virtualTryOnRunning = false;
let virtualTryOnRequestId = 0;
let outfitsStarted = false;
let calendarWeekOffset = 0;
let profilePhotoUrl = null;
const outfitFields = { tops: "top", bottoms: "bottom", dresses: "dress", shoes: "shoes", outerwear: "outerwear", jewelry: "jewelry", bags: "bag" };
const fitSettings = {
  tops: { x: 0, y: 0, scale: 1 },
  bottoms: { x: 0, y: 0, scale: 1 },
  shoes: { x: 0, y: 0, scale: 1 },
  outerwear: { x: 0, y: 0, scale: 1 },
  dresses: { x: 0, y: 0, scale: 1 },
  jewelry: { x: 0, y: 0, scale: 1 },
  bags: { x: 0, y: 0, scale: 1 },
};

const elements = {
  personUpload: document.querySelector("#personUpload"),
  virtualTryOnButton: document.querySelector("#virtualTryOnButton"),
  personImage: document.querySelector("#personImage"),
  photoCanvas: document.querySelector("#photoCanvas"),
  clearPhoto: document.querySelector("#clearPhoto"),
  previewEmpty: document.querySelector("#previewEmpty"),
  topOverlay: document.querySelector("#topOverlay"),
  bottomOverlay: document.querySelector("#bottomOverlay"),
  shoesOverlay: document.querySelector("#shoesOverlay"),
  outerwearOverlay: document.querySelector("#outerwearOverlay"),
  dressOverlay: document.querySelector("#dressOverlay"),
  jewelryOverlay: document.querySelector("#jewelryOverlay"),
  bagOverlay: document.querySelector("#bagOverlay"),
  fitScale: document.querySelector("#fitScale"),
  fitScaleValue: document.querySelector("#fitScaleValue"),
  occasionSelect: document.querySelector("#occasionSelect"),
  seasonSelect: document.querySelector("#seasonSelect"),
  outfitList: document.querySelector("#outfitList"),
  favoriteOutfitList: document.querySelector("#favoriteOutfitList"),
  calendarGrid: document.querySelector("#calendarGrid"),
};

const uploadInputs = {
  tops: document.querySelector("#topsUpload"),
  bottoms: document.querySelector("#bottomsUpload"),
  shoes: document.querySelector("#shoesUpload"),
  dresses: document.querySelector("#dressesUpload"),
  jewelry: document.querySelector("#jewelryUpload"),
  bags: document.querySelector("#bagsUpload"),
  outerwear: document.querySelector("#outerwearUpload"),
};

document.querySelector("#todayLabel").textContent = new Intl.DateTimeFormat("en-GB", {
  weekday: "short", day: "numeric", month: "short",
}).format(new Date());

const profileDialog = document.querySelector("#profileDialog");
const profileForm = document.querySelector("#profileForm");
const profileNameInput = document.querySelector("#profileName");
const profileOccasionInput = document.querySelector("#profileOccasion");
const profilePhotoUpload = document.querySelector("#profilePhotoUpload");
const profileSaveStatus = document.querySelector("#profileSaveStatus");

for (const button of [document.querySelector("#openProfileButton"), document.querySelector("#topProfileButton")]) {
  button.addEventListener("click", () => {
    profileNameInput.value = userProfile.name;
    profileOccasionInput.value = userProfile.preferredOccasion;
    profileSaveStatus.textContent = "";
    profileDialog.showModal();
  });
}
for (const button of [document.querySelector("#closeProfileButton"), document.querySelector("#cancelProfileButton")]) {
  button.addEventListener("click", () => profileDialog.close());
}
profileForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void saveProfile();
});
profilePhotoUpload.addEventListener("change", () => {
  const [file] = profilePhotoUpload.files;
  profilePhotoUpload.value = "";
  if (file) void saveProfilePhoto(file);
});
document.querySelector("#removeProfilePhoto").addEventListener("click", () => {
  void removeProfilePhoto();
});

for (const [category, input] of Object.entries(uploadInputs)) {
  input.addEventListener("change", () => addFiles(category, input.files));
}

elements.personUpload.addEventListener("change", () => {
  const [file] = elements.personUpload.files;
  elements.personUpload.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    setPersonPhotoStatus("Choose an image file for your photo.", "error");
    return;
  }
  cancelVirtualTryOn();
  const requestId = ++personPhotoRequestId;
  personPhotoProcessing = true;
  savedPersonPhotoReady = false;
  resetVirtualTryOnPreview();
  if (currentPhotoUrl) URL.revokeObjectURL(currentPhotoUrl);
  currentPhotoUrl = URL.createObjectURL(file);
  elements.personImage.src = currentPhotoUrl;
  elements.personImage.style.opacity = "1";
  elements.previewEmpty.classList.remove("show");
  updateGettingStarted();
  setVirtualTryOnControlsDisabled(virtualTryOnRunning);
  void savePersonPhoto(file, requestId);
});

async function savePersonPhoto(file, requestId) {
  const record = { id: "person", blob: file };
  let cutoutBlob = null;
  setPersonPhotoStatus("Removing the photo background locally…", "success", true);
  try {
    cutoutBlob = await removeImageBackground(file);
  } catch (error) {
    console.warn("Person photo background removal failed; keeping the original photo", error);
  }
  if (requestId !== personPhotoRequestId) return;
  if (cutoutBlob) {
    const cutoutUrl = URL.createObjectURL(cutoutBlob);
    if (currentPhotoUrl) URL.revokeObjectURL(currentPhotoUrl);
    currentPhotoUrl = cutoutUrl;
    elements.personImage.src = cutoutUrl;
    record.cutoutBlob = cutoutBlob;
  }
  try {
    await putRecord("profile", record);
    if (requestId !== personPhotoRequestId) return;
    savedPersonPhotoReady = true;
    setPersonPhotoStatus(
      cutoutBlob
        ? "Photo background removed locally. Your original is kept as a backup."
        : "Background removal was unavailable; your original photo is saved.",
      cutoutBlob ? "success" : "warning",
    );
  } catch (error) {
    console.error("Person photo could not be saved", error);
    if (requestId === personPhotoRequestId) {
      savedPersonPhotoReady = false;
      setPersonPhotoStatus("Your photo is visible, but could not be saved on this device.", "error");
    }
  } finally {
    if (requestId === personPhotoRequestId) {
      personPhotoProcessing = false;
      setVirtualTryOnControlsDisabled(virtualTryOnRunning);
    }
  }
}

elements.personImage.addEventListener("error", () => {
  if (!currentPhotoUrl) elements.previewEmpty.classList.add("show");
});
elements.personImage.addEventListener("load", updatePhotoAspect);
if (elements.personImage.complete && elements.personImage.naturalWidth) updatePhotoAspect();

elements.clearPhoto.addEventListener("click", () => {
  cancelVirtualTryOn();
  personPhotoRequestId += 1;
  personPhotoProcessing = false;
  savedPersonPhotoReady = false;
  resetVirtualTryOnPreview();
  if (currentPhotoUrl) URL.revokeObjectURL(currentPhotoUrl);
  currentPhotoUrl = null;
  elements.personImage.removeAttribute("src");
  elements.personImage.style.opacity = "0";
  elements.photoCanvas.style.removeProperty("--photo-ratio");
  elements.previewEmpty.classList.add("show");
  window.clearTimeout(personPhotoStatusTimer);
  document.querySelector("#personPhotoStatus").hidden = true;
  void deleteRecord("profile", "person").catch(() => setUploadStatus("Could not delete the saved photo.", "error"));
  updateVirtualTryOnButton();
  updateGettingStarted();
});

elements.occasionSelect.addEventListener("change", renderOutfits);
elements.seasonSelect.addEventListener("change", renderOutfits);
for (const tab of document.querySelectorAll("[data-app-view]")) {
  tab.addEventListener("click", () => switchAppView(tab.dataset.appView));
}
document.querySelector("#photoStep").addEventListener("click", () => {
  switchAppView("wardrobe");
  elements.personUpload.click();
});
document.querySelector("#wardrobeStep").addEventListener("click", () => {
  switchAppView("wardrobe");
  document.querySelector("#wardrobeTitle").scrollIntoView({ behavior: "smooth", block: "center" });
});
document.querySelector("#outfitsStep").addEventListener("click", () => {
  switchAppView("outfits");
  document.querySelector("#recommendationsTitle").scrollIntoView({ behavior: "smooth", block: "center" });
});
document.querySelector("#demoButton").addEventListener("click", loadDemoWardrobe);
document.querySelector("#startOutfitsButton").addEventListener("click", () => {
  if (!Object.values(wardrobe).some((items) => items.length)) {
    setUploadStatus("Add at least one wardrobe item before starting outfit ideas.", "error");
    return;
  }
  outfitsStarted = true;
  document.querySelector("#wardrobeHint").textContent = getWardrobeStatus();
  renderOutfits();
  switchAppView("outfits");
});
document.querySelector("#homeGetStarted").addEventListener("click", () => switchAppView("wardrobe"));
document.querySelector("#stepAddClothes").addEventListener("click", () => {
  switchAppView("wardrobe");
  document.querySelector("#wardrobeTitle").scrollIntoView({ behavior: "smooth", block: "center" });
});
document.querySelector("#stepAddPhoto").addEventListener("click", () => {
  switchAppView("wardrobe");
  elements.personUpload.click();
});
document.querySelector("#stepSeeOutfits").addEventListener("click", () => switchAppView("outfits"));
document.querySelector("#calendarPreviousWeek").addEventListener("click", () => {
  calendarWeekOffset -= 1;
  renderCalendar();
});
document.querySelector("#calendarNextWeek").addEventListener("click", () => {
  calendarWeekOffset += 1;
  renderCalendar();
});

function switchAppView(view) {
  const views = { home: "homeView", wardrobe: "wardrobeView", outfits: "outfitsView", favorites: "favoritesView", calendar: "calendarView" };
  for (const [name, panelId] of Object.entries(views)) {
    const active = name === view;
    document.getElementById(panelId).hidden = !active;
    const tab = document.querySelector(`[data-app-view="${name}"]`);
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  }
  document.querySelector("#breadcrumbView").textContent = { home: "HOME", wardrobe: "WARDROBE", outfits: "OUTFIT IDEAS", favorites: "FAVORITES", calendar: "CALENDAR" }[view];
  if (view === "favorites") renderFavoriteOutfits();
  if (view === "calendar") renderCalendar();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

const fitOverlays = {
  tops: elements.topOverlay,
  bottoms: elements.bottomOverlay,
  shoes: elements.shoesOverlay,
  outerwear: elements.outerwearOverlay,
  dresses: elements.dressOverlay,
  jewelry: elements.jewelryOverlay,
  bags: elements.bagOverlay,
};
for (const tab of document.querySelectorAll("[data-fit-target]")) {
  tab.addEventListener("click", () => setActiveFitTarget(tab.dataset.fitTarget));
}
elements.fitScale.addEventListener("input", () => {
  fitSettings[activeFitTarget].scale = Number(elements.fitScale.value) / 100;
  elements.fitScaleValue.value = `${elements.fitScale.value}%`;
  elements.fitScaleValue.textContent = `${elements.fitScale.value}%`;
  applyFitSettings(activeFitTarget);
});
document.querySelector("#resetFit").addEventListener("click", () => {
  fitSettings[activeFitTarget] = { x: 0, y: 0, scale: 1 };
  setActiveFitTarget(activeFitTarget);
  applyFitSettings(activeFitTarget);
});
elements.virtualTryOnButton.addEventListener("click", () => {
  void generateVirtualTryOn();
});

for (const [category, overlay] of Object.entries(fitOverlays)) {
  overlay.addEventListener("pointerdown", (event) => {
    if (!overlay.classList.contains("visible")) return;
    event.preventDefault();
    setActiveFitTarget(category);
    const settings = fitSettings[category];
    const startX = event.clientX;
    const startY = event.clientY;
    const originX = settings.x;
    const originY = settings.y;
    overlay.classList.add("dragging");
    overlay.setPointerCapture(event.pointerId);
    const move = (moveEvent) => {
      settings.x = originX + moveEvent.clientX - startX;
      settings.y = originY + moveEvent.clientY - startY;
      applyFitSettings(category);
    };
    const stop = () => {
      overlay.classList.remove("dragging");
      overlay.removeEventListener("pointermove", move);
      overlay.removeEventListener("pointerup", stop);
      overlay.removeEventListener("pointercancel", stop);
    };
    overlay.addEventListener("pointermove", move);
    overlay.addEventListener("pointerup", stop);
    overlay.addEventListener("pointercancel", stop);
  });
}

function setActiveFitTarget(category) {
  activeFitTarget = category;
  for (const tab of document.querySelectorAll("[data-fit-target]")) {
    tab.classList.toggle("active", tab.dataset.fitTarget === category);
  }
  for (const [overlayCategory, overlay] of Object.entries(fitOverlays)) {
    overlay.style.zIndex = overlayCategory === category ? "4" : "";
  }
  const scale = Math.round(fitSettings[category].scale * 100);
  elements.fitScale.value = scale;
  elements.fitScaleValue.value = `${scale}%`;
  elements.fitScaleValue.textContent = `${scale}%`;
}

function applyFitSettings(category) {
  const settings = fitSettings[category];
  const overlay = fitOverlays[category];
  overlay.style.setProperty("--fit-x", `${settings.x}px`);
  overlay.style.setProperty("--fit-y", `${settings.y}px`);
  overlay.style.setProperty("--fit-scale", settings.scale);
}

async function addFiles(category, files) {
  const imageFiles = Array.from(files).filter((file) => file.type.startsWith("image/"));
  if (imageFiles.length) {
    cancelVirtualTryOn();
    outfitsStarted = false;
  }
  const failedCutouts = [];
  let storageFailed = false;
  for (const [index, file] of imageFiles.entries()) {
    setUploadStatus(`Removing background (${index + 1}/${imageFiles.length})…`);
    let displayBlob = file;
    try {
      displayBlob = await removeImageBackground(file);
    } catch (error) {
      console.error("Background removal failed", error);
      failedCutouts.push(file.name);
    }
    const detectedColor = await detectDominantColor(displayBlob);
    const record = {
      id: `${category}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      category,
      name: file.name.replace(/\.[^.]+$/, "") || categoryLabel(category),
      color: detectedColor,
      colorSource: "auto",
      colorVersion: COLOR_DETECTION_VERSION,
      style: elements.occasionSelect.value === "all" ? userProfile.preferredOccasion : elements.occasionSelect.value,
      season: elements.seasonSelect.value,
      assetBlob: displayBlob,
      originalBlob: file,
    };
    try {
      await putRecord("items", record);
    } catch (error) {
      console.error("Wardrobe item could not be saved", error);
      storageFailed = true;
    }
    wardrobe[category].push({ ...record, src: URL.createObjectURL(displayBlob) });
  }
  uploadInputs[category].value = "";
  renderWardrobe();
  renderOutfits();
  if (failedCutouts.length) {
    setUploadStatus(`Originals were kept, but background removal failed for ${failedCutouts.length} image(s). Make sure the app is running from the local server.`, "error", true);
  } else if (storageFailed) {
    setUploadStatus("Items were added, but the browser could not save them.", "error", true);
  } else if (imageFiles.length) {
    setUploadStatus(`Background removed, color detected, and ${imageFiles.length} item(s) saved on this device.`, "success", true);
  }
}

async function removeImageBackground(file) {
  const response = await fetch("/api/remove-background", {
    method: "POST",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  if (!response.ok) throw new Error(`Background removal returned ${response.status}`);
  const cutout = await response.blob();
  if (cutout.type !== "image/png") throw new Error("Background service did not return a transparent PNG");
  return trimTransparentBounds(cutout);
}

async function trimTransparentBounds(blob) {
  const bitmap = await createImageBitmap(blob);
  try {
    const scanScale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
    const scanCanvas = document.createElement("canvas");
    scanCanvas.width = Math.max(1, Math.round(bitmap.width * scanScale));
    scanCanvas.height = Math.max(1, Math.round(bitmap.height * scanScale));
    const scanContext = scanCanvas.getContext("2d", { willReadFrequently: true });
    if (!scanContext) throw new Error("Could not inspect the cutout.");
    scanContext.drawImage(bitmap, 0, 0, scanCanvas.width, scanCanvas.height);
    const pixels = scanContext.getImageData(0, 0, scanCanvas.width, scanCanvas.height).data;
    let minX = scanCanvas.width;
    let minY = scanCanvas.height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < scanCanvas.height; y += 1) {
      for (let x = 0; x < scanCanvas.width; x += 1) {
        if (pixels[(y * scanCanvas.width + x) * 4 + 3] < 16) continue;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
    if (maxX < minX || maxY < minY) throw new Error("No visible subject was found in the cutout.");

    const left = Math.max(0, Math.floor(minX / scanScale) - Math.round(bitmap.width * 0.015));
    const top = Math.max(0, Math.floor(minY / scanScale) - Math.round(bitmap.height * 0.015));
    const right = Math.min(bitmap.width, Math.ceil((maxX + 1) / scanScale) + Math.round(bitmap.width * 0.015));
    const bottom = Math.min(bitmap.height, Math.ceil((maxY + 1) / scanScale) + Math.round(bitmap.height * 0.015));
    const width = right - left;
    const height = bottom - top;
    if (width === bitmap.width && height === bitmap.height) return blob;

    const croppedCanvas = document.createElement("canvas");
    croppedCanvas.width = width;
    croppedCanvas.height = height;
    const croppedContext = croppedCanvas.getContext("2d");
    if (!croppedContext) throw new Error("Could not crop the cutout.");
    croppedContext.imageSmoothingEnabled = true;
    croppedContext.imageSmoothingQuality = "high";
    croppedContext.drawImage(bitmap, left, top, width, height, 0, 0, width, height);
    return await new Promise((resolve, reject) => {
      croppedCanvas.toBlob((croppedBlob) => {
        if (croppedBlob) resolve(croppedBlob);
        else reject(new Error("Could not encode the cropped cutout."));
      }, "image/png");
    });
  } finally {
    bitmap.close();
  }
}

async function detectDominantColor(blob) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = 48;
    canvas.height = 48;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const counts = Object.create(null);
    const familyCounts = Object.create(null);
    let visiblePixels = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      if (pixels[index + 3] < 128) continue;
      const color = classifyColor(pixels[index], pixels[index + 1], pixels[index + 2]);
      counts[color] = (counts[color] || 0) + 1;
      const family = colorFamily(color);
      familyCounts[family] = (familyCounts[family] || 0) + 1;
      visiblePixels += 1;
    }
    const [dominantFamily, familyCount] = Object.entries(familyCounts).sort((a, b) => b[1] - a[1])[0] || [];
    if (!visiblePixels || familyCount / visiblePixels < 0.34) return "multicolor";
    const [dominantColor] = Object.entries(counts)
      .filter(([color]) => colorFamily(color) === dominantFamily)
      .sort((a, b) => b[1] - a[1])[0] || [];
    return dominantColor || "multicolor";
  } catch (error) {
    console.warn("Garment color detection failed", error);
    return "multicolor";
  } finally {
    bitmap?.close();
  }
}

function classifyColor(red, green, blue) {
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const delta = maximum - minimum;
  const lightness = (maximum + minimum) / 510;
  const saturation = maximum === 0 ? 0 : delta / maximum;
  let hue = 0;
  if (delta) {
    if (maximum === red) hue = 60 * (((green - blue) / delta) % 6);
    else if (maximum === green) hue = 60 * ((blue - red) / delta + 2);
    else hue = 60 * ((red - green) / delta + 4);
  }
  if (hue < 0) hue += 360;
  if (lightness < 0.14 && saturation < 0.2) return "black";
  if (hue >= 20 && hue <= 65 && saturation >= 0.08 && saturation < 0.28 && lightness > 0.78) return "cream";
  if (saturation < 0.07) return lightness > 0.9 ? "white" : lightness < 0.22 ? "black" : "gray";
  if (hue >= 18 && hue <= 55 && saturation < 0.34 && lightness > 0.48) return "beige";
  if (hue >= 12 && hue <= 42 && lightness < 0.4) return "brown";
  if (hue >= 12 && hue <= 42) return "orange";
  if (hue >= 42 && hue <= 68) return lightness < 0.42 ? "olive" : "yellow";
  if (hue >= 68 && hue < 155) return "green";
  if (hue >= 155 && hue < 178) return "turquoise";
  if (hue >= 178 && hue < 195) return lightness < 0.4 ? "teal" : "cyan";
  if (hue >= 195 && hue < 260) return lightness < 0.34 ? "navy" : "blue";
  if (hue >= 260 && hue < 290) return "purple";
  if (hue >= 290 && hue < 335) return "magenta";
  if (hue >= 335 && hue < 345) return lightness < 0.4 ? "burgundy" : "pink";
  if (hue >= 345 || hue < 12) return lightness < 0.36 ? "burgundy" : lightness > 0.72 && saturation < 0.65 ? "pink" : "red";
  return "multicolor";
}

function colorFamily(color) {
  if (["red", "burgundy", "pink", "magenta"].includes(color)) return "red";
  if (["orange", "yellow", "beige", "cream", "brown"].includes(color)) return "warm";
  if (["green", "olive"].includes(color)) return "green";
  if (["blue", "navy", "cyan", "teal", "turquoise"].includes(color)) return "blue";
  return color;
}

function setUploadStatus(message, type = "success", persistent = false) {
  const status = document.querySelector("#uploadStatus");
  window.clearTimeout(uploadStatusTimer);
  status.textContent = message;
  status.classList.toggle("error", type === "error");
  status.classList.toggle("warning", type === "warning");
  status.hidden = false;
  if (!persistent) uploadStatusTimer = window.setTimeout(() => { status.hidden = true; }, 5000);
}

function setPersonPhotoStatus(message, type = "success", persistent = false) {
  const status = document.querySelector("#personPhotoStatus");
  window.clearTimeout(personPhotoStatusTimer);
  status.textContent = message;
  status.classList.toggle("error", type === "error");
  status.classList.toggle("warning", type === "warning");
  status.hidden = false;
  if (!persistent) personPhotoStatusTimer = window.setTimeout(() => { status.hidden = true; }, 7000);
}

function updatePhotoAspect() {
  const { naturalWidth, naturalHeight } = elements.personImage;
  if (naturalWidth && naturalHeight) {
    elements.photoCanvas.style.setProperty("--photo-ratio", `${naturalWidth} / ${naturalHeight}`);
  }
}

async function saveProfile() {
  const updatedProfile = {
    name: profileNameInput.value.trim(),
    preferredOccasion: profileOccasionInput.value,
  };
  if (!updatedProfile.name) {
    profileNameInput.setCustomValidity("Enter your name.");
    profileNameInput.reportValidity();
    return;
  }
  profileNameInput.setCustomValidity("");
  try {
    await putRecord("profile", { id: "details", ...updatedProfile });
    Object.assign(userProfile, updatedProfile);
    renderProfile();
    profileDialog.close();
  } catch (error) {
    console.error("Profile could not be saved", error);
    document.querySelector("#profileSaveStatus").textContent = "Could not save your profile. Please try again.";
  }
}

async function saveProfilePhoto(file) {
  if (!file.type.startsWith("image/")) {
    profileSaveStatus.textContent = "Choose an image file for your profile photo.";
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    profileSaveStatus.textContent = "Choose a profile photo smaller than 8 MB.";
    return;
  }
  try {
    await putRecord("profile", { id: "avatar", blob: file });
    if (profilePhotoUrl) URL.revokeObjectURL(profilePhotoUrl);
    profilePhotoUrl = URL.createObjectURL(file);
    renderProfile();
    profileSaveStatus.textContent = "Profile photo saved on this device.";
  } catch (error) {
    console.error("Profile photo could not be saved", error);
    profileSaveStatus.textContent = "Could not save your profile photo. Please try again.";
  }
}

async function removeProfilePhoto() {
  try {
    await deleteRecord("profile", "avatar");
    if (profilePhotoUrl) URL.revokeObjectURL(profilePhotoUrl);
    profilePhotoUrl = null;
    renderProfile();
    profileSaveStatus.textContent = "Profile photo removed.";
  } catch (error) {
    console.error("Profile photo could not be removed", error);
    profileSaveStatus.textContent = "Could not remove your profile photo. Please try again.";
  }
}

function renderProfile() {
  const initial = Array.from(userProfile.name.trim())[0]?.toLocaleUpperCase() || "M";
  const occasion = styleLabels[userProfile.preferredOccasion] || styleLabels.casual;
  document.querySelector("#profileInitials").textContent = initial;
  document.querySelector("#topProfileInitials").textContent = initial;
  document.querySelector("#profileDisplayName").textContent = userProfile.name;
  document.querySelector("#profileSummary").textContent = `${occasion} style`;
  for (const image of [document.querySelector("#profilePhoto"), document.querySelector("#topProfilePhoto")]) {
    image.hidden = !profilePhotoUrl;
    if (profilePhotoUrl) image.src = profilePhotoUrl;
    else image.removeAttribute("src");
  }
  document.querySelector("#removeProfilePhoto").hidden = !profilePhotoUrl;
}

function loadDemoWardrobe() {
  if (Object.values(wardrobe).some((items) => items.length)) return;
  const image = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=500&q=75`;
  wardrobe.tops.push({ id: "demo-top", name: "White T-shirt", src: image("photo-1521572163474-6864f9cf17ab"), color: "white", style: "casual" });
  wardrobe.bottoms.push({ id: "demo-bottom", name: "Denim trousers", src: image("photo-1542272604-787c3835535d"), color: "blue", style: "casual" });
  wardrobe.shoes.push(
    { id: "demo-shoe-1", name: "Red sneakers", src: image("photo-1542291026-7eec264c27ff"), color: "red", style: "casual" },
    { id: "demo-shoe-2", name: "Black shoes", src: image("photo-1549298916-b41d501d3772"), color: "black", style: "work" },
    { id: "demo-shoe-3", name: "White sneakers", src: image("photo-1600185365483-26d7a4cc7519"), color: "white", style: "sport" },
  );
  outfitsStarted = true;
  renderWardrobe();
  renderOutfits();
  switchAppView("outfits");
  document.querySelector("#recommendationsTitle").scrollIntoView({ behavior: "smooth", block: "start" });
}

function categoryLabel(category) {
  return {
    tops: "Top",
    bottoms: "Trousers",
    shoes: "Shoes",
    dresses: "Dress",
    jewelry: "Jewelry",
    bags: "Bag",
    outerwear: "Jacket",
  }[category];
}

function makeSelect(options, value, onChange, ariaLabel) {
  const select = document.createElement("select");
  select.setAttribute("aria-label", ariaLabel);
  for (const [key, label] of Object.entries(options)) {
    const option = document.createElement("option");
    option.value = key;
    option.textContent = label;
    option.selected = key === value;
    select.append(option);
  }
  select.addEventListener("change", () => onChange(select.value));
  return select;
}

function renderWardrobe() {
  const categoryConfig = [
    ["tops", "topsList", "topsGroupCount", "topCount"],
    ["bottoms", "bottomsList", "bottomsGroupCount", "bottomCount"],
    ["shoes", "shoesList", "shoesGroupCount", "shoeCount"],
    ["dresses", "dressesList", "dressesGroupCount"],
    ["jewelry", "jewelryList", "jewelryGroupCount"],
    ["bags", "bagsList", "bagsGroupCount"],
    ["outerwear", "outerwearList", "outerwearGroupCount"],
  ];
  for (const [category, listId, groupCountId, statCountId] of categoryConfig) {
    const list = document.getElementById(listId);
    list.replaceChildren();
    const items = wardrobe[category];
    if (statCountId) document.getElementById(statCountId).textContent = items.length;
    document.getElementById(groupCountId).textContent = items.length;
    if (!items.length) {
      const empty = document.createElement("div");
      empty.className = "category-empty";
      empty.textContent = "Add an item";
      list.append(empty);
    }
    for (const item of items) list.append(makeWardrobeItem(category, item));
  }
  document.querySelector("#wardrobeHint").textContent = getWardrobeStatus();
  updateGettingStarted();
}

function makeWardrobeItem(category, item) {
  const row = document.createElement("div");
  row.className = "wardrobe-item";
  const image = document.createElement("img");
  image.className = "item-thumb";
  image.src = item.src;
  image.alt = "";
  const details = document.createElement("div");
  details.className = "item-details";
  const name = document.createElement("span");
  name.className = "item-name";
  name.textContent = item.name;
  const meta = document.createElement("div");
  meta.className = "item-meta";
  const dot = document.createElement("span");
  dot.className = "color-dot";
  const detectedColor = palette[item.color] || palette.multicolor;
  dot.style.backgroundColor = detectedColor.hex;
  const colorName = document.createElement("span");
  colorName.className = "detected-color";
  colorName.textContent = detectedColor.label;
  colorName.title = `Auto-detected color: ${detectedColor.label}`;
  const styleSelect = makeSelect(styleLabels, item.style || "all", (value) => updateWardrobeItem(item, { style: value }), `Occasion: ${item.name}`);
  const seasonSelect = makeSelect(seasonLabels, item.season || "all", (value) => updateWardrobeItem(item, { season: value }), `Season: ${item.name}`);
  meta.append(dot, colorName, styleSelect, seasonSelect);
  details.append(name, meta);
  const remove = document.createElement("button");
  remove.className = "remove-item";
  remove.type = "button";
  remove.textContent = "×";
  remove.setAttribute("aria-label", `Remove: ${item.name}`);
  remove.addEventListener("click", () => {
    cancelVirtualTryOn();
    if (item.src.startsWith("blob:")) URL.revokeObjectURL(item.src);
    wardrobe[category] = wardrobe[category].filter((entry) => entry.id !== item.id);
    outfitsStarted = false;
    selectedOutfitId = null;
    void deleteRecord("items", item.id).catch(() => setUploadStatus("Item removed, but could not be deleted from saved storage.", "error"));
    void removeSavedOutfitsForItem(item.id).catch((error) => {
      console.error("Saved outfits referencing the removed item could not be deleted", error);
      setUploadStatus("Item removed, but a saved outfit could not be updated.", "error");
    });
    renderWardrobe();
    renderOutfits();
  });
  row.append(image, details, remove);
  return row;
}

function updateWardrobeItem(item, updates) {
  Object.assign(item, updates);
  const { src, ...record } = item;
  void putRecord("items", record).catch((error) => {
    console.error("Wardrobe item settings could not be saved", error);
    setUploadStatus("Item settings changed, but could not be saved on this device.", "error");
  });
  renderWardrobe();
  renderOutfits();
}

function getWardrobeStatus() {
  const itemCount = Object.values(wardrobe).reduce((total, items) => total + items.length, 0);
  if (!itemCount) return "Every category is optional. Add any item, then press Start to generate outfit ideas.";
  if (outfitsStarted) {
    const outfitCount = getOutfits().length;
    if (!outfitCount) return "No outfits match your season and occasion filters. Adjust the filters or update your item tags.";
    return `Generated ${outfitCount} outfit ${outfitCount === 1 ? "idea" : "ideas"} from your ${itemCount} wardrobe ${itemCount === 1 ? "item" : "items"}. Add more items and press Start again to refresh.`;
  }
  return `You have ${itemCount} wardrobe ${itemCount === 1 ? "item" : "items"}. Press Start to generate outfit ideas from what you have.`;
}

function scoreOutfit(items, occasion) {
  items = items.filter(Boolean);
  const rankingOccasion = occasion === "all" ? userProfile.preferredOccasion : occasion;
  let score = 50;
  for (const item of items) {
    score += item.style === "all" ? 0 : item.style === rankingOccasion ? 20 : -8;
    if (occasionColors[rankingOccasion]?.includes(item.color)) score += 6;
  }
  for (let index = 0; index < items.length; index += 1) {
    for (let otherIndex = index + 1; otherIndex < items.length; otherIndex += 1) {
      score += colorHarmony(items[index].color, items[otherIndex].color);
    }
  }
  return score;
}

function colorHarmony(first, second) {
  const neutrals = ["black", "white", "gray", "beige", "cream"];
  if (first === second) return 7;
  if (neutrals.includes(first) || neutrals.includes(second)) return 6;
  const pairs = [["navy", "white"], ["blue", "beige"], ["green", "beige"], ["brown", "blue"], ["red", "navy"], ["pink", "gray"], ["burgundy", "cream"], ["olive", "beige"], ["purple", "yellow"], ["teal", "cream"], ["orange", "navy"]];
  return pairs.some(([a, b]) => (a === first && b === second) || (a === second && b === first)) ? 8 : 1;
}

function getOutfits() {
  if (!outfitsStarted || !Object.values(wardrobe).some((items) => items.length)) return [];
  const occasion = elements.occasionSelect.value;
  const season = elements.seasonSelect.value;
  const matchesFilters = (item) =>
    (occasion === "all" || !item.style || item.style === "all" || item.style === occasion) &&
    (season === "all" || !item.season || item.season === "all" || item.season === season);
  const filteredWardrobe = Object.fromEntries(
    Object.entries(wardrobe).map(([category, items]) => [category, items.filter(matchesFilters)]),
  );
  if (!Object.values(filteredWardrobe).some((items) => items.length)) return [];
  const outfits = [];
  const bases = [];
  if (filteredWardrobe.tops.length || filteredWardrobe.bottoms.length) {
    const tops = filteredWardrobe.tops.length ? filteredWardrobe.tops : [null];
    const bottoms = filteredWardrobe.bottoms.length ? filteredWardrobe.bottoms : [null];
    for (const top of tops) {
      for (const bottom of bottoms) bases.push({ top, bottom, dress: null });
    }
  }
  for (const dress of filteredWardrobe.dresses) bases.push({ top: null, bottom: null, dress });
  if (!bases.length) bases.push({ top: null, bottom: null, dress: null });

  const options = {
    shoes: filteredWardrobe.shoes,
    outerwear: filteredWardrobe.outerwear,
    jewelry: filteredWardrobe.jewelry,
    bag: filteredWardrobe.bags,
  };
  for (const [category, items] of Object.entries(options)) {
    options[category] = items.length ? items : [null];
  }
  for (const base of bases) {
    for (const shoes of options.shoes) {
      for (const outerwear of options.outerwear) {
        for (const jewelry of options.jewelry) {
          for (const bag of options.bag) {
            const outfit = { ...base, shoes, outerwear, jewelry, bag };
            const selectedItems = [
              outfit.top, outfit.bottom, outfit.dress, outfit.shoes,
              outfit.outerwear, outfit.jewelry, outfit.bag,
            ].filter(Boolean);
            outfit.id = selectedItems.map((item) => item.id).join("|");
            outfit.score = scoreOutfit(selectedItems, occasion);
            outfits.push(outfit);
          }
        }
      }
    }
  }
  return assignUniqueOutfitTitles(outfits.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)));
}

function assignUniqueOutfitTitles(outfits) {
  const qualities = [
    "Standout", "Balanced", "Effortless", "Fresh", "Polished", "Playful",
    "Classic", "Bold", "Relaxed", "Refined", "Modern", "Striking",
    "Versatile", "Timeless", "Chic", "Confident", "Easygoing", "Signature",
  ];
  const titleTypes = ["look", "pairing", "style", "mix", "edit", "ensemble", "combination", "match"];
  for (const [rank, outfit] of outfits.entries()) {
    let value = rank;
    const descriptors = [];
    do {
      descriptors.unshift(qualities[value % qualities.length]);
      value = Math.floor(value / qualities.length) - 1;
    } while (value >= 0);
    outfit.title = `${descriptors.join(" ")} ${titleTypes[rank % titleTypes.length]}`;
  }
  return outfits;
}

function renderOutfits() {
  const outfits = getOutfits();
  updateGettingStarted(outfits);
  document.querySelector("#comboCount").textContent = outfits.length;
  const occasion = elements.occasionSelect.value;
  const occasionLabel = elements.occasionSelect.selectedOptions[0].textContent;
  const seasonLabel = elements.seasonSelect.selectedOptions[0].textContent;
  document.querySelector(".recommendation-intro").textContent =
    `Outfits matching ${seasonLabel.toLowerCase()} and ${occasionLabel.toLowerCase()}, ranked by color harmony.`;
  elements.outfitList.replaceChildren();
  if (!outfits.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const symbol = document.createElement("span");
    symbol.className = "empty-symbol";
    symbol.textContent = "✳";
    const title = document.createElement("strong");
    title.textContent = "Your first outfit is waiting";
    const message = document.createElement("p");
    message.textContent = outfitsStarted
      ? getWardrobeStatus()
      : "Add any clothes or accessories you like, then press Start to create outfit ideas. All categories are optional.";
    empty.append(symbol, title, message);
    elements.outfitList.append(empty);
    selectedOutfitId = null;
    clearOutfitPreview();
    setVirtualTryOnControlsDisabled(virtualTryOnRunning);
    renderCalendar();
    return;
  }
  if (!outfits.some((outfit) => outfit.id === selectedOutfitId)) selectedOutfitId = outfits[0].id;
  for (const outfit of outfits) elements.outfitList.append(makeOutfitCard(outfit, true));
  const selected = outfits.find((outfit) => outfit.id === selectedOutfitId);
  if (selected) updateOutfitPreview(selected);
  setVirtualTryOnControlsDisabled(virtualTryOnRunning);
  renderCalendar();
}

function makeOutfitCard(outfit, selectable) {
  const card = document.createElement("div");
  card.className = `outfit-card${selectable && outfit.id === selectedOutfitId ? " selected" : ""}`;
  const favoriteRecord = favoriteOutfits.get(outfit.id);
  const items = [outfit.top, outfit.bottom, outfit.dress, outfit.shoes, outfit.outerwear, outfit.jewelry, outfit.bag].filter(Boolean);
  const contents = document.createElement(selectable ? "button" : "div");
  if (selectable) {
    contents.type = "button";
    contents.className = "outfit-select";
    contents.setAttribute("aria-label", `Select ${outfitName(outfit)}`);
    contents.addEventListener("click", () => selectOutfit(outfit));
  } else {
    contents.className = "outfit-saved-look";
  }
  const thumbs = document.createElement("span");
  thumbs.className = `outfit-thumbs${items.length === 4 ? " has-four-items" : items.length > 4 ? " has-many-items" : ""}`;
  for (const item of items) {
    const image = document.createElement("img");
    image.src = item.src;
    image.alt = "";
    thumbs.append(image);
  }
  const details = document.createElement("span");
  details.className = "outfit-details";
  const title = document.createElement("span");
  title.className = "outfit-title";
  title.textContent = outfitName(outfit);
  const reason = document.createElement("span");
  reason.className = "outfit-reason";
  reason.textContent = favoriteRecord?.rationale || outfit.rationale || explainOutfit(outfit);
  details.append(title, reason);
  contents.append(thumbs, details);

  const favoriteButton = document.createElement("button");
  favoriteButton.type = "button";
  favoriteButton.className = "favorite-toggle";
  favoriteButton.textContent = favoriteRecord ? "♥" : "♡";
  favoriteButton.setAttribute("aria-label", favoriteRecord ? "Remove from favorites" : "Save outfit to favorites");
  favoriteButton.setAttribute("aria-pressed", String(Boolean(favoriteRecord)));
  favoriteButton.addEventListener("click", () => {
    void toggleFavorite(outfit).catch((error) => {
      console.error("Favorite outfit could not be saved", error);
      setUploadStatus("Could not update this favorite outfit. Please try again.", "error");
    });
  });
  card.append(contents, favoriteButton);
  return card;
}

function renderFavoriteOutfits() {
  const savedRecords = [...favoriteOutfits.values()].sort((first, second) => (second.savedAt || 0) - (first.savedAt || 0));
  const itemsById = getWardrobeItemsById();
  const outfits = savedRecords.map((record) => outfitFromSavedRecord(record, itemsById)).filter(Boolean);

  elements.favoriteOutfitList.replaceChildren();
  if (!outfits.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const symbol = document.createElement("span");
    symbol.className = "empty-symbol";
    symbol.textContent = "♥";
    const title = document.createElement("strong");
    title.textContent = "No favorites yet";
    const message = document.createElement("p");
    message.textContent = "Save an outfit with the heart button in Outfit ideas.";
    empty.append(symbol, title, message);
    elements.favoriteOutfitList.append(empty);
    return;
  }
  for (const outfit of outfits) elements.favoriteOutfitList.append(makeOutfitCard(outfit, false));
}

function getWardrobeItemsById() {
  const itemsById = new Map();
  for (const [category, items] of Object.entries(wardrobe)) {
    for (const item of items) itemsById.set(item.id, { item, field: outfitFields[category] });
  }
  return itemsById;
}

function outfitFromSavedRecord(record, itemsById) {
  if (!Array.isArray(record.itemIds) || !record.itemIds.length) return null;
  const outfit = { id: record.id, title: record.title || "Saved outfit", rationale: record.rationale };
  for (const itemId of record.itemIds) {
    const savedItem = itemsById.get(itemId);
    if (!savedItem?.field) return null;
    outfit[savedItem.field] = savedItem.item;
  }
  return outfit;
}

function outfitItems(outfit) {
  return [outfit.top, outfit.bottom, outfit.dress, outfit.shoes, outfit.outerwear, outfit.jewelry, outfit.bag].filter(Boolean);
}

function explainOutfit(outfit) {
  const items = outfitItems(outfit);
  if (!items.length) return "A combination from your wardrobe.";
  const occasion = elements.occasionSelect.value;
  const rankingOccasion = occasion === "all" ? userProfile.preferredOccasion : occasion;
  const reasons = [];
  if (occasion !== "all") {
    reasons.push(`Matches your ${elements.occasionSelect.selectedOptions[0].textContent.toLowerCase()} filter`);
  } else if (items.some((item) => item.style === rankingOccasion)) {
    reasons.push(`Fits your ${styleLabels[rankingOccasion].toLowerCase()} style`);
  } else if (items.every((item) => !item.style || item.style === "all")) {
    reasons.push("Versatile for any occasion");
  }
  const season = elements.seasonSelect.value;
  if (season !== "all") {
    reasons.push(`Suitable for ${elements.seasonSelect.selectedOptions[0].textContent.toLowerCase()}`);
  } else if (items.every((item) => !item.season || item.season === "all")) {
    reasons.push("All-season pieces");
  }
  const hasHarmoniousColors = items.some((item, index) =>
    items.slice(index + 1).some((other) => colorHarmony(item.color, other.color) >= 6),
  );
  if (hasHarmoniousColors) {
    reasons.push("Colors coordinate well");
  } else if (items.some((item) => occasionColors[rankingOccasion]?.includes(item.color))) {
    reasons.push("Colors suit the occasion");
  }
  return reasons.slice(0, 3).join(" · ") || "A balanced mix from your wardrobe.";
}

function renderCalendar() {
  const dates = getCalendarWeekDates();
  const possibleOutfits = getOutfits();
  const outfitsById = new Map(possibleOutfits.map((outfit) => [outfit.id, outfit]));
  const itemsById = getWardrobeItemsById();
  const dateFormatter = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "short" });
  const shortDateFormatter = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
  document.querySelector("#calendarWeekLabel").textContent =
    `${shortDateFormatter.format(dates[0])} – ${shortDateFormatter.format(dates[6])}`;
  document.querySelector("#calendarHelp").textContent = !outfitsStarted
    ? "Generate outfit ideas first, then assign one to each day."
    : possibleOutfits.length
      ? "Choose an outfit for each day. Options follow your current season and occasion filters."
      : "No outfits match your current filters. Adjust them on the Outfit ideas page.";
  elements.calendarGrid.replaceChildren();

  for (const date of dates) {
    const dateKey = calendarDateKey(date);
    const savedRecord = scheduledOutfits.get(dateKey);
    const savedOutfit = savedRecord ? outfitFromSavedRecord(savedRecord, itemsById) : null;
    const day = document.createElement("article");
    day.className = "calendar-day";
    const heading = document.createElement("h2");
    heading.textContent = dateFormatter.format(date);
    const select = document.createElement("select");
    select.setAttribute("aria-label", `Outfit for ${dateFormatter.format(date)}`);
    const emptyOption = document.createElement("option");
    emptyOption.value = "";
    emptyOption.textContent = "No outfit planned";
    select.append(emptyOption);
    for (const outfit of possibleOutfits) {
      const option = document.createElement("option");
      option.value = outfit.id;
      option.textContent = outfit.title;
      select.append(option);
    }
    if (savedOutfit && !outfitsById.has(savedOutfit.id)) {
      const option = document.createElement("option");
      option.value = savedOutfit.id;
      option.textContent = savedOutfit.title;
      select.append(option);
    }
    select.value = savedOutfit?.id || "";
    select.disabled = !possibleOutfits.length && !savedOutfit;
    select.addEventListener("change", () => {
      if (!select.value) {
        void clearScheduledOutfit(dateKey).catch((error) => {
          console.error("Scheduled outfit could not be cleared", error);
          document.querySelector("#calendarHelp").textContent = "Could not update this day. Please try again.";
        });
        return;
      }
      const outfit = outfitsById.get(select.value);
      if (outfit) {
        void scheduleOutfit(dateKey, outfit).catch((error) => {
          console.error("Outfit could not be scheduled", error);
          document.querySelector("#calendarHelp").textContent = "Could not save this outfit. Please try again.";
        });
      }
    });
    day.append(heading, select);
    if (savedOutfit) day.append(makeCalendarOutfitSummary(savedOutfit));
    elements.calendarGrid.append(day);
  }
}

function getCalendarWeekDates() {
  const today = new Date();
  const daysSinceMonday = (today.getDay() + 6) % 7;
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysSinceMonday + calendarWeekOffset * 7);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    return date;
  });
}

function calendarDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function makeCalendarOutfitSummary(outfit) {
  const summary = document.createElement("div");
  summary.className = "calendar-outfit";
  const title = document.createElement("strong");
  title.textContent = outfit.title;
  const reason = document.createElement("span");
  reason.className = "calendar-outfit-reason";
  reason.textContent = outfit.rationale || explainOutfit(outfit);
  const thumbnails = document.createElement("div");
  thumbnails.className = "calendar-outfit-thumbnails";
  for (const item of outfitItems(outfit)) {
    const image = document.createElement("img");
    image.src = item.src;
    image.alt = item.name;
    thumbnails.append(image);
  }
  summary.append(title, reason, thumbnails);
  return summary;
}

async function scheduleOutfit(date, outfit) {
  const record = { date, itemIds: outfitItems(outfit).map((item) => item.id), title: outfit.title, rationale: explainOutfit(outfit) };
  await putRecord("calendar", record);
  scheduledOutfits.set(date, record);
  renderCalendar();
}

async function clearScheduledOutfit(date) {
  await deleteRecord("calendar", date);
  scheduledOutfits.delete(date);
  renderCalendar();
}

function updateGettingStarted(outfits = getOutfits()) {
  const photoDone = Boolean(currentPhotoUrl);
  const wardrobeDone = outfitsStarted;
  const steps = [
    [document.querySelector("#photoStep"), photoDone],
    [document.querySelector("#wardrobeStep"), wardrobeDone],
    [document.querySelector("#outfitsStep"), outfits.length > 0],
  ];
  let firstPending = true;
  for (const [step, done] of steps) {
    step.classList.toggle("is-done", done);
    step.classList.toggle("is-current", !done && firstPending);
    if (!done) firstPending = false;
  }
  document.querySelector("#demoButton").hidden = Object.values(wardrobe).some((items) => items.length);
}

function outfitName(outfit) {
  return outfit.title;
}

function selectOutfit(outfit) {
  cancelVirtualTryOn();
  selectedOutfitId = outfit.id;
  renderOutfits();
}

async function toggleFavorite(outfit) {
  if (favoriteOutfits.has(outfit.id)) {
    await deleteRecord("favorites", outfit.id);
    favoriteOutfits.delete(outfit.id);
  } else {
    const favorite = {
      id: outfit.id,
      itemIds: outfitItems(outfit).map((item) => item.id),
      title: outfit.title,
      rationale: explainOutfit(outfit),
      savedAt: Date.now(),
    };
    await putRecord("favorites", favorite);
    favoriteOutfits.set(outfit.id, favorite);
  }
  renderOutfits();
  renderFavoriteOutfits();
}

async function removeSavedOutfitsForItem(itemId) {
  const [savedFavorites, savedSchedules] = await Promise.all([
    getAllRecords("favorites"),
    getAllRecords("calendar"),
  ]);
  const matchingFavorites = savedFavorites.filter((favorite) => favorite.itemIds?.includes(itemId));
  const matchingSchedules = savedSchedules.filter((schedule) => schedule.itemIds?.includes(itemId));
  for (const favorite of matchingFavorites) favoriteOutfits.delete(favorite.id);
  for (const schedule of matchingSchedules) scheduledOutfits.delete(schedule.date);
  renderFavoriteOutfits();
  renderCalendar();
  await Promise.all([
    ...matchingFavorites.map((favorite) => deleteRecord("favorites", favorite.id)),
    ...matchingSchedules.map((schedule) => deleteRecord("calendar", schedule.date)),
  ]);
}

function updateOutfitPreview(outfit) {
  resetVirtualTryOnPreview();
  const previewItems = {
    tops: outfit.top,
    bottoms: outfit.bottom,
    shoes: outfit.shoes,
    outerwear: outfit.outerwear,
    dresses: outfit.dress,
    jewelry: outfit.jewelry,
    bags: outfit.bag,
  };
  for (const [category, overlay] of Object.entries(fitOverlays)) {
    const item = previewItems[category];
    if (item) {
      overlay.src = item.src;
      overlay.classList.add("visible");
    } else {
      overlay.classList.remove("visible");
      overlay.removeAttribute("src");
    }
  }
  document.querySelector("#selectedLookName").textContent = outfitName(outfit);
  document.querySelector("#previewLabel").textContent = "OUTFIT PREVIEW";
}

function virtualTryOnItems(outfit) {
  return [
    outfit.dress || outfit.top,
    outfit.dress ? null : outfit.bottom,
    outfit.outerwear,
    outfit.shoes,
    outfit.bag,
    outfit.jewelry,
  ].filter(Boolean);
}

function updateVirtualTryOnButton() {
  const hasSelectedOutfit = getOutfits().some((outfit) => outfit.id === selectedOutfitId);
  elements.virtualTryOnButton.disabled =
    virtualTryOnRunning || personPhotoProcessing || !savedPersonPhotoReady || !currentPhotoUrl || !hasSelectedOutfit;
  elements.virtualTryOnButton.textContent = virtualTryOnRunning ? "Generating try-on…" : "Generate AI try-on";
}

function setVirtualTryOnControlsDisabled(disabled) {
  elements.personUpload.disabled = disabled;
  elements.clearPhoto.disabled = disabled;
  elements.occasionSelect.disabled = disabled;
  elements.seasonSelect.disabled = disabled;
  for (const button of elements.outfitList.querySelectorAll("button")) button.disabled = disabled;
  updateVirtualTryOnButton();
}

function cancelVirtualTryOn() {
  if (!virtualTryOnRunning) return;
  virtualTryOnRequestId += 1;
  virtualTryOnRunning = false;
  setVirtualTryOnControlsDisabled(false);
  setUploadStatus("Try-on stopped. An already submitted image may still finish processing at FASHN.", "warning");
}

function resetVirtualTryOnPreview() {
  if (!generatedTryOnUrl) return;
  URL.revokeObjectURL(generatedTryOnUrl);
  generatedTryOnUrl = null;
  elements.photoCanvas.classList.remove("ai-generated");
  if (currentPhotoUrl) elements.personImage.src = currentPhotoUrl;
  document.querySelector("#previewLabel").textContent = "OUTFIT PREVIEW";
  const selected = getOutfits().find((outfit) => outfit.id === selectedOutfitId);
  document.querySelector("#selectedLookName").textContent = selected ? outfitName(selected) : "Select an outfit";
}

async function generateVirtualTryOn() {
  if (virtualTryOnRunning) return;
  const outfit = getOutfits().find((candidate) => candidate.id === selectedOutfitId);
  const items = outfit ? virtualTryOnItems(outfit) : [];
  if (!currentPhotoUrl || !items.length) {
    setUploadStatus("Add your full-body photo and select an outfit before generating a try-on.", "error");
    return;
  }
  const estimatedCredits = items.length * 2;
  const approved = window.confirm(
    `FASHN AI try-on will send your full-body photo, ${items.length} selected wardrobe image(s), and each intermediate generated result to FASHN, one item at a time. This run is estimated at ${estimatedCredits} credits using the current balanced/1K price; FASHN's actual pricing can change. FASHN retains request metadata; temporary input copies are deleted after processing (with a one-day cleanup backstop), and the base64 result is available there for up to 60 minutes. FASHN says it does not train on your images without separate opt-in. The app does not save the result. Continue?`,
  );
  if (!approved) return;

  const requestId = ++virtualTryOnRequestId;
  virtualTryOnRunning = true;
  setVirtualTryOnControlsDisabled(true);
  let completedItems = 0;
  try {
    const savedProfile = await getRecord("profile", "person");
    if (!savedProfile?.blob) throw new Error("The saved original photo could not be found. Upload it again and retry.");
    let modelBlob = savedProfile.blob;
    const startingPhotoUrl = currentPhotoUrl;
    let creditsUsed = 0;
    let actualCreditsKnown = true;

    for (const [index, item] of items.entries()) {
      if (requestId !== virtualTryOnRequestId) return;
      setUploadStatus(`Generating virtual try-on (${index + 1}/${items.length}) with FASHN…`, "success", true);
      const [modelImage, productImage] = await Promise.all([
        blobToDataUrl(modelBlob),
        blobToDataUrl(item.assetBlob),
      ]);
      if (requestId !== virtualTryOnRequestId) return;
      const response = await fetch("/api/virtual-try-on", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelImage, productImage }),
      });
      if (response.status === 404) {
        throw new Error("Restart the local app server with the updated code to enable AI try-on.");
      }
      let result;
      try {
        result = await response.json();
      } catch {
        throw new Error("The local app server returned an invalid response.");
      }
      if (!response.ok) throw new Error(result.error || `Virtual try-on failed (${response.status}).`);
      modelBlob = dataUrlToBlob(result.image);
      if (Number.isInteger(result.creditsUsed)) creditsUsed += result.creditsUsed;
      else actualCreditsKnown = false;
      completedItems += 1;
      if (currentPhotoUrl === startingPhotoUrl) {
        showGeneratedTryOn(modelBlob, outfit, completedItems, items.length);
      }
      if (requestId !== virtualTryOnRequestId) {
        setUploadStatus(`Try-on stopped after ${completedItems} of ${items.length} items. Any completed image remains in the preview.`, "warning");
        return;
      }
    }

    if (requestId !== virtualTryOnRequestId) return;
    setUploadStatus(
      actualCreditsKnown
        ? `AI try-on complete. FASHN reported ${creditsUsed} credits used.`
        : `AI try-on complete. Estimated ${estimatedCredits} credits; check your FASHN dashboard for the actual usage.`,
    );
  } catch (error) {
    console.error("Virtual try-on failed", error);
    setUploadStatus(
      completedItems > 0
        ? `Partial AI try-on (${completedItems}/${items.length} items). Next step failed: ${error.message}`
        : error.message || "Virtual try-on failed. Please try again.",
      "error",
    );
  } finally {
    if (requestId === virtualTryOnRequestId) {
      virtualTryOnRunning = false;
      setVirtualTryOnControlsDisabled(false);
    }
  }
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", () => reject(new Error("Could not read an image for virtual try-on.")));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl) {
  if (typeof dataUrl !== "string") throw new Error("FASHN did not return an image.");
  const separator = dataUrl.indexOf(",");
  const mime = dataUrl.slice(0, separator).match(/^data:(image\/(?:jpeg|png));base64$/)?.[1];
  if (separator < 0 || !mime) throw new Error("FASHN returned an unsupported image format.");
  const binary = atob(dataUrl.slice(separator + 1));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: mime });
}

function showGeneratedTryOn(modelBlob, outfit, completedItems, totalItems) {
  resetVirtualTryOnPreview();
  generatedTryOnUrl = URL.createObjectURL(modelBlob);
  elements.photoCanvas.classList.add("ai-generated");
  elements.personImage.src = generatedTryOnUrl;
  for (const overlay of Object.values(fitOverlays)) {
    overlay.classList.remove("visible");
    overlay.removeAttribute("src");
  }
  document.querySelector("#previewLabel").textContent = "AI VIRTUAL TRY-ON";
  document.querySelector("#selectedLookName").textContent =
    `${outfitName(outfit)} · AI try-on (${completedItems}/${totalItems})`;
}

function clearOutfitPreview() {
  resetVirtualTryOnPreview();
  for (const overlay of Object.values(fitOverlays)) {
    overlay.classList.remove("visible");
    overlay.removeAttribute("src");
  }
  document.querySelector("#selectedLookName").textContent = "Select an outfit";
}

function openWardrobeDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("closet-wardrobe", 3);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains("items")) database.createObjectStore("items", { keyPath: "id" });
      if (!database.objectStoreNames.contains("profile")) database.createObjectStore("profile", { keyPath: "id" });
      if (!database.objectStoreNames.contains("favorites")) database.createObjectStore("favorites", { keyPath: "id" });
      if (!database.objectStoreNames.contains("calendar")) database.createObjectStore("calendar", { keyPath: "date" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const databaseReady = openWardrobeDatabase();

async function putRecord(storeName, record) {
  const database = await databaseReady;
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).put(record);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function deleteRecord(storeName, id) {
  const database = await databaseReady;
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).delete(id);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function getAllRecords(storeName) {
  const database = await databaseReady;
  return new Promise((resolve, reject) => {
    const request = database.transaction(storeName, "readonly").objectStore(storeName).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getRecord(storeName, id) {
  const database = await databaseReady;
  return new Promise((resolve, reject) => {
    const request = database.transaction(storeName, "readonly").objectStore(storeName).get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function restoreSavedWardrobe() {
  try {
    const [savedItems, savedProfile, savedDetails, savedAvatar, savedFavorites, savedSchedules] = await Promise.all([
      getAllRecords("items"),
      getRecord("profile", "person"),
      getRecord("profile", "details"),
      getRecord("profile", "avatar"),
      getAllRecords("favorites"),
      getAllRecords("calendar"),
    ]);
    if (savedAvatar?.blob) profilePhotoUrl = URL.createObjectURL(savedAvatar.blob);
    if (savedDetails) {
      userProfile.name = typeof savedDetails.name === "string" && savedDetails.name.trim()
        ? savedDetails.name.trim()
        : userProfile.name;
      userProfile.preferredOccasion = styleLabels[savedDetails.preferredOccasion]
        ? savedDetails.preferredOccasion
        : userProfile.preferredOccasion;
    }
    renderProfile();
    for (const record of savedItems) {
      if (!wardrobe[record.category] || !record.assetBlob) continue;
      let restoredRecord = record;
      if (record.colorVersion !== COLOR_DETECTION_VERSION) {
        restoredRecord = {
          ...record,
          color: await detectDominantColor(record.assetBlob),
          colorSource: "auto",
          colorVersion: COLOR_DETECTION_VERSION,
        };
        await putRecord("items", restoredRecord);
      }
      wardrobe[record.category].push({ ...restoredRecord, src: URL.createObjectURL(restoredRecord.assetBlob) });
    }
    const restoredItemIds = new Set(Object.values(wardrobe).flat().map((item) => item.id));
    for (const favorite of savedFavorites) {
      if (favorite.itemIds?.length && favorite.itemIds.every((id) => restoredItemIds.has(id))) {
        favoriteOutfits.set(favorite.id, favorite);
      }
    }
    for (const schedule of savedSchedules) {
      if (schedule.itemIds?.length && schedule.itemIds.every((id) => restoredItemIds.has(id))) {
        scheduledOutfits.set(schedule.date, schedule);
      }
    }
    if (savedProfile?.blob) {
      savedPersonPhotoReady = true;
      currentPhotoUrl = URL.createObjectURL(savedProfile.blob);
      if (savedProfile.cutoutBlob) {
        URL.revokeObjectURL(currentPhotoUrl);
        currentPhotoUrl = URL.createObjectURL(savedProfile.cutoutBlob);
      }
      elements.personImage.src = currentPhotoUrl;
      elements.personImage.style.opacity = "1";
      elements.previewEmpty.classList.remove("show");
    }
  } catch (error) {
    console.error("Saved wardrobe could not be restored", error);
    setUploadStatus("Could not restore saved photos.", "error", true);
  }
  renderWardrobe();
  renderOutfits();
  renderFavoriteOutfits();
  updateVirtualTryOnButton();
}

void restoreSavedWardrobe();