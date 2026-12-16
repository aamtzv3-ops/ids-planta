import { useEffect, useState } from 'react';
import { mensajeError } from '../utils';

// Buscador del catálogo: varias palabras en cualquier orden (código o nombre)
export default function BuscadorHerramientas({ onElegir, elegido, recarga = 0 }) {
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (texto.trim().length < 2) { setResultados([]); return; }
    let cancelado = false;
    const t = setTimeout(async () => {
      try {
        const r = await window.api.buscarHerramientas(texto.trim());
        if (!cancelado) { setResultados(r); setError(null); }
      } catch (e) { if (!cancelado) setError('Error al buscar: ' + mensajeError(e)); }
    }, 300);
    return () => { cancelado = true; clearTimeout(t); };
  }, [texto, recarga]);

  return (
    <div>
      <input className="input ancho-total" placeholder="Buscar por código o nombre (ej. HC0401060783, INSERTO, 8.5mm…)"
             value={texto} onChange={e => setTexto(e.target.value)} />
      {error && <div className="alerta">{error}</div>}
      <ul className="lista-herr">
        {resultados.map(h => (
          <li key={h.codigo} className={String(elegido ?? '').trim() === String(h.codigo).trim() ? 'elegida' : ''}
              onClick={() => onElegir({ codigo: String(h.codigo).trim(), nombre: h.nombre })}>
            <b>{String(h.codigo).trim()}</b> <span>{h.nombre}</span>
          </li>
        ))}
        {texto.trim().length >= 2 && resultados.length === 0 && !error && <li className="vacio">Sin resultados</li>}
        {texto.trim().length < 2 && <li className="vacio">Escribe al menos 2 letras para buscar.</li>}
      </ul>
    </div>
  );
}
