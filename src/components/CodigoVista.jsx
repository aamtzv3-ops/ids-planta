import { useCallback, useEffect, useState } from 'react';
import CodeViewer from './CodeViewer';
import { agruparTrabajos } from '../utils';

function NuevoPrograma({ idNumero, onSaved, onCancel }) {
  const [nombre, setNombre] = useState('');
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
    if (!nombre.trim() || !contenido.trim() || !maquina) {
      setError('Falta el nombre, la máquina o el código.');
      return;
    }
    try {
      await window.api.crearCodigo({ idNumero, nombre: nombre.trim(), tipo, maquina, contenido });
      onSaved();
    } catch (e) { setError('No se pudo guardar: ' + e.message); }
  };

  return (
    <div className="panel nuevo-programa">
      <div className="form-inline">
        <input className="input" placeholder="Nombre (OP10 Centro)" value={nombre} onChange={e => setNombre(e.target.value)} />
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

export default function CodigoVista({ id }) {
  const [programas, setProgramas] = useState([]);
  const [trabajos, setTrabajos] = useState([]);
  const [activo, setActivo] = useState(null);
  const [agregando, setAgregando] = useState(false);

  const cargar = useCallback(async () => {
    const [p, t] = await Promise.all([
      window.api.listCodigo(id.id_numero),
      window.api.listTrabajos(id.id_numero),
    ]);
    setProgramas(p);
    setTrabajos(agruparTrabajos(t));
    setActivo(prev => (p.some(x => x.id === prev) ? prev : p[0]?.id ?? null));
  }, [id.id_numero]);

  useEffect(() => { cargar(); }, [cargar]);

  const programa = programas.find(p => p.id === activo);

  return (
    <div className="vista-codigo">
      <section>
        <div className="tabs">
          {programas.map(p => (
            <button key={p.id} className={`tab ${p.id === activo ? 'on' : ''}`} onClick={() => setActivo(p.id)}>
              {p.nombre} <small>{p.maquina ? `Máq. ${p.maquina}` : p.maquina_tipo}</small>
            </button>
          ))}
          <button className="tab mas" onClick={() => setAgregando(true)}>＋ Programa</button>
        </div>

        {agregando && (
          <NuevoPrograma idNumero={id.id_numero}
            onSaved={() => { setAgregando(false); cargar(); }} onCancel={() => setAgregando(false)} />
        )}

        {programa
          ? <>
              <p className="origen">
                Máquina de origen:{' '}
                {programa.maquina
                  ? <><b>{programa.maquina}</b> · <b>{programa.maquina_modelo}</b></>
                  : <i>no registrada</i>}
                {programa.maquina_tipo && <span className="chip">{programa.maquina_tipo === 'TORNO' ? 'Torno' : 'Centro de maquinado'}</span>}
              </p>
              <p className="ayuda">Click en una línea para seleccionarla; Shift + click para elegir un rango y asignarlo a un trabajo.</p>
              <CodeViewer key={programa.id} programa={programa} trabajos={trabajos} idNumero={id.id_numero} onSaved={cargar} />
            </>
          : !agregando && <p className="vacio">Este ID todavía no tiene código. Agrega el primer programa.</p>}
      </section>

      <aside className="panel lateral">
        <h3>Trabajos del ID</h3>
        {trabajos.length === 0 && <p className="vacio">Aún no hay trabajos asignados.</p>}
        {trabajos.map(t => (
          <div key={t.id} className="trabajo">
            <strong>{t.categoria} {t.orden}</strong>
            <small>{t.linea_inicio ? `Líneas ${t.linea_inicio}–${t.linea_fin}` : 'Sin código asignado'}</small>
            <small>{t.herramientas.length} herramienta(s)</small>
          </div>
        ))}
      </aside>
    </div>
  );
}
