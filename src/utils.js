// trabajos:list devuelve una fila por herramienta; aquí se agrupan por trabajo
export function agruparTrabajos(filas) {
  const mapa = new Map();
  for (const f of filas) {
    if (!mapa.has(f.id)) {
      const { herramienta_codigo, herramienta_nombre, rol, ...t } = f;
      mapa.set(f.id, { ...t, herramientas: [] });
    }
    if (f.herramienta_codigo) {
      mapa.get(f.id).herramientas.push({
        codigo: f.herramienta_codigo, nombre: f.herramienta_nombre, rol: f.rol,
      });
    }
  }
  return [...mapa.values()];
}

export const CATEGORIAS = ['DESBASTE', 'ACABADO', 'RANURADO', 'ROSCADO', 'BARRENADO', 'MACHUELEADO', 'CHAFLAN'];
export const ROLES = ['CONO', 'BARRA', 'INSERTO', 'HERRAMIENTA', 'ENDMILL', 'BROCA', 'MACHUELO', 'ESPECIAL'];
