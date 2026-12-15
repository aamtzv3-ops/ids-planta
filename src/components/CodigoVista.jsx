import { useCallback, useEffect, useRef, useState } from 'react';
import CodeViewer from './CodeViewer';
import { agruparTrabajos, mensajeError, OPERACIONES } from '../utils';

function NuevoPrograma({ idNumero, onSaved, onCancel }) {
  const [nombre, setNombre] = useState('');
  const [operacion, setOperacion] = useState('');
  const [tipo, setTipo] = useState('CENTRO');
  const [maquinas, setMaquinas] = useState([]);
  const [maquina, setMaquina] = useState('');
  const [contenido, setContenido] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    window.api.listMaquinas().then(setMaquinas)
      .catch(e => setError('No se pudieron cargar las máquinas: ' + e.message));
  }, []);

  const modelo = maquinas.find(m => m.maquina === maquina)?.modelo ?? '';

  const leerArchivo = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setContenido(await f.text());
    if (!nombre) setNombre(f.name.replace(/\.[^.]+$/, ''));
  };
  const guardar = async () => {
    if (!nombre.trim() || !operacion || !contenido.trim() || !maquina) {
      setError('Falta el nombre, la operación, la máquina o el código.');
      return;
    }
    try {
      const nuevoId = await window.api.crearCodigo({ idNumero, nombre: nombre.trim(), operacion: Number(operacion), tipo, maquina, contenido });
      onSaved(nuevoId);
    } catch (e) { setError('No se pudo guardar: ' + e.message); }
  };

  return (
    <div className="panel nuevo-programa">
      <div className="form-inline">
        <input className="input" placeholder="Nombre (OP10 Centro)" value={nombre} onChange={e => setNombre(e.target.value)} />
        <select className="input op" value={operacion} onChange={e => setOperacion(e.target.value)} title="Operación">
          <option value="" disabled hidden>OP</option>
          {OPERACIONES.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
        <select className="input" value={tipo} onChange={e => setTipo(e.target.value)}>
          <option value="CENTRO">Centro de maquinado</option>
          <option value="TORNO">Torno</option>
        </select>
        <select className="input" value={maquina} onChange={e => setMaquina(e.target.value)}>
          <option value="">— Máquina —</option>
          {maquinas.map(m => <option key={m.maquina} value={m.maquina}>{m.maquina} · {m.modelo}</option>)}
        </select>
        <input className="input modelo" readOnly placeholder="Modelo" value={modelo} title="Modelo de la máquina" />
        <input type="file" className="input" accept=".nc,.txt,.mpf,.cnc,.tap,.gcode,.ptp" onChange={leerArchivo} />
      </div>
      <textarea className="input area" placeholder="Pega aquí el código G o carga un archivo…"
                value={contenido} onChange={e => setContenido(e.target.value)} />
      {error && <div className="alerta">{error}</div>}
      <div className="form-inline">
        <button className="btn accent" onClick={guardar}>Guardar programa</button>
        <button className="btn ghost" onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  );
}

export default function CodigoVista({ id, programaInicial, trabajoInicial, abrirNuevo, onVerFicha }) {
  const [programas, setProgramas] = useState([]);
  const [activo, setActivo] = useState(programaInicial ?? null);
  const [trabajos, setTrabajos] = useState([]);
  const [trabajoActivoId, setTrabajoActivoId] = useState(trabajoInicial ?? null);
  const [irA, setIrA] = useState(null);
  const [agregando, setAgregando] = useState(!!abrirNuevo);
  const [error, setError] = useState(null);
  const pendienteIr = useRef(trabajoInicial ?? null);
  const seq = useRef(0);

  const cargarProgramas = useCallback(async () => {
    const p = await window.api.listCodigo(id.id_numero);
    setProgramas(p);
    setActivo(prev => (p.some(x => x.id === prev) ? prev : p[0]?.id ?? null));
  }, [id.id_numero]);

  // Solo se cargan los trabajos del programa que se está viendo
  const cargarTrabajos = useCallback(async () => {
    const mio = ++seq.current;
    if (activo == null) { setTrabajos([]); return; }
    const t = agruparTrabajos(await window.api.listTrabajos(id.id_numero, activo));
    if (mio !== seq.current) return; // llegó tarde: ya cambiaste de programa
    setTrabajos(t);
    if (pendienteIr.current) {
      const destino = t.find(x => x.id === pendienteIr.current);
      if (destino?.linea_inicio) setIrA({ linea: destino.linea_inicio, tick: Date.now() });
      pendienteIr.current = null;
    }
  }, [id.id_numero, activo]);

  useEffect(() => { cargarProgramas().catch(e => setError(mensajeError(e))); }, [cargarProgramas]);
  useEffect(() => { cargarTrabajos().catch(e => setError(mensajeError(e))); }, [cargarTrabajos]);

  const cambiarPrograma = (pid) => {
    setActivo(pid); setTrabajos([]); setTrabajoActivoId(null); setIrA(null);
  };

  const activar = (t) => {
    setTrabajoActivoId(t.id);
    if (t.linea_inicio) setIrA({ linea: t.linea_inicio, tick: Date.now() });
  };

  const eliminar = async (t) => {
    if (!window.confirm(`¿Eliminar ${t.categoria} ${t.orden} y sus herramientas?`)) return;
    try {
      await window.api.eliminarTrabajo(t.id);
      if (trabajoActivoId === t.id) setTrabajoActivoId(null);
      cargarTrabajos();
    } catch (e) { setError(mensajeError(e)); }
  };

  const quitarHerramienta = async (h) => {
    try { await window.api.quitarHerramienta(h.thId); cargarTrabajos(); }
    catch (e) { setError(mensajeError(e)); }
  };

  const programa = programas.find(p => p.id === activo);

  return (
    <div className="vista-codigo">
      <section>
        <div className="tabs">
          {programas.map(p => (
            <button key={p.id} className={`tab ${p.id === activo ? 'on' : ''}`} onClick={() => cambiarPrograma(p.id)}>
              {p.nombre} <small>{p.operacion ? `OP ${p.operacion} · ` : ''}{p.maquina ? `Máq. ${p.maquina}` : p.maquina_tipo}</small>
            </button>
          ))}
          <button className="tab mas" onClick={() => setAgregando(true)}>＋ Programa</button>
        </div>

        {agregando && (
          <NuevoPrograma idNumero={id.id_numero}
            onSaved={(nuevoId) => {
              setAgregando(false);
              if (nuevoId) cambiarPrograma(nuevoId);
              cargarProgramas();
            }}
            onCancel={() => setAgregando(false)} />
        )}

        {error && <div className="alerta">{error}</div>}

        {programa
          ? <>
              <p className="origen">
                Máquina de origen:{' '}
                {programa.maquina
                  ? <><b>{programa.maquina}</b> · <b>{programa.maquina_modelo}</b></>
                  : <i>no registrada</i>}
                {programa.operacion && <span className="chip">OP {programa.operacion}</span>}
                {programa.maquina_tipo && <span className="chip">{programa.maquina_tipo === 'TORNO' ? 'Torno' : 'Centro de maquinado'}</span>}
              </p>
              <p className="ayuda">Click en una línea para seleccionarla; Shift + click para elegir un rango. Click en una línea ya asignada ilumina su trabajo.</p>
              <CodeViewer key={programa.id} programa={programa} trabajos={trabajos} idNumero={id.id_numero}
                trabajoActivoId={trabajoActivoId} irA={irA}
                onActivar={setTrabajoActivoId}
                onSaved={(trabajoId) => { setTrabajoActivoId(trabajoId); cargarTrabajos(); }} />
            </>
          : !agregando && <p className="vacio">Este ID todavía no tiene código. Agrega el primer programa.</p>}
      </section>

      <aside className="panel lateral">
        <div className="lateral-cab">
          <h3>Trabajos de este código</h3>
          {programa && <button className="btn ghost mini" onClick={() => onVerFicha(programa.id, trabajoActivoId)}>Herramientas →</button>}
        </div>
        {programa && trabajos.length === 0 && <p className="vacio">Este código aún no tiene trabajos. Selecciona líneas para crear el primero.</p>}
        {trabajos.map(t => {
          const esActivo = t.id === trabajoActivoId;
          return (
            <div key={t.id} className={`trabajo ${esActivo ? 'activo' : ''}`} onClick={() => activar(t)}>
              <div className="trabajo-cab">
                <strong>{t.categoria} {t.orden}</strong>
                <button className="btn ghost mini" title="Eliminar trabajo"
                        onClick={(e) => { e.stopPropagation(); eliminar(t); }}>✕</button>
              </div>
              {t.etiqueta && <span className="nombre-trabajo-txt">{t.etiqueta}</span>}
              <small>{t.linea_inicio ? `Líneas ${t.linea_inicio}–${t.linea_fin}` : 'Sin código: selecciona sus líneas en el programa'}</small>
              {esActivo ? (
                <div className="herr-lista">
                  {t.herramientas.length === 0 && <small>Sin herramientas asignadas</small>}
                  {t.herramientas.map(h => (
                    <div key={h.thId} className="herr-fila">
                      <span className="chip">{h.rol}</span>
                      <span><b>{h.codigo}</b>{h.nombre && <small> {h.nombre}</small>}</span>
                      <button className="btn ghost mini" title="Quitar herramienta"
                              onClick={(e) => { e.stopPropagation(); quitarHerramienta(h); }}>✕</button>
                    </div>
                  ))}
                  <button className="btn accent mini" onClick={(e) => { e.stopPropagation(); onVerFicha(programa.id, t.id); }}>
                    ＋ Agregar herramientas
                  </button>
                </div>
              ) : <small>{t.herramientas.length} herramienta(s)</small>}
            </div>
          );
        })}
      </aside>
    </div>
  );
}
