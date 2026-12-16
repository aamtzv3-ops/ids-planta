import { useState } from 'react';
import BuscadorHerramientas from './BuscadorHerramientas';
import { mensajeError, METALES } from '../utils';

// dec = decimales permitidos, ent = dígitos máximos antes del punto
const GRUPOS = [
  { titulo: 'Velocidad de corte', unidad: 'SFM', dec: 0, ent: 6, min: 'sfm_min', max: 'sfm_max',
    etMin: 'Velocidad de corte mínima', etMax: 'Velocidad de corte máxima' },
  { titulo: 'Avance por vuelta', unidad: 'IPR', dec: 5, ent: 5, min: 'ipr_min', max: 'ipr_max',
    etMin: 'Avance mínimo', etMax: 'Avance máximo' },
  { titulo: 'Avance por diente', unidad: 'IPT', dec: 5, ent: 5, min: 'ipt_min', max: 'ipt_max',
    etMin: 'Avance mínimo por diente', etMax: 'Avance máximo por diente' },
  { titulo: 'Profundidad de corte', unidad: 'AP', dec: 5, ent: 5, min: 'ap_min', max: 'ap_max',
    etMin: 'Profundidad de corte mínima', etMax: 'Profundidad de corte máxima' },
];
const DIAMETRO = { clave: 'diametro', dec: 3, ent: 7 };
const CLAVES = [...GRUPOS.flatMap(g => [g.min, g.max]), DIAMETRO.clave];
const VACIO = Object.fromEntries(CLAVES.map(k => [k, '']));

// Solo permite números: enteros o con el máximo de decimales indicado (acepta coma o punto)
function limpiar(valor, dec, ent) {
  let v = String(valor).replace(',', '.').replace(/[^\d.]/g, '');
  if (dec === 0) return v.replace(/\./g, '').slice(0, ent);
  const i = v.indexOf('.');
  if (i === -1) return v.slice(0, ent);
  return v.slice(0, i).slice(0, ent) + '.' + v.slice(i + 1).replace(/\./g, '').slice(0, dec);
}

// 0.00500 -> 0.005 ; 12.000 -> 12
const mostrar = (v) => (v == null ? '' : String(v).includes('.') ? String(v).replace(/0+$/, '').replace(/\.$/, '') : String(v));

const fechaHora = (v) => {
  const d = v ? new Date(v) : null;
  return d && !isNaN(d) ? d.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '';
};

function Campo({ etiqueta, unidad, valor, dec, ent, onChange }) {
  return (
    <label className="campo">
      <span>{etiqueta}</span>
      <div className="campo-in">
        <input className="input mono" inputMode={dec ? 'decimal' : 'numeric'} value={valor} placeholder="—"
               onChange={e => onChange(limpiar(e.target.value, dec, ent))} />
        {unidad && <em>{unidad}</em>}
      </div>
    </label>
  );
}

export default function CondicionesCorte() {
  const [herr, setHerr] = useState(null); // { codigo, nombre }
  const [metal, setMetal] = useState('');
  const [guardados, setGuardados] = useState([]); // metales que ya tienen condiciones para esta herramienta
  const [vals, setVals] = useState(VACIO);
  const [actualizado, setActualizado] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [cargando, setCargando] = useState(false);

  const cargarGuardados = async (h) => {
    try { setGuardados(await window.api.metalesConCondiciones(h.codigo)); } catch { setGuardados([]); }
  };

  const cargar = async (h, m) => {
    setCargando(true);
    try {
      const fila = await window.api.getCondiciones(h.codigo, m);
      setVals(Object.fromEntries(CLAVES.map(k => [k, mostrar(fila?.[k])])));
      setActualizado(fila?.actualizado ?? null);
    } catch (e) { setAviso({ tipo: 'error', texto: mensajeError(e) }); }
    setCargando(false);
  };

  const elegir = (h) => {
    setHerr(h); setMetal(''); setVals(VACIO); setActualizado(null); setAviso(null);
    cargarGuardados(h);
  };
  const cambiarMetal = (m) => { setMetal(m); setAviso(null); cargar(herr, m); };
  const poner = (k, v) => setVals(prev => ({ ...prev, [k]: v }));

  // Avisa si algún mínimo es mayor que su máximo
  const errores = GRUPOS.filter(g => vals[g.min] !== '' && vals[g.max] !== '' && parseFloat(vals[g.min]) > parseFloat(vals[g.max]));

  const guardar = async () => {
    try {
      const r = await window.api.guardarCondiciones({ codigo: herr.codigo, metal, valores: vals });
      setAviso({ tipo: 'ok', texto: r.eliminado
        ? `Todos los campos estaban vacíos: se quitaron las condiciones para ${metal}.`
        : `Condiciones de corte guardadas para ${metal}.` });
      cargar(herr, metal);
      cargarGuardados(herr);
    } catch (e) { setAviso({ tipo: 'error', texto: mensajeError(e) }); }
  };

  return (
    <div className="herr-layout">
      <section className="panel">
        <h3>1. Elige la herramienta</h3>
        <BuscadorHerramientas onElegir={elegir} elegido={herr?.codigo} />
      </section>

      <section className="panel">
        <h3>2. Condiciones de corte</h3>
        {!herr && <p className="vacio">Selecciona una herramienta del catálogo para ver o guardar sus condiciones.</p>}
        {herr && (
          <>
            <div className="herr-elegida">
              <b>{herr.codigo}</b>
              <span>{herr.nombre}</span>
              {actualizado && <small>Última actualización: {fechaHora(actualizado)}</small>}
            </div>

            <label className="campo">
              <span>Metal</span>
              <select className="input metal" value={metal} onChange={e => cambiarMetal(e.target.value)}>
                <option value="" disabled hidden>Elige el metal…</option>
                {METALES.map(m => <option key={m} value={m}>{m}{guardados.includes(m) ? '  ✓' : ''}</option>)}
              </select>
            </label>
            {!metal && <p className="vacio">Las condiciones se guardan por herramienta y por metal. Los metales con ✓ ya tienen datos guardados.</p>}
          </>
        )}
        {herr && metal && (
          <>
            <p className="ayuda">Condiciones para <b>{metal}</b>. Todos los campos son opcionales: llena solo los que ya tengas.</p>

            <div className={`cond-grid ${cargando ? 'cargando' : ''}`}>
              {GRUPOS.map(g => (
                <div key={g.titulo} className="cond-grupo">
                  <h4>{g.titulo} <small>({g.unidad})</small></h4>
                  <Campo etiqueta={g.etMin} unidad={g.unidad} valor={vals[g.min]} dec={g.dec} ent={g.ent} onChange={v => poner(g.min, v)} />
                  <Campo etiqueta={g.etMax} unidad={g.unidad} valor={vals[g.max]} dec={g.dec} ent={g.ent} onChange={v => poner(g.max, v)} />
                </div>
              ))}
              <div className="cond-grupo">
                <h4>Herramienta</h4>
                <Campo etiqueta="Diámetro de la herramienta" valor={vals.diametro} dec={DIAMETRO.dec} ent={DIAMETRO.ent}
                       onChange={v => poner('diametro', v)} />
              </div>
            </div>

            {errores.map(g => (
              <div key={g.titulo} className="alerta">{g.titulo}: el mínimo no puede ser mayor que el máximo.</div>
            ))}
            <div className="form-inline">
              <button className="btn primary" disabled={errores.length > 0 || cargando} onClick={guardar}>Guardar condiciones</button>
              <button className="btn ghost" onClick={() => setVals(VACIO)}>Limpiar campos</button>
            </div>
            {aviso && <div className={aviso.tipo === 'ok' ? 'aviso-ok' : 'alerta'}>{aviso.texto}</div>}
          </>
        )}
      </section>
    </div>
  );
}
