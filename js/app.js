// ============================================
// GymFlow — App Bootstrap
// ============================================

(async () => {
  // Wait for DB
  await DB.open();

  // Esperar al seed inicial (plan de Miriam) si está disponible
  if (window.__seedMiriam) {
    try { await window.__seedMiriam; } catch (e) { console.warn('Seed Miriam falló', e); }
  }

  // Add inline dash-routine styles
  const style = document.createElement('style');
  style.textContent = `
    .dash-routine-item {
      display: flex; align-items: center; gap: 12px;
      padding: 12px 20px;
      border-bottom: 1px solid var(--border);
    }
    .dash-routine-item:last-child { border-bottom: none; }
    .dash-routine-dot {
      width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0;
    }
    .dash-routine-name {
      flex: 1;
      font-family: var(--font-display);
      font-size: 1rem; font-weight: 700;
    }
  `;
  document.head.appendChild(style);

  // Init UI
  UI.init();

  // Register view renders
  UI.onNavigate('dashboard', DashboardView.render);
  UI.onNavigate('routines', RoutinesView.render);
  UI.onNavigate('train', TrainView.render);
  UI.onNavigate('history', HistoryView.render);
  UI.onNavigate('progress', ProgressView.render);

  // Splash animation then show app
  const splash = document.getElementById('splash');
  const app = document.getElementById('app');

  setTimeout(async () => {
    splash.style.transition = 'opacity 0.4s ease';
    splash.style.opacity = '0';
    setTimeout(() => { splash.style.display = 'none'; }, 400);
    app.classList.remove('hidden');

    // Load initial view
    await DashboardView.render();
    const streak = await calcStreak();
    document.getElementById('streak-count').textContent = streak;
  }, 1600);

  // Service Worker
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      console.log('[GymFlow] SW registered:', reg.scope);
    } catch (err) {
      console.warn('[GymFlow] SW registration failed:', err);
    }
  }
})();
