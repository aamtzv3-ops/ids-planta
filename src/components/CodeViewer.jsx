import { useState } from 'react';

const CATEGORIAS = ['DESBASTE','ACABADO','RANURADO','ROSCADO','BARRENADO','MACHUELEADO','CHAFLAN'];

export default function CodeViewer({ programa, trabajos, idNumero, onSaved }) {
  const lineas = programa.contenido.split('\n');
  const [sel, setSel] = useState(null); // {ini, fin}
  const [categoria, setCategoria] = useState('DESBASTE');

  const clickLinea = (i, e) =>
    setSel(prev => (e.shiftKey && prev) ? { ini: Math.min(prev.ini, i), fin: Math.max(prev.ini, i) } : { ini: i, fin: i });

  const asignar = async () => {
    await window.api.crearTrabajo({
      idNumero, categoria, programaId: programa.id,
      lineaInicio: sel.ini + 1, lineaFin: sel.fin + 1, herramientas: []
    });
    setSel(null); onSaved();
  };

  const trabajoDeLinea = (n) => trabajos.find(t => t.programa_id === programa.id && n >= t.linea_inicio && n <= t.linea_fin);

  return (
    <div>
      <pre className="code">
        {lineas.map((l, i) => {
          const t = trabajoDeLinea(i + 1);
          const seleccionada = sel && i >= sel.ini && i <= sel.fin;
          return (
            <div key={i} className={`line ${seleccionada ? 'sel' : ''} ${t ? 'asignada' : ''}`}
                 onClick={(e) => clickLinea(i, e)}>
              <span className="num">{i + 1}</span>
              <span>{l}</span>
              {t && <em>{t.categoria} {t.orden}</em>}
            </div>
          );
        })}
      </pre>

      {sel && (
        <div className="assign-bar">
          Líneas {sel.ini + 1}–{sel.fin + 1}
          <select value={categoria} onChange={e => setCategoria(e.target.value)}>
            {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
          </select>
          <button onClick={asignar}>Asignar trabajo</button>
        </div>
      )}
    </div>
  );
}