// trabajos:list devuelve una fila por herramienta; aquí se agrupan por trabajo
export function agruparTrabajos(filas) {
  const mapa = new Map();
  for (const f of filas) {
    if (!mapa.has(f.id)) {
      const { th_id, herramienta_codigo, herramienta_nombre, rol, ...t } = f;
      mapa.set(f.id, { ...t, herramientas: [] });
    }
    if (f.herramienta_codigo) {
      mapa.get(f.id).herramientas.push({
        thId: f.th_id, codigo: f.herramienta_codigo, nombre: f.herramienta_nombre, rol: f.rol,
      });
    }
  }
  return [...mapa.values()];
}

export const CATEGORIAS = ['DESBASTE', 'ACABADO', 'RANURADO', 'ROSCADO', 'BARRENADO', 'MACHUELEADO', 'CHAFLAN', 'CAREADO'];
export const MAX_NOMBRE_TRABAJO = 25;
export const METALES = ['BRONCE', 'ALUMINIO', 'HIERRO'];
export const OPERACIONES = [305, 310, 320, 330, 340, 350, 360];
export const ROLES = ['CONO', 'BARRA', 'INSERTO', 'HERRAMIENTA', 'ENDMILL', 'BROCA', 'MACHUELO', 'ESPECIAL', 'BORING', 'TORNILLO', 'ASIENTO', 'THREADMILL'];

// Quita el prefijo "Error invoking remote method…" que agrega Electron a los errores
export const mensajeError = (e) =>
  String(e?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
