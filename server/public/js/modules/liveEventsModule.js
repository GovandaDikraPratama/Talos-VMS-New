/**
 * liveEventsModule — real-time security event feed
 * Renders into: #leEventFeed (Live Events page) and #lvEventsFeed (Live View panel)
 * Polls /api/incidents, /api/executions, /api/schedules every 30 seconds.
 */
const liveEventsModule = (() => {
    const INTERVAL = 30;

    let incidents      = [];
    let executions     = [];
    let schedules      = [];
    let allEvents      = [];
    let currentFilter  = 'all';
    let countdownVal   = INTERVAL;
    let countdownTimer = null;
    let pageInitialized = false;

    /* ── Helpers ──────────────────────────────────────────────────────── */
    function fmtRelative(iso) {
        if (!iso) return '—';
        const diff = Math.floor((Date.now() - new Date(iso)) / 1000);
        if (diff < 60)    return `${diff}d lalu`;
        if (diff < 3600)  return `${Math.floor(diff / 60)}m lalu`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}j lalu`;
        return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    }

    function fmtDate(iso) {
        if (!iso) return '—';
        return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    }

    function isToday(iso) {
        if (!iso) return false;
        const d = new Date(iso), n = new Date();
        return d.getDate() === n.getDate() && d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear();
    }

    function capitalize(s) {
        return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '—';
    }

    function escHtml(s) {
        return String(s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function setText(id, val) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    }

    /* ── Build unified event list ────────────────────────────────────── */
    function buildEvents() {
        const events = [];

        incidents.forEach(inc => {
            const prio = (inc.priority || '').toLowerCase();
            let variant = 'warn', icon = 'fa-exclamation-triangle';
            if (prio === 'high' && inc.status !== 'Closed') { variant = 'alert'; }
            else if (inc.status === 'Closed')               { variant = 'safe'; icon = 'fa-check-circle'; }
            else if (prio === 'low')                        { variant = 'safe'; }
            events.push({
                id: inc.id, type: 'incident', variant, icon,
                title:    inc.title || 'Insiden',
                subtitle: `Insiden · ${capitalize(prio)} · ${inc.status}`,
                time:     inc.updatedAt || inc.createdAt,
            });
        });

        executions.forEach(exec => {
            let variant = 'safe', icon = 'fa-check-circle', label = 'Selesai';
            if (exec.status === 'partial') { variant = 'warn';  icon = 'fa-exclamation-triangle'; label = 'Sebagian'; }
            if (exec.status === 'failed')  { variant = 'alert'; icon = 'fa-times-circle';         label = 'Gagal'; }
            const pts = exec.summary;
            events.push({
                id: exec.id, type: 'execution', variant, icon,
                title:    `Patroli #${exec.reportNumber || '—'} · ${label}`,
                subtitle: pts ? `${pts.completedPoints}/${pts.totalPoints} titik · ${pts.duration || ''}` : 'N/A',
                time:     exec.endTime || exec.startTime,
            });
        });

        schedules.forEach(sched => {
            if (!sched.executionId) return;
            events.push({
                id: sched.id + '-s', type: 'schedule', variant: 'accent', icon: 'fa-calendar-check',
                title:    `${sched.scheduleNumber} · ${sched.title}`,
                subtitle: `Jadwal dieksekusi · ${sched.assignedTo || 'N/A'}`,
                time:     sched.updatedAt || sched.createdAt,
            });
        });

        return events.sort((a, b) => new Date(b.time) - new Date(a.time));
    }

    /* ── Render Live Events page feed ────────────────────────────────── */
    function renderPageFeed() {
        const feed = document.getElementById('leEventFeed');
        if (!feed) return;

        const filtered = currentFilter === 'all'
            ? allEvents
            : allEvents.filter(e => e.type === currentFilter);

        if (filtered.length === 0) {
            feed.innerHTML = `
                <div class="le-empty">
                    <i class="fas fa-bolt" style="font-size:28px;color:var(--muted-2);margin-bottom:10px;"></i>
                    <p>Belum ada event${currentFilter !== 'all' ? ' untuk kategori ini' : ''}</p>
                </div>`;
            return;
        }

        feed.innerHTML = filtered.map(ev => `
            <div class="le-item">
                <div class="le-ico le-ico-${ev.variant}"><i class="fas ${ev.icon}"></i></div>
                <div class="le-body">
                    <div class="le-title">${escHtml(ev.title)}</div>
                    <div class="le-sub">${escHtml(ev.subtitle)}</div>
                </div>
                <div class="le-time">
                    <div>${fmtRelative(ev.time)}</div>
                    <div style="font-size:10px;opacity:0.6;margin-top:2px;">${fmtDate(ev.time)}</div>
                </div>
            </div>`).join('');

        // Tab counts
        const counts = {
            all:       allEvents.length,
            incident:  allEvents.filter(e => e.type === 'incident').length,
            execution: allEvents.filter(e => e.type === 'execution').length,
            schedule:  allEvents.filter(e => e.type === 'schedule').length,
        };
        setText('leCountAll',   counts.all);
        setText('leCountInc',   counts.incident);
        setText('leCountExec',  counts.execution);
        setText('leCountSched', counts.schedule);
    }

    /* ── Render Live View panel (compact, no filter) ─────────────────── */
    function renderLiveViewPanel() {
        const feed = document.getElementById('lvEventsFeed');
        if (!feed) return;

        const events = allEvents.slice(0, 25);
        const lvDot = document.getElementById('lvDot');
        if (lvDot) lvDot.classList.remove('le-dot-loading');

        if (events.length === 0) {
            feed.innerHTML = `
                <div class="le-empty">
                    <i class="fas fa-bolt" style="font-size:22px;color:var(--muted-2);margin-bottom:8px;"></i>
                    <p>Belum ada event</p>
                </div>`;
            return;
        }

        feed.innerHTML = events.map(ev => `
            <div class="le-item">
                <div class="le-ico le-ico-${ev.variant}"><i class="fas ${ev.icon}"></i></div>
                <div class="le-body">
                    <div class="le-title">${escHtml(ev.title)}</div>
                    <div class="le-sub">${escHtml(ev.subtitle)}</div>
                </div>
                <div class="le-time">${fmtRelative(ev.time)}</div>
            </div>`).join('');
    }

    /* ── KPI (Live Events page) ──────────────────────────────────────── */
    function updateKPI() {
        const activeInc = incidents.filter(i => i.status !== 'Closed').length;
        const highPrio  = incidents.filter(i => (i.priority || '').toLowerCase() === 'high' && i.status !== 'Closed').length;
        const todayExec = executions.filter(e => isToday(e.endTime || e.startTime)).length;
        setText('leKpiActiveInc', activeInc);
        setText('leKpiHighPrio',  highPrio);
        setText('leKpiTodayExec', todayExec);
        setText('leKpiTotal',     allEvents.length);
        const el = document.getElementById('leKpiActiveInc');
        if (el) el.className = 'stat-value ' + (activeInc > 0 ? 'le-alert' : 'le-safe');
    }

    /* ── Nav badge ───────────────────────────────────────────────────── */
    function updateBadge() {
        const badge = document.getElementById('liveEventsBadge');
        if (!badge) return;
        const alertCount = allEvents.filter(e => e.variant === 'alert').length;
        badge.textContent = alertCount;
        badge.style.display = alertCount > 0 ? '' : 'none';
    }

    /* ── Misc UI ─────────────────────────────────────────────────────── */
    function setLoadingState(on) {
        // Dot on Live Events page
        const dot = document.getElementById('leDot');
        if (dot) dot.classList.toggle('le-dot-loading', on);
        // Dot on Live View panel
        const lvDot = document.getElementById('lvDot');
        if (lvDot) lvDot.classList.toggle('le-dot-loading', on);
    }

    function updateLastUpdated() {
        const el = document.getElementById('leLastUpdated');
        if (el) el.textContent = `Diperbarui: ${new Date().toLocaleTimeString('id-ID')}`;
    }

    /* ── Countdown ───────────────────────────────────────────────────── */
    function resetCountdown() {
        countdownVal = INTERVAL;
        setText('leCountdown', `${countdownVal}d`);
    }

    function startCountdownTimer() {
        if (countdownTimer) clearInterval(countdownTimer);
        countdownTimer = setInterval(() => {
            countdownVal = Math.max(0, countdownVal - 1);
            setText('leCountdown', `${countdownVal}d`);
            if (countdownVal <= 0) fetchAll();
        }, 1000);
    }

    /* ── Fetch all data ──────────────────────────────────────────────── */
    async function fetchAll() {
        setLoadingState(true);
        try {
            const [incR, execR, schedR] = await Promise.allSettled([
                fetch('/api/incidents').then(r => r.json()),
                fetch('/api/executions').then(r => r.json()),
                fetch('/api/schedules').then(r => r.json()),
            ]);
            if (incR.status   === 'fulfilled' && incR.value?.success)   incidents  = incR.value.data   || [];
            if (execR.status  === 'fulfilled' && execR.value?.success)  executions = execR.value.data  || [];
            if (schedR.status === 'fulfilled' && schedR.value?.success) schedules  = schedR.value.data || [];

            allEvents = buildEvents();

            // Render whichever panels exist in the DOM
            renderPageFeed();
            renderLiveViewPanel();
            updateKPI();
            updateBadge();
            updateLastUpdated();
            resetCountdown();
        } catch (e) {
            console.error('liveEventsModule:', e);
        } finally {
            setLoadingState(false);
        }
    }

    /* ── Filter tabs (Live Events page) ──────────────────────────────── */
    function initFilterTabs() {
        document.querySelectorAll('.le-filter-tab').forEach(btn => {
            btn.addEventListener('click', function () {
                document.querySelectorAll('.le-filter-tab').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                currentFilter = this.getAttribute('data-type');
                renderPageFeed();
            });
        });
    }

    /* ── Public API ──────────────────────────────────────────────────── */
    function init() {
        // Called when user navigates to Live Events page
        if (!pageInitialized) {
            initFilterTabs();
            pageInitialized = true;
        }
        fetchAll();
        startCountdownTimer();
    }

    function initLiveViewPanel() {
        // Called on page load to populate Live View panel immediately
        const lvDot = document.getElementById('lvDot');
        if (lvDot) lvDot.classList.add('le-dot-loading');
        fetchAll();
        startCountdownTimer();
    }

    function refresh() {
        resetCountdown();
        fetchAll();
    }

    return { init, initLiveViewPanel, refresh };
})();
