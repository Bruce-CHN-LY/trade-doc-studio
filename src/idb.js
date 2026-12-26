// Storage adapter for per-order file archive:
// - In Tauri 2 desktop mode: stores real files under <dataRoot>/<YYYY>/<folder>/<01..04>/ and indexes in SQLite.
// - In browser/E2E mode: transparently falls back to IndexedDB (or in-memory Map).
const IDB_NAME = 'export_doc_studio_files_v1', IDB_STORE = 'attachments';
let idbPromise = null;
const memFiles = new Map();

function openFilesDb() {
  if (idbPromise) return idbPromise;
  idbPromise = new Promise((resolve) => {
    try {
      if (!window.indexedDB) { resolve(null); return; }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          const store = db.createObjectStore(IDB_STORE, { keyPath: 'id' });
          store.createIndex('orderId', 'orderId', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  return idbPromise;
}

async function idbPutFile(rec, orderMeta = null) {
  if (typeof desk !== 'undefined' && desk.isDesktop() && desk.configured) {
    const bytes = new Uint8Array(await rec.blob.arrayBuffer());
    const meta = orderMeta || currentOrderMeta();
    meta.id = rec.orderId || meta.id;
    const saved = await desk.saveOrderFile(meta, rec.category, rec.name, bytes, rec.type || 'application/octet-stream');
    return saved || rec;
  }
  const db = await openFilesDb();
  if (!db) { memFiles.set(rec.id, rec); return rec; }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(rec);
    tx.oncomplete = () => resolve(rec);
    tx.onerror = () => reject(tx.error || Error('保存附件失败'));
  });
}

async function idbListOrderFiles(orderId) {
  if (!orderId) return [];
  if (typeof desk !== 'undefined' && desk.isDesktop() && desk.configured) {
    const list = await desk.listOrderFiles(orderId);
    return Array.isArray(list) ? list : [];
  }
  const db = await openFilesDb();
  if (!db) return [...memFiles.values()].filter(x => x.orderId === orderId).sort((a, b) => (b.uploadedAt || '').localeCompare(a.uploadedAt || ''));
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const idx = tx.objectStore(IDB_STORE).index('orderId');
      const req = idx.getAll(orderId);
      req.onsuccess = () => resolve((req.result || []).sort((a, b) => (b.uploadedAt || '').localeCompare(a.uploadedAt || '')));
      req.onerror = () => resolve([]);
    } catch { resolve([]); }
  });
}

async function idbGetFile(id) {
  if (typeof desk !== 'undefined' && desk.isDesktop() && desk.configured) {
    return await desk.readOrderFile(id);
  }
  const db = await openFilesDb();
  if (!db) return memFiles.get(id) || null;
  return new Promise((resolve) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => resolve(null);
  });
}

async function idbDeleteFile(id) {
  if (typeof desk !== 'undefined' && desk.isDesktop() && desk.configured) {
    await desk.deleteOrderFile(id);
    return;
  }
  const db = await openFilesDb();
  if (!db) { memFiles.delete(id); return; }
  return new Promise((resolve) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

async function idbDeleteOrderFiles(orderId) {
  const list = await idbListOrderFiles(orderId);
  for (const f of list) await idbDeleteFile(f.id);
}

async function idbCountAllByOrder() {
  if (typeof desk !== 'undefined' && desk.isDesktop() && desk.configured) {
    const counts = await desk.countAllOrderFiles();
    return counts && typeof counts === 'object' ? counts : {};
  }
  const counts = {};
  const db = await openFilesDb();
  if (!db) {
    for (const f of memFiles.values()) counts[f.orderId] = (counts[f.orderId] || 0) + 1;
    return counts;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req2 = tx.objectStore(IDB_STORE).getAll();
      req2.onsuccess = () => {
        for (const f of (req2.result || [])) counts[f.orderId] = (counts[f.orderId] || 0) + 1;
        resolve(counts);
      };
      req2.onerror = () => resolve(counts);
    } catch { resolve(counts); }
  });
}

function fmtBytes(b) {
  const n = Number(b) || 0;
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
  return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
}

const ARCHIVE_CATS = [
  { id: 'docs', label: '01_单证文件', short: '单证文件', desc: '导出的 QT / PI / CI / PL（PDF、Word、Excel）', icon: 'FileCheck2' },
  { id: 'contract', label: '02_客户合同', short: '客户合同', desc: '客户 PO、回签合同 / PI 扫描件', icon: 'Briefcase' },
  { id: 'customs', label: '03_报关资料', short: '报关资料', desc: '报关单、放行条、委托书、申报要素', icon: 'ShieldCheck' },
  { id: 'other', label: '04_其他附件', short: '其他附件', desc: '提单 B/L、水单、验货照、保险单、产地证', icon: 'Paperclip' }
];

function sanitizePathSeg(s) {
  return clean(s).replace(/[\\/:*?"<>|\r\n]+/g, '_').replace(/\s+/g, '_').slice(0, 48).replace(/^_+|_+$/g, '') || 'UNNAMED';
}
function orderFolderName(order) {
  const datePart = String(order?.createdAt || order?.savedAt || todayStr()).slice(0, 10);
  const noPart = sanitizePathSeg(order?.contractNo || order?.params?.[19] || order?.params?.[24] || order?.params?.[31] || 'DRAFT');
  const custPart = sanitizePathSeg(order?.customerName || order?.params?.[15] || 'CLIENT');
  return datePart + '_' + noPart + '_' + custPart;
}
function orderFolderPath(order) {
  const yr = String(order?.createdAt || order?.savedAt || todayStr()).slice(0, 4) || String(new Date().getFullYear());
  const root = (typeof desk !== 'undefined' && desk.dataRoot) ? desk.dataRoot.replace(/[\\/]+$/, '') : '外贸订单档案';
  const sep = root.includes('\\') ? '\\' : '/';
  return root + sep + yr + sep + orderFolderName(order) + sep;
}
