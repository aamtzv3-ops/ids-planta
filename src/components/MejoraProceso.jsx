import { useEffect, useRef, useState } from 'react';
import { agruparTrabajos, mensajeError, limpiarNumero } from '../utils';
import { calcularTabla, fmt, limpiarDecimales, rangoIpr, textoRango } from '../mejora';

const DIENTES = Array.from({ length: 12 }, (_, i) => i + 1);
const NOMBRES = { ACTUAL: 'Proceso actual', MEJORADA: 'Proceso mejorado' };
const VACIA = { filas: [], fin: '' };
const nuevoUid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Guarda una tabla 0.7 s después del último cambio
function useAutoguardado({ tabla, datos, sucio, programaId, onEstado }) {
  useEffect(() => {
    if (!sucio.current[tabla]) return;
    onEstado('pendiente');
    const t = setTimeout(async () => {
      try {
        await window.api.guardarMejora({ programaId, tabla, datos });
        sucio.current[tabla] = false;
        onEstado('guardado');
      } catch (e) { onEstado('error: ' + mensajeError(e)); }
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos]);
}

function Entrada({ valor, dec, ancho, invalido, onCambio, placeholder }) {
  return (
    <input className={`celda ${ancho ?? ''} ${invalido ? 'invalido' : ''}`} value={valor} placeholder={placeholder ?? ''}
           inputMode={dec === undefined ? 'text' : 'decimal'}
           onChange={e => onCambio(dec === undefined ? e.target.value : limpiarNumero(e.target.value, dec))} />
  );
}

function TablaMejora({ nombre, datos, seleccionada, onSeleccionar, onCampo, onMover, onQuitar, onFin }) {
  const { calculos, totales } = calcularTabla(datos.filas, datos.fin);

  return (
    <div className={`mtabla ${seleccionada ? 'sel' : ''}`} onClick={onSeleccionar}>
      <div className="mtabla-cab">
        <h3>{NOMBRES[nombre]}</h3>
        {seleccionada && <span className="chip">Seleccionada: aquí se agregan las herramientas</span>}
        <label className="fin" title="Minuto del video donde termina la última operación (para calcular su duración)">
          Fin del video (mm:ss)
          <input className="celda corta" value={datos.fin} placeholder="mm:ss" onChange={e => onFin(e.target.value)} />
        </label>
      </div>

      <div className="mtabla-scroll">
        <table>
          <thead>
            <tr>
              <th>Minuto en video<small>mm:ss</small></th>
              <th>Herramienta</th>
              <th>Trabajo</th>
              <th>Duración<small>s</small></th>
              <th>Cambio de herramienta<small>s</small></th>
              <th>Velocidad de corte SFM<small>mín - máx</small></th>
              <th>Velocidad de corte SFM actual</th>
              <th>Avance IPR<small>mín - máx</small><small>IPT × dientes (Z)</small></th>
              <th>Avance IPR actual</th>
              <th>Profundidad de corte AP<small>mín - máx</small></th>
              <th>Pasadas reales</th>
              <th>Diámetro<small>in</small></th>
              <th>RPM</th>
              <th>VF<small>in/min</small></th>
              <th>LC<small>in</small></th>
              <th>Tiempo de maquinado<small>s</small></th>
              <th />
            </tr>
          </thead>
          <tbody>
            {datos.filas.length === 0 && (
              <tr><td colSpan={17} className="vacio">Selecciona esta tabla y presiona ＋ en una herramienta de la izquierda.</td></tr>
            )}
            {datos.filas.map((f, i) => {
              const c = calculos[i];
              return (
                <tr key={f.uid}>
                  <td><Entrada ancho="corta" valor={f.minuto} placeholder="mm:ss" invalido={c.minutoInvalido} onCambio={v => onCampo(f.uid, 'minuto', v)} /></td>
                  <td className="txt" title={f.codigo}>{f.herramienta}<small>{f.codigo}</small></td>
                  <td className="txt">{f.trabajo}</td>
                  <td className={`calc ${c.duracion !== null && c.duracion < 0 ? 'negativa' : ''}`}>{fmt(c.duracion, 1)}</td>
                  <td><Entrada ancho="corta" dec={2} valor={f.cambio} onCambio={v => onCampo(f.uid, 'cambio', v)} /></td>
                  <td className="rango">{textoRango(f.rangos?.sfmMin, f.rangos?.sfmMax)}</td>
                  <td><Entrada ancho="media" dec={2} valor={f.sfmActual} onCambio={v => onCampo(f.uid, 'sfmActual', v)} /></td>
                  <td className="rango">
                    {(() => {
                      const r = rangoIpr(f.rangos, f.dientes);
                      return (
                        <>
                          <span className={r.desdeIpt ? 'desde-ipt' : ''}>{textoRango(r.min, r.max)}</span>
                          {r.tieneIpt && (
                            <>
                              <select className="dientes" title="Número de dientes de la herramienta (IPR = IPT × dientes)"
                                      value={f.dientes ?? ''} onClick={e => e.stopPropagation()}
                                      onChange={e => onCampo(f.uid, 'dientes', e.target.value)}>
                                <option value="">Z</option>
                                {DIENTES.map(n => <option key={n} value={n}>{n}</option>)}
                              </select>
                              <small className="ipt-origen">IPT {textoRango(f.rangos?.iptMin, f.rangos?.iptMax)}</small>
                            </>
                          )}
                        </>
                      );
                    })()}
                  </td>
                  <td><Entrada ancho="media" dec={5} valor={f.iprActual} onCambio={v => onCampo(f.uid, 'iprActual', v)} /></td>
                  <td className="rango">{textoRango(f.rangos?.apMin, f.rangos?.apMax)}</td>
                  <td><Entrada ancho="corta" dec={0} valor={f.pasadas} onCambio={v => onCampo(f.uid, 'pasadas', v)} /></td>
                  <td><Entrada ancho="media" dec={3} valor={f.diametro} onCambio={v => onCampo(f.uid, 'diametro', v)} /></td>
                  <td className="calc">{fmt(c.rpm, 0)}</td>
                  <td className="calc">{fmt(c.vf, 3)}</td>
                  <td><Entrada ancho="media" dec={4} valor={f.lc} onCambio={v => onCampo(f.uid, 'lc', v)} /></td>
                  <td className="calc fuerte">{fmt(c.tiempo, 1)}</td>
                  <td className="acciones">
                    <button title="Subir" disabled={i === 0} onClick={e => { e.stopPropagation(); onMover(f.uid, -1); }}>▲</button>
                    <button title="Bajar" disabled={i === datos.filas.length - 1} onClick={e => { e.stopPropagation(); onMover(f.uid, 1); }}>▼</button>
                    <button title="Quitar fila" onClick={e => { e.stopPropagation(); onQuitar(f.uid); }}>✕</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          {datos.filas.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={3}>Totales</td>
                <td className="calc">{fmt(totales.duracion, 1)}</td>
                <td className="calc">{fmt(totales.cambio, 1)}</td>
                <td colSpan={10} />
                <td className="calc fuerte">{fmt(totales.tiempo, 1)}</td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

export default function MejoraProceso({ id, programaId }) {
  const [programa, setPrograma] = useState(null);
  const [trabajos, setTrabajos] = useState([]);
  const [tablas, setTablas] = useState({ ACTUAL: VACIA, MEJORADA: VACIA });
  const [sel, setSel] = useState('ACTUAL');
  const [estado, setEstado] = useState('');
  const [error, setError] = useState(null);
  const sucio = useRef({ ACTUAL: false, MEJORADA: false });
  const ultimo = useRef(tablas);

  useEffect(() => { ultimo.current = tablas; }, [tablas]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const [resumen, t] = await Promise.all([
          window.api.resumenCodigo(id.id_numero),
          window.api.listTrabajos(id.id_numero, programaId),
        ]);
        if (!vivo) return;
        setPrograma(resumen.find(p => p.id === programaId) ?? null);
        setTrabajos(agruparTrabajos(t));
      } catch (e) { if (vivo) setError(mensajeError(e)); }
      try {
        const m = await window.api.getMejora(programaId);
        if (vivo) setTablas({ ACTUAL: m?.ACTUAL ?? VACIA, MEJORADA: m?.MEJORADA ?? VACIA });
      } catch (e) {
        if (vivo) setError('No se pudo leer lo guardado de esta página (¿ya ejecutaste migracion_mejora_proceso.sql?): ' + mensajeError(e));
      }
    })();
    return () => { vivo = false; };
  }, [id.id_numero, programaId]);

  useAutoguardado({ tabla: 'ACTUAL', datos: tablas.ACTUAL, sucio, programaId, onEstado: setEstado });
  useAutoguardado({ tabla: 'MEJORADA', datos: tablas.MEJORADA, sucio, programaId, onEstado: setEstado });

  // Si sales de la página con cambios pendientes, se guardan al salir
  useEffect(() => () => {
    for (const t of ['ACTUAL', 'MEJORADA']) {
      if (sucio.current[t]) window.api.guardarMejora({ programaId, tabla: t, datos: ultimo.current[t] }).catch(() => {});
    }
  }, [programaId]);

  const cambiar = (nombre, fn) => {
    sucio.current[nombre] = true;
    setTablas(prev => ({ ...prev, [nombre]: fn(prev[nombre]) }));
  };
  const cambiarFila = (nombre, uid, campo, valor) =>
    cambiar(nombre, t => ({ ...t, filas: t.filas.map(f => (f.uid === uid ? { ...f, [campo]: valor } : f)) }));
  const mover = (nombre, uid, dir) => cambiar(nombre, t => {
    const i = t.filas.findIndex(f => f.uid === uid), j = i + dir;
    if (j < 0 || j >= t.filas.length) return t;
    const filas = [...t.filas];
    [filas[i], filas[j]] = [filas[j], filas[i]];
    return { ...t, filas };
  });

  // Agrega la herramienta a la tabla seleccionada con las condiciones guardadas (para el metal del ID)
  const agregar = async (trabajo, h) => {
    let c = null;
    if (id.metal) {
      try { c = await window.api.getCondiciones(h.codigo, id.metal); }
      catch (e) { setError('No se pudieron traer las condiciones guardadas: ' + mensajeError(e)); }
    }
    const fila = {
      uid: nuevoUid(), trabajoId: trabajo.id, codigo: h.codigo, herramienta: h.nombre || h.codigo,
      trabajo: `${trabajo.categoria} ${trabajo.orden}${trabajo.etiqueta ? ' ' + trabajo.etiqueta : ''}`,
      minuto: '', cambio: '', sfmActual: '', iprActual: '', dientes: '', pasadas: '', lc: '',
      diametro: limpiarDecimales(c?.diametro),
      rangos: {
        sfmMin: limpiarDecimales(c?.sfm_min), sfmMax: limpiarDecimales(c?.sfm_max),
        iprMin: limpiarDecimales(c?.ipr_min), iprMax: limpiarDecimales(c?.ipr_max),
        iptMin: limpiarDecimales(c?.ipt_min), iptMax: limpiarDecimales(c?.ipt_max),
        apMin: limpiarDecimales(c?.ap_min), apMax: limpiarDecimales(c?.ap_max),
      },
    };
    cambiar(sel, t => ({ ...t, filas: [...t.filas, fila] }));
  };

  // Comparación entre las dos tablas
  const a = calcularTabla(tablas.ACTUAL.filas, tablas.ACTUAL.fin).totales;
  const m = calcularTabla(tablas.MEJORADA.filas, tablas.MEJORADA.fin).totales;
  const ahorro = a.tiempo > 0 && m.tiempo > 0 ? a.tiempo - m.tiempo : null;

  return (
    <div className="mejora">
      <aside className="panel mejora-izq">
        <h3>Trabajos de este código</h3>
        {programa && (
          <p className="ayuda">
            {programa.operacion ? `OP ${programa.operacion} · ` : ''}{programa.nombre}
            {programa.maquina ? ` · Máq. ${programa.maquina}` : ''}
          </p>
        )}
        <div className="destino-tabla">
          <span>Agregar a:</span>
          {['ACTUAL', 'MEJORADA'].map(n => (
            <button key={n} className={`tab ${sel === n ? 'on' : ''}`} onClick={() => setSel(n)}>{NOMBRES[n]}</button>
          ))}
        </div>
        {!id.metal && <p className="ayuda">Este ID no tiene metal asignado, así que no se pueden traer las condiciones de corte guardadas.</p>}
        {trabajos.length === 0 && <p className="vacio">Este código aún no tiene trabajos.</p>}
        {trabajos.map(t => (
          <div key={t.id} className="trabajo fijo">
            <div className="trabajo-cab"><strong>{t.categoria} {t.orden}</strong></div>
            {t.etiqueta && <span className="nombre-trabajo-txt">{t.etiqueta}</span>}
            <small>{t.linea_inicio ? `Líneas ${t.linea_inicio}–${t.linea_fin}` : 'Sin código asignado'}</small>
            <div className="herr-lista">
              {t.herramientas.length === 0 && <small>Sin herramientas asignadas</small>}
              {t.herramientas.map(h => (
                <div key={h.thId} className="herr-fila">
                  <span className="chip">{h.rol}</span>
                  <span><b>{h.codigo}</b>{h.nombre && <small> {h.nombre}</small>}</span>
                  <button className="btn accent mini" title={`Agregar a: ${NOMBRES[sel]}`} onClick={() => agregar(t, h)}>＋</button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </aside>

      <section className="mejora-der">
        {error && <div className="alerta">{error}</div>}
        <div className="resumen-mejora">
          <div><span>Duración total</span><b>{fmt(a.duracion, 1)} s</b><em>→</em><b>{fmt(m.duracion, 1)} s</b></div>
          <div><span>Tiempo de maquinado teórico</span><b>{fmt(a.tiempo, 1)} s</b><em>→</em><b>{fmt(m.tiempo, 1)} s</b>
            {ahorro !== null && <strong className={ahorro >= 0 ? 'ahorro' : 'sobre'}>
              {ahorro >= 0 ? 'Ahorro' : 'Aumento'}: {fmt(Math.abs(ahorro), 1)} s ({fmt(Math.abs(ahorro) / a.tiempo * 100, 1)}%)
            </strong>}
          </div>
          <small className={`guardado ${estado.startsWith('error') ? 'error' : ''}`}>
            {estado === 'pendiente' && 'Guardando…'}
            {estado === 'guardado' && 'Guardado ✓'}
            {estado.startsWith('error') && 'No se pudo guardar: ' + estado.slice(7)}
          </small>
        </div>

        {['ACTUAL', 'MEJORADA'].map(n => (
          <TablaMejora key={n} nombre={n} datos={tablas[n]} seleccionada={sel === n}
            onSeleccionar={() => setSel(n)}
            onCampo={(uid, campo, valor) => cambiarFila(n, uid, campo, valor)}
            onMover={(uid, dir) => mover(n, uid, dir)}
            onQuitar={(uid) => cambiar(n, t => ({ ...t, filas: t.filas.filter(f => f.uid !== uid) }))}
            onFin={(valor) => cambiar(n, t => ({ ...t, fin: valor }))} />
        ))}
      </section>
    </div>
  );
}
