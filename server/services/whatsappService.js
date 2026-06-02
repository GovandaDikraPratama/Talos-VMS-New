'use strict';

const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');

const SESSION_DIR = path.join(__dirname, '../data/whatsapp-session');

const STATES = {
  DISCONNECTED: 'disconnected',
  CONNECTING: 'connecting',
  QR_PENDING: 'qr_pending',
  CONNECTED: 'connected',
};

class WhatsAppService {
  constructor() {
    this.sock = null;
    this.state = STATES.DISCONNECTED;
    this.qrDataUrl = null;
    this.sseClients = new Set();
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;
    this.MAX_RECONNECT = 5;
    this.RECONNECT_DELAY_MS = 5000;

    if (!fs.existsSync(SESSION_DIR)) {
      fs.mkdirSync(SESSION_DIR, { recursive: true });
    }
  }

  // ── SSE helpers ──────────────────────────────────────────────

  addSseClient(res) {
    this.sseClients.add(res);
  }

  removeSseClient(res) {
    this.sseClients.delete(res);
  }

  broadcast(event, data) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of this.sseClients) {
      try { res.write(payload); } catch (_) { this.sseClients.delete(res); }
    }
  }

  // ── State machine ─────────────────────────────────────────────

  setState(newState, extra = {}) {
    this.state = newState;
    const payload = { state: newState };
    if (newState === STATES.QR_PENDING && this.qrDataUrl) {
      payload.qrDataUrl = this.qrDataUrl;
    }
    Object.assign(payload, extra);
    this.broadcast('status', payload);
    console.log(`[WhatsApp] State → ${newState}`);
  }

  // ── Connection lifecycle ───────────────────────────────────────

  async connect() {
    if (this.state === STATES.CONNECTED || this.state === STATES.CONNECTING) return;

    this.setState(STATES.CONNECTING);

    try {
      const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } =
        await import('@whiskeysockets/baileys');
      const pino = require('pino');

      const { version } = await fetchLatestBaileysVersion();
      const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);

      this.sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false,
        logger: pino({ level: 'silent' }),
        browser: ['TALOS VMS', 'Chrome', '1.0'],
        connectTimeoutMs: 30000,
        defaultQueryTimeoutMs: 60000,
        keepAliveIntervalMs: 25000,
        retryRequestDelayMs: 500,
        fireInitQueries: false,
        generateHighQualityLinkPreview: false,
        syncFullHistory: false,
      });

      this.sock.ev.on('creds.update', saveCreds);

      this.sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          this.qrDataUrl = await QRCode.toDataURL(qr, { width: 300, margin: 2 });
          this.setState(STATES.QR_PENDING, { qrDataUrl: this.qrDataUrl });
        }

        if (connection === 'open') {
          this.reconnectAttempts = 0;
          this.qrDataUrl = null;
          this.setState(STATES.CONNECTED);
        }

        if (connection === 'close') {
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          const loggedOut = statusCode === DisconnectReason.loggedOut;

          if (loggedOut) {
            console.log('[WhatsApp] Logged out — clearing session');
            try {
              fs.rmSync(SESSION_DIR, { recursive: true, force: true });
              fs.mkdirSync(SESSION_DIR, { recursive: true });
            } catch (e) {
              console.warn('[WhatsApp] Could not clear session:', e.message);
            }
            this.qrDataUrl = null;
            this.setState(STATES.DISCONNECTED);
          } else {
            console.log(`[WhatsApp] Connection closed (code ${statusCode}), scheduling reconnect`);
            this._scheduleReconnect();
          }
        }
      });

    } catch (err) {
      console.error('[WhatsApp] connect() error:', err.message);
      this.setState(STATES.DISCONNECTED);
      throw err;
    }
  }

  async disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempts = 0;

    if (this.sock) {
      try { await this.sock.logout(); } catch (_) {}
      try { this.sock.end(); } catch (_) {}
      this.sock = null;
    }

    try {
      fs.rmSync(SESSION_DIR, { recursive: true, force: true });
      fs.mkdirSync(SESSION_DIR, { recursive: true });
    } catch (e) {
      console.warn('[WhatsApp] Could not clear session on disconnect:', e.message);
    }

    this.qrDataUrl = null;
    this.setState(STATES.DISCONNECTED);
  }

  _scheduleReconnect() {
    if (this.reconnectAttempts >= this.MAX_RECONNECT) {
      console.warn(`[WhatsApp] Max reconnect attempts (${this.MAX_RECONNECT}) reached`);
      this.setState(STATES.DISCONNECTED);
      return;
    }

    const delay = this.RECONNECT_DELAY_MS * (this.reconnectAttempts + 1);
    this.reconnectAttempts++;
    this.setState(STATES.CONNECTING);

    console.log(`[WhatsApp] Reconnect attempt ${this.reconnectAttempts} in ${delay}ms`);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.state = STATES.DISCONNECTED;
      this.connect().catch(err => console.error('[WhatsApp] Reconnect failed:', err.message));
    }, delay);
  }

  // ── Report sending ────────────────────────────────────────────

  async sendReport(execution, targetJid) {
    if (this.state !== STATES.CONNECTED || !this.sock) {
      throw new Error('WhatsApp tidak terhubung');
    }

    const text = this._buildTextMessage(execution);
    await this.sock.sendMessage(targetJid, { text });
    console.log(`[WhatsApp] Text report sent to ${targetJid}`);

    await this._sendImages(execution, targetJid);
  }

  _buildTextMessage(execution) {
    const statusEmoji = {
      completed: '✅',
      partial: '⚠️',
      failed: '❌',
    };

    const fmtDate = (iso) => {
      if (!iso) return '-';
      try {
        return new Date(iso).toLocaleString('id-ID', {
          timeZone: 'Asia/Jakarta',
          day: 'numeric', month: 'long', year: 'numeric',
          hour: '2-digit', minute: '2-digit',
        });
      } catch (_) { return iso; }
    };

    const s = execution.summary || {};
    const total = s.totalPoints || 0;
    const completed = s.completedPoints || 0;
    const passed = s.passedChecks || 0;
    const failed = s.failedChecks || 0;
    const successRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    const reportNum = execution.reportNumber
      ? `Report-${String(execution.reportNumber).padStart(3, '0')}`
      : execution.id?.slice(0, 8) || '-';

    const statusStr = (execution.status || 'unknown').toUpperCase();
    const emoji = statusEmoji[execution.status] || '❓';

    const lines = [
      `🛡️ *TALOS VMS — Laporan Patroli*`,
      ``,
      `📋 *${reportNum}*`,
      `🗺️ Rute: ${execution.routeName || '-'}`,
      `📅 Waktu: ${fmtDate(execution.startTime)}`,
      ``,
      `━━━━━━━━━━━━━━━━━━━━`,
      `📊 *Ringkasan Eksekusi*`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `Status: ${emoji} ${statusStr}`,
      `Titik selesai: ${completed}/${total}`,
      `Cek lulus: ${passed} | Cek gagal: ${failed}`,
      `Tingkat keberhasilan: ${successRate}%`,
      s.duration ? `Durasi: ${s.duration}` : null,
    ].filter(l => l !== null);

    const points = execution.pointResults || [];
    if (points.length > 0) {
      lines.push(``, `━━━━━━━━━━━━━━━━━━━━`, `📍 *Hasil Per Titik*`, `━━━━━━━━━━━━━━━━━━━━`);
      for (const p of points) {
        const pe = statusEmoji[p.status] || '❓';
        const cv = p.checklistVerification;
        const checkInfo = cv
          ? `${cv.passedChecks}/${cv.passedChecks + cv.failedChecks} cek lulus`
          : p.status;
        const errNote = p.error ? ` _(${p.error})_` : '';
        lines.push(`${p.ordinal || '•'}. ${pe} ${p.locationName || '-'} — ${checkInfo}${errNote}`);
      }
    }

    lines.push(``, `━━━━━━━━━━━━━━━━━━━━`, `_Laporan ini dikirim otomatis oleh TALOS VMS_`);

    return lines.join('\n');
  }

  async _sendImages(execution, targetJid) {
    const SNAPSHOTS_DIR = path.join(__dirname, '../data/snapshots');
    const points = execution.pointResults || [];

    for (const point of points) {
      if (!point.snapshotUrl) continue;

      const filename = path.basename(point.snapshotUrl.split('?')[0]);
      if (!filename || filename.includes('..') || filename.includes('/')) {
        console.warn('[WhatsApp] Skipping unsafe snapshot path:', point.snapshotUrl);
        continue;
      }

      const filePath = path.join(SNAPSHOTS_DIR, filename);
      if (!fs.existsSync(filePath)) {
        console.warn('[WhatsApp] Snapshot not found:', filename);
        continue;
      }

      try {
        const imageBuffer = fs.readFileSync(filePath);
        const emoji = { completed: '✅', partial: '⚠️', failed: '❌' }[point.status] || '📷';
        const caption = `${emoji} Titik ${point.ordinal || ''}: ${point.locationName || '-'} (${point.status})`;

        await this.sock.sendMessage(targetJid, {
          image: imageBuffer,
          caption,
          mimetype: 'image/jpeg',
        });

        console.log(`[WhatsApp] Image sent: ${filename}`);
        await new Promise(r => setTimeout(r, 500));
      } catch (err) {
        console.error(`[WhatsApp] Failed to send image ${filename}:`, err.message);
      }
    }
  }

  // ── Group discovery ───────────────────────────────────────────

  async getGroups() {
    if (this.state !== 'connected' || !this.sock) {
      throw new Error('WhatsApp tidak terhubung');
    }
    const groups = await this.sock.groupFetchAllParticipating();
    return Object.values(groups)
      .map(g => ({ jid: g.id, name: g.subject || g.id }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  // ── Status accessor ───────────────────────────────────────────

  getStatus() {
    return {
      state: this.state,
      qrDataUrl: this.state === STATES.QR_PENDING ? this.qrDataUrl : null,
    };
  }
}

module.exports = new WhatsAppService();
