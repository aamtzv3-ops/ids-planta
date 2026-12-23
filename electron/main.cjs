const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config();

// Nombres de las tablas existentes en la base de datos (cámbialos aquí si difieren)
const TABLA_CATALOGO = 'catalogoherramientas'; // columnas: Codigo, Descripcion
const TABLA_MAQUINAS = 'maquinas';             // columnas: Maquina, TipoMaquina

// Metales válidos (para los IDs y para las condiciones de corte)
const METALES = ['BRONCE', 'ALUMINIO', 'HIERRO'];

// Operaciones válidas para un programa de código
const OPERACIONES = [305, 310, 320, 330, 340, 350, 360];

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  connectionLimit: 5
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1400, height: 900,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs') }
  });
  process.env.VITE_DEV ? win.loadURL('http://localhost:5173')
                       : win.loadFile(path.join(__dirname, '../dist/index.html'));
}
app.whenReady().then(createWindow);

ipcMain.handle('ids:list', async () => {
  const [rows] = await pool.query('SELECT id_numero, nombre, metal FROM ids ORDER BY id_numero');
  return rows;
});
ipcMain.handle('codigo:list', async (_, idNumero) => {
  const [rows] = await pool.query('SELECT * FROM programas_codigo WHERE id_numero=? ORDER BY operacion IS NULL, operacion, id', [idNumero]);
  return rows;
});

// Versión ligera (sin el texto del código) para armar el árbol de operaciones
ipcMain.handle('codigo:resumen', async (_, idNumero) => {
  const [rows] = await pool.query(
    'SELECT * FROM programas_codigo WHERE id_numero=? ORDER BY operacion IS NULL, operacion, id', [idNumero]);
  return rows.map(({ id, nombre, operacion, maquina, maquina_modelo, actualizado, creado }) =>
    ({ id, nombre, operacion, maquina, maquina_modelo, fecha: actualizado ?? creado ?? null }));
});
// Lista los trabajos de UN programa (código) con sus herramientas
ipcMain.handle('trabajos:list', async (_, idNumero, programaId) => {
  const params = [idNumero];
  let filtroPrograma = '';
  if (programaId != null) { filtroPrograma = 'AND t.programa_id = ?'; params.push(programaId); }
  const [rows] = await pool.query(
    `SELECT t.*, th.id AS th_id, th.herramienta_codigo, th.rol
       FROM trabajos t
       LEFT JOIN trabajo_herramientas th ON th.trabajo_id = t.id
      WHERE t.id_numero=? ${filtroPrograma}
      ORDER BY t.categoria, t.orden, th.id`, params);

  // Descripción de cada herramienta, tomada del catálogo
  const codigos = [...new Set(rows.map(r => r.herramienta_codigo).filter(Boolean))];
  if (codigos.length) {
    const [cat] = await pool.query(
      `SELECT Codigo, Descripcion FROM ${TABLA_CATALOGO} WHERE Codigo IN (?)`, [codigos]);
    const nombres = new Map(cat.map(c => [String(c.Codigo).trim(), String(c.Descripcion).trim()]));
    for (const r of rows) r.herramienta_nombre = nombres.get(String(r.herramienta_codigo ?? '').trim()) ?? null;
  }
  return rows;
});

// Nombre opcional del trabajo (máx. 25 caracteres); vacío = sin nombre
const nombreTrabajo = (t) => String(t ?? '').trim().slice(0, 25) || null;

// Devuelve "DESBASTE 1" si las líneas chocan con otro trabajo del mismo programa
async function trabajoEnConflicto(conn, programaId, ini, fin, excluirId = 0) {
  const [r] = await conn.query(
    `SELECT categoria, orden FROM trabajos
      WHERE programa_id = ? AND id <> ? AND linea_inicio IS NOT NULL
        AND linea_inicio <= ? AND linea_fin >= ? LIMIT 1`,
    [programaId, excluirId, fin, ini]);
  return r[0] ? `${r[0].categoria} ${r[0].orden}` : null;
}

ipcMain.handle('trabajos:crear', async (_, { idNumero, programaId, categoria, etiqueta, lineaInicio, lineaFin, herramientas }) => {
  if (!programaId) throw new Error('Elige primero el programa (código) al que pertenece el trabajo');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (lineaInicio != null) {
      const choque = await trabajoEnConflicto(conn, programaId, lineaInicio, lineaFin);
      if (choque) throw new Error(`Esas líneas ya pertenecen a ${choque}`);
    }
    // El número de orden se cuenta dentro de ESE programa (DESBASTE 1, 2… por código)
    const [[{ sig }]] = await conn.query(
      'SELECT COALESCE(MAX(orden),0)+1 AS sig FROM trabajos WHERE programa_id=? AND categoria=?',
      [programaId, categoria]);
    const [r] = await conn.query(
      'INSERT INTO trabajos (id_numero,categoria,orden,etiqueta,programa_id,linea_inicio,linea_fin) VALUES (?,?,?,?,?,?,?)',
      [idNumero, categoria, sig, nombreTrabajo(etiqueta), programaId, lineaInicio ?? null, lineaFin ?? null]);
    for (const h of herramientas ?? [])
      await conn.query('INSERT INTO trabajo_herramientas (trabajo_id,herramienta_codigo,rol) VALUES (?,?,?)',
        [r.insertId, h.codigo, h.rol]);
    await conn.commit();
    return { id: r.insertId, orden: sig };
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
});

// Asigna (o mueve) un rango de líneas de código a un trabajo que ya existe
ipcMain.handle('trabajos:asignarCodigo', async (_, { trabajoId, lineaInicio, lineaFin, etiqueta }) => {
  const [t] = await pool.query('SELECT programa_id FROM trabajos WHERE id=?', [trabajoId]);
  if (!t.length || !t[0].programa_id) throw new Error('El trabajo no pertenece a ningún programa');
  const choque = await trabajoEnConflicto(pool, t[0].programa_id, lineaInicio, lineaFin, trabajoId);
  if (choque) throw new Error(`Esas líneas ya pertenecen a ${choque}`);
  // Si se escribió un nombre se actualiza; si se deja vacío se conserva el que ya tenía
  await pool.query('UPDATE trabajos SET linea_inicio=?, linea_fin=?, etiqueta=COALESCE(?, etiqueta) WHERE id=?',
    [lineaInicio, lineaFin, nombreTrabajo(etiqueta), trabajoId]);
  return true;
});

ipcMain.handle('trabajos:eliminar', async (_, trabajoId) => {
  await pool.query('DELETE FROM trabajo_herramientas WHERE trabajo_id=?', [trabajoId]);
  await pool.query('DELETE FROM trabajos WHERE id=?', [trabajoId]);
  return true;
});
ipcMain.handle('trabajos:quitarHerramienta', async (_, thId) => {
  await pool.query('DELETE FROM trabajo_herramientas WHERE id=?', [thId]);
  return true;
});

ipcMain.handle('herramientas:buscar', async (_, texto) => {
  const palabras = String(texto).trim().split(/\s+/).filter(Boolean).slice(0, 6);
  if (!palabras.length) return [];
  // Cada palabra debe aparecer en el código o en la descripción (ej. "broca 8.5 carburo")
  const filtro = palabras.map(() => '(Codigo LIKE ? OR Descripcion LIKE ?)').join(' AND ');
  const params = palabras.flatMap(p => [`%${p}%`, `%${p}%`]);
  const [rows] = await pool.query(
    `SELECT Codigo AS codigo, TRIM(Descripcion) AS nombre FROM ${TABLA_CATALOGO}
      WHERE ${filtro} ORDER BY Codigo LIMIT 60`, params);
  return rows;
});

// Máquinas registradas (para elegir en qué máquina se hizo el programa)
ipcMain.handle('maquinas:list', async () => {
  const [rows] = await pool.query(
    `SELECT Maquina AS maquina, TipoMaquina AS modelo FROM ${TABLA_MAQUINAS}
      ORDER BY CAST(Maquina AS UNSIGNED), Maquina`);
  return rows;
});


ipcMain.handle('ids:crear', async (_, { numero, nombre, metal }) => {
  if (!METALES.includes(metal)) throw new Error('Elige el metal del ID');
  await pool.query('INSERT INTO ids (id_numero, nombre, metal) VALUES (?,?,?)', [numero, nombre, metal]);
  return true;
});
ipcMain.handle('codigo:crear', async (_, { idNumero, nombre, operacion, tipo, maquina, contenido }) => {
  if (!OPERACIONES.includes(Number(operacion))) throw new Error('Operación no válida: ' + operacion);
  const [m] = await pool.query(
    `SELECT TipoMaquina FROM ${TABLA_MAQUINAS} WHERE Maquina = ?`, [maquina]);
  if (!m.length) throw new Error('La máquina "' + maquina + '" no existe en la base de datos');
  const [r] = await pool.query(
    `INSERT INTO programas_codigo (id_numero,nombre,operacion,maquina_tipo,maquina,maquina_modelo,contenido)
     VALUES (?,?,?,?,?,?,?)`,
    [idNumero, nombre, Number(operacion), tipo, maquina, m[0].TipoMaquina, contenido]);
  return r.insertId;
});

ipcMain.handle('trabajos:agregarHerramientas', async (_, { trabajoId, herramientas }) => {
  for (const h of herramientas)
    await pool.query('INSERT INTO trabajo_herramientas (trabajo_id,herramienta_codigo,rol) VALUES (?,?,?)',
      [trabajoId, h.codigo, h.rol]);
  return true;
});

// ---------- Catálogo: alta y edición de herramientas ----------
ipcMain.handle('herramientas:existe', async (_, codigo) => {
  const c = String(codigo ?? '').trim();
  if (!c) return null;
  const [r] = await pool.query(
    `SELECT TRIM(Descripcion) AS nombre FROM ${TABLA_CATALOGO} WHERE TRIM(Codigo) = ? LIMIT 1`, [c]);
  return r.length ? r[0].nombre : null;
});

function validarHerramienta(codigo, descripcion) {
  const c = String(codigo ?? '').trim().toUpperCase();
  const d = String(descripcion ?? '').trim();
  if (!c || !d) throw new Error('Falta el código o el nombre de la herramienta');
  if (/\s/.test(c)) throw new Error('El código no debe llevar espacios');
  if (c.length > 50) throw new Error('El código admite máximo 50 caracteres');
  if (d.length > 255) throw new Error('El nombre admite máximo 255 caracteres');
  return { c, d };
}

ipcMain.handle('herramientas:crear', async (_, { codigo, descripcion }) => {
  const { c, d } = validarHerramienta(codigo, descripcion);
  const [ya] = await pool.query(
    `SELECT TRIM(Descripcion) AS nombre FROM ${TABLA_CATALOGO} WHERE TRIM(Codigo) = ? LIMIT 1`, [c]);
  if (ya.length) throw new Error(`Ya está dada de alta: ${c} – ${ya[0].nombre}`);
  try {
    await pool.query(`INSERT INTO ${TABLA_CATALOGO} (Codigo, Descripcion) VALUES (?, ?)`, [c, d]);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new Error(`Ya está dada de alta: ${c}`);
    throw e;
  }
  return { codigo: c };
});

ipcMain.handle('herramientas:editar', async (_, { codigo, descripcion }) => {
  const { c, d } = validarHerramienta(codigo, descripcion);
  const [r] = await pool.query(
    `UPDATE ${TABLA_CATALOGO} SET Descripcion = ? WHERE TRIM(Codigo) = ?`, [d, c]);
  if (!r.affectedRows) throw new Error(`La herramienta ${c} no existe en el catálogo`);
  return true;
});

// ---------- Condiciones de corte (una fila por herramienta, todos los campos opcionales) ----------
// clave: [nombre, decimales permitidos]
const CAMPOS_COND = {
  sfm_min: ['Velocidad de corte mínima (SFM)', 0],
  sfm_max: ['Velocidad de corte máxima (SFM)', 0],
  ipr_min: ['Avance mínimo (IPR)', 5],
  ipr_max: ['Avance máximo (IPR)', 5],
  ipt_min: ['Avance mínimo por diente (IPT)', 5],
  ipt_max: ['Avance máximo por diente (IPT)', 5],
  ap_min: ['Profundidad de corte mínima (AP)', 5],
  ap_max: ['Profundidad de corte máxima (AP)', 5],
  diametro: ['Diámetro de la herramienta', 3],
};

function numeroCond(valor, nombre, dec) {
  if (valor === null || valor === undefined || String(valor).trim() === '') return null;
  const t = String(valor).trim().replace(',', '.');
  const re = dec === 0 ? /^\d{1,9}$/ : new RegExp(`^\\d{1,${10 - dec}}(\\.\\d{1,${dec}})?$`);
  if (!re.test(t)) throw new Error(`${nombre}: valor no válido (${dec === 0 ? 'solo números enteros' : `hasta ${dec} decimales`})`);
  return t;
}

function validarMetal(metal) {
  if (!METALES.includes(metal)) throw new Error('Elige el metal de las condiciones de corte');
  return metal;
}

// Metales para los que esta herramienta ya tiene condiciones guardadas
ipcMain.handle('condiciones:resumen', async (_, codigo) => {
  const [r] = await pool.query('SELECT metal FROM condiciones_corte WHERE herramienta_codigo = ?', [String(codigo ?? '').trim()]);
  return r.map(x => x.metal);
});

ipcMain.handle('condiciones:get', async (_, codigo, metal) => {
  const [r] = await pool.query(
    'SELECT * FROM condiciones_corte WHERE herramienta_codigo = ? AND metal = ?',
    [String(codigo ?? '').trim(), validarMetal(metal)]);
  return r[0] ?? null;
});

ipcMain.handle('condiciones:guardar', async (_, { codigo, metal, valores }) => {
  const c = String(codigo ?? '').trim();
  validarMetal(metal);
  const [existe] = await pool.query(`SELECT 1 FROM ${TABLA_CATALOGO} WHERE TRIM(Codigo) = ? LIMIT 1`, [c]);
  if (!existe.length) throw new Error(`La herramienta ${c} no existe en el catálogo`);

  const claves = Object.keys(CAMPOS_COND);
  const v = {};
  for (const k of claves) v[k] = numeroCond(valores?.[k], CAMPOS_COND[k][0], CAMPOS_COND[k][1]);
  for (const base of ['sfm', 'ipr', 'ipt', 'ap']) {
    const mn = v[`${base}_min`], mx = v[`${base}_max`];
    if (mn !== null && mx !== null && Number(mn) > Number(mx))
      throw new Error(`${CAMPOS_COND[`${base}_min`][0]}: el mínimo no puede ser mayor que el máximo`);
  }

  // Todo vacío = quitar las condiciones de esa herramienta para ese metal
  if (claves.every(k => v[k] === null)) {
    await pool.query('DELETE FROM condiciones_corte WHERE herramienta_codigo = ? AND metal = ?', [c, metal]);
    return { eliminado: true };
  }
  await pool.query(
    `INSERT INTO condiciones_corte (herramienta_codigo, metal, ${claves.join(',')})
     VALUES (?, ?, ${claves.map(() => '?').join(',')})
     ON DUPLICATE KEY UPDATE ${claves.map(k => `${k} = VALUES(${k})`).join(', ')}`,
    [c, metal, ...claves.map(k => v[k])]);
  return { guardado: true };
});

// ---------- Mejora de proceso: las 2 tablas (actual / mejorada) de cada código ----------
const TABLAS_MEJORA = ['ACTUAL', 'MEJORADA'];

ipcMain.handle('mejora:get', async (_, programaId) => {
  const [r] = await pool.query('SELECT tabla, datos FROM mejora_proceso WHERE programa_id = ?', [programaId]);
  const salida = {};
  for (const f of r) {
    try { salida[f.tabla] = JSON.parse(f.datos); } catch { salida[f.tabla] = null; }
  }
  return salida;
});

ipcMain.handle('mejora:guardar', async (_, { programaId, tabla, datos }) => {
  if (!TABLAS_MEJORA.includes(tabla)) throw new Error('Tabla no válida: ' + tabla);
  const json = JSON.stringify(datos ?? { filas: [], fin: '' });
  if (json.length > 2000000) throw new Error('La tabla es demasiado grande para guardarse');
  await pool.query(
    `INSERT INTO mejora_proceso (programa_id, tabla, datos) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE datos = VALUES(datos)`, [programaId, tabla, json]);
  return true;
});

