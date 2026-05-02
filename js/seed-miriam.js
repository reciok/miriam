// ============================================
// GymFlow — Seed plan de Miriam (44 años)
// Se ejecuta una sola vez. Crea las rutinas:
//   • Movilidad de hombro
//   • Día 1, Día 2, Día 3 (Adaptación)
// ============================================

(function () {
  const SEED_FLAG = 'gymflow.seed.miriam.v1';

  async function seed() {
    if (localStorage.getItem(SEED_FLAG)) return;

    await DB.open();
    const existing = await DB.Routines.getAll();

    // Si ya existe alguna rutina con estos nombres, marcamos como sembrado
    // y salimos para no duplicar.
    const names = existing.map(r => r.name);
    if (names.some(n => /Movilidad de hombro|Día 1|Día 2|Día 3/i.test(n))) {
      localStorage.setItem(SEED_FLAG, '1');
      return;
    }

    const COL = {
      mov:  '#a040ff', // morado
      d1:   '#40a0ff', // azul
      d2:   '#40e080', // verde
      d3:   '#ff8c40', // naranja
    };

    const NOTES_BASE = 'Adaptación · 4 series × 12 reps · Descanso 90"';
    const NOTES_BASE_15 = 'Adaptación · 4 series × 15 reps · Descanso 90"';

    const plan = [
      {
        routine: {
          name: 'Calentamiento + Movilidad de hombro',
          description: '10 min elíptica/bici + protocolo hombro (2× sem.)',
          color: COL.mov,
        },
        exercises: [
          { name: 'Elíptica o bicicleta', muscleGroup: 'Cardio',  sets: 1, time: 600,
            notes: 'Calentamiento. 10 minutos. Alternar elíptica y bici cada día.' },
          { name: 'Cat-Cow',                muscleGroup: 'Core',     sets: 2, reps: 12,
            notes: 'Movilidad columna.\nVídeo: https://www.youtube.com/shorts/BWxZLqWKtGE' },
          { name: 'Partir la pica',         muscleGroup: 'Hombros',  sets: 2, reps: 12,
            notes: 'Movilidad de hombro con pica/palo.' },
          { name: 'Aperturas con goma elástica', muscleGroup: 'Hombros', sets: 2, reps: 12,
            notes: 'Vídeo: https://www.youtube.com/shorts/jRjgQOmivTY' },
          { name: 'Ground Angels',          muscleGroup: 'Hombros',  sets: 2, reps: 12,
            notes: 'Tumbada en el suelo.\nVídeo: https://www.youtube.com/shorts/kFkohmjibdc' },
          { name: 'Elevación pesa + rotación interna y externa', muscleGroup: 'Hombros',
            sets: 2, reps: 12, weight: 1,
            notes: 'Pesa muy ligera (1-2 kg). Trabajar manguito rotador.' },
        ],
      },
      {
        routine: {
          name: 'Día 1 — Tren inferior + remo',
          description: 'Adaptación · 4×12 · descanso 90"',
          color: COL.d1,
        },
        exercises: [
          { name: 'Prensa (cuádriceps)',     muscleGroup: 'Piernas', sets: 4, reps: 12,
            notes: NOTES_BASE + '\nPies a media altura, énfasis cuádriceps.' },
          { name: 'Femoral / Isquiotibiales (máquina)', muscleGroup: 'Piernas', sets: 4, reps: 12,
            notes: NOTES_BASE + '\nMáquina de femoral tumbada o sentada.' },
          { name: 'Remo (máquina)',          muscleGroup: 'Espalda', sets: 4, reps: 12,
            notes: NOTES_BASE + '\nEspalda recta, llevar codos hacia atrás.' },
          { name: 'Abdominales / Lumbares',  muscleGroup: 'Core',    sets: 4, reps: 15,
            notes: NOTES_BASE_15 + '\nAlternar abdominales y lumbares.' },
        ],
      },
      {
        routine: {
          name: 'Día 2 — Gemelos, cuádriceps + jalón',
          description: 'Adaptación · 4×12 · descanso 90"',
          color: COL.d2,
        },
        exercises: [
          { name: 'Prensa (gemelos)',          muscleGroup: 'Piernas', sets: 4, reps: 12,
            notes: NOTES_BASE + '\nPies en la parte baja de la plataforma.' },
          { name: 'Extensora de cuádriceps',   muscleGroup: 'Piernas', sets: 4, reps: 12,
            notes: NOTES_BASE + '\nExtensión completa, control en la bajada.' },
          { name: 'Jalón al pecho (espalda)',  muscleGroup: 'Espalda', sets: 4, reps: 12,
            notes: NOTES_BASE + '\nAgarre prono, llevar barra al pecho.' },
          { name: 'Abdominales',               muscleGroup: 'Core',    sets: 4, reps: 15,
            notes: NOTES_BASE_15 },
        ],
      },
      {
        routine: {
          name: 'Día 3 — Full body',
          description: 'Adaptación · 4×12 · descanso 90"',
          color: COL.d3,
        },
        exercises: [
          { name: 'Zancadas sin peso',                muscleGroup: 'Piernas', sets: 4, reps: 12,
            notes: NOTES_BASE + '\n12 reps por pierna. Tronco erguido.' },
          { name: 'Peso muerto',                       muscleGroup: 'Piernas', sets: 4, reps: 12,
            notes: NOTES_BASE + '\nEspalda neutra. Empezar con peso ligero.' },
          { name: 'Press banca con mancuernas (2 kg)', muscleGroup: 'Pecho',   sets: 4, reps: 12, weight: 2,
            notes: NOTES_BASE + '\nMancuernas de 2 kg para adaptación.' },
          { name: 'Puente de glúteo',                  muscleGroup: 'Glúteos', sets: 4, reps: 12,
            notes: NOTES_BASE + '\nApretar glúteos arriba 1 segundo.' },
          { name: 'Press de hombro',                   muscleGroup: 'Hombros', sets: 4, reps: 12,
            notes: NOTES_BASE + '\nMancuernas ligeras, cuidado con hombro lesionado.' },
        ],
      },
    ];

    for (const block of plan) {
      const r = { ...block.routine };
      await DB.Routines.save(r);
      for (const ex of block.exercises) {
        await DB.Exercises.save({ ...ex, routineId: r.id });
      }
      // Refrescar contador
      r.exerciseCount = block.exercises.length;
      await DB.Routines.save(r);
    }

    localStorage.setItem(SEED_FLAG, '1');
    console.log('[GymFlow] Plan de Miriam cargado ✓');
  }

  // Ejecutar antes del bootstrap principal
  window.__seedMiriam = seed();
})();
