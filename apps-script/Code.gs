/**
 * Tracker de Insumos · conexión entre la página web y el Google Sheet.
 *
 * Cómo instalarlo (una sola vez):
 * 1. Abre el Google Sheet "Tracker de Insumos – Recibo".
 * 2. Menú Extensiones > Apps Script. Borra lo que haya y pega este archivo completo.
 * 3. Cambia el PIN de abajo por uno tuyo y guarda.
 * 4. Implementar > Nueva implementación > tipo "Aplicación web".
 *      Ejecutar como: Yo.   Quién tiene acceso: Cualquier persona.
 * 5. Autoriza los permisos y copia la URL que termina en /exec.
 * 6. En la página web, botón "Conexión": pega la URL y el PIN.
 *
 * Si después cambias este código: Implementar > Administrar implementaciones >
 * editar (lápiz) > Versión: "Nueva versión". Así la URL no cambia.
 */

const PIN = 'CAMBIA-ESTE-PIN';
const SHEET_ID = '1-myznLX0wBybbPPORW5L5dc1yBQH9NolIdsQ3hBgw1Y';

const INV = { name: 'Inventario', firstRow: 7 };
const LOGS = {
  recibo:  { name: 'Recibos',  firstRow: 5, lastPrefilled: 304 },
  consumo: { name: 'Consumos', firstRow: 5, lastPrefilled: 304 }
};

function doGet(e) {
  return handle_(() => {
    checkPin_(e.parameter.pin);
    if ((e.parameter.action || 'data') !== 'data') throw new Error('Acción no válida');
    return readAll_();
  });
}

function doPost(e) {
  return handle_(() => {
    const body = JSON.parse(e.postData.contents || '{}');
    checkPin_(body.pin);
    if (body.action !== 'add') throw new Error('Acción no válida');
    return addMovement_(body.tipo, body.datos || {});
  });
}

/* ---------- lectura ---------- */

function readAll_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  const inv = ss.getSheetByName(INV.name);
  const last = inv.getLastRow();
  const items = [];
  if (last >= INV.firstRow) {
    inv.getRange(INV.firstRow, 1, last - INV.firstRow + 1, 16).getValues().forEach(r => {
      if (!r[3]) return; // filas de marca no tienen código
      items.push({
        prioridad: r[1], marca: r[2], codigo: String(r[3]).trim(), insumo: r[4], descripcion: r[5],
        unidad: r[6], stockInicial: num_(r[7]), minimo: num_(r[11]), costo: num_(r[14])
      });
    });
  }
  return { items, recibos: readLog_(ss, 'recibo'), consumos: readLog_(ss, 'consumo') };
}

function readLog_(ss, tipo) {
  const cfg = LOGS[tipo];
  const sh = ss.getSheetByName(cfg.name);
  const last = sh.getLastRow();
  if (last < cfg.firstRow) return [];
  const out = [];
  sh.getRange(cfg.firstRow, 1, last - cfg.firstRow + 1, 10).getValues().forEach(r => {
    if (!r[3]) return;
    const base = { fecha: iso_(r[0]), codigo: String(r[3]).trim(), cantidad: num_(r[6]), observaciones: r[9] };
    if (tipo === 'recibo') out.push(Object.assign(base, { factura: r[1], proveedor: r[2], recibio: r[8] }));
    else out.push(Object.assign(base, { orden: r[1], tipo: r[2], responsable: r[8] }));
  });
  return out;
}

/* ---------- escritura ---------- */

function addMovement_(tipo, d) {
  const cfg = LOGS[tipo];
  if (!cfg) throw new Error('Tipo no válido');
  const cantidad = Number(d.cantidad);
  if (!d.fecha || !d.codigo || !(cantidad > 0)) throw new Error('Faltan fecha, código o cantidad');

  const ss = SpreadsheetApp.openById(SHEET_ID);
  const codigos = readAll_().items.map(i => i.codigo);
  if (codigos.indexOf(String(d.codigo).trim()) < 0) throw new Error('El código ' + d.codigo + ' no existe en Inventario');

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ss.getSheetByName(cfg.name);
    const row = nextFreeRow_(sh, cfg);
    const fecha = new Date(d.fecha + 'T12:00:00');
    const b = tipo === 'recibo' ? d.factura : d.orden;
    const c = tipo === 'recibo' ? d.proveedor : d.tipo;
    const i = tipo === 'recibo' ? d.recibio : d.responsable;
    sh.getRange(row, 1, 1, 4).setValues([[fecha, clean_(b), clean_(c), String(d.codigo).trim()]]);
    sh.getRange(row, 7).setValue(cantidad);
    sh.getRange(row, 9, 1, 2).setValues([[clean_(i), clean_(d.observaciones)]]);
    return { fila: row };
  } finally {
    lock.releaseLock();
  }
}

// Primera fila libre (columnas A a D vacías). Si ya pasó de las filas con fórmulas, copia las fórmulas.
function nextFreeRow_(sh, cfg) {
  const last = Math.max(sh.getLastRow(), cfg.firstRow);
  const vals = sh.getRange(cfg.firstRow, 1, last - cfg.firstRow + 1, 4).getValues();
  for (let k = 0; k < vals.length; k++) {
    if (vals[k].every(v => v === '' || v === null)) return cfg.firstRow + k;
  }
  const row = last + 1;
  if (sh.getMaxRows() < row) sh.insertRowsAfter(sh.getMaxRows(), 50);
  sh.getRange(row - 1, 5, 1, 2).copyTo(sh.getRange(row, 5, 1, 2));
  sh.getRange(row - 1, 8).copyTo(sh.getRange(row, 8));
  return row;
}

/* ---------- utilidades ---------- */

function handle_(fn) {
  let out;
  try { out = Object.assign({ ok: true }, fn()); }
  catch (err) { out = { ok: false, error: err.message }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function checkPin_(pin) {
  if (String(pin || '') !== PIN) throw new Error('PIN incorrecto');
}

function num_(v) { const n = Number(v); return isNaN(n) ? 0 : n; }

function iso_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'America/Mexico_City', 'yyyy-MM-dd');
  return v ? String(v) : '';
}

// Evita que un texto empiece con = + - @ y se interprete como fórmula.
function clean_(v) {
  const s = v == null ? '' : String(v).trim();
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
