const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  listIds: () => ipcRenderer.invoke('ids:list'),
  listCodigo: (id) => ipcRenderer.invoke('codigo:list', id),
  listTrabajos: (id, programaId) => ipcRenderer.invoke('trabajos:list', id, programaId),
  crearTrabajo: (data) => ipcRenderer.invoke('trabajos:crear', data),
  crearId: (d) => ipcRenderer.invoke('ids:crear', d),
  crearCodigo: (d) => ipcRenderer.invoke('codigo:crear', d),
  agregarHerramientas: (d) => ipcRenderer.invoke('trabajos:agregarHerramientas', d),
  asignarCodigo: (d) => ipcRenderer.invoke('trabajos:asignarCodigo', d),
  eliminarTrabajo: (id) => ipcRenderer.invoke('trabajos:eliminar', id),
  quitarHerramienta: (thId) => ipcRenderer.invoke('trabajos:quitarHerramienta', thId),
  resumenCodigo: (id) => ipcRenderer.invoke('codigo:resumen', id),
  listMaquinas: () => ipcRenderer.invoke('maquinas:list'),
  buscarHerramientas: (t) => ipcRenderer.invoke('herramientas:buscar', t),
});