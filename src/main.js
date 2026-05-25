const STORAGE_KEY = 'album-sobres-diarios-v1';
const STARTER_STATE = {
  stickers: [],
  collection: {},
  lastPackDate: '',
  pendingPack: [],
};

const state = loadState();
let activeTab = 'album';
let currentStream = null;
let capturedPhoto = '';

const elements = {
  albumTab: document.querySelector('#albumTab'),
  packsTab: document.querySelector('#packsTab'),
  albumView: document.querySelector('#albumView'),
  packsView: document.querySelector('#packsView'),
  completedStat: document.querySelector('#completedStat'),
  totalStat: document.querySelector('#totalStat'),
  packStat: document.querySelector('#packStat'),
  resetButton: document.querySelector('#resetButton'),
  newStickerButton: document.querySelector('#newStickerButton'),
  creatorModal: document.querySelector('#creatorModal'),
  creatorForm: document.querySelector('#creatorForm'),
  closeCreatorButton: document.querySelector('#closeCreatorButton'),
  cameraVideo: document.querySelector('#cameraVideo'),
  photoPreview: document.querySelector('#photoPreview'),
  photoCanvas: document.querySelector('#photoCanvas'),
  cameraError: document.querySelector('#cameraError'),
  captureButton: document.querySelector('#captureButton'),
  uploadButton: document.querySelector('#uploadButton'),
  fileInput: document.querySelector('#fileInput'),
  nameInput: document.querySelector('#nameInput'),
  saveButton: document.querySelector('#saveButton'),
};

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function loadState() {
  try {
    return { ...STARTER_STATE, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return { ...STARTER_STATE };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function pickPack(stickers, size = 5) {
  if (!stickers.length) return [];
  return Array.from({ length: Math.min(size, Math.max(1, stickers.length)) }, () => {
    const sticker = stickers[Math.floor(Math.random() * stickers.length)];
    return sticker.id;
  });
}

function setActiveTab(tab) {
  activeTab = tab;
  elements.albumTab.classList.toggle('active', tab === 'album');
  elements.packsTab.classList.toggle('active', tab === 'sobres');
  elements.albumView.classList.toggle('hidden', tab !== 'album');
  elements.packsView.classList.toggle('hidden', tab !== 'sobres');
  render();
}

function render() {
  const today = todayKey();
  const collectedTotal = Object.values(state.collection).reduce((sum, count) => sum + count, 0);
  const completed = state.stickers.filter((sticker) => state.collection[sticker.id] > 0).length;

  elements.completedStat.textContent = `${completed}/${state.stickers.length}`;
  elements.totalStat.textContent = String(collectedTotal);
  elements.packStat.textContent = state.lastPackDate === today ? 'Hoy listo' : 'Disponible';

  if (activeTab === 'album') renderAlbum();
  if (activeTab === 'sobres') renderPacks();
}

function renderAlbum() {
  if (!state.stickers.length) {
    elements.albumView.innerHTML = `
      <section class="empty-state">
        <span class="big-icon">🖼️</span>
        <h2>Tu álbum está vacío</h2>
        <p>No existe ninguna estampa todavía. Presiona el +, tómate una foto, pon un nombre y esa estampa empezará a aparecer en los sobres.</p>
        <button id="createFirstButton" type="button">Crear primera estampa</button>
      </section>
    `;
    document.querySelector('#createFirstButton').addEventListener('click', openCreator);
    return;
  }

  elements.albumView.innerHTML = `
    <section class="album-grid" aria-label="Páginas del álbum">
      ${state.stickers.map((sticker, index) => {
        const copies = state.collection[sticker.id] || 0;
        const owned = copies > 0;
        return `
          <article class="slot ${owned ? 'owned' : ''}">
            <span class="slot-number">#${String(index + 1).padStart(3, '0')}</span>
            ${owned ? `<img src="${sticker.photo}" alt="Estampa de ${escapeHtml(sticker.name)}" />` : '<div class="placeholder">?</div>'}
            <h3>${escapeHtml(sticker.name)}</h3>
            <p>${owned ? `${copies} copia${copies === 1 ? '' : 's'}` : 'Aún no conseguida'}</p>
          </article>
        `;
      }).join('')}
    </section>
  `;
}

function renderPacks() {
  const today = todayKey();
  const hasStickers = state.stickers.length > 0;
  const canOpenPack = state.lastPackDate !== today && hasStickers;
  const packStickers = state.pendingPack.map((id) => state.stickers.find((sticker) => sticker.id === id)).filter(Boolean);

  elements.packsView.innerHTML = `
    <section class="packs-panel">
      <div class="pack-card">
        <div class="pack-art">🎁</div>
        <div>
          <p class="eyebrow">Sobre del día</p>
          <h2>${hasStickers ? 'Abre tu sobre diario' : 'Crea estampas para activar sobres'}</h2>
          <p>${hasStickers ? 'Cada día puedes abrir un sobre con estampas aleatorias de las que tú hayas creado.' : 'Los sobres salen vacíos hasta que agregues una estampa desde el botón +.'}</p>
          <button ${canOpenPack ? '' : 'disabled'} id="openPackButton" type="button">${canOpenPack ? 'Abrir sobre gratis' : state.lastPackDate === today ? 'Vuelve mañana' : 'Crear una estampa primero'}</button>
          ${hasStickers ? '' : '<button class="secondary" id="createStickerFromPack" type="button">Crear estampa</button>'}
        </div>
      </div>
      <div class="pack-results">
        <h3>Último sobre</h3>
        ${packStickers.length ? `
          <div class="mini-grid">
            ${packStickers.map((sticker) => `
              <article class="mini-sticker">
                <img src="${sticker.photo}" alt="" />
                <span>${escapeHtml(sticker.name)}</span>
              </article>
            `).join('')}
          </div>
        ` : '<p class="muted">Aquí aparecerán las estampas que te salgan en el sobre.</p>'}
      </div>
    </section>
  `;

  document.querySelector('#openPackButton')?.addEventListener('click', openDailyPack);
  document.querySelector('#createStickerFromPack')?.addEventListener('click', openCreator);
}

function openDailyPack() {
  const today = todayKey();
  if (state.lastPackDate === today || !state.stickers.length) return;
  const pack = pickPack(state.stickers);
  pack.forEach((id) => {
    state.collection[id] = (state.collection[id] || 0) + 1;
  });
  state.lastPackDate = today;
  state.pendingPack = pack;
  saveState();
  setActiveTab('sobres');
}

async function openCreator() {
  capturedPhoto = '';
  elements.nameInput.value = '';
  elements.saveButton.disabled = true;
  elements.photoPreview.classList.add('hidden');
  elements.cameraVideo.classList.remove('hidden');
  elements.cameraError.classList.add('hidden');
  elements.creatorModal.classList.remove('hidden');

  try {
    currentStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    elements.cameraVideo.srcObject = currentStream;
  } catch {
    elements.cameraError.classList.remove('hidden');
  }
}

function closeCreator() {
  elements.creatorModal.classList.add('hidden');
  if (currentStream) currentStream.getTracks().forEach((track) => track.stop());
  currentStream = null;
}

function capturePhoto() {
  const video = elements.cameraVideo;
  const canvas = elements.photoCanvas;
  const size = 720;
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const sourceSize = Math.min(video.videoWidth || size, video.videoHeight || size);
  const sx = ((video.videoWidth || size) - sourceSize) / 2;
  const sy = ((video.videoHeight || size) - sourceSize) / 2;
  context.drawImage(video, sx, sy, sourceSize, sourceSize, 0, 0, size, size);
  setCapturedPhoto(canvas.toDataURL('image/jpeg', 0.86));
}

function uploadPhoto(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => setCapturedPhoto(reader.result);
  reader.readAsDataURL(file);
}

function setCapturedPhoto(photo) {
  capturedPhoto = photo;
  elements.photoPreview.src = photo;
  elements.photoPreview.classList.remove('hidden');
  elements.cameraVideo.classList.add('hidden');
  updateSaveButton();
}

function updateSaveButton() {
  elements.saveButton.disabled = !capturedPhoto || !elements.nameInput.value.trim();
}

function createSticker(event) {
  event.preventDefault();
  const name = elements.nameInput.value.trim();
  if (!name || !capturedPhoto) return;
  const sticker = {
    id: crypto.randomUUID(),
    name,
    photo: capturedPhoto,
    createdAt: new Date().toISOString(),
  };
  state.stickers.push(sticker);
  state.collection[sticker.id] = state.collection[sticker.id] || 0;
  saveState();
  closeCreator();
  setActiveTab('album');
}

function resetAlbum() {
  if (!confirm('¿Seguro que quieres borrar tu álbum, colección y sobres?')) return;
  state.stickers = [];
  state.collection = {};
  state.lastPackDate = '';
  state.pendingPack = [];
  saveState();
  render();
}

function escapeHtml(value) {
  return value.replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  }[character]));
}

elements.albumTab.addEventListener('click', () => setActiveTab('album'));
elements.packsTab.addEventListener('click', () => setActiveTab('sobres'));
elements.newStickerButton.addEventListener('click', openCreator);
elements.resetButton.addEventListener('click', resetAlbum);
elements.closeCreatorButton.addEventListener('click', closeCreator);
elements.captureButton.addEventListener('click', capturePhoto);
elements.uploadButton.addEventListener('click', () => elements.fileInput.click());
elements.fileInput.addEventListener('change', uploadPhoto);
elements.nameInput.addEventListener('input', updateSaveButton);
elements.creatorForm.addEventListener('submit', createSticker);

render();
