const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config();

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
  const [rows] = await pool.query('SELECT id_numero, nombre FROM ids ORDER BY id_numero');
  return rows;
});
ipcMain.handle('codigo:list', async (_, idNumero) => {
  const [rows] = await pool.query('SELECT * FROM programas_codigo WHERE id_numero=?', [idNumero]);
  return rows;
});
ipcMain.handle('trabajos:list', async (_, idNumero) => {
  const [rows] = await pool.query(
    `SELECT t.*, th.herramienta_codigo, th.rol, c.nombre AS herramienta_nombre
       FROM trabajos t
       LEFT JOIN trabajo_herramientas th ON th.trabajo_id = t.id
       LEFT JOIN catalogo_herramientas c ON c.codigo = th.herramienta_codigo
      WHERE t.id_numero=? ORDER BY t.categoria, t.orden, th.id`, [idNumero]);
  return rows;
});
ipcMain.handle('trabajos:crear', async (_, { idNumero, categoria, programaId, lineaInicio, lineaFin, herramientas }) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[{ sig }]] = await conn.query(
      'SELECT COALESCE(MAX(orden),0)+1 AS sig FROM trabajos WHERE id_numero=? AND categoria=?',
      [idNumero, categoria]);
    const [r] = await conn.query(
      'INSERT INTO trabajos (id_numero,categoria,orden,programa_id,linea_inicio,linea_fin) VALUES (?,?,?,?,?,?)',
      [idNumero, categoria, sig, programaId ?? null, lineaInicio ?? null, lineaFin ?? null]);
    for (const h of herramientas ?? [])
      await conn.query('INSERT INTO trabajo_herramientas (trabajo_id,herramienta_codigo,rol) VALUES (?,?,?)',
        [r.insertId, h.codigo, h.rol]);
    await conn.commit();
    return { id: r.insertId, orden: sig };
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
});

ipcMain.handle('herramientas:buscar', async (_, texto) => {
  const [rows] = await pool.query(
    'SELECT codigo, nombre FROM catalogo_herramientas WHERE codigo LIKE ? OR nombre LIKE ? LIMIT 50',
    [`%${texto}%`, `%${texto}%`]);
  return rows;
});

ipcMain.handle('ids:crear', async (_, { numero, nombre }) => {
  await pool.query('INSERT INTO ids (id_numero, nombre) VALUES (?,?)', [numero, nombre]);
  return true;
});
ipcMain.handle('codigo:crear', async (_, { idNumero, nombre, tipo, contenido }) => {
  const [r] = await pool.query(
    'INSERT INTO programas_codigo (id_numero,nombre,maquina_tipo,contenido) VALUES (?,?,?,?)',
    [idNumero, nombre, tipo, contenido]);
  return r.insertId;
});
ipcMain.handle('trabajos:agregarHerramientas', async (_, { trabajoId, herramientas }) => {
  for (const h of herramientas)
    await pool.query('INSERT INTO trabajo_herramientas (trabajo_id,herramienta_codigo,rol) VALUES (?,?,?)',
      [trabajoId, h.codigo, h.rol]);
  return true;
});
