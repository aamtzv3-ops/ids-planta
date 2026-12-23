import { useCallback, useEffect, useState } from 'react';
import { agruparTrabajos, CATEGORIAS, ROLES, mensajeError } from '../utils';

// Sugiere el rol según el nombre de la herramienta (se puede cambiar a mano)
function adivinarRol(nombre = '') {
  const n = nombre.toUpperCase();
  if (n.includes('CONO')) return 'CONO';
  if (n.includes('BARRA')) return 'BARRA';
  if (n.includes('INS.')) return 'INSERTO';
  return 'HERRAMIENTA';
}

export default function ToolSheet({ id, programaInicial, trabajoInicial, onVerEnCodigo }) {
  const [programas, setProgramas] = useState(null);
  const [programaId, setProgramaId] = useState(programaInicial ?? null);
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState([]);
  const [seleccion, setSeleccion] = useState([]);
  const [categoria, setCategoria] = useState('DESBASTE');
  const [elegido, setElegido] = useState(trabajoInicial ? String(trabajoInicial) : null);
  const [trabajos, setTrabajos] = useState([]);
  const [ordenCodigo, setOrdenCodigo] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    window.api.listCodigo(id.id_numero)
      .then(p => { setProgramas(p); setProgramaId(prev => (p.some(x => x.id === prev) ? prev : p[0]?.id ?? null)); })
      .catch(e => setError(mensajeError(e)));
  }, [id.id_numero]);

  const cargarTrabajos = useCallback(async () => {
    if (programaId == null) { setTrabajos([]); return; }
    setTrabajos(agruparTrabajos(await window.api.listTrabajos(id.id_numero, programaId)));
  }, [id.id_numero, programaId]);

  useEffect(() => { cargarTrabajos().catch(e => setError(mensajeError(e))); }, [cargarTrabajos]);

  useEffect(() => {
    if (texto.trim().length < 2) { setResultados([]); return; }
    let cancelado = false;
    const t = setTimeout(async () => {
      try {
        const r = await window.api.buscarHerramientas(texto.trim());
        if (!cancelado) setResultados(r);
      } catch (e) { if (!cancelado) setError('Error al buscar: ' + mensajeError(e)); }
    }, 300);
    return () => { cancelado = true; clearTimeout(t); };
  }, [texto]);

  // Con el interruptor encendido, las tarjetas siguen el orden en que aparecen en el código
  const trabajosMostrados = ordenCodigo
    ? [...trabajos].sort((a, b) => (a.linea_inicio ?? Infinity) - (b.linea_inicio ?? Infinity))
    : trabajos;

  // El destino debe ser un trabajo de ESTE programa; si no existe, se crea uno nuevo
  const destino = elegido && trabajos.some(t => String(t.id) === elegido) ? elegido : 'nuevo';

  const cambiarPrograma = (pid) => { setProgramaId(pid); setElegido(null); setSeleccion([]); setError(null); };
  const agregar = (h) => {
    if (seleccion.some(s => s.codigo === h.codigo)) return;
    setSeleccion([...seleccion, { ...h, rol: adivinarRol(h.nombre) }]);
  };
  const quitar = (codigo) => setSeleccion(seleccion.filter(s => s.codigo !== codigo));
  const cambiarRol = (codigo, rol) =>
    setSeleccion(seleccion.map(s => (s.codigo === codigo ? { ...s, rol } : s)));

  const asignar = async () => {
    if (!seleccion.length) return;
    const herramientas = seleccion.map(({ codigo, rol }) => ({ codigo, rol }));
    try {
      if (destino === 'nuevo') {
        await window.api.crearTrabajo({ idNumero: id.id_numero, programaId, categoria, herramientas });
      } else {
        await window.api.agregarHerramientas({ trabajoId: Number(destino), herramientas });
      }
      setSeleccion([]); setElegido(null); setError(null);
      cargarTrabajos();
    } catch (e) { setError('No se pudo asignar: ' + mensajeError(e)); }
  };

  const eliminar = async (t) => {
    if (!window.confirm(`¿Eliminar ${t.categoria} ${t.orden} y sus herramientas?`)) return;
    try { await window.api.eliminarTrabajo(t.id); cargarTrabajos(); } catch (e) { setError(mensajeError(e)); }
  };
  const quitarHerramienta = async (h) => {
    try { await window.api.quitarHerramienta(h.thId); cargarTrabajos(); } catch (e) { setError(mensajeError(e)); }
  };

  if (programas && programas.length === 0) {
    return <p className="vacio">Este ID todavía no tiene programas de código. Agrega uno en la vista Código; los trabajos y herramientas se arman por cada programa.</p>;
  }

  return (
    <div>
      <div className="tabs">
        {(programas ?? []).map(p => (
          <button key={p.id} className={`tab ${p.id === programaId ? 'on' : ''}`} onClick={() => cambiarPrograma(p.id)}>
            {p.nombre} <small>{p.operacion ? `OP ${p.operacion} · ` : ''}{p.maquina ? `Máq. ${p.maquina}` : p.maquina_tipo}</small>
          </button>
        ))}
      </div>

      <div className="vista-ficha">
        <section className="panel">
          <h3>1. Buscar herramientas</h3>
          <input className="input" placeholder="Código o nombre (ej. HC0025100248, BROCA, CONO…)"
                 value={texto} onChange={e => setTexto(e.target.value)} />
          <ul className="lista-herr">
            {resultados.map(h => (
              <li key={h.codigo} onClick={() => agregar(h)}>
                <b>{h.codigo}</b> <span>{h.nombre}</span>
              </li>
            ))}
            {texto.trim().length >= 2 && resultados.length === 0 && <li className="vacio">Sin resultados</li>}
          </ul>
        </section>

        <section className="panel">
          <h3>2. Selección ({seleccion.length})</h3>
          {seleccion.length === 0 && <p className="vacio">Click en una herramienta para agregarla (cono, barra, insertos…).</p>}
          {seleccion.map(s => (
            <div key={s.codigo} className="sel-item">
              <div><b>{s.codigo}</b><small>{s.nombre}</small></div>
              <select className="input" value={s.rol} onChange={e => cambiarRol(s.codigo, e.target.value)}>
                {ROLES.map(r => <option key={r}>{r}</option>)}
              </select>
              <button className="btn ghost" onClick={() => quitar(s.codigo)}>✕</button>
            </div>
          ))}

          <div className="asignar">
            <label>Asignar a
              <select className="input" value={destino} onChange={e => setElegido(e.target.value)}>
                <option value="nuevo">Un trabajo nuevo de este código</option>
                {trabajos.map(t => (
                  <option key={t.id} value={t.id}>{t.categoria} {t.orden}{t.etiqueta ? ` – ${t.etiqueta}` : ''}{t.linea_inicio ? '' : ' · sin código'}</option>
                ))}
              </select>
            </label>
            {destino === 'nuevo' && (
              <label>Categoría
                <select className="input" value={categoria} onChange={e => setCategoria(e.target.value)}>
                  {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
                </select>
              </label>
            )}
            <button className="btn primary" disabled={!seleccion.length || programaId == null} onClick={asignar}>Asignar trabajo</button>
          </div>
          {error && <div className="alerta">{error}</div>}
        </section>

        <section className="panel ancho">
          <div className="cab-trabajos">
            <h3>Trabajos de este código</h3>
            <label className="switch">
              <input type="checkbox" role="switch" checked={ordenCodigo} onChange={e => setOrdenCodigo(e.target.checked)} />
              <span className="pista"><span className="perilla" /></span>
              <span className="switch-texto">Orden del código</span>
            </label>
          </div>
          {trabajos.length === 0 && <p className="vacio">Este código todavía no tiene trabajos.</p>}
          <div className="grid-trabajos">
            {trabajosMostrados.map((t, i) => (
              <article key={t.id} className={`trabajo-card ${String(t.id) === destino ? 'destino' : ''}`}>
                <header>
                  <strong>{ordenCodigo && t.linea_inicio && <span className="paso">{i + 1}</span>}{t.categoria} {t.orden}</strong>
                  {t.etiqueta && <span className="nombre-trabajo-txt">{t.etiqueta}</span>}
                  <button className="btn ghost mini" title="Eliminar trabajo" onClick={() => eliminar(t)}>✕</button>
                </header>
                <strong>
                  <small>{t.linea_inicio ? `Código: líneas ${t.linea_inicio}–${t.linea_fin}` : 'Sin código'}</small>
                </strong>
                {t.herramientas.length === 0 && <small className="vacio">Sin herramientas</small>}
                {t.herramientas.map(h => (
                  <div key={h.thId} className="herr-fila">
                    <span className="chip">{h.rol}</span>
                    <span><b>{h.codigo}</b>{h.nombre && <small> {h.nombre}</small>}</span>
                    <button className="btn ghost mini" title="Quitar herramienta" onClick={() => quitarHerramienta(h)}>✕</button>
                  </div>
                ))}
                <button className="btn accent mini" onClick={() => onVerEnCodigo(programaId, t.id)}>
                  {t.linea_inicio ? 'Ver en el código →' : 'Asignar código →'}
                </button>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
