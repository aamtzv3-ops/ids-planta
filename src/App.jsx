import { useEffect, useState, useCallback } from 'react';
import IdTree from './components/IdTree';
import CodigoVista from './components/CodigoVista';
import ToolSheet from './components/ToolSheet';
import './App.css';

export default function App() {
  const [ids, setIds] = useState([]);
  const [filtro, setFiltro] = useState('');
  const [error, setError] = useState(null);
  const [actual, setActual] = useState(null); // { id, vista: 'codigo' | 'ficha' }
  const [creando, setCreando] = useState(false);
  const [nuevo, setNuevo] = useState({ numero: '', nombre: '' });

  const cargar = useCallback(async () => {
    if (!window.api) {
      setError('No se encontró la conexión con Electron. Abre el programa con "npm run dev", no desde el navegador.');
      return;
    }
    try { setIds(await window.api.listIds()); setError(null); }
    catch (e) { setError('No se pudo leer la base de datos: ' + e.message); }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const crearId = async () => {
    const numero = parseInt(nuevo.numero, 10);
    if (!numero || !nuevo.nombre.trim()) return;
    try {
      await window.api.crearId({ numero, nombre: nuevo.nombre.trim() });
      setNuevo({ numero: '', nombre: '' }); setCreando(false); cargar();
    } catch (e) { setError('No se pudo crear el ID: ' + e.message); }
  };

  const visibles = ids.filter(i =>
    `${i.id_numero} ${i.nombre}`.toLowerCase().includes(filtro.toLowerCase()));

  return (
    <div className="app">
      <header className="topbar">
        <h1>IDs <span>Info</span></h1>
        {actual ? (
          <nav className="crumbs">
            <button className="btn ghost" onClick={() => setActual(null)}>← Árbol de IDs</button>
            <strong>ID {actual.id.id_numero}</strong>
            <span>{actual.id.nombre}</span>
            <span className="chip">{actual.vista === 'codigo' ? 'Código' : 'Ficha de herramentación'}</span>
          </nav>
        ) : (
          <div className="tools">
            <input className="input" placeholder="Buscar ID o nombre…" value={filtro}
                   onChange={e => setFiltro(e.target.value)} />
            <button className="btn primary" onClick={() => setCreando(v => !v)}>＋ Nuevo ID</button>
          </div>
        )}
      </header>

      {error && <div className="alerta">{error}</div>}

      <main className="contenido">
        {!actual && creando && (
          <div className="panel form-inline">
            <input className="input" placeholder="Número (2009)" value={nuevo.numero}
                   onChange={e => setNuevo({ ...nuevo, numero: e.target.value })} />
            <input className="input grande" placeholder='Nombre (Mach 2" Valve Body Generation 2 NP 122026)'
                   value={nuevo.nombre} onChange={e => setNuevo({ ...nuevo, nombre: e.target.value })} />
            <button className="btn accent" onClick={crearId}>Guardar</button>
          </div>
        )}

        {!actual && (visibles.length
          ? <IdTree ids={visibles} onOpen={(id, vista, extra = {}) => setActual({ id, vista, ...extra })} />
          : !error && <p className="vacio">No hay IDs todavía. Usa "＋ Nuevo ID" para crear el primero.</p>)}

        {actual?.vista === 'codigo' && (
          <CodigoVista key={`c-${actual.programaId}-${actual.trabajoId}-${actual.abrirNuevo}`} id={actual.id}
            programaInicial={actual.programaId} trabajoInicial={actual.trabajoId} abrirNuevo={actual.abrirNuevo}
            onVerFicha={(programaId, trabajoId) => setActual({ ...actual, vista: 'ficha', programaId, trabajoId })} />
        )}
        {actual?.vista === 'ficha' && (
          <ToolSheet key={`f-${actual.programaId}-${actual.trabajoId}`} id={actual.id}
            programaInicial={actual.programaId} trabajoInicial={actual.trabajoId}
            onVerEnCodigo={(programaId, trabajoId) => setActual({ ...actual, vista: 'codigo', programaId, trabajoId })} />
        )}
      </main>
    </div>
  );
}
