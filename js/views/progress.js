// ============================================
// GymFlow — Progress View
// ============================================

const ProgressView = (() => {
  let _selectedExercise = null;
  let _charts = {};

  async function render() {
    const el = document.getElementById('view-progress');
    const workouts = await DB.Workouts.getAll();
    const sorted = [...workouts].sort((a, b) => a.timestamp - b.timestamp);

    // Gather all exercise names
    const exerciseMap = {};
    sorted.forEach(w => {
      (w.exercises || []).forEach(ex => {
        if (!exerciseMap[ex.name]) exerciseMap[ex.name] = [];
        exerciseMap[ex.name].push({ date: w.date, sets: ex.sets || [], workoutId: w.id });
      });
    });
    const exerciseNames = Object.keys(exerciseMap).sort();
    if (!_selectedExercise || !exerciseMap[_selectedExercise]) {
      _selectedExercise = exerciseNames[0] || null;
    }

    // Volume over time (all workouts)
    const volumeData = sorted.map(w => ({
      date: w.date,
      volume: w.totalVolume || 0,
    }));

    // Frequency
    const last30Days = getFrequency(sorted, 30);
    const last90Days = getFrequency(sorted, 90);

    el.innerHTML = `
      <div class="view-header">
        <div>
          <div class="view-title">PROGRESO</div>
          <div class="view-subtitle">Análisis de rendimiento</div>
        </div>
      </div>

      <div class="progress-content">

        <!-- Summary Stats -->
        <div class="stats-grid" style="padding:0 0 20px">
          ${renderPrCard(exerciseMap)}
          <div class="stat-card blue">
            <div class="stat-value">${sorted.length}</div>
            <div class="stat-label">Sesiones totales</div>
          </div>
          <div class="stat-card orange">
            <div class="stat-value">${last30Days}</div>
            <div class="stat-label">Últimos 30 días</div>
            <div class="stat-sub">sesiones</div>
          </div>
          <div class="stat-card success">
            <div class="stat-value">${Math.round(getTotalVolume(sorted) / 1000)}k</div>
            <div class="stat-label">kg totales</div>
            <div class="stat-sub">volumen histórico</div>
          </div>
        </div>

        <!-- Volume Chart -->
        ${sorted.length >= 2 ? `
        <div class="chart-card">
          <h3>VOLUMEN POR SESIÓN</h3>
          <div class="chart-wrap">
            <canvas id="chart-volume"></canvas>
          </div>
        </div>` : ''}

        <!-- Exercise Progress -->
        ${exerciseNames.length > 0 ? `
        <div class="chart-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
            <h3 style="margin:0">PROGRESIÓN POR EJERCICIO</h3>
            <select class="form-select" id="exercise-select" style="width:auto;min-width:180px">
              ${exerciseNames.map(n => `<option value="${n}" ${n === _selectedExercise ? 'selected' : ''}>${Utils.escapeHtml(n)}</option>`).join('')}
            </select>
          </div>
          <div class="chart-wrap">
            <canvas id="chart-exercise"></canvas>
          </div>
          <div id="exercise-stats" style="margin-top:16px"></div>
        </div>` : ''}

        <!-- Records Table -->
        ${exerciseNames.length > 0 ? `
        <div class="chart-card">
          <h3>MÁXIMOS HISTÓRICOS</h3>
          <table class="data-table">
            <thead>
              <tr>
                <th>Ejercicio</th>
                <th>Peso máx.</th>
                <th>1RM est.</th>
                <th>Mejor sesión</th>
              </tr>
            </thead>
            <tbody>
              ${exerciseNames.map(name => renderRecordRow(name, exerciseMap[name])).join('')}
            </tbody>
          </table>
        </div>` : ''}

        ${sorted.length === 0 ? `
          <div class="empty-state">
            <div class="empty-icon">◬</div>
            <div class="empty-title">SIN DATOS</div>
            <div class="empty-text">Registra entrenamientos para ver tu progreso</div>
          </div>
        ` : ''}

      </div>
    `;

    // Destroy old charts
    Object.values(_charts).forEach(c => c.destroy());
    _charts = {};

    // Render volume chart
    if (sorted.length >= 2) {
      renderVolumeChart(volumeData);
    }

    // Render exercise chart
    if (_selectedExercise && exerciseMap[_selectedExercise]) {
      renderExerciseChart(exerciseMap[_selectedExercise], _selectedExercise);
      renderExerciseStats(exerciseMap[_selectedExercise]);
    }

    // Exercise select
    document.getElementById('exercise-select')?.addEventListener('change', (e) => {
      _selectedExercise = e.target.value;
      if (_charts['exercise']) { _charts['exercise'].destroy(); delete _charts['exercise']; }
      renderExerciseChart(exerciseMap[_selectedExercise], _selectedExercise);
      renderExerciseStats(exerciseMap[_selectedExercise]);
    });
  }

  function renderPrCard(exerciseMap) {
    // Find highest 1RM across all exercises
    let maxRM = 0, maxExercise = '';
    Object.entries(exerciseMap).forEach(([name, sessions]) => {
      sessions.forEach(s => s.sets.forEach(set => {
        const rm = Utils.e1rm(parseFloat(set.weight)||0, parseInt(set.reps)||0);
        if (rm > maxRM) { maxRM = rm; maxExercise = name; }
      }));
    });
    return `
      <div class="stat-card accent">
        <div class="stat-value">${maxRM > 0 ? maxRM + ' kg' : '—'}</div>
        <div class="stat-label">1RM estimado</div>
        <div class="stat-sub">${Utils.escapeHtml(maxExercise) || 'sin datos'}</div>
      </div>
    `;
  }

  function renderRecordRow(name, sessions) {
    let maxWeight = 0, maxRM = 0, bestDate = '';
    sessions.forEach(s => {
      s.sets.forEach(set => {
        const w = parseFloat(set.weight) || 0;
        const rm = Utils.e1rm(w, parseInt(set.reps)||0);
        if (w > maxWeight) { maxWeight = w; bestDate = s.date; }
        if (rm > maxRM) maxRM = rm;
      });
    });
    return `
      <tr>
        <td><strong>${Utils.escapeHtml(name)}</strong></td>
        <td><span class="max-badge">↑ ${maxWeight > 0 ? maxWeight + ' kg' : '—'}</span></td>
        <td class="mono text-accent">${maxRM > 0 ? maxRM + ' kg' : '—'}</td>
        <td class="text-muted">${bestDate ? Utils.formatDate(bestDate) : '—'}</td>
      </tr>
    `;
  }

  function getFrequency(workouts, days) {
    const cutoff = Date.now() - days * 86400000;
    return workouts.filter(w => w.timestamp >= cutoff).length;
  }

  function getTotalVolume(workouts) {
    return workouts.reduce((s, w) => s + (w.totalVolume || 0), 0);
  }

  const CHART_DEFAULTS = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1c1c1c',
        borderColor: '#383838',
        borderWidth: 1,
        titleColor: '#a0a0a0',
        bodyColor: '#f0f0f0',
        titleFont: { family: "'JetBrains Mono', monospace", size: 11 },
        bodyFont: { family: "'JetBrains Mono', monospace", size: 12 },
      },
    },
    scales: {
      x: {
        grid: { color: '#1c1c1c' },
        ticks: { color: '#606060', font: { family: "'Barlow Condensed', sans-serif", size: 11 } },
      },
      y: {
        grid: { color: '#1c1c1c' },
        ticks: { color: '#606060', font: { family: "'Barlow Condensed', sans-serif", size: 11 } },
      },
    },
  };

  function renderVolumeChart(data) {
    const canvas = document.getElementById('chart-volume');
    if (!canvas) return;
    const last20 = data.slice(-20);
    _charts['volume'] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: last20.map(d => {
          const date = new Date(d.date + 'T00:00:00');
          return date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
        }),
        datasets: [{
          data: last20.map(d => Math.round(d.volume)),
          backgroundColor: 'rgba(232,255,58,0.25)',
          borderColor: '#e8ff3a',
          borderWidth: 1,
          borderRadius: 3,
        }],
      },
      options: {
        ...CHART_DEFAULTS,
        scales: {
          ...CHART_DEFAULTS.scales,
          y: { ...CHART_DEFAULTS.scales.y, ticks: { ...CHART_DEFAULTS.scales.y.ticks, callback: v => v >= 1000 ? (v/1000).toFixed(1)+'k' : v } },
        },
      },
    });
  }

  function renderExerciseChart(sessions, name) {
    const canvas = document.getElementById('chart-exercise');
    if (!canvas) return;

    // Best weight per session
    const points = sessions.map(s => {
      const maxWeight = Math.max(...s.sets.map(set => parseFloat(set.weight)||0), 0);
      const maxRM = Math.max(...s.sets.map(set => Utils.e1rm(parseFloat(set.weight)||0, parseInt(set.reps)||0)), 0);
      return { date: s.date, weight: maxWeight, rm: maxRM };
    }).filter(p => p.weight > 0);

    if (points.length < 1) return;

    const labels = points.map(p => {
      const d = new Date(p.date + 'T00:00:00');
      return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
    });

    _charts['exercise'] = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Peso (kg)',
            data: points.map(p => p.weight),
            borderColor: '#e8ff3a',
            backgroundColor: 'rgba(232,255,58,0.06)',
            tension: 0.3,
            fill: true,
            pointBackgroundColor: '#e8ff3a',
            pointRadius: 4,
            pointHoverRadius: 6,
          },
          {
            label: '1RM est. (kg)',
            data: points.map(p => p.rm),
            borderColor: '#ff8c40',
            backgroundColor: 'rgba(255,140,64,0.04)',
            tension: 0.3,
            fill: false,
            borderDash: [4, 4],
            pointBackgroundColor: '#ff8c40',
            pointRadius: 3,
            pointHoverRadius: 5,
          },
        ],
      },
      options: {
        ...CHART_DEFAULTS,
        plugins: {
          ...CHART_DEFAULTS.plugins,
          legend: {
            display: true,
            labels: { color: '#a0a0a0', font: { family: "'Barlow Condensed', sans-serif", size: 12 }, boxWidth: 16 },
          },
        },
      },
    });
  }

  function renderExerciseStats(sessions) {
    const el = document.getElementById('exercise-stats');
    if (!el) return;
    const allSets = sessions.flatMap(s => s.sets);
    const maxWeight = Math.max(...allSets.map(s => parseFloat(s.weight)||0), 0);
    const maxRM = Math.max(...allSets.map(s => Utils.e1rm(parseFloat(s.weight)||0, parseInt(s.reps)||0)), 0);
    const totalVol = sessions.reduce((sum, s) =>
      sum + s.sets.reduce((sv, set) => sv + (parseFloat(set.weight)||0) * (parseInt(set.reps)||0), 0), 0);

    el.innerHTML = `
      <div style="display:flex;gap:12px;flex-wrap:wrap">
        <div style="flex:1;min-width:100px;background:var(--bg3);border:1px solid var(--border);border-radius:var(--radius);padding:12px;text-align:center">
          <div style="font-family:var(--font-display);font-size:1.4rem;font-weight:800;color:var(--accent)">${maxWeight > 0 ? maxWeight + ' kg' : '—'}</div>
          <div style="font-size:0.75rem;color:var(--text3);letter-spacing:0.08em;text-transform:uppercase">Peso máximo</div>
        </div>
        <div style="flex:1;min-width:100px;background:var(--bg3);border:1px solid var(--border);border-radius:var(--radius);padding:12px;text-align:center">
          <div style="font-family:var(--font-display);font-size:1.4rem;font-weight:800;color:var(--orange)">${maxRM > 0 ? maxRM + ' kg' : '—'}</div>
          <div style="font-size:0.75rem;color:var(--text3);letter-spacing:0.08em;text-transform:uppercase">1RM estimado</div>
        </div>
        <div style="flex:1;min-width:100px;background:var(--bg3);border:1px solid var(--border);border-radius:var(--radius);padding:12px;text-align:center">
          <div style="font-family:var(--font-display);font-size:1.4rem;font-weight:800;color:var(--blue)">${sessions.length}</div>
          <div style="font-size:0.75rem;color:var(--text3);letter-spacing:0.08em;text-transform:uppercase">Sesiones</div>
        </div>
        <div style="flex:1;min-width:100px;background:var(--bg3);border:1px solid var(--border);border-radius:var(--radius);padding:12px;text-align:center">
          <div style="font-family:var(--font-display);font-size:1.4rem;font-weight:800;color:var(--success)">${totalVol > 0 ? Math.round(totalVol).toLocaleString('es-ES') + ' kg' : '—'}</div>
          <div style="font-size:0.75rem;color:var(--text3);letter-spacing:0.08em;text-transform:uppercase">Volumen total</div>
        </div>
      </div>
    `;
  }

  return { render };
})();
