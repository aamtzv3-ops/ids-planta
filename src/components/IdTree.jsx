import { useState } from 'react';
import { mensajeError } from '../utils';
import './IdTree.css';

const fecha = (v) => {
  if (!v) return '';
  const d = new Date(v);
  return isNaN(d) ? '' : d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
};

// Agrupa los códigos por operación (OP 305, 310…); los que no tienen operación van al final
function agruparPorOperacion(lista) {
  const mapa = new Map();
  for (const p of lista) {
    const k = p.operacion ?? 'sin';
    if (!mapa.has(k)) mapa.set(k, []);
    mapa.get(k).push(p);
  }
  return [...mapa.entries()]
    .sort(([a], [b]) => (a === 'sin') - (b === 'sin') || (a === 'sin' ? 0 : a - b))
    .map(([op, progs]) => ({ op, progs: progs.sort((x, y) => new Date(x.fecha) - new Date(y.fecha)) }));
}

// Un nodo con sus ramas desplegadas a la derecha
function Rama({ nodo, hijos }) {
  return (
    <div className="rama">
      {nodo}
      {hijos && hijos.length > 0 && (
        <div className="hijos">
          {hijos.map(h => <div className="hijo" key={h.key}>{h}</div>)}
        </div>
      )}
    </div>
  );
}

export default function IdTree({ ids, onOpen }) {
  const [abierto, setAbierto] = useState(null);
  const [rama, setRama] = useState(null); // 'codigo' | 'mejora'
  const [opAbierta, setOpAbierta] = useState(null);
  const [resumen, setResumen] = useState({}); // { [id_numero]: { cargando | lista | error } }

  const cargarResumen = async (idn) => {
    setResumen(r => ({ ...r, [idn]: { cargando: true } }));
    try {
      const lista = await window.api.resumenCodigo(idn);
      setResumen(r => ({ ...r, [idn]: { lista } }));
    } catch (e) {
      setResumen(r => ({ ...r, [idn]: { error: mensajeError(e) } }));
    }
  };

  const abrirId = (idn) => {
    setAbierto(abierto === idn ? null : idn);
    setRama(null);
    setOpAbierta(null);
  };

  const alternarRama = (idn, cual) => {
    const abrir = rama !== cual;
    setRama(abrir ? cual : null);
    setOpAbierta(null);
    if (abrir) cargarResumen(idn);
  };

  // Operaciones -> códigos de esa operación. "vista" decide a qué pantalla lleva cada código.
  const ramasProgramas = (id, vista) => {
    const r = resumen[id.id_numero] ?? {};
    if (r.cargando || (!r.lista && !r.error)) return [<span key="c" className="nota">Cargando…</span>];
    if (r.error) return [<span key="e" className="nota error">{r.error}</span>];

    const ops = agruparPorOperacion(r.lista).map(({ op, progs }) => (
      <Rama key={`op-${op}`}
        nodo={
          <button className={`node op ${opAbierta === op ? 'activo' : ''}`}
                  onClick={() => setOpAbierta(opAbierta === op ? null : op)}>
            <span>{op === 'sin' ? 'Sin operación' : `OP ${op}`}</span>
            <small>{progs.length} código{progs.length === 1 ? '' : 's'}</small>
          </button>
        }
        hijos={opAbierta === op ? progs.map(p => (
          <button key={`p-${p.id}`} className="node code"
                  onClick={() => onOpen(id, vista, { programaId: p.id })}>
            <span>{p.nombre}</span>
            <small>{fecha(p.fecha)}</small>
          </button>
        )) : null} />
    ));

    if (vista === 'codigo') {
      ops.push(
        <button key="nuevo" className="node nuevo" onClick={() => onOpen(id, 'codigo', { abrirNuevo: true })}>
          ＋ Nuevo código
        </button>
      );
    }
    return ops;
  };

  return (
    <div className="tree">
      {ids.map(id => {
        const esAbierto = abierto === id.id_numero;
        return (
          <Rama key={id.id_numero}
            nodo={
              <button className={`node root ${esAbierto ? 'active' : ''}`} onClick={() => abrirId(id.id_numero)}>
                <div className="id-linea">
                  <small>ID {id.id_numero}</small>
                  {id.metal && <span className="chip">{id.metal}</span>}
                </div>
                <span>{id.nombre}</span>
              </button>
            }
            hijos={esAbierto ? [
              <Rama key="codigo"
                nodo={
                  <button className={`node leaf ${rama === 'codigo' ? 'activo' : ''}`} onClick={() => alternarRama(id.id_numero, 'codigo')}>
                    Código
                  </button>
                }
                hijos={rama === 'codigo' ? ramasProgramas(id, 'codigo') : null} />,
              <button key="ficha" className="node leaf" onClick={() => onOpen(id, 'ficha')}>
                Ficha de herramentación
              </button>,
              <Rama key="mejora"
                nodo={
                  <button className={`node leaf ${rama === 'mejora' ? 'activo' : ''}`} onClick={() => alternarRama(id.id_numero, 'mejora')}>
                    Mejora de proceso
                  </button>
                }
                hijos={rama === 'mejora' ? ramasProgramas(id, 'mejora') : null} />,
            ] : null} />
        );
      })}
    </div>
  );
}
