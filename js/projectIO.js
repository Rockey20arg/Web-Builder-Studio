export const EDITOR_GENERATOR = 'WebBuilder-Studio/1.0';
export const EDITOR_SIGNATURE = 'WBSTUDIO-V1-PROJECT';
const LOCAL_STORAGE_KEY = 'wbstudio_autosave_v1';

export function serializeProject(state) {
  return {
    signature: EDITOR_SIGNATURE,
    generator: EDITOR_GENERATOR,
    version: 1,
    savedAt: new Date().toISOString(),
    project: {
      siteTitle: state.siteTitle,
      pages: state.pages,
      activePageId: state.activePageId,
      navbar: state.navbar,
      banner: state.banner,
      globalAudio: state.globalAudio,
      scrollConfig: state.scrollConfig,
    },
  };
}

export function validateProjectPayload(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('El archivo no contiene datos válidos.');
  }
  if (data.signature !== EDITOR_SIGNATURE) {
    throw new Error(
      'Archivo rechazado: no pertenece a WebBuilder Studio (identificador del editor ausente o inválido).'
    );
  }
  const proj = data.project;
  if (!proj || !Array.isArray(proj.pages) || proj.pages.length === 0 || !proj.navbar || !proj.banner) {
    throw new Error('La estructura interna del proyecto está dañada o incompleta.');
  }
  return proj;
}

export function parseImportedContent(filename, text) {
  const lower = (filename || '').toLowerCase();

  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, 'text/html');

    const sigMeta = doc.querySelector(`meta[name="webbuilder-signature"][content="${EDITOR_SIGNATURE}"]`);
    const genMeta = doc.querySelector(`meta[name="generator"][content="${EDITOR_GENERATOR}"]`);
    const dataScript = doc.querySelector(`script#wb-studio-project-data[data-wb-signature="${EDITOR_SIGNATURE}"]`);

    if (!sigMeta || !genMeta || !dataScript) {
      throw new Error(
        'Este HTML no fue creado con WebBuilder Studio (falta el identificador oficial del editor). No se puede importar código de otros editores.'
      );
    }

    let parsed;
    try {
      parsed = JSON.parse(dataScript.textContent.trim());
    } catch {
      throw new Error('Los datos incrustados en el HTML de WebBuilder Studio están corruptos.');
    }
    return validateProjectPayload(parsed);
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON ni un HTML válido de WebBuilder Studio.');
  }
  return validateProjectPayload(parsed);
}

export function saveToLocalStorage(state) {
  try {
    const payload = serializeProject(state);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignorar errores de cuota de almacenamiento
  }
}

export function loadFromLocalStorage() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return validateProjectPayload(parsed);
  } catch {
    return null;
  }
}
