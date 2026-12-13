import { slugify } from './schema.js';
import { parseImportedContent, saveToLocalStorage, serializeProject } from './projectIO.js';

/**
 * Gestor inteligente de archivos de proyecto con soporte File System Access API:
 * - Abrir (.wbstudio.json / .html) conservando referencia al archivo real en disco
 * - Guardar sobrescribiendo directamente (con aviso y opción de Backup o archivo separado)
 * - Crear archivo nuevo solo si es proyecto nuevo, cambió el nombre o el archivo original fue eliminado
 */

let currentFileHandle = null;
let currentFileName = null;
let savedTitleSlug = null;

export function clearFileAssociation() {
  currentFileHandle = null;
  currentFileName = null;
  savedTitleSlug = null;
}

export function getActiveFileName() {
  return currentFileName;
}

function downloadFallback(filename, content, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

async function checkFileStillExists(handle) {
  if (!handle) return null;
  try {
    const file = await handle.getFile();
    return file;
  } catch {
    return null;
  }
}

async function writeToHandle(handle, jsonStr) {
  const writable = await handle.createWritable();
  await writable.write(jsonStr);
  await writable.close();
}

async function promptSaveNewFile(state, jsonStr, suggestedName) {
  if (typeof window.showSaveFilePicker === 'function') {
    const handle = await window.showSaveFilePicker({
      suggestedName,
      types: [
        {
          description: 'Proyecto WebBuilder Studio',
          accept: { 'application/json': ['.wbstudio.json', '.json'] },
        },
      ],
    });
    await writeToHandle(handle, jsonStr);
    currentFileHandle = handle;
    currentFileName = handle.name;
    savedTitleSlug = slugify(state.siteTitle || 'mi-sitio');
    return handle.name;
  }
  downloadFallback(suggestedName, jsonStr);
  currentFileName = suggestedName;
  savedTitleSlug = slugify(state.siteTitle || 'mi-sitio');
  return suggestedName;
}

export async function openExistingProject(onLoaded, onError, fallbackInputEl) {
  if (typeof window.showOpenFilePicker === 'function') {
    try {
      const [handle] = await window.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'Proyectos y Sitios WebBuilder Studio',
            accept: {
              'application/json': ['.wbstudio.json', '.json'],
              'text/html': ['.html', '.htm'],
            },
          },
        ],
      });
      const file = await handle.getFile();
      const text = await file.text();
      const project = parseImportedContent(file.name, text);
      // Si es archivo .json del proyecto, conservamos el handle para sobrescritura directa
      if (file.name.toLowerCase().endsWith('.json')) {
        currentFileHandle = handle;
        currentFileName = file.name;
        savedTitleSlug = slugify(project.siteTitle || 'mi-sitio');
      } else {
        clearFileAssociation();
      }
      onLoaded(project, file.name);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      onError(err);
    }
    return;
  }

  if (fallbackInputEl) {
    fallbackInputEl.value = '';
    fallbackInputEl.click();
  }
}

export async function triggerSmartSave(state, onSaved, onToast) {
  saveToLocalStorage(state);
  const currentSlug = slugify(state.siteTitle || 'mi-sitio');
  const jsonStr = JSON.stringify(serializeProject(state), null, 2);
  const defaultFileName = `${currentSlug}.wbstudio.json`;

  // Verificar si existe archivo asociado, si sigue existiendo en disco y si no cambió el nombre
  const existingFile = await checkFileStillExists(currentFileHandle);
  const titleChanged = savedTitleSlug && currentSlug !== savedTitleSlug;

  if (!currentFileHandle || !existingFile || titleChanged) {
    try {
      const reasonMsg = !currentFileHandle
        ? 'Guardado como archivo nuevo.'
        : !existingFile
          ? 'El archivo original ya no existe; se creó un archivo nuevo.'
          : 'El nombre del proyecto cambió; se creó un archivo nuevo.';
      const savedName = await promptSaveNewFile(state, jsonStr, defaultFileName);
      onSaved(savedName);
      onToast(`${reasonMsg} (${savedName})`);
    } catch (err) {
      if (err?.name !== 'AbortError') onToast(err.message || 'No se pudo guardar el archivo.');
    }
    return;
  }

  // El archivo existe y mantiene su nombre: mostrar modal de confirmación de sobrescritura / backup
  const modal = document.getElementById('save-confirm-modal');
  const msgEl = document.getElementById('save-confirm-msg');
  const backupChk = document.getElementById('save-backup-chk');
  const btnOverwrite = document.getElementById('save-btn-overwrite');
  const btnSeparate = document.getElementById('save-btn-separate');
  const btnCancel = document.getElementById('save-btn-cancel');

  if (!modal) {
    await writeToHandle(currentFileHandle, jsonStr);
    onSaved(currentFileName);
    onToast(`Cambios sobrescritos en ${currentFileName}.`);
    return;
  }

  msgEl.innerHTML = `Estás editando <strong>${currentFileName}</strong>. Al guardar se sobrescribirán los cambios sobre este archivo.`;
  backupChk.checked = false;
  modal.classList.add('is-open');

  btnCancel.onclick = () => modal.classList.remove('is-open');

  btnOverwrite.onclick = async () => {
    modal.classList.remove('is-open');
    try {
      if (backupChk.checked) {
        const prevText = await existingFile.text();
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const backupName = currentFileName.replace(/(\.wbstudio)?\.json$/i, '') + `.backup-${stamp}.wbstudio.json`;
        downloadFallback(backupName, prevText);
      }
      await writeToHandle(currentFileHandle, jsonStr);
      onSaved(currentFileName);
      onToast(
        backupChk.checked
          ? `Archivo ${currentFileName} sobrescrito y copia Backup generada.`
          : `Cambios sobrescritos directamente en ${currentFileName}.`
      );
    } catch (err) {
      if (err?.name !== 'AbortError') onToast(err.message || 'Error al sobrescribir.');
    }
  };

  btnSeparate.onclick = async () => {
    modal.classList.remove('is-open');
    try {
      const copyName = `${currentSlug}-copia.wbstudio.json`;
      const savedName = await promptSaveNewFile(state, jsonStr, copyName);
      onSaved(savedName);
      onToast(`Cambios guardados en archivo separado: ${savedName}`);
    } catch (err) {
      if (err?.name !== 'AbortError') onToast(err.message || 'Cancelado.');
    }
  };
}
