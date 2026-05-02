// ============================================
// GymFlow — Train View
// ============================================

const TrainView = (() => {
  let _session = null; // { routineId, routineName, color, startTime, exercises: [...] }
  let _timerInterval = null;

  async function render() {
    const el = document.getElementById('view-train');
    if (_session) {
      renderSession(el);
      return;
    }

    const routines = await DB.Routines.getAll();
    el.innerHTML = `
      <div class="view-header">
        <div>
          <div class="view-title">ENTRENAR</div>
          <div class="view-subtitle">Selecciona una rutina o crea un entrenamiento libre</div>
        </div>
      </div>

      <div style="padding: 24px 32px">
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px" id="train-routine-grid">
          <!-- Free training card -->
          <div class="train-select-card" id="free-train-card" style="border-color:var(--border2)">
            <div class="tsc-icon" style="color:var(--text2)">⊕</div>
            <div class="tsc-name">Entrenamiento libre</div>
            <div class="tsc-meta">Sin rutina preestablecida</div>
          </div>
          ${routines.map(r => `
            <div class="train-select-card" data-routine-id="${r.id}" style="border-color:${r.color || 'var(--border)'}">
              <div class="tsc-icon" style="color:${r.color || 'var(--accent)'}">◉</div>
              <div class="tsc-name">${Utils.escapeHtml(r.name)}</div>
              <div class="tsc-meta">${r.description ? Utils.escapeHtml(r.description) : 'Iniciar sesión'}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    // Inline styles for these cards
    el.querySelectorAll('.train-select-card').forEach(card => {
      card.style.cssText += `
        background:var(--bg2);border:1px solid;border-radius:var(--radius-lg);
        padding:24px;cursor:pointer;transition:all 0.18s ease;text-align:center;
      `;
      card.addEventListener('mouseenter', () => { card.style.transform = 'translateY(-2px)'; });
      card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    });
    document.querySelector('.tsc-icon') && [...el.querySelectorAll('.tsc-icon')].forEach(i => {
      i.style.cssText = 'font-size:2rem;margin-bottom:10px;';
    });
    el.querySelectorAll('.tsc-name').forEach(n => {
      n.style.cssText = 'font-family:var(--font-display);font-size:1.1rem;font-weight:800;letter-spacing:0.03em;';
    });
    el.querySelectorAll('.tsc-meta').forEach(m => {
      m.style.cssText = 'font-size:0.82rem;color:var(--text2);margin-top:4px;';
    });

    document.getElementById('free-train-card').addEventListener('click', () => startSession(null));
    el.querySelectorAll('[data-routine-id]').forEach(card => {
      card.addEventListener('click', () => startSession(card.dataset.routineId));
    });
  }

  async function startWithRoutine(routineId) {
    await startSession(routineId);
  }

  async function startSession(routineId) {
    let exercises = [];
    let routineName = 'Entrenamiento libre';
    let color = 'var(--accent)';

    if (routineId) {
      const routine = await DB.Routines.get(routineId);
      if (routine) {
        routineName = routine.name;
        color = routine.color || 'var(--accent)';
        const dbExercises = await DB.Exercises.getByRoutine(routineId);
        exercises = dbExercises.map(ex => ({
          ...Utils.clone(ex),
          instanceId: Utils.uid(),
          sets: buildDefaultSets(ex),
        }));
      }
    }

    _session = {
      routineId: routineId || null,
      routineName,
      color,
      startTime: Date.now(),
      exercises,
    };

    const el = document.getElementById('view-train');
    renderSession(el);
    startTimer();
  }

  function buildDefaultSets(ex) {
    const n = ex.sets || 3;
    return Array.from({ length: n }, (_, i) => ({
      id: Utils.uid(),
      num: i + 1,
      weight: ex.weight || '',
      reps: ex.reps || '',
      time: ex.time || '',
      rir: ex.rir !== undefined ? ex.rir : '',
      done: false,
    }));
  }

  function renderSession(el) {
    const s = _session;
    el.innerHTML = `
      <div class="train-session-header">
        <div class="train-session-info">
          <div class="train-session-name" style="color:${s.color}">${Utils.escapeHtml(s.routineName)}</div>
          <div class="train-session-timer" id="session-timer">⏱ 0:00</div>
        </div>
        <div class="train-session-actions">
          <button class="btn btn-ghost btn-sm" id="add-exercise-btn">+ Ejercicio</button>
          <button class="btn btn-primary" id="finish-session-btn">✓ Finalizar</button>
          <button class="btn btn-ghost btn-sm btn-icon" id="cancel-session-btn" title="Cancelar">✕</button>
        </div>
      </div>

      <div id="train-exercises" style="padding:16px 0 32px">
        ${s.exercises.map(ex => renderExerciseBlock(ex)).join('')}
      </div>
    `;

    updateTimer();
    bindSessionEvents(el);
    bindExerciseBlockEvents(el);
  }

  function renderExerciseBlock(ex) {
    const sets = ex.sets || [];
    const done = sets.filter(s => s.done).length;
    return `
      <div class="train-exercise-block" id="teb-${ex.instanceId}">
        <div class="teb-header" data-ex-id="${ex.instanceId}">
          <div>
            <div class="teb-name">${Utils.escapeHtml(ex.name)}</div>
            ${ex.muscleGroup ? `<div style="font-size:0.78rem;color:var(--text3)">${Utils.escapeHtml(ex.muscleGroup)}</div>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span class="teb-progress">${done}/${sets.length} sets</span>
            <span class="collapse-arrow open" id="arr-${ex.instanceId}">▶</span>
          </div>
        </div>
        <div class="teb-body" id="teb-body-${ex.instanceId}">
          <div class="sets-table-wrap">
            <table class="sets-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Peso (kg)</th>
                  <th>Reps</th>
                  <th>Tiempo</th>
                  <th>RIR</th>
                  <th>✓</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="sets-body-${ex.instanceId}">
                ${sets.map(s => renderSetRow(s, ex.instanceId)).join('')}
              </tbody>
            </table>
          </div>
          <div class="add-set-row">
            <button class="btn btn-ghost btn-sm add-set-btn" data-ex-id="${ex.instanceId}">+ Añadir set</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderSetRow(set, exId) {
    return `
      <tr class="set-row${set.done ? ' done' : ''}" id="set-row-${set.id}">
        <td><span class="set-number">${set.num}</span></td>
        <td><input class="set-input" type="number" step="0.5" min="0" placeholder="—" value="${set.weight}" data-field="weight" data-set-id="${set.id}" data-ex-id="${exId}"></td>
        <td><input class="set-input" type="number" min="0" placeholder="—" value="${set.reps}" data-field="reps" data-set-id="${set.id}" data-ex-id="${exId}"></td>
        <td><input class="set-input" type="number" min="0" placeholder="—" value="${set.time}" data-field="time" data-set-id="${set.id}" data-ex-id="${exId}"></td>
        <td><input class="set-input" type="number" min="0" max="5" placeholder="—" value="${set.rir}" data-field="rir" data-set-id="${set.id}" data-ex-id="${exId}"></td>
        <td><input type="checkbox" class="set-done" ${set.done ? 'checked' : ''} data-set-id="${set.id}" data-ex-id="${exId}"></td>
        <td><button class="btn btn-ghost btn-sm btn-icon remove-set-btn" data-set-id="${set.id}" data-ex-id="${exId}" style="padding:4px">✕</button></td>
      </tr>
    `;
  }

  function bindSessionEvents(el) {
    el.querySelector('#finish-session-btn').addEventListener('click', finishSession);
    el.querySelector('#cancel-session-btn').addEventListener('click', cancelSession);
    el.querySelector('#add-exercise-btn').addEventListener('click', openAddExerciseModal);
  }

  function bindExerciseBlockEvents(el) {
    // Collapse toggle
    el.querySelectorAll('.teb-header').forEach(header => {
      header.addEventListener('click', (e) => {
        if (e.target.closest('button') || e.target.closest('input')) return;
        const exId = header.dataset.exId;
        const body = document.getElementById(`teb-body-${exId}`);
        const arrow = document.getElementById(`arr-${exId}`);
        const isOpen = body.style.display !== 'none';
        body.style.display = isOpen ? 'none' : '';
        arrow.classList.toggle('open', !isOpen);
      });
    });

    // Set input changes
    el.addEventListener('input', (e) => {
      if (!e.target.classList.contains('set-input')) return;
      const { setId, exId, field } = e.target.dataset;
      updateSetField(exId, setId, field, e.target.value);
    });

    // Done checkbox
    el.addEventListener('change', (e) => {
      if (!e.target.classList.contains('set-done')) return;
      const { setId, exId } = e.target.dataset;
      updateSetField(exId, setId, 'done', e.target.checked);
      const row = document.getElementById(`set-row-${setId}`);
      row.classList.toggle('done', e.target.checked);
      updateTebProgress(exId);
    });

    // Remove set
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('.remove-set-btn');
      if (!btn) return;
      removeSet(btn.dataset.exId, btn.dataset.setId);
    });

    // Add set
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('.add-set-btn');
      if (!btn) return;
      addSet(btn.dataset.exId);
    });
  }

  function updateSetField(exId, setId, field, value) {
    const ex = _session.exercises.find(e => e.instanceId === exId);
    if (!ex) return;
    const set = ex.sets.find(s => s.id === setId);
    if (!set) return;
    set[field] = field === 'done' ? value : value;
  }

  function updateTebProgress(exId) {
    const ex = _session.exercises.find(e => e.instanceId === exId);
    if (!ex) return;
    const done = ex.sets.filter(s => s.done).length;
    const total = ex.sets.length;
    const prog = document.querySelector(`#teb-${exId} .teb-progress`);
    if (prog) prog.textContent = `${done}/${total} sets`;
  }

  function addSet(exId) {
    const ex = _session.exercises.find(e => e.instanceId === exId);
    if (!ex) return;
    const last = ex.sets[ex.sets.length - 1];
    const newSet = {
      id: Utils.uid(),
      num: ex.sets.length + 1,
      weight: last?.weight || '',
      reps: last?.reps || '',
      time: last?.time || '',
      rir: last?.rir !== undefined ? last.rir : '',
      done: false,
    };
    ex.sets.push(newSet);
    const tbody = document.getElementById(`sets-body-${exId}`);
    if (tbody) {
      const row = document.createElement('tr');
      row.outerHTML; // just insert
      tbody.insertAdjacentHTML('beforeend', renderSetRow(newSet, exId));
    }
    updateTebProgress(exId);
  }

  function removeSet(exId, setId) {
    const ex = _session.exercises.find(e => e.instanceId === exId);
    if (!ex || ex.sets.length <= 1) return;
    ex.sets = ex.sets.filter(s => s.id !== setId);
    ex.sets.forEach((s, i) => s.num = i + 1);
    const tbody = document.getElementById(`sets-body-${exId}`);
    if (tbody) {
      const row = document.getElementById(`set-row-${setId}`);
      if (row) row.remove();
      // Update set numbers
      tbody.querySelectorAll('.set-number').forEach((el, i) => el.textContent = i + 1);
    }
    updateTebProgress(exId);
  }

  async function openAddExerciseModal() {
    const routineExercises = _session.routineId
      ? await DB.Exercises.getByRoutine(_session.routineId)
      : [];
    const allExercises = await DB.Exercises.getAll();

    UI.modal.open({
      title: 'AÑADIR EJERCICIO',
      body: `
        <div class="form-group">
          <label class="form-label">Nombre *</label>
          <input class="form-input" id="ae-name" type="text" placeholder="Nombre del ejercicio" autocomplete="off">
        </div>
        <div class="form-group">
          <label class="form-label">Grupo muscular</label>
          <select class="form-select" id="ae-muscle">
            <option value="">— Seleccionar —</option>
            ${Utils.MUSCLE_GROUPS.map(g => `<option value="${g}">${g}</option>`).join('')}
          </select>
        </div>
        <div class="form-row-3">
          <div class="form-group">
            <label class="form-label">Peso (kg)</label>
            <input class="form-input" id="ae-weight" type="number" step="0.5" min="0" placeholder="0">
          </div>
          <div class="form-group">
            <label class="form-label">Reps</label>
            <input class="form-input" id="ae-reps" type="number" min="1" placeholder="10">
          </div>
          <div class="form-group">
            <label class="form-label">Sets</label>
            <input class="form-input" id="ae-sets" type="number" min="1" placeholder="3">
          </div>
        </div>
        ${routineExercises.length > 0 ? `
          <div class="detail-section mt-16">
            <div class="detail-section-title">DE TU RUTINA</div>
            <div class="exercise-select-list">
              ${routineExercises.map(e => `<div class="exercise-select-item" data-name="${Utils.escapeHtml(e.name)}" data-weight="${e.weight||''}" data-reps="${e.reps||''}" data-sets="${e.sets||''}" data-muscle="${e.muscleGroup||''}">${Utils.escapeHtml(e.name)}${e.muscleGroup ? ` <span class="text-muted" style="font-size:0.78rem">· ${Utils.escapeHtml(e.muscleGroup)}</span>` : ''}</div>`).join('')}
            </div>
          </div>` : ''}
      `,
      footer: `
        <button class="btn btn-secondary" id="ae-cancel">Cancelar</button>
        <button class="btn btn-primary" id="ae-add">Añadir</button>
      `,
    });

    // Quick fill from routine
    document.querySelectorAll('.exercise-select-item').forEach(item => {
      item.addEventListener('click', () => {
        document.querySelectorAll('.exercise-select-item').forEach(i => i.classList.remove('selected'));
        item.classList.add('selected');
        document.getElementById('ae-name').value = item.dataset.name;
        document.getElementById('ae-weight').value = item.dataset.weight;
        document.getElementById('ae-reps').value = item.dataset.reps;
        document.getElementById('ae-sets').value = item.dataset.sets;
        const ms = document.getElementById('ae-muscle');
        [...ms.options].forEach(o => o.selected = o.value === item.dataset.muscle);
      });
    });

    document.getElementById('ae-cancel').addEventListener('click', UI.modal.close);
    document.getElementById('ae-add').addEventListener('click', () => {
      const name = document.getElementById('ae-name').value.trim();
      if (!name) { UI.toast('El nombre es obligatorio', 'error'); return; }
      const newEx = {
        id: Utils.uid(),
        instanceId: Utils.uid(),
        name,
        muscleGroup: document.getElementById('ae-muscle').value,
        sets: buildDefaultSets({
          sets: parseInt(document.getElementById('ae-sets').value) || 3,
          reps: parseInt(document.getElementById('ae-reps').value) || undefined,
          weight: parseFloat(document.getElementById('ae-weight').value) || undefined,
        }),
      };
      _session.exercises.push(newEx);
      UI.modal.close();
      const trainExercises = document.getElementById('train-exercises');
      if (trainExercises) {
        trainExercises.insertAdjacentHTML('beforeend', renderExerciseBlock(newEx));
        bindExerciseBlockEvents(document.getElementById('view-train'));
      }
    });
    document.getElementById('ae-name').focus();
  }

  async function finishSession() {
    if (!_session) return;
    const exercisesData = _session.exercises.map(ex => ({
      id: ex.id,
      instanceId: ex.instanceId,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      sets: ex.sets.filter(s => s.done || s.weight || s.reps),
    }));

    const totalVolume = exercisesData.reduce((sum, ex) =>
      sum + ex.sets.reduce((s, set) => s + (parseFloat(set.weight) || 0) * (parseInt(set.reps) || 0), 0), 0);
    const totalSets = exercisesData.reduce((s, ex) => s + ex.sets.length, 0);

    const workout = {
      routineId: _session.routineId,
      routineName: _session.routineName,
      color: _session.color,
      date: Utils.dateStr(),
      timestamp: _session.startTime,
      duration: Date.now() - _session.startTime,
      exercises: exercisesData,
      totalVolume,
      totalSets,
    };

    await DB.Workouts.save(workout);
    stopTimer();
    _session = null;
    UI.toast('¡Entrenamiento guardado! ✓', 'success');
    render();
    DashboardView.render();
    calcStreak().then(s => document.getElementById('streak-count').textContent = s);
  }

  async function cancelSession() {
    const ok = await UI.confirm('¿Cancelar el entrenamiento? Se perderán los datos no guardados.');
    if (!ok) return;
    stopTimer();
    _session = null;
    render();
  }

  function startTimer() {
    stopTimer();
    _timerInterval = setInterval(updateTimer, 1000);
  }

  function stopTimer() {
    if (_timerInterval) { clearInterval(_timerInterval); _timerInterval = null; }
  }

  function updateTimer() {
    if (!_session) return;
    const el = document.getElementById('session-timer');
    if (!el) return;
    const elapsed = Date.now() - _session.startTime;
    const m = Math.floor(elapsed / 60000);
    const s = Math.floor((elapsed % 60000) / 1000);
    el.textContent = `⏱ ${m}:${s.toString().padStart(2, '0')}`;
  }

  return { render, startWithRoutine };
})();
