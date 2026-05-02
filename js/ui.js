// ============================================
// GymFlow — UI Helpers
// ============================================

const UI = (() => {
  // ---- MODAL ----
  let _modalResolve = null;

  const modal = {
    open({ title = '', body = '', footer = '', onClose } = {}) {
      document.getElementById('modal-title').textContent = title;
      document.getElementById('modal-body').innerHTML = body;
      document.getElementById('modal-footer').innerHTML = footer;
      document.getElementById('modal-overlay').classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    },
    close() {
      document.getElementById('modal-overlay').classList.add('hidden');
      document.body.style.overflow = '';
      document.getElementById('modal-footer').innerHTML = '';
    },
    setBody(html) { document.getElementById('modal-body').innerHTML = html; },
    setTitle(t) { document.getElementById('modal-title').textContent = t; },
    setFooter(html) { document.getElementById('modal-footer').innerHTML = html; },
  };

  // ---- CONFIRM ----
  function confirm(msg) {
    return new Promise((resolve) => {
      document.getElementById('confirm-msg').textContent = msg;
      document.getElementById('confirm-overlay').classList.remove('hidden');
      _modalResolve = resolve;
    });
  }

  // ---- TOAST ----
  function toast(msg, type = 'info', duration = 2400) {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    const container = document.getElementById('toast-container');
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.3s';
      setTimeout(() => el.remove(), 300);
    }, duration);
  }

  // ---- NAVIGATION ----
  let _currentView = 'dashboard';
  const _views = {};
  const _onNavCallbacks = {};

  function navigate(viewName) {
    // Hide current
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-item, .bnav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.view === viewName);
    });
    const el = document.getElementById(`view-${viewName}`);
    if (el) el.classList.add('active');
    _currentView = viewName;
    if (_onNavCallbacks[viewName]) _onNavCallbacks[viewName]();
    // Scroll top
    const main = document.getElementById('main-content');
    if (main) main.scrollTop = 0;
  }

  function onNavigate(viewName, cb) {
    _onNavCallbacks[viewName] = cb;
  }

  // ---- INIT EVENTS ----
  function init() {
    // Modal close
    document.getElementById('modal-close').addEventListener('click', modal.close);
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target === document.getElementById('modal-overlay')) modal.close();
    });

    // Confirm
    document.getElementById('confirm-ok').addEventListener('click', () => {
      document.getElementById('confirm-overlay').classList.add('hidden');
      if (_modalResolve) { _modalResolve(true); _modalResolve = null; }
    });
    document.getElementById('confirm-cancel').addEventListener('click', () => {
      document.getElementById('confirm-overlay').classList.add('hidden');
      if (_modalResolve) { _modalResolve(false); _modalResolve = null; }
    });

    // Nav
    document.querySelectorAll('[data-view]').forEach(el => {
      el.addEventListener('click', () => navigate(el.dataset.view));
    });
  }

  return { modal, confirm, toast, navigate, onNavigate, init };
})();
