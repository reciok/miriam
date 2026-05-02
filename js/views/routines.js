// ============================================
// GymFlow — Routines View
// ============================================

const RoutinesView = (() => {

  async function render() {
    const el = document.getElementById('view-routines');
    const routines = await DB.Routines.getAll();

    el.innerHTML = `
      <div class="view-header">
        <div>
          <div class="view-title">RUTINAS</div>
          <div class="view-subtitle">${routines.length} rutina${routines.length !== 1 ? 's' : ''} guardada${routines.length !== 1 ? 's' : ''}</div>
        </div>
        <div class="view-actions">
          <button class="btn btn-primary" id="new-routine-btn">+ Nueva rutina</button>
        </div>
      </div>

      <div class="routine-list" id="routine-list">
        ${routines.length > 0
          ? routines.map(r => renderRoutineCard(r)).join('')
          : `<div class="empty-state">
              <div class="empty-icon">◈</div>
              <div class="empty-title">SIN RUTINAS</div>
              <div class="empty-text">Crea tu primera rutina y añade ejercicios personalizados</div>
              <button class="btn btn-primary mt-16" id="new-routine-empty">+ Crear primera rutina</button>
            </div>`
        }
      </div>
    `;

    document.getElementById('new-routine-btn')?.addEventListener('click', openRoutineModal);
    document.getElementById('new-routine-empty')?.addEventListener('click', openRoutineModal);
    el.querySelectorAll('.routine-edit-btn').forEach(btn =>
      btn.addEventListener('click', (e) => { e.stopPropagation(); openRoutineModal(btn.dataset.routineId); })
    );
    el.querySelectorAll('.routine-delete-btn').forEach(btn =>
      btn.addEventListener('click', (e) => { e.stopPropagation(); deleteRoutine(btn.dataset.routineId); })
    );
    el.querySelectorAll('.routine-exercises-btn').forEach(btn =>
      btn.addEventListener('click', (e) => { e.stopPropagation(); openExercisesModal(btn.dataset.routineId); })
    );
    el.querySelectorAll('.routine-card-main').forEach(card =>
      card.addEventListener('click', () => openExercisesModal(card.dataset.routineId))
    );
  }

  function renderRoutineCard(r) {
    const color = r.color || 'var(--accent)';
    return `
      <div class="routine-card" style="border-left:3px solid ${color}">
        <div class="routine-card-main" data-routine-id="${r.id}" style="flex:1;cursor:pointer">
          <div style="display:flex;align-items:center;gap:10px">
            <div style="width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0"></div>
            <div class="routine-name">${Utils.escapeHtml(r.name)}</div>
          </div>
          <div class="routine-meta">${Utils.escapeHtml(r.description || '')} ${r.exerciseCount !== undefined ? `· ${r.exerciseCount} ejercicios` : ''}</div>
        </div>
        <div class="routine-actions">
          <button class="btn btn-ghost btn-sm routine-exercises-btn" data-routine-id="${r.id}" title="Ejercicios">◈ Ejercicios</button>
          <button class="btn btn-ghost btn-sm btn-icon routine-edit-btn" data-routine-id="${r.id}" title="Editar">✎</button>
          <button class="btn btn-ghost btn-sm btn-icon routine-delete-btn" data-routine-id="${r.id}" title="Eliminar">✕</button>
        </div>
      </div>
    `;
  }

  // ---- ROUTINE MODAL ----
  async function openRoutineModal(routineId) {
    let routine = {};
    if (routineId && typeof routineId === 'string') {
      routine = await DB.Routines.get(routineId) || {};
    }
    const isEdit = !!routine.id;
    const selectedColor = routine.color || Utils.COLORS[0];

    UI.modal.open({
      title: isEdit ? 'EDITAR RUTINA' : 'NUEVA RUTINA',
      body: `
        <div class="form-group">
          <label class="form-label">Nombre *</label>
          <input class="form-input" id="r-name" type="text" placeholder="Ej: Push A, Torso, Full Body..." value="${Utils.escapeHtml(routine.name || '')}" autocomplete="off">
        </div>
        <div class="form-group">
          <label class="form-label">Descripción</label>
          <textarea class="form-textarea" id="r-desc" placeholder="Notas sobre esta rutina...">${Utils.escapeHtml(routine.description || '')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Color identificador</label>
          <div class="color-dots" id="color-picker">
            ${Utils.COLORS.map(c => `<div class="color-dot${c === selectedColor ? ' selected' : ''}" data-color="${c}" style="background:${c}" title="${Utils.COLOR_NAMES[c] || c}"></div>`).join('')}
          </div>
        </div>
      `,
      footer: `
        <button class="btn btn-secondary" id="r-cancel">Cancelar</button>
        <button class="btn btn-primary" id="r-save">Guardar</button>
      `,
    });

    let chosenColor = selectedColor;
    document.querySelectorAll('.color-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('selected'));
        dot.classList.add('selected');
        chosenColor = dot.dataset.color;
      });
    });

    document.getElementById('r-cancel').addEventListener('click', UI.modal.close);
    document.getElementById('r-save').addEventListener('click', async () => {
      const name = document.getElementById('r-name').value.trim();
      if (!name) { UI.toast('El nombre es obligatorio', 'error'); return; }
      const obj = {
        ...routine,
        name,
        description: document.getElementById('r-desc').value.trim(),
        color: chosenColor,
      };
      await DB.Routines.save(obj);
      UI.toast(isEdit ? 'Rutina actualizada ✓' : 'Rutina creada ✓', 'success');
      UI.modal.close();
      render();
    });
    document.getElementById('r-name').focus();
  }

  async function deleteRoutine(routineId) {
    const ok = await UI.confirm('¿Eliminar esta rutina y todos sus ejercicios?');
    if (!ok) return;
    await DB.Routines.delete(routineId);
    UI.toast('Rutina eliminada', 'info');
    render();
  }

  // ---- EXERCISES MODAL ----
  async function openExercisesModal(routineId) {
    const routine = await DB.Routines.get(routineId);
    if (!routine) return;
    const exercises = await DB.Exercises.getByRoutine(routineId);

    // Update exercise count on routine
    routine.exerciseCount = exercises.length;
    await DB.Routines.save(routine);

    UI.modal.open({
      title: Utils.escapeHtml(routine.name).toUpperCase(),
      body: renderExercisesBody(exercises, routine.color),
      footer: `<button class="btn btn-primary" id="ex-add-btn">+ Añadir ejercicio</button>`,
    });

    bindExerciseEvents(routineId, exercises, routine.color);
  }

  function renderExercisesBody(exercises, color = 'var(--accent)') {
    if (!exercises.length) {
      return `<div class="empty-state" style="padding:28px">
        <div class="empty-icon">🏋️</div>
        <div class="empty-title">SIN EJERCICIOS</div>
        <div class="empty-text">Añade ejercicios a esta rutina</div>
      </div>`;
    }
    return `<div class="exercise-list" style="padding:0;gap:10px" id="ex-list">
      ${exercises.map(ex => renderExerciseItem(ex, color)).join('')}
    </div>`;
  }

  function renderExerciseItem(ex, color = 'var(--accent)') {
    const params = [];
    if (ex.sets) params.push(`${ex.sets} sets`);
    if (ex.reps) params.push(`${ex.reps} reps`);
    if (ex.weight) params.push(`${ex.weight} kg`);
    if (ex.time) params.push(`${ex.time}s`);
    if (ex.rir !== undefined && ex.rir !== '') params.push(`RIR ${ex.rir}`);
    return `
      <div class="exercise-item" id="ex-${ex.id}">
        <div class="exercise-header">
          <div>
            <div class="exercise-name">${Utils.escapeHtml(ex.name)}</div>
            ${ex.muscleGroup ? `<div class="exercise-tags"><span class="tag tag-gray">${Utils.escapeHtml(ex.muscleGroup)}</span></div>` : ''}
          </div>
          <div style="display:flex;gap:6px">
            <button class="btn btn-ghost btn-sm btn-icon ex-edit-btn" data-ex-id="${ex.id}" title="Editar">✎</button>
            <button class="btn btn-ghost btn-sm btn-icon ex-delete-btn" data-ex-id="${ex.id}" title="Eliminar">✕</button>
          </div>
        </div>
        ${params.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap">${params.map(p => `<span class="tag tag-gray">${p}</span>`).join('')}</div>` : ''}
        ${ex.notes ? `<div style="font-size:0.82rem;color:var(--text3);margin-top:6px">${Utils.escapeHtml(ex.notes)}</div>` : ''}
      </div>
    `;
  }

  function bindExerciseEvents(routineId, exercises, color) {
    document.getElementById('ex-add-btn')?.addEventListener('click', () => openExerciseForm(routineId, null, color));
    document.querySelectorAll('.ex-edit-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const ex = exercises.find(e => e.id === btn.dataset.exId);
        openExerciseForm(routineId, ex, color);
      });
    });
    document.querySelectorAll('.ex-delete-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ok = await UI.confirm('¿Eliminar este ejercicio?');
        if (!ok) return;
        await DB.Exercises.delete(btn.dataset.exId);
        UI.toast('Ejercicio eliminado', 'info');
        openExercisesModal(routineId);
      });
    });
  }

  function openExerciseForm(routineId, ex, color) {
    const isEdit = !!ex;
    UI.modal.setTitle(isEdit ? 'EDITAR EJERCICIO' : 'NUEVO EJERCICIO');
    UI.modal.setBody(`
      <div class="form-group">
        <label class="form-label">Nombre *</label>
        <input class="form-input" id="ex-name" type="text" placeholder="Ej: Press Banca, Sentadilla..." value="${Utils.escapeHtml(ex?.name || '')}" autocomplete="off">
      </div>
      <div class="form-group">
        <label class="form-label">Grupo muscular</label>
        <select class="form-select" id="ex-muscle">
          <option value="">— Seleccionar —</option>
          ${Utils.MUSCLE_GROUPS.map(g => `<option value="${g}" ${ex?.muscleGroup === g ? 'selected' : ''}>${g}</option>`).join('')}
        </select>
      </div>
      <div class="form-row-3">
        <div class="form-group">
          <label class="form-label">Series</label>
          <input class="form-input" id="ex-sets" type="number" min="1" max="20" placeholder="3" value="${ex?.sets || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Reps</label>
          <input class="form-input" id="ex-reps" type="number" min="1" placeholder="10" value="${ex?.reps || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Peso (kg)</label>
          <input class="form-input" id="ex-weight" type="number" min="0" step="0.5" placeholder="0" value="${ex?.weight || ''}">
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Tiempo (seg)</label>
          <input class="form-input" id="ex-time" type="number" min="0" placeholder="0" value="${ex?.time || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">RIR objetivo</label>
          <div class="rir-group">
            <input type="range" class="rir-slider" id="ex-rir" min="0" max="5" step="1" value="${ex?.rir ?? 2}">
            <span class="rir-value" id="ex-rir-val">${ex?.rir ?? 2}</span>
          </div>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Notas</label>
        <textarea class="form-textarea" id="ex-notes" placeholder="Indicaciones técnicas, variantes...">${Utils.escapeHtml(ex?.notes || '')}</textarea>
      </div>
    `);
    UI.modal.setFooter(`
      <button class="btn btn-secondary" id="ex-back">← Volver</button>
      <button class="btn btn-primary" id="ex-save">${isEdit ? 'Guardar' : 'Añadir'}</button>
    `);

    const rirSlider = document.getElementById('ex-rir');
    const rirVal = document.getElementById('ex-rir-val');
    rirSlider.addEventListener('input', () => rirVal.textContent = rirSlider.value);

    document.getElementById('ex-back').addEventListener('click', () => openExercisesModal(routineId));
    document.getElementById('ex-save').addEventListener('click', async () => {
      const name = document.getElementById('ex-name').value.trim();
      if (!name) { UI.toast('El nombre es obligatorio', 'error'); return; }
      const obj = {
        ...(ex || {}),
        routineId,
        name,
        muscleGroup: document.getElementById('ex-muscle').value,
        sets: parseInt(document.getElementById('ex-sets').value) || undefined,
        reps: parseInt(document.getElementById('ex-reps').value) || undefined,
        weight: parseFloat(document.getElementById('ex-weight').value) || undefined,
        time: parseInt(document.getElementById('ex-time').value) || undefined,
        rir: parseInt(document.getElementById('ex-rir').value),
        notes: document.getElementById('ex-notes').value.trim(),
      };
      await DB.Exercises.save(obj);
      UI.toast(isEdit ? 'Ejercicio actualizado ✓' : 'Ejercicio añadido ✓', 'success');
      openExercisesModal(routineId);
    });
    document.getElementById('ex-name').focus();
  }

  return { render };
})();
