import { useEffect, useState, useCallback } from 'react';
import IdTree from './components/IdTree';
import CodigoVista from './components/CodigoVista';
import ToolSheet from './components/ToolSheet';
import MenuCards from './components/MenuCards';
import AgregarHerramienta from './components/AgregarHerramienta';
import CondicionesCorte from './components/CondicionesCorte';
import MejoraProceso from './components/MejoraProceso';
import { METALES } from './utils';
import { IconoMaquinado, IconoInserto, IconoLlave, IconoAgregar, IconoCondiciones } from './components/iconos';
import './App.css';

export default function App() {
  const [pantalla, setPantalla] = useState('menu'); // menu | procesos | herramientas | herr-agregar | herr-condiciones | ajustes
  const [ids, setIds] = useState([]);
  const [filtro, setFiltro] = useState('');
  const [error, setError] = useState(null);
  const [actual, setActual] = useState(null); // { id, vista: 'codigo' | 'ficha' }
  const [creando, setCreando] = useState(false);
  const [nuevo, setNuevo] = useState({ numero: '', nombre: '', metal: '' });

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
    if (!numero || !nuevo.nombre.trim() || !nuevo.metal) {
      setError('Para crear el ID falta el número, el nombre o el metal.');
      return;
    }
    try {
      await window.api.crearId({ numero, nombre: nuevo.nombre.trim(), metal: nuevo.metal });
      setNuevo({ numero: '', nombre: '', metal: '' }); setCreando(false); cargar();
    } catch (e) { setError('No se pudo crear el ID: ' + e.message); }
  };

  const irMenu = () => { setPantalla('menu'); setActual(null); };
  const irPantalla = (p) => { setActual(null); setPantalla(p); if (p === 'procesos') cargar(); };

  const visibles = ids.filter(i =>
    `${i.id_numero} ${i.nombre} ${i.metal ?? ''}`.toLowerCase().includes(filtro.toLowerCase()));

  const volver = {
    herramientas: ['← Menú', irMenu],
    'herr-agregar': ['← Herramientas', () => setPantalla('herramientas')],
    'herr-condiciones': ['← Herramientas', () => setPantalla('herramientas')],
    ajustes: ['← Menú', irMenu],
  }[pantalla];
  const titulos = {
    herramientas: 'Herramientas', 'herr-agregar': 'Agregar / Editar herramientas',
    'herr-condiciones': 'Condiciones de corte', ajustes: 'Ajustes',
  };

  return (
    <div className="app">
      <header className="topbar">
        <h1><button className="logo" title="Ir al menú" onClick={irMenu}>IDs <span>Info</span></button></h1>
        {pantalla === 'procesos' && (actual ? (
          <nav className="crumbs">
            <button className="btn ghost" onClick={() => setActual(null)}>← Árbol de IDs</button>
            <strong>ID {actual.id.id_numero}</strong>
            {actual.id.metal && <span className="chip">{actual.id.metal}</span>}
            <span>{actual.id.nombre}</span>
            <span className="chip">{{ codigo: 'Código', ficha: 'Ficha de herramentación', mejora: 'Mejora de proceso' }[actual.vista]}</span>
          </nav>
        ) : (
          <>
            <button className="btn ghost" onClick={irMenu}>← Menú</button>
            <div className="tools">
              <input className="input" placeholder="Buscar ID o nombre…" value={filtro}
                     onChange={e => setFiltro(e.target.value)} />
              <button className="btn primary" onClick={() => setCreando(v => !v)}>＋ Nuevo ID</button>
            </div>
          </>
        ))}
        {volver && (
          <nav className="crumbs">
            <button className="btn ghost" onClick={volver[1]}>{volver[0]}</button>
            <span className="chip">{titulos[pantalla]}</span>
          </nav>
        )}
      </header>

      {error && <div className="alerta">{error}</div>}

      <main className="contenido">
        {pantalla === 'menu' && (
          <MenuCards items={[
            { clave: 'procesos', titulo: 'Procesos', descripcion: 'IDs, códigos y fichas de herramentación', Icono: IconoMaquinado, onClick: () => irPantalla('procesos') },
            { clave: 'herramientas', titulo: 'Herramientas', descripcion: 'Catálogo y condiciones de corte', Icono: IconoInserto, onClick: () => irPantalla('herramientas') },
            { clave: 'ajustes', titulo: 'Ajustes', descripcion: 'Configuración del programa', Icono: IconoLlave, onClick: () => irPantalla('ajustes') },
          ]} />
        )}

        {pantalla === 'herramientas' && (
          <MenuCards items={[
            { clave: 'agregar', titulo: 'Agregar / Editar herramientas', descripcion: 'Dar de alta o corregir el nombre en el catálogo', Icono: IconoAgregar, onClick: () => setPantalla('herr-agregar') },
            { clave: 'condiciones', titulo: 'Condiciones de corte', descripcion: 'Velocidades, avances y profundidades', Icono: IconoCondiciones, onClick: () => setPantalla('herr-condiciones') },
          ]} />
        )}
        {pantalla === 'herr-agregar' && <AgregarHerramienta />}
        {pantalla === 'herr-condiciones' && <CondicionesCorte />}
        {pantalla === 'ajustes' && <p className="vacio">Aquí irán los ajustes del programa. Por ahora no hay nada configurable.</p>}

        {pantalla === 'procesos' && !actual && creando && (
          <div className="panel form-inline">
            <input className="input" placeholder="Número (2009)" value={nuevo.numero}
                   onChange={e => setNuevo({ ...nuevo, numero: e.target.value })} />
            <input className="input grande" placeholder='Nombre (Mach 2" Valve Body Generation 2 NP 122026)'
                   value={nuevo.nombre} onChange={e => setNuevo({ ...nuevo, nombre: e.target.value })} />
            <select className="input metal" value={nuevo.metal} onChange={e => setNuevo({ ...nuevo, metal: e.target.value })} title="Metal">
              <option value="" disabled hidden>Metal</option>
              {METALES.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <button className="btn accent" onClick={crearId}>Guardar</button>
          </div>
        )}

        {pantalla === 'procesos' && !actual && (visibles.length
          ? <IdTree ids={visibles} onOpen={(id, vista, extra = {}) => setActual({ id, vista, ...extra })} />
          : !error && <p className="vacio">No hay IDs todavía. Usa "＋ Nuevo ID" para crear el primero.</p>)}

        {pantalla === 'procesos' && actual?.vista === 'codigo' && (
          <CodigoVista key={`c-${actual.programaId}-${actual.trabajoId}-${actual.abrirNuevo}`} id={actual.id}
            programaInicial={actual.programaId} trabajoInicial={actual.trabajoId} abrirNuevo={actual.abrirNuevo}
            onVerFicha={(programaId, trabajoId) => setActual({ ...actual, vista: 'ficha', programaId, trabajoId })} />
        )}
        {pantalla === 'procesos' && actual?.vista === 'mejora' && (
          <MejoraProceso key={actual.programaId} id={actual.id} programaId={actual.programaId} />
        )}
        {pantalla === 'procesos' && actual?.vista === 'ficha' && (
          <ToolSheet key={`f-${actual.programaId}-${actual.trabajoId}`} id={actual.id}
            programaInicial={actual.programaId} trabajoInicial={actual.trabajoId}
            onVerEnCodigo={(programaId, trabajoId) => setActual({ ...actual, vista: 'codigo', programaId, trabajoId })} />
        )}
      </main>
    </div>
  );
}
