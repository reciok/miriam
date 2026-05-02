// ============================================
// GymFlow — History View
// ============================================

const HistoryView = (() => {
  let _filter = 'all'; // 'all' or exercise name

  async function render() {
    const el = document.getElementById('view-history');
    const [workouts, routines] = await Promise.all([
      DB.Workouts.getAll(),
      DB.Routines.getAll()
    ]);

    const sorted = [...workouts].sort((a, b) => b.timestamp - a.timestamp);

    // Collect unique exercise names for filter
    const exerciseNames = [...new Set(
      sorted.flatMap(w => (w.exercises || []).map(e => e.name))
    )].sort();

    const filtered = _filter === 'all'
      ? sorted
      : sorted.filter(w => (w.exercises || []).some(e => e.name === _filter));

    // Group by month
    const grouped = groupByMonth(filtered);

    el.innerHTML = `
      <div class="view-header">
        <div>
          <div class="view-title">HISTORIAL</div>
          <div class="view-subtitle">${workouts.length} sesiones registradas</div>
        </div>
      </div>

      <div class="filter-bar">
        <button class="filter-chip${_filter === 'all' ? ' active' : ''}" data-filter="all">Todos</button>
        ${exerciseNames.map(n => `<button class="filter-chip${_filter === n ? ' active' : ''}" data-filter="${Utils.escapeHtml(n)}">${Utils.escapeHtml(n)}</button>`).join('')}
      </div>

      <div class="history-list" id="history-list">
        ${filtered.length > 0
          ? renderGrouped(grouped, routines)
          : `<div class="empty-state">
              <div class="empty-icon">◷</div>
              <div class="empty-title">SIN HISTORIAL</div>
              <div class="empty-text">${_filter !== 'all' ? 'No hay entrenamientos con este ejercicio' : 'Completa tu primer entrenamiento'}</div>
            </div>`
        }
      </div>
    `;

    // Filter chips
    el.querySelectorAll('.filter-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        _filter = chip.dataset.filter;
        render();
      });
    });

    // History card click
    el.querySelectorAll('.history-card').forEach(card => {
      card.addEventListener('click', () => openDetail(card.dataset.workoutId, routines));
    });

    // Delete buttons
    el.querySelectorAll('.history-delete-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const ok = await UI.confirm('¿Eliminar este entrenamiento?');
        if (!ok) return;
        await DB.Workouts.delete(btn.dataset.workoutId);
        UI.toast('Entrenamiento eliminado', 'info');
        render();
      });
    });
  }

  function groupByMonth(workouts) {
    const groups = {};
    workouts.forEach(w => {
      const key = w.date ? w.date.slice(0, 7) : 'unknown';
      if (!groups[key]) groups[key] = [];
      groups[key].push(w);
    });
    return groups;
  }

  function renderGrouped(grouped, routines) {
    return Object.entries(grouped)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([month, ws]) => `
        <div class="history-month-group">
          <div style="font-family:var(--font-display);font-size:0.78rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--text3);padding:8px 0 4px;border-top:1px solid var(--border);margin-top:8px;first-of-type:border-top:none">
            ${Utils.monthYear(month + '-01')}
          </div>
          ${ws.map(w => renderHistoryCard(w, routines)).join('')}
        </div>
      `).join('');
  }

  function renderHistoryCard(w, routines) {
    const routine = routines.find(r => r.id === w.routineId);
    const color = routine?.color || w.color || 'var(--accent)';
    const name = routine?.name || w.routineName || 'Entrenamiento libre';
    const exCount = (w.exercises || []).length;
    const setsCount = w.totalSets || (w.exercises || []).reduce((s, ex) => s + (ex.sets || []).length, 0);
    const vol = w.totalVolume ? `${Math.round(w.totalVolume).toLocaleString('es-ES')} kg` : '—';
    const dur = w.duration ? Utils.formatDurationHM(w.duration) : '—';

    return `
      <div class="history-card" data-workout-id="${w.id}">
        <div class="history-date-block">
          <div class="history-day">${Utils.dayNum(w.date)}</div>
          <div class="history-month">${Utils.monthShort(w.date)}</div>
        </div>
        <div style="width:3px;height:48px;border-radius:2px;background:${color};flex-shrink:0"></div>
        <div class="history-info">
          <div class="history-routine">${Utils.escapeHtml(name)}</div>
          <div class="history-meta">${exCount} ejercicios · ${setsCount} sets · ${vol} · ${dur}</div>
        </div>
        <button class="btn btn-ghost btn-sm btn-icon history-delete-btn" data-workout-id="${w.id}" title="Eliminar">✕</button>
      </div>
    `;
  }

  async function openDetail(workoutId, routines) {
    const workout = await DB.Workouts.get(workoutId);
    if (!workout) return;
    const routine = routines.find(r => r.id === workout.routineId);
    const color = routine?.color || workout.color || 'var(--accent)';
    const name = routine?.name || workout.routineName || 'Entrenamiento libre';
    const dur = workout.duration ? Utils.formatDurationHM(workout.duration) : '—';
    const vol = workout.totalVolume ? `${Math.round(workout.totalVolume).toLocaleString('es-ES')} kg` : '—';

    UI.modal.open({
      title: Utils.escapeHtml(name).toUpperCase(),
      body: `
        <div style="display:flex;gap:12px;margin-bottom:20px;flex-wrap:wrap">
          <div class="stat-card accent" style="flex:1;min-width:110px">
            <div class="stat-value" style="font-size:1.6rem">${dur}</div>
            <div class="stat-label">Duración</div>
          </div>
          <div class="stat-card orange" style="flex:1;min-width:110px">
            <div class="stat-value" style="font-size:1.6rem">${vol}</div>
            <div class="stat-label">Volumen</div>
          </div>
          <div class="stat-card blue" style="flex:1;min-width:110px">
            <div class="stat-value" style="font-size:1.6rem">${workout.totalSets || 0}</div>
            <div class="stat-label">Sets totales</div>
          </div>
        </div>

        <div class="detail-section">
          <div class="detail-section-title">Fecha</div>
          <div>${Utils.formatDate(workout.date)} · ${new Date(workout.timestamp).toLocaleTimeString('es-ES', { hour:'2-digit', minute:'2-digit' })}</div>
        </div>

        <div class="detail-section">
          <div class="detail-section-title">Ejercicios</div>
          ${(workout.exercises || []).map(ex => renderExerciseDetail(ex)).join('')}
        </div>
      `,
      footer: `<button class="btn btn-secondary" id="detail-close">Cerrar</button>`,
    });
    document.getElementById('detail-close').addEventListener('click', UI.modal.close);
  }

  function renderExerciseDetail(ex) {
    const sets = ex.sets || [];
    const vol = sets.reduce((s, set) => s + (parseFloat(set.weight)||0) * (parseInt(set.reps)||0), 0);
    const maxWeight = Math.max(...sets.map(s => parseFloat(s.weight)||0), 0);
    return `
      <div style="background:var(--bg3);border:1px solid var(--border);border-radius:var(--radius);padding:14px;margin-bottom:8px">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
          <div style="font-family:var(--font-display);font-size:1rem;font-weight:700">${Utils.escapeHtml(ex.name)}</div>
          <div style="display:flex;gap:6px">
            ${maxWeight > 0 ? `<span class="max-badge">↑ ${maxWeight} kg</span>` : ''}
            ${vol > 0 ? `<span class="tag tag-gray">${Math.round(vol)} kg vol</span>` : ''}
          </div>
        </div>
        ${sets.length > 0 ? `
          <table style="width:100%;border-collapse:collapse;font-size:0.85rem">
            <thead>
              <tr style="color:var(--text3)">
                <th style="text-align:left;padding:4px 8px;font-weight:600">#</th>
                <th style="padding:4px 8px;font-weight:600">Peso</th>
                <th style="padding:4px 8px;font-weight:600">Reps</th>
                <th style="padding:4px 8px;font-weight:600">RIR</th>
                <th style="padding:4px 8px;font-weight:600">1RM est.</th>
              </tr>
            </thead>
            <tbody>
              ${sets.map((s, i) => `
                <tr style="border-top:1px solid var(--border)">
                  <td style="padding:6px 8px;font-family:var(--font-mono);color:var(--text3)">${i+1}</td>
                  <td style="padding:6px 8px;text-align:center">${s.weight ? s.weight + ' kg' : '—'}</td>
                  <td style="padding:6px 8px;text-align:center">${s.reps || '—'}</td>
                  <td style="padding:6px 8px;text-align:center">${s.rir !== '' && s.rir !== undefined ? s.rir : '—'}</td>
                  <td style="padding:6px 8px;text-align:center;font-family:var(--font-mono);color:var(--accent)">${s.weight && s.reps ? Utils.e1rm(parseFloat(s.weight), parseInt(s.reps)) + ' kg' : '—'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        ` : '<div class="text-muted" style="font-size:0.85rem">Sin sets registrados</div>'}
      </div>
    `;
  }

  return { render };
})();
