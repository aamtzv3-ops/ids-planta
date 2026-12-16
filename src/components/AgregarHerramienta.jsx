import { useEffect, useState } from 'react';
import BuscadorHerramientas from './BuscadorHerramientas';
import { mensajeError } from '../utils';

export default function AgregarHerramienta() {
  const [modo, setModo] = useState('nueva'); // 'nueva' | 'editar'
  const [codigo, setCodigo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [existente, setExistente] = useState(null); // nombre si el código ya está dado de alta
  const [aviso, setAviso] = useState(null); // { tipo: 'ok' | 'error', texto }
  const [recarga, setRecarga] = useState(0);

  // Mientras se escribe un código nuevo, avisa si ya existe
  useEffect(() => {
    if (modo !== 'nueva' || codigo.length < 4) { setExistente(null); return; }
    let cancelado = false;
    const t = setTimeout(async () => {
      try {
        const nombre = await window.api.existeHerramienta(codigo);
        if (!cancelado) setExistente(nombre);
      } catch { if (!cancelado) setExistente(null); }
    }, 300);
    return () => { cancelado = true; clearTimeout(t); };
  }, [codigo, modo]);

  const nueva = () => { setModo('nueva'); setCodigo(''); setDescripcion(''); setExistente(null); };

  const editarEsta = (h) => {
    setModo('editar'); setCodigo(h.codigo); setDescripcion(h.nombre ?? ''); setAviso(null);
  };

  const guardar = async () => {
    try {
      if (modo === 'nueva') {
        const r = await window.api.crearHerramienta({ codigo, descripcion });
        setAviso({ tipo: 'ok', texto: `Se agregó ${r.codigo} al catálogo.` });
        nueva();
      } else {
        await window.api.editarHerramienta({ codigo, descripcion });
        setAviso({ tipo: 'ok', texto: `Se actualizó el nombre de ${codigo}.` });
        nueva();
      }
      setRecarga(n => n + 1);
    } catch (e) { setAviso({ tipo: 'error', texto: mensajeError(e) }); }
  };

  const puedeGuardar = codigo.trim() && descripcion.trim() && !(modo === 'nueva' && existente);

  return (
    <div className="herr-layout">
      <section className="panel">
        <h3>{modo === 'nueva' ? 'Agregar herramienta nueva' : 'Editar herramienta'}</h3>

        <label className="campo">
          <span>Código</span>
          <input className="input mono" maxLength={50} value={codigo} readOnly={modo === 'editar'}
                 placeholder="HC0401060783"
                 onChange={e => setCodigo(e.target.value.toUpperCase().replace(/\s/g, ''))} />
        </label>
        {modo === 'editar' && <small className="ayuda">El código no se puede cambiar: está ligado a trabajos y condiciones de corte.</small>}
        {modo === 'nueva' && existente && (
          <div className="alerta">
            Ya está dada de alta: <b>{existente}</b>{' '}
            <button className="btn ghost mini" onClick={() => editarEsta({ codigo, nombre: existente })}>Editarla</button>
          </div>
        )}

        <label className="campo">
          <span>Nombre</span>
          <input className="input" maxLength={255} value={descripcion} placeholder="INS.P/FRESADO.DIAMANTE HSG0022"
                 onChange={e => setDescripcion(e.target.value)} />
        </label>

        <div className="form-inline">
          <button className="btn primary" disabled={!puedeGuardar} onClick={guardar}>
            {modo === 'nueva' ? 'Agregar al catálogo' : 'Guardar cambios'}
          </button>
          {modo === 'editar' && <button className="btn ghost" onClick={nueva}>Cancelar</button>}
        </div>
        {aviso && <div className={aviso.tipo === 'ok' ? 'aviso-ok' : 'alerta'}>{aviso.texto}</div>}
      </section>

      <section className="panel">
        <h3>Catálogo: busca una herramienta para editarla</h3>
        <BuscadorHerramientas onElegir={editarEsta} elegido={modo === 'editar' ? codigo : null} recarga={recarga} />
      </section>
    </div>
  );
}
