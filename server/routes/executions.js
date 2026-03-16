const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');

const dataManager = new DataManager();

/**
 * Execution History API (Report Module)
 * Read-only access to patrol execution results
 */

// Backfill reportNumber for existing executions that don't have it
(async () => {
  try {
    const all = await dataManager.readAll('executions');
    const needsBackfill = all.some(e => !e.reportNumber);
    if (needsBackfill) {
      const sorted = [...all].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      let counter = 1;
      for (const exec of sorted) {
        if (!exec.reportNumber) {
          await dataManager.update('executions', exec.id, { reportNumber: counter });
        }
        counter++;
      }
      console.log(`✅ Backfilled reportNumber for ${sorted.filter(e => !e.reportNumber).length} executions`);
    }
  } catch (err) {
    console.error('Backfill reportNumber error:', err);
  }
})();

// GET /api/executions - Get all executions with filtering
router.get('/', async (req, res) => {
  try {
    const executions = await dataManager.readAll('executions');

    // Optional filtering
    const { status, routeId, scheduleId, dateFrom, dateTo } = req.query;

    let filtered = executions;

    if (status) {
      filtered = filtered.filter(e => e.status === status);
    }

    if (routeId) {
      filtered = filtered.filter(e => e.routeId === routeId);
    }

    if (scheduleId) {
      filtered = filtered.filter(e => e.scheduleId === scheduleId);
    }

    if (dateFrom) {
      filtered = filtered.filter(e => new Date(e.startTime) >= new Date(dateFrom));
    }

    if (dateTo) {
      filtered = filtered.filter(e => new Date(e.startTime) <= new Date(dateTo));
    }

    // Enrich with route and schedule information
    const routes = await dataManager.readAll('routes');
    const schedules = await dataManager.readAll('schedules');

    const enriched = filtered.map(execution => {
      const route = routes.find(r => r.id === execution.routeId);
      const schedule = schedules.find(s => s.id === execution.scheduleId);

      return {
        ...execution,
        routeName: route ? route.name : 'Unknown Route',
        scheduleName: schedule ? schedule.title : 'Manual Execution'
      };
    });

    // Sort by start time descending (newest first)
    enriched.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));

    res.json({
      success: true,
      data: enriched,
      total: enriched.length
    });
  } catch (error) {
    console.error('Error fetching executions:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch executions',
      message: error.message
    });
  }
});

// GET /api/executions/:id - Get single execution with full details
router.get('/:id', async (req, res) => {
  try {
    const execution = await dataManager.readById('executions', req.params.id);

    if (!execution) {
      return res.status(404).json({
        success: false,
        error: 'Execution not found'
      });
    }

    // Enrich with route and schedule information
    const route = await dataManager.readById('routes', execution.routeId);
    const schedule = execution.scheduleId
      ? await dataManager.readById('schedules', execution.scheduleId)
      : null;

    // Get incidents created by this execution
    const allIncidents = await dataManager.readAll('incidents');
    const incidents = allIncidents.filter(inc => inc.executionId === execution.id);

    res.json({
      success: true,
      data: {
        ...execution,
        routeName: route ? route.name : 'Unknown Route',
        scheduleName: schedule ? schedule.title : 'Manual Execution',
        incidents
      }
    });
  } catch (error) {
    console.error('Error fetching execution:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch execution',
      message: error.message
    });
  }
});

// GET /api/executions/:id/summary - Get execution summary statistics
router.get('/:id/summary', async (req, res) => {
  try {
    const execution = await dataManager.readById('executions', req.params.id);

    if (!execution) {
      return res.status(404).json({
        success: false,
        error: 'Execution not found'
      });
    }

    // Calculate detailed statistics
    const pointsByStatus = {};
    execution.pointResults.forEach(point => {
      pointsByStatus[point.status] = (pointsByStatus[point.status] || 0) + 1;
    });

    const incidentsCount = await dataManager.query('incidents', inc => inc.executionId === execution.id);

    const summary = {
      executionId: execution.id,
      status: execution.status,
      duration: execution.summary.duration,
      startTime: execution.startTime,
      endTime: execution.endTime,
      pointStatistics: {
        total: execution.summary.totalPoints,
        completed: execution.summary.completedPoints,
        failed: execution.summary.totalPoints - execution.summary.completedPoints,
        byStatus: pointsByStatus
      },
      checklistStatistics: {
        passedChecks: execution.summary.passedChecks,
        failedChecks: execution.summary.failedChecks,
        totalChecks: execution.summary.passedChecks + execution.summary.failedChecks
      },
      incidentStatistics: {
        created: execution.summary.incidentsCreated,
        total: incidentsCount.length
      }
    };

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('Error fetching execution summary:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch execution summary',
      message: error.message
    });
  }
});

// ── Helper functions for report HTML generation ─────────────────────────────

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateTime(iso) {
  if (!iso) return 'N/A';
  return new Date(iso).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function renderChecklistTable(cv) {
  if (!cv || !cv.items || cv.items.length === 0) return '';
  const rows = cv.items.map((item, i) => {
    const isPass = item.status === 'pass';
    const rowBg = i % 2 === 0 ? '#ffffff' : '#f8f9fa';
    const statusBg = isPass ? '#f0fff4' : '#fff5f5';
    const icon = isPass ? '✓' : '✗';
    const iconColor = isPass ? '#27ae60' : '#e74c3c';
    const priorityColors = { high: '#e74c3c', medium: '#f39c12', low: '#3498db' };
    const prioColor = priorityColors[item.priority] || '#666';
    return `
      <tr style="background:${statusBg}">
        <td style="padding:6px 8px;text-align:center;font-weight:bold;color:${iconColor};font-size:14px">${icon}</td>
        <td style="padding:6px 8px;font-size:12px">${escapeHtml(item.checklistItem)}</td>
        <td style="padding:6px 8px;text-align:center">
          <span style="font-size:10px;padding:2px 6px;border-radius:3px;background:${prioColor};color:#fff;text-transform:uppercase">${escapeHtml(item.priority)}</span>
        </td>
        ${item.status === 'fail' && item.aiReasoning ? `<td style="padding:6px 8px;font-size:11px;color:#e74c3c;font-style:italic">${escapeHtml(item.aiReasoning)}</td>` : `<td style="padding:6px 8px"></td>`}
      </tr>`;
  }).join('');

  return `
    <div style="margin-top:10px">
      <div style="font-size:12px;font-weight:600;color:#555;margin-bottom:6px;text-transform:uppercase;letter-spacing:.5px">
        Checklist: ${escapeHtml(cv.checklistName)}
        <span style="font-weight:normal;color:#27ae60;margin-left:8px">${cv.passedChecks}/${cv.passedChecks + cv.failedChecks} passed</span>
      </div>
      <table style="width:100%;border-collapse:collapse;font-family:system-ui,sans-serif;border:1px solid #e9ecef;border-radius:4px;overflow:hidden">
        <thead>
          <tr style="background:#f1f3f5">
            <th style="padding:7px 8px;font-size:11px;color:#555;width:32px"></th>
            <th style="padding:7px 8px;font-size:11px;color:#555;text-align:left">Item</th>
            <th style="padding:7px 8px;font-size:11px;color:#555;width:70px">Priority</th>
            <th style="padding:7px 8px;font-size:11px;color:#555;text-align:left;width:180px">Notes</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function renderPointSection(pt) {
  const isCompleted = pt.status === 'completed';
  const borderColor = isCompleted ? '#27ae60' : (pt.status === 'partial' ? '#f39c12' : '#e74c3c');
  const statusBg = isCompleted ? '#27ae60' : (pt.status === 'partial' ? '#f39c12' : '#e74c3c');
  const hasImage = !!pt.snapshotUrl;
  const checklistHtml = pt.checklistVerification ? renderChecklistTable(pt.checklistVerification) : '';
  const aiHtml = pt.aiAnalysis ? `
    <div style="margin-top:12px;padding:10px 12px;background:#f8f9ff;border-left:3px solid #6c8ebf;border-radius:0 4px 4px 0">
      <div style="font-size:11px;font-weight:600;color:#3a5a8c;margin-bottom:5px;text-transform:uppercase;letter-spacing:.5px">AI Analysis</div>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#333">${escapeHtml(pt.aiAnalysis)}</p>
    </div>` : '';

  return `
    <div style="margin-bottom:16px;border:1px solid #e9ecef;border-left:4px solid ${borderColor};border-radius:6px;background:#fff;page-break-inside:avoid">
      <div style="padding:12px 14px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #f1f3f5;background:#fafbfc">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="width:24px;height:24px;border-radius:50%;background:${statusBg};color:#fff;font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center">${pt.ordinal}</span>
          <strong style="font-size:14px;color:#1a2535">${escapeHtml(pt.locationName)}</strong>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          ${pt.duration ? `<span style="font-size:11px;color:#666"><i>⏱ ${escapeHtml(pt.duration)}</i></span>` : ''}
          <span style="font-size:11px;padding:3px 8px;border-radius:3px;background:${statusBg};color:#fff;font-weight:600;text-transform:uppercase">${escapeHtml(pt.status)}</span>
        </div>
      </div>
      ${pt.error ? `<div style="padding:8px 14px;background:#fff5f5;color:#c0392b;font-size:12px"><strong>Error:</strong> ${escapeHtml(pt.error)}</div>` : ''}
      <div style="padding:14px;${hasImage ? 'display:flex;gap:14px;align-items:flex-start' : ''}">
        ${hasImage ? `
          <div style="flex-shrink:0;width:200px">
            <img src="${escapeHtml(pt.snapshotUrl)}" alt="Snapshot Point ${pt.ordinal}"
                 style="width:100%;max-height:160px;object-fit:cover;border-radius:4px;border:1px solid #e9ecef">
            <div style="font-size:10px;color:#888;text-align:center;margin-top:4px"><i>${escapeHtml(pt.locationName)}</i></div>
          </div>
        ` : ''}
        <div style="flex:1;min-width:0">
          ${checklistHtml}
          ${aiHtml}
          ${!checklistHtml && !aiHtml && isCompleted ? '<p style="color:#27ae60;font-size:13px;margin:0">✓ Point completed successfully</p>' : ''}
        </div>
      </div>
    </div>`;
}

function renderIncidentsSummary(incidents) {
  const rows = incidents.map(inc => {
    const statusColors = { open: '#e74c3c', investigating: '#f39c12', resolved: '#27ae60', closed: '#95a5a6' };
    const sc = statusColors[inc.status] || '#666';
    return `
      <tr>
        <td style="padding:8px 10px;font-size:12px;font-weight:600">${escapeHtml(inc.title)}</td>
        <td style="padding:8px 10px;font-size:12px"><span style="padding:2px 8px;border-radius:3px;background:${sc};color:#fff;font-size:10px;text-transform:uppercase">${escapeHtml(inc.status)}</span></td>
        <td style="padding:8px 10px;font-size:12px;color:#555">${escapeHtml(inc.description || '—')}</td>
        <td style="padding:8px 10px;font-size:11px;color:#888">${formatDateTime(inc.createdAt)}</td>
      </tr>`;
  }).join('');

  return `
    <div style="margin-top:20px;page-break-inside:avoid">
      <div style="font-size:13px;font-weight:700;color:#1a2535;border-bottom:2px solid #e74c3c;padding-bottom:6px;margin-bottom:10px">
        Incidents Created: ${incidents.length}
      </div>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e9ecef">
        <thead>
          <tr style="background:#f1f3f5">
            <th style="padding:8px 10px;font-size:11px;text-align:left">Title</th>
            <th style="padding:8px 10px;font-size:11px;text-align:left;width:90px">Status</th>
            <th style="padding:8px 10px;font-size:11px;text-align:left">Description</th>
            <th style="padding:8px 10px;font-size:11px;text-align:left;width:130px">Created</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function generateReportHTML(execution, route, schedule, incidents) {
  const reportLabel = 'Report-' + String(execution.reportNumber || '???').padStart(3, '0');
  const generatedAt = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'long', timeStyle: 'short' });
  const routeName = route ? route.name : 'Unknown Route';
  const scheduleName = schedule ? schedule.title : 'Manual Execution';
  const successRate = execution.summary.totalPoints > 0
    ? Math.round((execution.summary.completedPoints / execution.summary.totalPoints) * 100)
    : 0;
  const rateColor = successRate >= 70 ? '#27ae60' : successRate >= 30 ? '#f39c12' : '#e74c3c';
  const statusColors = { completed: '#27ae60', partial: '#f39c12', failed: '#e74c3c' };
  const statusBg = statusColors[execution.status] || '#666';

  const pointSections = (execution.pointResults || []).map(pt => renderPointSection(pt)).join('');
  const incidentsSection = incidents && incidents.length > 0 ? renderIncidentsSummary(incidents) : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(reportLabel)} - TALOS VMS Patrol Report</title>
  <style>
    @page { size: A4; margin: 18mm 14mm 18mm 14mm; }
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; color: #1a2535; background: #fff; }

    /* Screen-only top bar */
    .no-print { display: block; }
    .top-bar {
      position: sticky; top: 0; z-index: 100;
      background: #1a2535; color: #fff;
      padding: 10px 20px; display: flex; align-items: center; justify-content: space-between;
      font-size: 13px;
    }
    .top-bar-brand { font-weight: 700; font-size: 16px; letter-spacing: 1px; }
    .top-bar-hint { opacity: .7; font-size: 12px; }
    .print-btn {
      background: #e74c3c; color: #fff; border: none; padding: 7px 16px;
      border-radius: 4px; cursor: pointer; font-size: 13px; font-weight: 600;
    }
    .print-btn:hover { background: #c0392b; }

    /* Page wrapper */
    .page { max-width: 800px; margin: 0 auto; padding: 24px 20px 40px; }

    /* Report header */
    .report-header {
      background: linear-gradient(135deg, #1a2535, #2c3e50);
      color: #fff; border-radius: 8px; padding: 24px 28px; margin-bottom: 18px;
    }
    .report-header-top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px; }
    .report-title { font-size: 22px; font-weight: 800; letter-spacing: .5px; margin: 0 0 4px; }
    .report-subtitle { font-size: 13px; opacity: .8; margin: 0; }
    .status-badge {
      padding: 5px 14px; border-radius: 20px; font-size: 12px; font-weight: 700;
      text-transform: uppercase; letter-spacing: .5px;
    }
    .report-meta { display: flex; gap: 20px; flex-wrap: wrap; font-size: 12px; opacity: .85; }
    .report-meta-item { display: flex; align-items: center; gap: 5px; }

    /* Stats strip */
    .stats-strip { display: flex; gap: 10px; margin-bottom: 18px; }
    .stat-box {
      flex: 1; background: #fff; border: 1px solid #e9ecef; border-radius: 6px;
      padding: 12px 14px; text-align: center;
    }
    .stat-box-value { font-size: 26px; font-weight: 800; line-height: 1; }
    .stat-box-label { font-size: 10px; text-transform: uppercase; letter-spacing: .5px; color: #888; margin-top: 4px; }
    .stat-box--green .stat-box-value { color: #27ae60; }
    .stat-box--red .stat-box-value { color: #e74c3c; }
    .stat-box--orange .stat-box-value { color: #f39c12; }
    .stat-box--blue .stat-box-value { color: #3498db; }

    /* Section title */
    .section-title { font-size: 13px; font-weight: 700; color: #1a2535; text-transform: uppercase;
      letter-spacing: .5px; border-bottom: 2px solid #e9ecef; padding-bottom: 6px; margin: 0 0 12px; }

    /* Footer */
    .report-footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #e9ecef;
      font-size: 11px; color: #aaa; text-align: center; }

    @media print {
      .no-print { display: none !important; }
      body { background: #fff; }
      .page { padding: 0; max-width: 100%; }
      .report-header { border-radius: 0; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .stat-box { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    }
  </style>
</head>
<body>

  <!-- Screen-only top bar -->
  <div class="top-bar no-print">
    <div>
      <span class="top-bar-brand">TALOS VMS</span>
      <span class="top-bar-hint" style="margin-left:12px">Patrol Execution Report</span>
    </div>
    <div style="display:flex;align-items:center;gap:12px">
      <span class="top-bar-hint">Ctrl+P or Cmd+P to print &rarr; Save as PDF</span>
      <button class="print-btn" onclick="window.print()">&#x1F4BE; Save as PDF</button>
    </div>
  </div>

  <div class="page">

    <!-- Report Header -->
    <div class="report-header">
      <div class="report-header-top">
        <div>
          <p class="report-subtitle" style="margin-bottom:4px">PATROL EXECUTION REPORT</p>
          <h1 class="report-title">${escapeHtml(routeName)}</h1>
          <p class="report-subtitle">${escapeHtml(reportLabel)} &middot; ${escapeHtml(scheduleName)}</p>
        </div>
        <span class="status-badge" style="background:${statusBg}">${escapeHtml(execution.status.toUpperCase())}</span>
      </div>
      <div class="report-meta">
        <span class="report-meta-item">&#128197; Start: ${formatDateTime(execution.startTime)}</span>
        <span class="report-meta-item">&#9200; End: ${formatDateTime(execution.endTime)}</span>
        ${execution.summary.duration ? `<span class="report-meta-item">&#9203; Duration: ${escapeHtml(execution.summary.duration)}</span>` : ''}
      </div>
    </div>

    <!-- Stats Strip -->
    <div class="stats-strip">
      <div class="stat-box stat-box--blue">
        <div class="stat-box-value">${execution.summary.totalPoints}</div>
        <div class="stat-box-label">Total Points</div>
      </div>
      <div class="stat-box stat-box--green">
        <div class="stat-box-value">${execution.summary.completedPoints}</div>
        <div class="stat-box-label">Completed</div>
      </div>
      <div class="stat-box stat-box--red">
        <div class="stat-box-value">${execution.summary.totalPoints - execution.summary.completedPoints}</div>
        <div class="stat-box-label">Failed</div>
      </div>
      <div class="stat-box stat-box--green">
        <div class="stat-box-value">${execution.summary.passedChecks}</div>
        <div class="stat-box-label">Passed Checks</div>
      </div>
      <div class="stat-box stat-box--red">
        <div class="stat-box-value">${execution.summary.failedChecks}</div>
        <div class="stat-box-label">Failed Checks</div>
      </div>
      <div class="stat-box" style="border-left:4px solid ${rateColor}">
        <div class="stat-box-value" style="color:${rateColor}">${successRate}%</div>
        <div class="stat-box-label">Success Rate</div>
      </div>
    </div>

    <!-- Point Results -->
    <div class="section-title">Point-by-Point Results</div>
    ${pointSections}

    <!-- Incidents -->
    ${incidentsSection}

    <!-- Footer -->
    <div class="report-footer">
      TALOS VMS &nbsp;|&nbsp; ${escapeHtml(reportLabel)} &nbsp;|&nbsp; Generated: ${escapeHtml(generatedAt)}
    </div>

  </div>

  <script>
    // Auto-open print dialog when opened via Download PDF button
    if (document.referrer || window.opener) {
      window.addEventListener('load', function() {
        setTimeout(function() { window.print(); }, 600);
      });
    }
  </script>
</body>
</html>`;
}

// GET /api/executions/:id/report - Render printable HTML report
router.get('/:id/report', async (req, res) => {
  try {
    const execution = await dataManager.readById('executions', req.params.id);
    if (!execution) {
      return res.status(404).send('<h1>Execution not found</h1>');
    }

    const route = await dataManager.readById('routes', execution.routeId);
    const schedule = execution.scheduleId
      ? await dataManager.readById('schedules', execution.scheduleId)
      : null;
    const allIncidents = await dataManager.readAll('incidents');
    const incidents = allIncidents.filter(inc => inc.executionId === execution.id);

    const html = generateReportHTML(execution, route, schedule, incidents);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (error) {
    console.error('Error generating report:', error);
    res.status(500).send('<h1>Error generating report</h1><p>' + escapeHtml(error.message) + '</p>');
  }
});

module.exports = router;
