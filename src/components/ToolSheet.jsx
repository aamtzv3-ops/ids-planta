import { useCallback, useEffect, useState } from 'react';
import { agruparTrabajos, CATEGORIAS, ROLES } from '../utils';

// Sugiere el rol según el nombre de la herramienta (se puede cambiar a mano)
function adivinarRol(nombre = '') {
  const n = nombre.toUpperCase();
  if (n.includes('CONO')) return 'CONO';
  if (n.includes('BARRA')) return 'BARRA';
  if (n.includes('INSERT')) return 'INSERTO';
  return 'HERRAMIENTA';
}

export default function ToolSheet({ id }) {
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState([]);
  const [seleccion, setSeleccion] = useState([]);
  const [categoria, setCategoria] = useState('DESBASTE');
  const [destino, setDestino] = useState('nuevo');
  const [trabajos, setTrabajos] = useState([]);
  const [error, setError] = useState(null);

  const cargarTrabajos = useCallback(async () => {
    setTrabajos(agruparTrabajos(await window.api.listTrabajos(id.id_numero)));
  }, [id.id_numero]);

  useEffect(() => { cargarTrabajos(); }, [cargarTrabajos]);

  useEffect(() => {
    if (texto.trim().length < 2) { setResultados([]); return; }
    let cancelado = false;
    const t = setTimeout(async () => {
      try {
        const r = await window.api.buscarHerramientas(texto.trim());
        if (!cancelado) setResultados(r);
      } catch (e) { if (!cancelado) setError('Error al buscar: ' + e.message); }
    }, 300);
    return () => { cancelado = true; clearTimeout(t); };
  }, [texto]);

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
        await window.api.crearTrabajo({ idNumero: id.id_numero, categoria, herramientas });
      } else {
        await window.api.agregarHerramientas({ trabajoId: Number(destino), herramientas });
      }
      setSeleccion([]); setDestino('nuevo'); setError(null);
      cargarTrabajos();
    } catch (e) { setError('No se pudo asignar: ' + e.message); }
  };

  return (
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
            <select className="input" value={destino} onChange={e => setDestino(e.target.value)}>
              <option value="nuevo">Un trabajo nuevo</option>
              {trabajos.map(t => <option key={t.id} value={t.id}>{t.categoria} {t.orden}</option>)}
            </select>
          </label>
          {destino === 'nuevo' && (
            <label>Categoría
              <select className="input" value={categoria} onChange={e => setCategoria(e.target.value)}>
                {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
              </select>
            </label>
          )}
          <button className="btn primary" disabled={!seleccion.length} onClick={asignar}>Asignar trabajo</button>
        </div>
        {error && <div className="alerta">{error}</div>}
      </section>

      <section className="panel ancho">
        <h3>Trabajos del ID</h3>
        {trabajos.length === 0 && <p className="vacio">Todavía no hay trabajos asignados.</p>}
        <div className="grid-trabajos">
          {trabajos.map(t => (
            <article key={t.id} className="trabajo-card">
              <header>
                <strong>{t.categoria} {t.orden}</strong>
                <small>{t.linea_inicio ? `Código: líneas ${t.linea_inicio}–${t.linea_fin}` : 'Sin código'}</small>
              </header>
              {t.herramientas.length === 0 && <small className="vacio">Sin herramientas</small>}
              {t.herramientas.map(h => (
                <div key={h.codigo + h.rol} className="herr-fila">
                  <span className="chip">{h.rol}</span>
                  <span><b>{h.codigo}</b>{h.nombre && <small> {h.nombre}</small>}</span>
                </div>
              ))}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
