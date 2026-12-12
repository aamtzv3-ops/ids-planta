const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  listIds: () => ipcRenderer.invoke('ids:list'),
  listCodigo: (id) => ipcRenderer.invoke('codigo:list', id),
  listTrabajos: (id) => ipcRenderer.invoke('trabajos:list', id),
  crearTrabajo: (data) => ipcRenderer.invoke('trabajos:crear', data),
  crearId: (d) => ipcRenderer.invoke('ids:crear', d),
  crearCodigo: (d) => ipcRenderer.invoke('codigo:crear', d),
  agregarHerramientas: (d) => ipcRenderer.invoke('trabajos:agregarHerramientas', d),
  listMaquinas: () => ipcRenderer.invoke('maquinas:list'),
  buscarHerramientas: (t) => ipcRenderer.invoke('herramientas:buscar', t),
});