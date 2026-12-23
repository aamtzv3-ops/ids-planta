// Cálculos de la página "Mejora de proceso"

const esNum = (x) => typeof x === 'number' && Number.isFinite(x);

// Texto -> número (acepta coma). Vacío = null, inválido = NaN
export function num(v) {
  const t = String(v ?? '').trim().replace(',', '.');
  if (t === '') return null;
  return Number(t);
}

// "mm:ss" o "h:mm:ss" -> segundos. Vacío = null, inválido = NaN
export function aSegundos(texto) {
  const t = String(texto ?? '').trim();
  if (t === '') return null;
  const partes = t.split(':');
  if (partes.length < 2 || partes.length > 3 || partes.some(p => !/^\d+$/.test(p))) return NaN;
  const n = partes.map(Number);
  const [h, m, s] = n.length === 3 ? n : [0, ...n];
  if (s >= 60 || (n.length === 3 && m >= 60)) return NaN;
  return h * 3600 + m * 60 + s;
}

// 0.00500 -> "0.005" ; 12.000 -> "12"
export function limpiarDecimales(v) {
  if (v === null || v === undefined || v === '') return '';
  const s = String(v);
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
}

// Rango "mín - máx" tal como están guardados en la herramienta
export function textoRango(min, max) {
  const a = limpiarDecimales(min), b = limpiarDecimales(max);
  if (!a && !b) return '—';
  return `${a} - ${b}`.trim();
}

export function fmt(x, dec = 1) {
  if (!esNum(x)) return '—';
  return x.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: dec });
}

// Rango de IPR de una fila. Si la herramienta tiene IPT guardados y se eligió el número
// de dientes, el IPR sale de multiplicar los IPT mín y máx por los dientes.
export function rangoIpr(rangos, dientes) {
  const z = num(dientes);
  const tieneIpt = !!(rangos?.iptMin || rangos?.iptMax);
  if (tieneIpt && esNum(z) && z > 0) {
    const por = (v) => { const x = num(v); return esNum(x) ? limpiarDecimales((x * z).toFixed(5)) : ''; };
    return { min: por(rangos.iptMin), max: por(rangos.iptMax), desdeIpt: true, tieneIpt };
  }
  return { min: rangos?.iprMin ?? '', max: rangos?.iprMax ?? '', desdeIpt: false, tieneIpt };
}

// Calcula cada fila de una tabla. La duración usa el minuto de la fila siguiente
// (o el "Fin" de la tabla en la última fila) menos el cambio de herramienta.
export function calcularTabla(filas, fin) {
  const seg = filas.map(f => aSegundos(f.minuto));
  const finSeg = aSegundos(fin);

  const calculos = filas.map((f, i) => {
    const sfm = num(f.sfmActual), ipr = num(f.iprActual), pas = num(f.pasadas);
    const lc = num(f.lc), dia = num(f.diametro), cambio = num(f.cambio);

    // RPM = (SFM actual × 12) / (π × diámetro)
    const rpm = esNum(sfm) && esNum(dia) && dia > 0 ? (sfm * 12) / (Math.PI * dia) : null;
    // VF = RPM × IPR actual
    const vf = esNum(rpm) && esNum(ipr) ? rpm * ipr : null;
    // Tiempo de maquinado (segundos) = pasadas × LC / VF, pasado de minutos a segundos
    const tiempo = esNum(vf) && vf > 0 && esNum(pas) && esNum(lc) ? ((pas * lc) / vf) * 60 : null;

    const siguiente = i < filas.length - 1 ? seg[i + 1] : finSeg;
    const duracion = esNum(seg[i]) && esNum(siguiente) ? siguiente - seg[i] - (esNum(cambio) ? cambio : 0) : null;

    return { rpm, vf, tiempo, duracion, minutoInvalido: Number.isNaN(seg[i]) };
  });

  const suma = (arr) => arr.filter(esNum).reduce((a, b) => a + b, 0);
  return {
    calculos,
    totales: {
      duracion: suma(calculos.map(c => c.duracion)),
      cambio: suma(filas.map(f => num(f.cambio))),
      tiempo: suma(calculos.map(c => c.tiempo)),
    },
  };
}
