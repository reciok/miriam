// ============================================
// GymFlow — Dashboard View
// ============================================

const DashboardView = (() => {

  async function render() {
    const el = document.getElementById('view-dashboard');
    const [workouts, routines] = await Promise.all([
      DB.Workouts.getAll(),
      DB.Routines.getAll()
    ]);

    const streak = await calcStreak();
    document.getElementById('streak-count').textContent = streak;

    const today = Utils.dateStr();
    const todayWorkouts = workouts.filter(w => w.date === today);
    const thisWeek = getThisWeekWorkouts(workouts);
    const totalVolume = workouts.reduce((s, w) => s + (w.totalVolume || 0), 0);

    // Last workout
    const sorted = [...workouts].sort((a, b) => b.timestamp - a.timestamp);
    const last = sorted[0];

    // Recent 7 days activity
    const activityData = last7Days(workouts);

    el.innerHTML = `
      <div class="view-header">
        <div>
          <div class="view-title">DASHBOARD</div>
          <div class="view-subtitle">${formatGreeting()} — ${new Date().toLocaleDateString('es-ES', { weekday:'long', day:'numeric', month:'long' })}</div>
        </div>
        <button class="btn btn-primary" id="dash-train-btn">
          <span>◉</span> Entrenar ahora
        </button>
      </div>

      <div class="stats-grid">
        <div class="stat-card accent">
          <div class="stat-value">${streak}</div>
          <div class="stat-label">Racha actual</div>
          <div class="stat-sub">días consecutivos</div>
        </div>
        <div class="stat-card orange">
          <div class="stat-value">${workouts.length}</div>
          <div class="stat-label">Entrenamientos</div>
          <div class="stat-sub">totales</div>
        </div>
        <div class="stat-card blue">
          <div class="stat-value">${thisWeek.length}</div>
          <div class="stat-label">Esta semana</div>
          <div class="stat-sub">sesiones</div>
        </div>
        <div class="stat-card success">
          <div class="stat-value">${formatVolume(totalVolume)}</div>
          <div class="stat-label">Volumen total</div>
          <div class="stat-sub">kg levantados</div>
        </div>
      </div>

      <!-- Activity Bar Chart -->
      <div style="padding: 0 32px 16px">
        <div class="card">
          <div class="card-header">
            <span class="card-title">ACTIVIDAD — ÚLTIMOS 7 DÍAS</span>
          </div>
          <div class="card-body" style="padding:16px 20px">
            <div class="activity-bars" id="activity-bars"></div>
          </div>
        </div>
      </div>

      <!-- Today -->
      <div style="padding: 0 32px 16px">
        <div class="card">
          <div class="card-header">
            <span class="card-title">HOY</span>
            ${todayWorkouts.length > 0 ? `<span class="tag tag-success">✓ ${todayWorkouts.length} sesión${todayWorkouts.length > 1 ? 'es' : ''}</span>` : '<span class="tag tag-gray">Sin registrar</span>'}
          </div>
          <div class="card-body" style="padding:0">
            ${todayWorkouts.length > 0
              ? todayWorkouts.map(w => renderWorkoutRow(w, routines)).join('')
              : `<div class="empty-state" style="padding:28px">
                  <div class="empty-icon">💪</div>
                  <div class="empty-title">¡Día de descanso!</div>
                  <div class="empty-text">No hay entrenamientos registrados hoy</div>
                </div>`
            }
          </div>
        </div>
      </div>

      <!-- Last workout -->
      ${last && last.date !== today ? `
      <div style="padding: 0 32px 16px">
        <div class="card">
          <div class="card-header">
            <span class="card-title">ÚLTIMO ENTRENAMIENTO</span>
            <span class="text-muted" style="font-size:0.82rem">${Utils.formatDate(last.date)}</span>
          </div>
          <div class="card-body" style="padding:0">
            ${renderWorkoutRow(last, routines)}
          </div>
        </div>
      </div>` : ''}

      <!-- Routines quick access -->
      <div style="padding: 0 32px 32px">
        <div class="card">
          <div class="card-header">
            <span class="card-title">MIS RUTINAS</span>
            <button class="btn btn-ghost btn-sm" id="dash-manage-routines">Gestionar</button>
          </div>
          <div class="card-body" style="padding:0">
            ${routines.length > 0
              ? routines.slice(0, 4).map(r => `
                <div class="dash-routine-item" data-routine-id="${r.id}">
                  <div class="dash-routine-dot" style="background:${r.color || 'var(--accent)'}"></div>
                  <div class="dash-routine-name">${Utils.escapeHtml(r.name)}</div>
                  <button class="btn btn-sm btn-primary dash-routine-train" data-routine-id="${r.id}">Iniciar</button>
                </div>
              `).join('')
              : `<div class="empty-state" style="padding:24px">
                  <div class="empty-icon">◈</div>
                  <div class="empty-title">Sin rutinas</div>
                  <div class="empty-text">Crea tu primera rutina de entrenamiento</div>
                </div>`
            }
          </div>
        </div>
      </div>
    `;

    renderActivityBars(activityData);

    el.querySelector('#dash-train-btn')?.addEventListener('click', () => UI.navigate('train'));
    el.querySelector('#dash-manage-routines')?.addEventListener('click', () => UI.navigate('routines'));
    el.querySelectorAll('.dash-routine-train').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const rid = btn.dataset.routineId;
        TrainView.startWithRoutine(rid);
        UI.navigate('train');
      });
    });
  }

  function renderWorkoutRow(w, routines) {
    const routine = routines.find(r => r.id === w.routineId);
    const name = routine ? routine.name : (w.routineName || 'Entrenamiento libre');
    const dur = w.duration ? Utils.formatDurationHM(w.duration) : '—';
    const vol = w.totalVolume ? `${Math.round(w.totalVolume).toLocaleString('es-ES')} kg` : '—';
    const sets = w.exercises ? w.exercises.reduce((s, ex) => s + (ex.sets ? ex.sets.length : 0), 0) : 0;
    const color = routine?.color || 'var(--accent)';
    return `
      <div style="display:flex;align-items:center;gap:14px;padding:14px 20px;border-bottom:1px solid var(--border)">
        <div style="width:4px;height:40px;border-radius:2px;background:${color};flex-shrink:0"></div>
        <div style="flex:1">
          <div style="font-family:var(--font-display);font-size:1rem;font-weight:700">${Utils.escapeHtml(name)}</div>
          <div style="font-size:0.8rem;color:var(--text3)">${sets} sets · ${vol} · ${dur}</div>
        </div>
      </div>
    `;
  }

  function getThisWeekWorkouts(workouts) {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0,0,0,0);
    return workouts.filter(w => new Date(w.date + 'T00:00:00') >= startOfWeek);
  }

  function last7Days(workouts) {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const str = Utils.dateStr(d);
      const ws = workouts.filter(w => w.date === str);
      days.push({ date: str, count: ws.length, volume: ws.reduce((s, w) => s + (w.totalVolume || 0), 0) });
    }
    return days;
  }

  function renderActivityBars(data) {
    const container = document.getElementById('activity-bars');
    if (!container) return;
    const maxVol = Math.max(...data.map(d => d.volume), 1);
    container.style.cssText = 'display:flex;gap:8px;align-items:flex-end;height:80px;';
    data.forEach(d => {
      const pct = d.volume > 0 ? Math.max((d.volume / maxVol) * 70 + 10, 16) : 4;
      const isToday = d.date === Utils.dateStr();
      const day = new Date(d.date + 'T00:00:00').toLocaleDateString('es-ES', { weekday: 'short' }).slice(0,2).toUpperCase();
      const bar = document.createElement('div');
      bar.style.cssText = `
        flex:1; display:flex; flex-direction:column; align-items:center; gap:4px; justify-content:flex-end;
      `;
      bar.innerHTML = `
        <div style="
          width:100%; height:${pct}px; border-radius:3px 3px 0 0;
          background:${d.volume > 0 ? (isToday ? 'var(--accent)' : 'var(--bg4)') : 'var(--bg3)'};
          border:1px solid ${d.volume > 0 ? (isToday ? 'var(--accent)' : 'var(--border2)') : 'var(--border)'};
          transition:height 0.4s ease;
          ${isToday && d.volume > 0 ? 'box-shadow:0 0 8px var(--accent-glow);' : ''}
        "></div>
        <div style="font-size:0.65rem;color:${isToday ? 'var(--accent)' : 'var(--text3)'};font-family:var(--font-display);font-weight:700;letter-spacing:0.05em">${day}</div>
      `;
      container.appendChild(bar);
    });
  }

  function formatGreeting() {
    const h = new Date().getHours();
    if (h < 6) return 'Buenas noches';
    if (h < 12) return 'Buenos días';
    if (h < 20) return 'Buenas tardes';
    return 'Buenas noches';
  }

  function formatVolume(v) {
    if (v >= 1000000) return (v / 1000000).toFixed(1) + 'M';
    if (v >= 1000) return Math.round(v / 1000) + 'k';
    return Math.round(v).toString();
  }

  return { render };
})();
