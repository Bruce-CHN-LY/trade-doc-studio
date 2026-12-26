// Unified Desktop (Tauri 2) / Browser storage & native dialog bridge
// In Tauri 2 (withGlobalTauri: true), window.__TAURI__.core.invoke calls Rust commands directly.

const desk = {
  dataRoot: '',
  lastExportDir: '',
  dbPath: '',
  configured: false,
  os: 'web',
  autoArchiveOnExport: false,

  isDesktop() {
    return !!(window.__TAURI__ && window.__TAURI__.core && typeof window.__TAURI__.core.invoke === 'function');
  },

  async invoke(cmd, args = {}) {
    if (!this.isDesktop()) throw new Error('当前非桌面端环境');
    return await window.__TAURI__.core.invoke(cmd, args);
  },

  bytesToBase64(bytes) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < arr.length; i += chunk) {
      binary += String.fromCharCode.apply(null, arr.subarray(i, i + chunk));
    }
    return btoa(binary);
  },

  base64ToBytes(b64) {
    const bin = atob(b64 || '');
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  },

  async init() {
    if (!this.isDesktop()) return { configured: true, isDesktop: false, os: 'web' };
    try {
      const info = await this.invoke('get_app_status');
      this.dataRoot = info.dataRoot || '';
      this.lastExportDir = info.lastExportDir || '';
      this.dbPath = info.dbPath || '';
      this.configured = !!info.configured;
      this.os = info.os || 'desktop';
      this.autoArchiveOnExport = !!info.autoArchiveOnExport;
      return { ...info, isDesktop: true };
    } catch (err) {
      console.error('Failed to get desktop app status:', err);
      return { configured: false, isDesktop: true, error: String(err?.message || err) };
    }
  },

  async pickDataRoot() {
    const info = await this.invoke('pick_and_set_data_root');
    if (info && info.configured) {
      this.dataRoot = info.dataRoot || '';
      this.dbPath = info.dbPath || '';
      this.configured = true;
    }
    return info;
  },

  async useDefaultDataRoot() {
    const info = await this.invoke('use_default_data_root');
    if (info && info.configured) {
      this.dataRoot = info.dataRoot || '';
      this.dbPath = info.dbPath || '';
      this.configured = true;
    }
    return info;
  },

  async setAutoArchiveOnExport(enabled) {
    this.autoArchiveOnExport = !!enabled;
    if (this.isDesktop()) {
      await this.invoke('set_export_prefs', {
        lastExportDir: this.lastExportDir || null,
        autoArchiveOnExport: this.autoArchiveOnExport
      });
    }
  },

  async loadState() {
    if (!this.isDesktop() || !this.configured) return null;
    const raw = await this.invoke('load_workspace_state');
    return raw ? JSON.parse(raw) : null;
  },

  async saveState(stateObj) {
    if (!this.isDesktop() || !this.configured) return false;
    await this.invoke('save_workspace_state', { json: JSON.stringify(stateObj) });
    return true;
  },

  folderPayload(orderMeta) {
    const yr = String(orderMeta?.createdAt || orderMeta?.savedAt || todayStr()).slice(0, 4) || String(new Date().getFullYear());
    return {
      orderId: String(orderMeta?.id || 'draft'),
      year: yr,
      folderName: orderFolderName(orderMeta)
    };
  },

  async syncOrderFolder(orderSnap) {
    if (!this.isDesktop() || !this.configured) return null;
    const payload = this.folderPayload(orderSnap);
    return await this.invoke('sync_order_folder', {
      ...payload,
      orderJson: JSON.stringify(orderSnap, null, 2)
    });
  },

  async deleteOrderData(orderMeta) {
    if (!this.isDesktop() || !this.configured) return;
    const payload = this.folderPayload(orderMeta);
    await this.invoke('delete_order_record', { orderId: payload.orderId });
  },

  async listOrderFiles(orderId) {
    if (!this.isDesktop() || !this.configured || !orderId) return null;
    return await this.invoke('list_order_files', { orderId });
  },

  async countAllOrderFiles() {
    if (!this.isDesktop() || !this.configured) return null;
    return await this.invoke('count_all_order_files');
  },

  async saveOrderFile(orderMeta, category, name, bytes, mime = 'application/octet-stream') {
    const payload = this.folderPayload(orderMeta);
    return await this.invoke('save_order_file', {
      ...payload,
      category,
      fileName: name,
      mimeType: mime,
      contentBase64: this.bytesToBase64(bytes)
    });
  },

  async readOrderFile(fileId) {
    const res = await this.invoke('read_order_file', { fileId });
    if (!res) return null;
    const bytes = this.base64ToBytes(res.contentBase64);
    const blob = new Blob([bytes], { type: res.mimeType || 'application/octet-stream' });
    return { ...res, bytes, blob };
  },

  async deleteOrderFile(fileId) {
    await this.invoke('delete_order_file', { fileId });
  },

  async openOrderFolder(orderMeta) {
    if (!this.isDesktop() || !this.configured) {
      notify('桌面版支持一键在文件管理器打开真实文件夹');
      return;
    }
    const payload = this.folderPayload(orderMeta);
    await this.invoke('open_order_folder', payload);
  },

  async openDataRoot() {
    if (!this.isDesktop() || !this.configured) return;
    await this.invoke('open_data_root');
  },

  async exportWithDialog({ bytes, defaultName, mime, filterName, extensions, orderMeta = null, archiveToOrder = false }) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (!this.isDesktop()) {
      const blob = new Blob([arr], { type: mime });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = defaultName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return { saved: true, path: defaultName, archived: false };
    }
    const res = await this.invoke('save_file_dialog', {
      defaultName,
      filterName: filterName || '文件',
      extensions: extensions || [],
      contentBase64: this.bytesToBase64(arr)
    });
    if (!res || res.cancelled) return { saved: false, cancelled: true };
    if (res.parentDir) this.lastExportDir = res.parentDir;
    let archived = false;
    if (archiveToOrder && this.configured && orderMeta && orderMeta.id) {
      try {
        await this.saveOrderFile(orderMeta, 'docs', defaultName, arr, mime);
        archived = true;
      } catch (err) {
        console.warn('Auto archive failed:', err);
      }
    }
    return { saved: true, path: res.path, archived };
  }
};
