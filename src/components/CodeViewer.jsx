import { useEffect, useRef, useState } from 'react';
import { CATEGORIAS, MAX_NOMBRE_TRABAJO, mensajeError } from '../utils';

export default function CodeViewer({ programa, trabajos, idNumero, trabajoActivoId, irA, onActivar, onSaved }) {
  const lineas = programa.contenido.split('\n');
  const [sel, setSel] = useState(null); // {ini, fin} (índices desde 0)
  const [categoria, setCategoria] = useState('DESBASTE');
  const [nombre, setNombre] = useState('');
  const [elegido, setElegido] = useState(null); // { para: trabajoActivoId, valor }
  const [error, setError] = useState(null);
  const contRef = useRef(null);

  const trabajoDeLinea = (n) => trabajos.find(t => t.linea_inicio && n >= t.linea_inicio && n <= t.linea_fin);
  const activo = trabajos.find(t => t.id === trabajoActivoId);

  // Si el trabajo activo aún no tiene código, es el destino por defecto de la selección
  const destinoPorDefecto = activo && !activo.linea_inicio ? String(activo.id) : 'nuevo';
  const destino = elegido && elegido.para === trabajoActivoId ? elegido.valor : destinoPorDefecto;

  // Al activar un trabajo desde la columna izquierda, ir a donde empieza
  useEffect(() => {
    if (!irA) return;
    contRef.current?.querySelector(`[data-linea="${irA.linea}"]`)
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [irA]);

  const clickLinea = (i, e) => {
    const t = trabajoDeLinea(i + 1);
    if (t && !e.shiftKey) { setSel(null); onActivar(t.id); return; } // línea ya asignada: iluminar su trabajo
    if (activo?.linea_inicio) onActivar(null);
    setSel(prev => (e.shiftKey && prev)
      ? { ini: Math.min(prev.ini, i), fin: Math.max(prev.ini, i) }
      : { ini: i, fin: i });
  };

  const asignar = async () => {
    const lineaInicio = sel.ini + 1, lineaFin = sel.fin + 1;
    try {
      let trabajoId;
      if (destino === 'nuevo') {
        const r = await window.api.crearTrabajo({
          idNumero, programaId: programa.id, categoria, etiqueta: nombre, lineaInicio, lineaFin, herramientas: [],
        });
        trabajoId = r.id;
      } else {
        trabajoId = Number(destino);
        await window.api.asignarCodigo({ trabajoId, lineaInicio, lineaFin, etiqueta: nombre });
      }
      setSel(null); setElegido(null); setNombre(''); setError(null);
      onSaved(trabajoId);
    } catch (e) { setError(mensajeError(e)); }
  };

  return (
    <div>
      <pre className="code" ref={contRef}>
        {lineas.map((l, i) => {
          const n = i + 1;
          const t = trabajoDeLinea(n);
          const seleccionada = sel && i >= sel.ini && i <= sel.fin;
          const esActiva = t && t.id === trabajoActivoId;
          return (
            <div key={i} data-linea={n}
                 className={`line ${seleccionada ? 'sel' : ''} ${t ? 'asignada' : ''} ${esActiva ? 'activa' : ''}`}
                 onClick={(e) => clickLinea(i, e)}>
              <span className="num">{n}</span>
              <span>{l}</span>
              {t && n === t.linea_inicio && <em>{t.categoria} {t.orden}{t.etiqueta ? ` · ${t.etiqueta}` : ''}</em>}
            </div>
          );
        })}
      </pre>

      {sel && (
        <div className="assign-bar">
          <span>Líneas {sel.ini + 1}–{sel.fin + 1}</span>
          <select value={destino} onChange={e => setElegido({ para: trabajoActivoId, valor: e.target.value })}>
            <option value="nuevo">Trabajo nuevo</option>
            {trabajos.map(t => (
              <option key={t.id} value={t.id}>
                {t.categoria} {t.orden}{t.etiqueta ? ` – ${t.etiqueta}` : ''}{t.linea_inicio ? ` (mover desde ${t.linea_inicio}–${t.linea_fin})` : ' · sin código'}
              </option>
            ))}
          </select>
          {destino === 'nuevo' && (
            <select value={categoria} onChange={e => setCategoria(e.target.value)}>
              {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
            </select>
          )}
          <input className="nombre-trabajo" type="text" maxLength={MAX_NOMBRE_TRABAJO} value={nombre}
                 onChange={e => setNombre(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') asignar(); }}
                 placeholder="Nombre (opcional)" title={`Para diferenciar qué hace este código (máx. ${MAX_NOMBRE_TRABAJO} caracteres)`} />
          <button onClick={asignar}>Asignar trabajo</button>
          <button className="cancelar" onClick={() => setSel(null)}>Cancelar</button>
        </div>
      )}
      {error && <div className="alerta">{error}</div>}
    </div>
  );
}
