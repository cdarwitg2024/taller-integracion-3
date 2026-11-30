// guardarArchivo transmite el archivo desde el renderizador al canal guardar-archivo de ./main.js y
// devuelve el resultado del diálogo.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  guardarArchivo: (params) => ipcRenderer.invoke('guardar-archivo', params),
});