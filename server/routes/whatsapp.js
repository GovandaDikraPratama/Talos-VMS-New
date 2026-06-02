'use strict';

const express = require('express');
const router = express.Router();
const whatsappService = require('../services/whatsappService');
const DataManager = require('../utils/dataManager');

const dataManager = new DataManager();

// GET /api/whatsapp/status
router.get('/status', (req, res) => {
  res.json({ success: true, data: whatsappService.getStatus() });
});

// GET /api/whatsapp/events  (SSE)
router.get('/events', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();

  // Send current state immediately
  const status = whatsappService.getStatus();
  res.write(`event: status\ndata: ${JSON.stringify(status)}\n\n`);

  // Send keepalive every 25s
  const keepalive = setInterval(() => {
    try { res.write(': keepalive\n\n'); } catch (_) {}
  }, 25000);

  whatsappService.addSseClient(res);

  req.on('close', () => {
    clearInterval(keepalive);
    whatsappService.removeSseClient(res);
  });
});

// POST /api/whatsapp/connect
router.post('/connect', async (req, res) => {
  try {
    await whatsappService.connect();
    res.json({ success: true, message: 'Connection initiated' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/whatsapp/disconnect
router.post('/disconnect', async (req, res) => {
  try {
    await whatsappService.disconnect();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/whatsapp/send
router.post('/send', async (req, res) => {
  const { executionId, targetJid } = req.body;

  if (!executionId || !targetJid) {
    return res.status(400).json({
      success: false,
      error: 'executionId dan targetJid wajib diisi',
    });
  }

  if (!/^\d+@(s\.whatsapp\.net|g\.us)$/.test(targetJid)) {
    return res.status(400).json({
      success: false,
      error: 'Format targetJid tidak valid. Gunakan: 628xxx@s.whatsapp.net atau groupid@g.us',
    });
  }

  if (whatsappService.state !== 'connected') {
    return res.status(503).json({
      success: false,
      error: 'WhatsApp belum terhubung. Silakan scan QR terlebih dahulu.',
    });
  }

  let execution;
  try {
    execution = await dataManager.readById('executions', executionId);
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Gagal membaca data eksekusi' });
  }

  if (!execution) {
    return res.status(404).json({ success: false, error: 'Eksekusi tidak ditemukan' });
  }

  // Return immediately — send is async
  res.json({ success: true, message: 'Laporan sedang dikirim' });

  whatsappService.sendReport(execution, targetJid)
    .catch(err => console.error('[WhatsApp] sendReport failed:', err.message));
});

// GET /api/whatsapp/groups
router.get('/groups', async (req, res) => {
  try {
    const groups = await whatsappService.getGroups();
    res.json({ success: true, data: groups });
  } catch (err) {
    res.status(503).json({ success: false, error: err.message });
  }
});

module.exports = router;
