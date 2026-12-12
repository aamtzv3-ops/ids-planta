import { useState } from 'react';
import './IdTree.css';

export default function IdTree({ ids, onOpen }) {
  const [abierto, setAbierto] = useState(null);

  return (
    <div className="tree">
      {ids.map(id => (
        <div key={id.id_numero} className="tree-row">
          <button
            className={`node root ${abierto === id.id_numero ? 'active' : ''}`}
            onClick={() => setAbierto(abierto === id.id_numero ? null : id.id_numero)}>
            <small>ID {id.id_numero}</small>
            <span>{id.nombre}</span>
          </button>

          {abierto === id.id_numero && (
            <div className="branches">
              <svg className="links" viewBox="0 0 120 100" preserveAspectRatio="none">
                <path d="M0 50 C60 50, 60 15, 120 15" />
                <path d="M0 50 C60 50, 60 85, 120 85" />
              </svg>
              <div className="leaves">
                <button className="node leaf" onClick={() => onOpen(id, 'codigo')}>Código</button>
                <button className="node leaf" onClick={() => onOpen(id, 'ficha')}>Ficha de herramentación</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}