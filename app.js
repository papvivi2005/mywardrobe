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
const styleLabels = { casual: "Casual", work: "Work", evening: "Evening", sport: "Sport" };
const occasionColors = {
  casual: ["blue", "green", "white", "gray", "beige", "pink", "yellow"],
  work: ["black", "gray", "navy", "blue", "brown", "beige", "cream", "white"],
  evening: ["black", "burgundy", "red", "purple", "magenta", "navy"],
  sport: ["blue", "cyan", "turquoise", "green", "red", "orange", "yellow", "white"],
};
const wardrobe = { tops: [], bottoms: [], shoes: [] };
const userProfile = { name: "My profile", preferredOccasion: "casual" };
let currentPhotoUrl = null;
let selectedOutfitId = null;
let activeFitTarget = "tops";
let uploadStatusTimer = null;
let outfitsStarted = false;
let profilePhotoUrl = null;
const fitSettings = {
  tops: { x: 0, y: 0, scale: 1 },
  bottoms: { x: 0, y: 0, scale: 1 },
  shoes: { x: 0, y: 0, scale: 1 },
};

const elements = {
  personUpload: document.querySelector("#personUpload"),
  personImage: document.querySelector("#personImage"),
  photoCanvas: document.querySelector("#photoCanvas"),
  clearPhoto: document.querySelector("#clearPhoto"),
  previewEmpty: document.querySelector("#previewEmpty"),
  topOverlay: document.querySelector("#topOverlay"),
  bottomOverlay: document.querySelector("#bottomOverlay"),
  shoesOverlay: document.querySelector("#shoesOverlay"),
  fitScale: document.querySelector("#fitScale"),
  fitScaleValue: document.querySelector("#fitScaleValue"),
  occasionSelect: document.querySelector("#occasionSelect"),
  outfitList: document.querySelector("#outfitList"),
};

const uploadInputs = {
  tops: document.querySelector("#topsUpload"),
  bottoms: document.querySelector("#bottomsUpload"),
  shoes: document.querySelector("#shoesUpload"),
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
  if (!file) return;
  if (currentPhotoUrl) URL.revokeObjectURL(currentPhotoUrl);
  currentPhotoUrl = URL.createObjectURL(file);
  elements.personImage.src = currentPhotoUrl;
  elements.personImage.style.opacity = "1";
  elements.previewEmpty.classList.remove("show");
  elements.personUpload.value = "";
  void putRecord("profile", { id: "person", blob: file }).then(() => {
    setUploadStatus("Your photo was saved on this device.");
  }).catch(() => {
    setUploadStatus("Your photo is visible, but could not be saved permanently.", "error");
  });
  updateGettingStarted();
});

elements.personImage.addEventListener("error", () => {
  if (!currentPhotoUrl) elements.previewEmpty.classList.add("show");
});
elements.personImage.addEventListener("load", updatePhotoAspect);
if (elements.personImage.complete && elements.personImage.naturalWidth) updatePhotoAspect();

elements.clearPhoto.addEventListener("click", () => {
  if (currentPhotoUrl) URL.revokeObjectURL(currentPhotoUrl);
  currentPhotoUrl = null;
  elements.personImage.removeAttribute("src");
  elements.personImage.style.opacity = "0";
  elements.photoCanvas.style.removeProperty("--photo-ratio");
  elements.previewEmpty.classList.add("show");
  void deleteRecord("profile", "person").catch(() => setUploadStatus("Could not delete the saved photo.", "error"));
  updateGettingStarted();
});

elements.occasionSelect.addEventListener("change", renderOutfits);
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
  if (!wardrobe.tops.length || !wardrobe.bottoms.length) {
    setUploadStatus("Add at least one top and one pair of trousers before starting.", "error");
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

function switchAppView(view) {
  const views = { home: "homeView", wardrobe: "wardrobeView", outfits: "outfitsView" };
  for (const [name, panelId] of Object.entries(views)) {
    const active = name === view;
    document.getElementById(panelId).hidden = !active;
    const tab = document.querySelector(`[data-app-view="${name}"]`);
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  }
  document.querySelector("#breadcrumbView").textContent = { home: "HOME", wardrobe: "WARDROBE", outfits: "OUTFIT IDEAS" }[view];
  window.scrollTo({ top: 0, behavior: "smooth" });
}

const fitOverlays = { tops: elements.topOverlay, bottoms: elements.bottomOverlay, shoes: elements.shoesOverlay };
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
  if (imageFiles.length) outfitsStarted = false;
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
      style: elements.occasionSelect.value,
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
    if (!scanContext) throw new Error("Could not inspect the garment cutout.");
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
    if (maxX < minX || maxY < minY) return blob;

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
    if (!croppedContext) throw new Error("Could not crop the garment cutout.");
    croppedContext.imageSmoothingEnabled = true;
    croppedContext.imageSmoothingQuality = "high";
    croppedContext.drawImage(bitmap, left, top, width, height, 0, 0, width, height);
    return await new Promise((resolve, reject) => {
      croppedCanvas.toBlob((croppedBlob) => {
        if (croppedBlob) resolve(croppedBlob);
        else reject(new Error("Could not encode the cropped garment cutout."));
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
  status.hidden = false;
  if (!persistent) uploadStatusTimer = window.setTimeout(() => { status.hidden = true; }, 5000);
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
  return { tops: "Top", bottoms: "Trousers", shoes: "Shoes" }[category];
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
  ];
  for (const [category, listId, groupCountId, statCountId] of categoryConfig) {
    const list = document.getElementById(listId);
    list.replaceChildren();
    const items = wardrobe[category];
    document.getElementById(statCountId).textContent = items.length;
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
  const styleSelect = makeSelect(styleLabels, item.style, (value) => { item.style = value; renderOutfits(); }, `Style: ${item.name}`);
  meta.append(dot, colorName, styleSelect);
  details.append(name, meta);
  const remove = document.createElement("button");
  remove.className = "remove-item";
  remove.type = "button";
  remove.textContent = "×";
  remove.setAttribute("aria-label", `Remove: ${item.name}`);
  remove.addEventListener("click", () => {
    if (item.src.startsWith("blob:")) URL.revokeObjectURL(item.src);
    wardrobe[category] = wardrobe[category].filter((entry) => entry.id !== item.id);
    outfitsStarted = false;
    selectedOutfitId = null;
    void deleteRecord("items", item.id).catch(() => setUploadStatus("Item removed, but could not be deleted from saved storage.", "error"));
    renderWardrobe();
    renderOutfits();
  });
  row.append(image, details, remove);
  return row;
}

function getWardrobeStatus() {
  const tops = wardrobe.tops.length;
  const bottoms = wardrobe.bottoms.length;
  const shoes = wardrobe.shoes.length;
  if (!tops && !bottoms && !shoes) return "Add as many tops, trousers, and shoes as you like. Press Start when you're ready; at least one top and one pair of trousers are needed.";
  if (!tops || !bottoms) return `Add at least one ${!tops ? "top" : "pair of trousers"} to create outfits. You can add any number of each item; shoes are optional.`;
  const shoeCount = shoes ? `, and ${shoes} ${shoes === 1 ? "pair" : "pairs"} of shoes` : "";
  if (outfitsStarted) return `Outfits generated from ${tops} tops and ${bottoms} pairs of trousers${shoeCount}. Add more items and press Start again to refresh.`;
  return `You have ${tops} tops and ${bottoms} pairs of trousers${shoeCount}. Add any more items you like, then press Start.`;
}

function scoreOutfit(top, bottom, shoes, occasion) {
  const items = [top, bottom, shoes].filter(Boolean);
  let score = 50;
  for (const item of items) {
    score += item.style === occasion ? 20 : -8;
    if (occasionColors[occasion].includes(item.color)) score += 6;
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
  if (!outfitsStarted || !wardrobe.tops.length || !wardrobe.bottoms.length) return [];
  const occasion = elements.occasionSelect.value;
  const outfits = [];
  const shoesOptions = wardrobe.shoes.length ? wardrobe.shoes : [null];
  for (const top of wardrobe.tops) {
    for (const bottom of wardrobe.bottoms) {
      for (const shoes of shoesOptions) {
        outfits.push({
          id: `${top.id}|${bottom.id}|${shoes?.id ?? "no-shoes"}`,
          top, bottom, shoes,
          score: scoreOutfit(top, bottom, shoes, occasion),
        });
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
  document.querySelector(".recommendation-intro").textContent =
    `Outfits ranked for ${occasionLabel.toLowerCase()}, using your item styles and colors.`;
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
      : "Add any number of tops, trousers, and shoes, then press Start to create your outfits.";
    empty.append(symbol, title, message);
    elements.outfitList.append(empty);
    selectedOutfitId = null;
    clearOutfitPreview();
    return;
  }
  if (!outfits.some((outfit) => outfit.id === selectedOutfitId)) selectedOutfitId = outfits[0].id;
  for (const outfit of outfits) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `outfit-card${outfit.id === selectedOutfitId ? " selected" : ""}`;
    button.setAttribute("aria-label", `Select ${outfitName(outfit)}`);
    button.addEventListener("click", () => selectOutfit(outfit));
    const thumbs = document.createElement("span");
    thumbs.className = "outfit-thumbs";
    for (const item of [outfit.top, outfit.bottom, outfit.shoes].filter(Boolean)) {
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
    details.append(title);
    button.append(thumbs, details);
    elements.outfitList.append(button);
  }
  const selected = outfits.find((outfit) => outfit.id === selectedOutfitId);
  if (selected) updateOutfitPreview(selected);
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
  selectedOutfitId = outfit.id;
  renderOutfits();
}

function updateOutfitPreview(outfit) {
  elements.topOverlay.src = outfit.top.src;
  elements.bottomOverlay.src = outfit.bottom.src;
  elements.topOverlay.classList.add("visible");
  elements.bottomOverlay.classList.add("visible");
  if (outfit.shoes) {
    elements.shoesOverlay.src = outfit.shoes.src;
    elements.shoesOverlay.classList.add("visible");
  } else {
    elements.shoesOverlay.classList.remove("visible");
    elements.shoesOverlay.removeAttribute("src");
  }
  document.querySelector("#selectedLookName").textContent = outfitName(outfit);
  document.querySelector("#previewLabel").textContent = "OUTFIT PREVIEW";
}

function clearOutfitPreview() {
  for (const overlay of [elements.topOverlay, elements.bottomOverlay, elements.shoesOverlay]) {
    overlay.classList.remove("visible");
    overlay.removeAttribute("src");
  }
  document.querySelector("#selectedLookName").textContent = "Select an outfit";
}

function openWardrobeDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("closet-wardrobe", 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains("items")) database.createObjectStore("items", { keyPath: "id" });
      if (!database.objectStoreNames.contains("profile")) database.createObjectStore("profile", { keyPath: "id" });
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
    const [savedItems, savedProfile, savedDetails, savedAvatar] = await Promise.all([
      getAllRecords("items"),
      getRecord("profile", "person"),
      getRecord("profile", "details"),
      getRecord("profile", "avatar"),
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
    if (savedProfile?.blob) {
      currentPhotoUrl = URL.createObjectURL(savedProfile.blob);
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
}

void restoreSavedWardrobe();