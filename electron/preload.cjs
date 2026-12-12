const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  listIds: () => ipcRenderer.invoke('ids:list'),
  listCodigo: (id) => ipcRenderer.invoke('codigo:list', id),
  listTrabajos: (id) => ipcRenderer.invoke('trabajos:list', id),
  crearTrabajo: (data) => ipcRenderer.invoke('trabajos:crear', data),
  buscarHerramientas: (t) => ipcRenderer.invoke('herramientas:buscar', t),
});