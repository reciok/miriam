// ============================================
// GymFlow — Utilities
// ============================================

const Utils = {
  uid: () => Math.random().toString(36).slice(2) + Date.now().toString(36),

  dateStr: (d = new Date()) => d.toISOString().slice(0, 10),

  formatDate: (str) => {
    const d = new Date(str + 'T00:00:00');
    return d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
  },

  formatDateTime: (ts) => {
    return new Date(ts).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  },

  monthYear: (str) => {
    const d = new Date(str + 'T00:00:00');
    return d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  },

  dayNum: (str) => new Date(str + 'T00:00:00').getDate(),

  monthShort: (str) => new Date(str + 'T00:00:00').toLocaleDateString('es-ES', { month: 'short' }),

  formatDuration: (ms) => {
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    const h = Math.floor(m / 60);
    if (h > 0) return `${h}h ${m % 60}m`;
    if (m > 0) return `${m}m ${s % 60}s`;
    return `${s}s`;
  },

  formatDurationHM: (ms) => {
    const m = Math.floor(ms / 60000);
    const h = Math.floor(m / 60);
    if (h > 0) return `${h}h ${m % 60}m`;
    return `${m}m`;
  },

  e1rm: (weight, reps) => {
    if (!weight || !reps) return 0;
    return Math.round(weight * (1 + reps / 30) * 10) / 10;
  },

  totalVolume: (sets) => {
    return sets.reduce((s, set) => s + (set.weight || 0) * (set.reps || 0), 0);
  },

  // Deep clone
  clone: (obj) => JSON.parse(JSON.stringify(obj)),

  COLORS: ['#e8ff3a', '#ff8c40', '#40a0ff', '#40e080', '#ff4080', '#a040ff'],

  COLOR_NAMES: {
    '#e8ff3a': 'Lima',
    '#ff8c40': 'Naranja',
    '#40a0ff': 'Azul',
    '#40e080': 'Verde',
    '#ff4080': 'Rosa',
    '#a040ff': 'Morado',
  },

  MUSCLE_GROUPS: [
    'Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps',
    'Piernas', 'Glúteos', 'Core', 'Cardio', 'Otro'
  ],

  escapeHtml: (str) => {
    if (!str) return '';
    return String(str).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  },
};

// ---- STREAK CALCULATION ----
async function calcStreak() {
  const workouts = await DB.Workouts.getAll();
  if (!workouts.length) return 0;
  const dates = [...new Set(workouts.map(w => w.date))].sort().reverse();
  const today = Utils.dateStr();
  const yesterday = Utils.dateStr(new Date(Date.now() - 86400000));
  if (dates[0] !== today && dates[0] !== yesterday) return 0;
  let streak = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i-1] + 'T00:00:00');
    const curr = new Date(dates[i] + 'T00:00:00');
    const diff = (prev - curr) / 86400000;
    if (diff === 1) streak++;
    else break;
  }
  return streak;
}
