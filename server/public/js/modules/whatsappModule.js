'use strict';

const whatsappModule = {
  state: 'disconnected',
  sseSource: null,
  _pendingSendId: null,

  // ── Init ──────────────────────────────────────────────────────

  init() {
    this._fetchStatus();
    this._connectSSE();
  },

  async _fetchStatus() {
    try {
      const res = await api.get('/api/whatsapp/status');
      if (res.success) this._applyStatus(res.data);
    } catch (_) {}
  },

  _connectSSE() {
    if (this.sseSource) {
      try { this.sseSource.close(); } catch (_) {}
    }

    try {
      this.sseSource = api.createEventSource('/api/whatsapp/events');
      this.sseSource.addEventListener('status', (e) => {
        try {
          const data = JSON.parse(e.data);
          this._applyStatus(data);
        } catch (_) {}
      });
      this.sseSource.onerror = () => {
        setTimeout(() => this._connectSSE(), 5000);
      };
    } catch (err) {
      console.warn('[WA] SSE not available, falling back to polling');
      this._startPolling();
    }
  },

  _startPolling() {
    setInterval(() => this._fetchStatus(), 10000);
  },

  // ── State handling ────────────────────────────────────────────

  _applyStatus(data) {
    if (!data) return;
    this.state = data.state || 'disconnected';
    if (data.qrDataUrl) this._lastQrDataUrl = data.qrDataUrl;
    if (this.state !== 'qr_pending') this._lastQrDataUrl = null;

    this._renderChip();

    // If QR modal is open, refresh its content automatically
    const modal = document.getElementById('whatsappModal');
    if (modal && modal.style.display === 'flex') {
      this._renderModalBody();
    }
  },

  _renderChip() {
    const dot = document.getElementById('waDot');
    const label = document.getElementById('waStatusLabel');
    if (!dot || !label) return;

    dot.className = 'wa-dot ' + this.state;

    const labels = {
      disconnected: 'WhatsApp',
      connecting: 'Menghubungkan…',
      qr_pending: 'Scan QR',
      connected: 'WhatsApp ✓',
    };
    label.textContent = labels[this.state] || 'WhatsApp';
  },

  // ── Modal: QR / status ────────────────────────────────────────

  openQrModal() {
    const modal = document.getElementById('whatsappModal');
    const title = document.getElementById('waModalTitle');
    if (!modal || !title) return;

    title.textContent = 'WhatsApp';
    this._renderModalBody();
    modal.style.display = 'flex';
  },

  _renderModalBody() {
    const body = document.getElementById('waModalBody');
    if (!body) return;

    if (this.state === 'connected') {
      body.innerHTML = `
        <div class="wa-modal-connected">
          <i class="fab fa-whatsapp"></i>
          <p>WhatsApp Terhubung</p>
          <p style="font-size:11.5px;color:var(--muted);margin-top:6px">Siap mengirim laporan</p>
          <button class="btn btn-danger btn-sm" style="margin-top:16px" onclick="whatsappModule.disconnect()">
            Putuskan Koneksi
          </button>
        </div>`;
    } else if (this.state === 'qr_pending' && this._lastQrDataUrl) {
      body.innerHTML = `
        <div class="wa-modal-qr">
          <p style="color:var(--muted);font-size:12.5px;margin-bottom:14px">
            Buka WhatsApp di ponsel Anda →<br>
            <strong>Perangkat Tertaut → Tautkan Perangkat</strong> → Scan QR
          </p>
          <img src="${this._lastQrDataUrl}" alt="QR Code" style="width:280px;height:280px">
          <p style="color:var(--muted-2);font-size:11px;margin-top:10px">
            QR otomatis diperbarui. Menunggu scan…
          </p>
        </div>`;
    } else if (this.state === 'connecting' || this.state === 'qr_pending') {
      body.innerHTML = `
        <div style="text-align:center;padding:32px 0">
          <i class="fas fa-spinner fa-spin" style="font-size:32px;color:var(--accent)"></i>
          <p style="margin-top:14px;color:var(--muted);font-size:13px">Menghubungkan ke WhatsApp…</p>
        </div>`;
    } else {
      body.innerHTML = `
        <div style="text-align:center;padding:24px 0">
          <i class="fab fa-whatsapp" style="font-size:42px;color:var(--muted-2)"></i>
          <p style="margin-top:12px;color:var(--muted);font-size:13px;margin-bottom:20px">
            WhatsApp belum terhubung.<br>Klik tombol di bawah untuk login.
          </p>
          <button class="btn btn-whatsapp" onclick="whatsappModule.connect()">
            <i class="fab fa-whatsapp"></i> Hubungkan WhatsApp
          </button>
        </div>`;
    }
  },

  // ── Modal: Send Report ────────────────────────────────────────

  openSendModal(executionId, reportLabel) {
    if (this.state !== 'connected') {
      this.openQrModal();
      const body = document.getElementById('waModalBody');
      if (body) {
        const note = document.createElement('p');
        note.style.cssText = 'color:var(--warn);font-size:12px;text-align:center;margin-top:0;padding:0 16px 16px';
        note.textContent = 'Hubungkan WhatsApp terlebih dahulu untuk mengirim laporan.';
        body.prepend(note);
      }
      return;
    }

    this._pendingSendId = executionId;

    const modal = document.getElementById('whatsappModal');
    const title = document.getElementById('waModalTitle');
    const body = document.getElementById('waModalBody');
    if (!modal || !title || !body) return;

    title.textContent = 'Kirim ke WhatsApp';

    const savedTarget = localStorage.getItem('waLastTarget') || '';

    body.innerHTML = `
      <div style="padding-bottom:4px">
        <p style="color:var(--muted);font-size:12.5px;margin:0 0 16px">
          Kirim laporan <strong>${this._escHtml(reportLabel)}</strong> ke WhatsApp
        </p>
        <div class="form-group" style="margin-bottom:14px">
          <label style="font-size:11px;color:var(--muted);display:block;margin-bottom:4px">Nomor Tujuan / Group JID</label>
          <input type="text" id="waTargetInput"
                 class="form-control"
                 placeholder="628123456789@s.whatsapp.net"
                 value="${this._escHtml(savedTarget)}"
                 style="width:100%;box-sizing:border-box">
          <span style="font-size:10.5px;color:var(--muted-2);display:block;margin-top:4px">
            Personal: <code>628xxxxxxxxx@s.whatsapp.net</code> &nbsp;|&nbsp;
            Grup: <code>xxxxxxxx@g.us</code>
          </span>
          <div id="waGroupPicker" style="margin-top:10px">
            <a href="#" onclick="whatsappModule._toggleGroupPicker(event)"
               style="font-size:11.5px;color:var(--accent);text-decoration:none">
              <i class="fas fa-users" style="margin-right:4px;font-size:10px"></i>atau pilih dari grup yang diikuti ▾
            </a>
            <div id="waGroupList" style="display:none;margin-top:8px;max-height:200px;overflow-y:auto;border:1px solid var(--line-2);border-radius:var(--r-sm)"></div>
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:20px">
          <button class="btn btn-secondary btn-sm"
                  onclick="document.getElementById('whatsappModal').style.display='none'">
            Batal
          </button>
          <button class="btn btn-whatsapp" id="waSendBtn"
                  onclick="whatsappModule.confirmSend('${executionId}')">
            <i class="fab fa-whatsapp"></i> Kirim
          </button>
        </div>
      </div>`;

    modal.style.display = 'flex';

    // Focus input
    setTimeout(() => {
      const inp = document.getElementById('waTargetInput');
      if (inp) inp.focus();
    }, 60);
  },

  async confirmSend(executionId) {
    const inp = document.getElementById('waTargetInput');
    const btn = document.getElementById('waSendBtn');
    if (!inp || !btn) return;

    const targetJid = inp.value.trim();

    if (!targetJid) {
      inp.focus();
      return;
    }

    if (!/^\d+@(s\.whatsapp\.net|g\.us)$/.test(targetJid)) {
      this._showInlineError('Format nomor tidak valid. Contoh: 628123456789@s.whatsapp.net');
      return;
    }

    localStorage.setItem('waLastTarget', targetJid);

    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Mengirim…';

    try {
      await api.post('/api/whatsapp/send', { executionId, targetJid });

      btn.innerHTML = '<i class="fas fa-check"></i> Terkirim';
      btn.style.background = 'oklch(0.45 0.15 148 / 0.4)';

      if (typeof showNotification === 'function') {
        showNotification('Laporan berhasil dikirim ke WhatsApp', 'success');
      }

      setTimeout(() => {
        const m = document.getElementById('whatsappModal');
        if (m) m.style.display = 'none';
        btn.disabled = false;
        btn.innerHTML = '<i class="fab fa-whatsapp"></i> Kirim';
        btn.style.background = '';
      }, 1800);

    } catch (err) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fab fa-whatsapp"></i> Kirim';
      const msg = err?.message || 'Gagal mengirim laporan ke WhatsApp';
      this._showInlineError(msg);
      if (typeof showNotification === 'function') {
        showNotification(msg, 'error');
      }
    }
  },

  _showInlineError(msg) {
    let el = document.getElementById('waInlineError');
    if (!el) {
      el = document.createElement('p');
      el.id = 'waInlineError';
      el.style.cssText = 'color:#ef4444;font-size:11.5px;margin:8px 0 0';
      const btn = document.getElementById('waSendBtn');
      if (btn && btn.parentNode) btn.parentNode.insertBefore(el, btn);
    }
    el.textContent = msg;
  },

  // ── Connection control ────────────────────────────────────────

  async connect() {
    try {
      await api.post('/api/whatsapp/connect', {});
    } catch (err) {
      console.error('[WA] connect failed:', err);
    }
  },

  async disconnect() {
    try {
      await api.post('/api/whatsapp/disconnect', {});
      const modal = document.getElementById('whatsappModal');
      if (modal) modal.style.display = 'none';
    } catch (err) {
      console.error('[WA] disconnect failed:', err);
    }
  },

  // ── Group picker ─────────────────────────────────────────────

  async _toggleGroupPicker(e) {
    e.preventDefault();
    const listEl = document.getElementById('waGroupList');
    if (!listEl) return;

    if (listEl.style.display !== 'none') {
      listEl.style.display = 'none';
      return;
    }

    listEl.innerHTML = '<div style="padding:10px;color:var(--muted);font-size:12px"><i class="fas fa-spinner fa-spin"></i> Memuat daftar grup…</div>';
    listEl.style.display = 'block';

    try {
      const res = await api.get('/api/whatsapp/groups');
      if (!res.success || !res.data || !res.data.length) {
        listEl.innerHTML = '<div style="padding:10px;color:var(--muted);font-size:12px">Tidak ada grup ditemukan. Pastikan akun WA sudah bergabung ke grup.</div>';
        return;
      }
      listEl.innerHTML = res.data.map(g => `
        <div class="wa-group-item"
             onclick="whatsappModule._selectGroup('${this._escHtml(g.jid)}', this)"
             style="padding:8px 12px;cursor:pointer;font-size:12.5px;border-bottom:1px solid var(--line-2)">
          <i class="fas fa-users" style="color:var(--muted-2);margin-right:6px;font-size:11px"></i>${this._escHtml(g.name)}
          <span style="display:block;font-size:10px;color:var(--muted-2);margin-top:2px;font-family:monospace">${this._escHtml(g.jid)}</span>
        </div>
      `).join('');
    } catch (err) {
      listEl.innerHTML = `<div style="padding:10px;color:#ef4444;font-size:12px">${this._escHtml(err.message)}</div>`;
    }
  },

  _selectGroup(jid, el) {
    const inp = document.getElementById('waTargetInput');
    if (inp) {
      inp.value = jid;
      inp.focus();
    }
    document.querySelectorAll('.wa-group-item').forEach(i => i.style.background = '');
    if (el) el.style.background = 'var(--panel-hi)';

    // Close picker after selection
    const listEl = document.getElementById('waGroupList');
    if (listEl) setTimeout(() => { listEl.style.display = 'none'; }, 300);
  },

  // ── Helpers ───────────────────────────────────────────────────

  _escHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },
};
