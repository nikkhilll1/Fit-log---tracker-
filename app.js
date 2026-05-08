// ===== FitLog Application =====
(function () {
  'use strict';

  // --- Constants ---
  const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  const STORAGE_KEY = 'fitlog_data';
  const UNIT_KEY = 'fitlog_unit';
  const CATEGORIES = [
    { name: 'Chest', icon: '🫁', exercises: ['Bench Press','Incline Dumbbell Press','Cable Fly','Chest Dips','Push-ups'] },
    { name: 'Back', icon: '🔙', exercises: ['Deadlift','Barbell Row','Lat Pulldown','Seated Cable Row','Pull-ups'] },
    { name: 'Legs', icon: '🦵', exercises: ['Squat','Leg Press','Lunges','Leg Curl','Calf Raises'] },
    { name: 'Shoulders', icon: '💪', exercises: ['Overhead Press','Lateral Raise','Front Raise','Face Pull','Shrugs'] },
    { name: 'Arms', icon: '🦾', exercises: ['Barbell Curl','Tricep Pushdown','Hammer Curl','Skull Crushers','Concentration Curl'] },
    { name: 'Core', icon: '🎯', exercises: ['Plank','Crunches','Leg Raises','Russian Twist','Ab Wheel'] },
    { name: 'Cardio', icon: '❤️', exercises: ['Treadmill','Cycling','Rowing','Jump Rope','Stair Climber'] }
  ];

  // --- State ---
  let data = {};
  let currentWeekOffset = 0;
  let activeDay = 0;
  let unit = localStorage.getItem(UNIT_KEY) || 'kg';
  let monthViewYear, monthViewMonth;

  // --- Helpers ---
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const uid = () => Math.random().toString(36).substr(2, 9);

  function getWeekKey(offset) {
    const d = new Date();
    d.setDate(d.getDate() + offset * 7);
    const jan1 = new Date(d.getFullYear(), 0, 1);
    const days = Math.floor((d - jan1) / 86400000);
    const week = Math.ceil((days + jan1.getDay() + 1) / 7);
    return d.getFullYear() + '-W' + String(week).padStart(2, '0');
  }

  function getWeekDates(offset) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayOfWeek = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7) + offset * 7);
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      dates.push(d);
    }
    return dates;
  }

  function formatDate(d) {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function getWeekLabel(offset) {
    const key = getWeekKey(offset);
    const parts = key.split('-W');
    return 'Week ' + parseInt(parts[1]) + ', ' + parts[0];
  }

  // --- Data Layer ---
  function loadData() {
    try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { data = {}; }
  }

  function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function getDayData(weekKey, dayIndex) {
    if (!data[weekKey]) data[weekKey] = {};
    if (!data[weekKey][dayIndex]) data[weekKey][dayIndex] = { categories: [] };
    return data[weekKey][dayIndex];
  }

  function currentDayData() {
    return getDayData(getWeekKey(currentWeekOffset), activeDay);
  }

  // --- Toast ---
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast success show';
    setTimeout(() => t.className = 'toast', 2000);
  }

  // --- Unit Toggle ---
  function initUnitToggle() {
    const btns = $$('#unit-toggle button');
    btns.forEach(b => {
      if (b.dataset.unit === unit) b.classList.add('active');
      else b.classList.remove('active');
      b.onclick = () => {
        unit = b.dataset.unit;
        localStorage.setItem(UNIT_KEY, unit);
        btns.forEach(x => x.classList.toggle('active', x === b));
        renderWorkout();
      };
    });
  }

  // --- Week Navigation ---
  function updateWeekNav() {
    $('#week-label').textContent = getWeekLabel(currentWeekOffset);
  }

  // --- Sidebar ---
  function updateSidebar() {
    const weekKey = getWeekKey(currentWeekOffset);
    const tabs = $$('.day-tab');
    let totalEx = 0, totalSets = 0, daysWorked = 0;
    tabs.forEach(tab => {
      const di = parseInt(tab.dataset.day);
      const dd = getDayData(weekKey, di);
      const exCount = dd.categories.reduce((a, c) => a + c.exercises.length, 0);
      const setCount = dd.categories.reduce((a, c) => a + c.exercises.reduce((b, e) => b + e.sets.length, 0), 0);
      tab.classList.toggle('active', di === activeDay);
      tab.querySelector('.dot').classList.toggle('visible', exCount > 0);
      tab.querySelector('.count').textContent = exCount;
      totalEx += exCount;
      totalSets += setCount;
      if (exCount > 0) daysWorked++;
    });
    $('#stat-workouts').textContent = daysWorked;
    $('#stat-exercises').textContent = totalEx;
    $('#stat-sets').textContent = totalSets;
  }

  // --- Render Workout ---
  function renderWorkout() {
    const dd = currentDayData();
    const area = $('#workout-area');
    const empty = $('#empty-state');
    const dates = getWeekDates(currentWeekOffset);

    $('#day-title').innerHTML = DAYS[activeDay] + ' <span>Workout</span>';
    $('#date-label').textContent = formatDate(dates[activeDay]);

    if (dd.categories.length === 0) {
      area.innerHTML = '';
      empty.style.display = 'flex';
      return;
    }
    empty.style.display = 'none';
    area.innerHTML = dd.categories.map((cat, ci) => `
      <div class="category-card" data-ci="${ci}">
        <div class="category-header" onclick="FitLog.toggleCategory(${ci})">
          <div class="category-header-left">
            <div class="category-icon">${cat.icon || '🏷️'}</div>
            <div>
              <h3>${cat.name}</h3>
              <div class="exercise-count">${cat.exercises.length} exercise${cat.exercises.length !== 1 ? 's' : ''}</div>
            </div>
          </div>
          <div class="category-header-right">
            <button class="btn btn-sm btn-danger btn-icon" onclick="event.stopPropagation();FitLog.deleteCategory(${ci})" title="Delete">🗑</button>
            <span class="chevron ${cat._open ? 'open' : ''}" id="chev-${ci}">▼</span>
          </div>
        </div>
        <div class="category-body ${cat._open ? 'open' : ''}" id="catbody-${ci}">
          <div class="category-body-inner">
            ${cat.exercises.map((ex, ei) => renderExercise(ci, ei, ex)).join('')}
            <button class="add-exercise-btn" onclick="FitLog.addExercise(${ci})">+ Add Exercise</button>
          </div>
        </div>
      </div>
    `).join('');
  }

  function renderExercise(ci, ei, ex) {
    return `
      <div class="exercise-block">
        <div class="exercise-header">
          <input class="exercise-name-input" value="${esc(ex.name)}" onchange="FitLog.renameExercise(${ci},${ei},this.value)" placeholder="Exercise name">
          <div class="exercise-actions">
            <button class="btn btn-sm" onclick="FitLog.showProgress(${ci},${ei})" title="Progress">📈</button>
            <button class="btn btn-sm btn-danger" onclick="FitLog.deleteExercise(${ci},${ei})" title="Delete">✕</button>
          </div>
        </div>
        <div class="exercise-body">
          <table class="sets-table">
            <thead><tr><th>Set</th><th>Reps</th><th>${unit.toUpperCase()}</th><th>Notes</th><th></th></tr></thead>
            <tbody>
              ${ex.sets.map((s, si) => `
                <tr>
                  <td class="set-num">${si + 1}</td>
                  <td><input class="set-input" type="number" min="0" value="${s.reps}" onchange="FitLog.updateSet(${ci},${ei},${si},'reps',this.value)"></td>
                  <td><input class="set-input" type="number" min="0" step="0.5" value="${s.weight}" onchange="FitLog.updateSet(${ci},${ei},${si},'weight',this.value)"></td>
                  <td><input class="set-input notes" value="${esc(s.notes)}" onchange="FitLog.updateSet(${ci},${ei},${si},'notes',this.value)" placeholder="optional"></td>
                  <td><button class="delete-set-btn" onclick="FitLog.deleteSet(${ci},${ei},${si})">✕</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <button class="add-set-btn" onclick="FitLog.addSet(${ci},${ei})">+ Add Set</button>
        </div>
      </div>`;
  }

  function esc(s) { return String(s || '').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }

  // --- Actions ---
  window.FitLog = {
    toggleCategory(ci) {
      const dd = currentDayData();
      dd.categories[ci]._open = !dd.categories[ci]._open;
      const body = document.getElementById('catbody-' + ci);
      const chev = document.getElementById('chev-' + ci);
      if (body) body.classList.toggle('open');
      if (chev) chev.classList.toggle('open');
    },
    deleteCategory(ci) {
      if (!confirm('Delete this category and all exercises?')) return;
      currentDayData().categories.splice(ci, 1);
      saveData(); renderWorkout(); updateSidebar();
      toast('Category deleted');
    },
    addExercise(ci) {
      const cat = currentDayData().categories[ci];
      cat.exercises.push({ id: uid(), name: 'New Exercise', sets: [{ reps: 0, weight: 0, notes: '' }] });
      cat._open = true;
      saveData(); renderWorkout(); updateSidebar();
    },
    deleteExercise(ci, ei) {
      currentDayData().categories[ci].exercises.splice(ei, 1);
      saveData(); renderWorkout(); updateSidebar();
    },
    renameExercise(ci, ei, name) {
      currentDayData().categories[ci].exercises[ei].name = name;
      saveData();
    },
    addSet(ci, ei) {
      const sets = currentDayData().categories[ci].exercises[ei].sets;
      const last = sets.length > 0 ? sets[sets.length - 1] : { reps: 0, weight: 0, notes: '' };
      sets.push({ reps: last.reps, weight: last.weight, notes: '' });
      saveData(); renderWorkout(); updateSidebar();
    },
    deleteSet(ci, ei, si) {
      currentDayData().categories[ci].exercises[ei].sets.splice(si, 1);
      saveData(); renderWorkout(); updateSidebar();
    },
    updateSet(ci, ei, si, field, val) {
      const s = currentDayData().categories[ci].exercises[ei].sets[si];
      s[field] = field === 'notes' ? val : parseFloat(val) || 0;
      saveData();
    },
    showProgress(ci, ei) {
      const exName = currentDayData().categories[ci].exercises[ei].name;
      const history = [];
      for (const [weekKey, week] of Object.entries(data)) {
        for (const [dayIdx, day] of Object.entries(week)) {
          if (!day.categories) continue;
          for (const cat of day.categories) {
            for (const ex of cat.exercises) {
              if (ex.name.toLowerCase() === exName.toLowerCase() && ex.sets.length > 0) {
                const dates = getWeekDatesFromKey(weekKey, parseInt(dayIdx));
                const best = ex.sets.reduce((a, s) => s.weight > a.weight ? s : a, ex.sets[0]);
                const vol = ex.sets.reduce((a, s) => a + (s.reps * s.weight), 0);
                history.push({ date: dates, bestReps: best.reps, bestWeight: best.weight, volume: vol });
              }
            }
          }
        }
      }
      history.sort((a, b) => a.date - b.date);
      $('#progress-title').textContent = exName + ' Progress';
      renderProgressChart(history);
      renderProgressTable(history);
      openModal('progress-modal');
    }
  };

  function getWeekDatesFromKey(weekKey, dayIdx) {
    const parts = weekKey.split('-W');
    const year = parseInt(parts[0]);
    const week = parseInt(parts[1]);
    const jan1 = new Date(year, 0, 1);
    const daysOffset = (week - 1) * 7 - ((jan1.getDay() + 6) % 7);
    const d = new Date(year, 0, 1 + daysOffset + dayIdx);
    return d;
  }

  // --- Category Picker ---
  function renderCategoryPicker() {
    $('#category-grid').innerHTML = CATEGORIES.map(c => `
      <div class="category-option" onclick="FitLog._addCat('${c.name}','${c.icon}')">
        <span class="icon">${c.icon}</span>
        <span>${c.name}</span>
      </div>
    `).join('');
  }

  FitLog._addCat = function (name, icon) {
    const preset = CATEGORIES.find(c => c.name === name);
    const exercises = preset ? preset.exercises.slice(0, 3).map(n => ({
      id: uid(), name: n, sets: [{ reps: 0, weight: 0, notes: '' }]
    })) : [];
    currentDayData().categories.push({ id: uid(), name, icon, exercises, _open: true });
    saveData(); renderWorkout(); updateSidebar();
    closeModal('category-modal');
    toast(name + ' added');
  };

  $('#custom-cat-btn').onclick = () => {
    const name = $('#custom-cat-input').value.trim();
    if (!name) return;
    FitLog._addCat(name, '🏷️');
    $('#custom-cat-input').value = '';
  };

  // --- Modals ---
  function openModal(id) { document.getElementById(id).classList.add('active'); }
  function closeModal(id) { document.getElementById(id).classList.remove('active'); }

  // Close buttons
  $('#cat-modal-close').onclick = () => closeModal('category-modal');
  $('#month-modal-close').onclick = () => closeModal('monthly-modal');
  $('#prog-modal-close').onclick = () => closeModal('progress-modal');
  $('#dup-modal-close').onclick = () => closeModal('dup-modal');
  $('#export-modal-close').onclick = () => closeModal('export-modal');

  // Overlay click to close
  $$('.modal-overlay').forEach(o => {
    o.addEventListener('click', e => { if (e.target === o) o.classList.remove('active'); });
  });

  // --- Header Buttons ---
  $('#add-category-btn').onclick = () => openModal('category-modal');
  $('#monthly-btn').onclick = () => { initMonthView(); openModal('monthly-modal'); };
  $('#dup-btn').onclick = () => openModal('dup-modal');
  $('#export-btn').onclick = () => openModal('export-modal');
  $('#today-btn').onclick = () => {
    currentWeekOffset = 0;
    const todayIdx = (new Date().getDay() + 6) % 7;
    activeDay = todayIdx;
    updateWeekNav(); updateSidebar(); renderWorkout();
  };

  // Week nav
  $('#prev-week').onclick = () => { currentWeekOffset--; updateWeekNav(); updateSidebar(); renderWorkout(); };
  $('#next-week').onclick = () => { currentWeekOffset++; updateWeekNav(); updateSidebar(); renderWorkout(); };

  // Day tabs
  $$('.day-tab').forEach(tab => {
    tab.onclick = () => {
      activeDay = parseInt(tab.dataset.day);
      updateSidebar(); renderWorkout();
    };
  });

  // --- Duplicate Week ---
  $('#dup-confirm-btn').onclick = () => {
    const target = $('#dup-week-input').value;
    if (!target) { toast('Please select a target week'); return; }
    const parts = target.split('-W');
    const targetKey = parts[0] + '-W' + parts[1];
    const srcKey = getWeekKey(currentWeekOffset);
    if (!data[srcKey]) { toast('Current week is empty'); return; }
    data[targetKey] = JSON.parse(JSON.stringify(data[srcKey]));
    saveData();
    closeModal('dup-modal');
    toast('Week duplicated to ' + targetKey);
  };

  // --- Export / Import ---
  $('#do-export').onclick = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'fitlog_backup_' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    toast('Data exported');
  };

  $('#import-file').onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const imported = JSON.parse(ev.target.result);
        if (typeof imported === 'object') {
          data = imported;
          saveData(); updateSidebar(); renderWorkout();
          toast('Data imported successfully');
          closeModal('export-modal');
        }
      } catch { toast('Invalid JSON file'); }
    };
    reader.readAsText(file);
  };

  // --- Monthly Overview ---
  function initMonthView() {
    const now = new Date();
    monthViewYear = now.getFullYear();
    monthViewMonth = now.getMonth();
    renderMonthView();
  }

  $('#prev-month').onclick = () => {
    monthViewMonth--;
    if (monthViewMonth < 0) { monthViewMonth = 11; monthViewYear--; }
    renderMonthView();
  };
  $('#next-month').onclick = () => {
    monthViewMonth++;
    if (monthViewMonth > 11) { monthViewMonth = 0; monthViewYear++; }
    renderMonthView();
  };

  function renderMonthView() {
    const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    $('#month-label').textContent = monthNames[monthViewMonth] + ' ' + monthViewYear;

    const firstDay = new Date(monthViewYear, monthViewMonth, 1);
    const lastDay = new Date(monthViewYear, monthViewMonth + 1, 0);
    const today = new Date();

    // Gather stats
    let totalWorkouts = 0, totalExercises = 0, totalVolume = 0, totalSets = 0;
    const dayActivity = {};

    for (const [weekKey, week] of Object.entries(data)) {
      for (const [dayIdx, day] of Object.entries(week)) {
        if (!day.categories) continue;
        const d = getWeekDatesFromKey(weekKey, parseInt(dayIdx));
        if (d.getMonth() === monthViewMonth && d.getFullYear() === monthViewYear) {
          const dateKey = d.getDate();
          let exCount = 0, vol = 0, sets = 0;
          for (const cat of day.categories) {
            for (const ex of cat.exercises) {
              exCount++;
              for (const s of ex.sets) {
                vol += s.reps * s.weight;
                sets++;
              }
            }
          }
          if (exCount > 0) {
            totalWorkouts++;
            totalExercises += exCount;
            totalVolume += vol;
            totalSets += sets;
            dayActivity[dateKey] = exCount;
          }
        }
      }
    }

    // Stats cards
    $('#monthly-stats').innerHTML = `
      <div class="monthly-stat-card"><div class="num">${totalWorkouts}</div><div class="label">Workouts</div></div>
      <div class="monthly-stat-card"><div class="num">${totalExercises}</div><div class="label">Exercises</div></div>
      <div class="monthly-stat-card"><div class="num">${totalSets}</div><div class="label">Total Sets</div></div>
      <div class="monthly-stat-card"><div class="num">${Math.round(totalVolume).toLocaleString()}</div><div class="label">Volume (${unit})</div></div>
    `;

    // Heatmap
    const labels = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
    let html = labels.map(l => `<div class="heatmap-label">${l}</div>`).join('');
    const startPad = (firstDay.getDay() + 6) % 7;
    for (let i = 0; i < startPad; i++) html += '<div class="heatmap-cell empty"></div>';
    const maxAct = Math.max(1, ...Object.values(dayActivity));
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const act = dayActivity[d] || 0;
      let level = '';
      if (act > 0) level = act > maxAct * 0.66 ? 'level-3' : act > maxAct * 0.33 ? 'level-2' : 'level-1';
      const isToday = d === today.getDate() && monthViewMonth === today.getMonth() && monthViewYear === today.getFullYear();
      html += `<div class="heatmap-cell ${level} ${isToday ? 'today' : ''}">${d}</div>`;
    }
    $('#heatmap-grid').innerHTML = html;
  }

  // --- Progress Chart ---
  function renderProgressChart(history) {
    const canvas = $('#progress-chart');
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.parentElement.offsetWidth - 32;
    canvas.height = 200;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (history.length < 2) {
      ctx.fillStyle = '#64748b';
      ctx.font = '14px Inter';
      ctx.textAlign = 'center';
      ctx.fillText('Not enough data yet (need at least 2 sessions)', canvas.width / 2, 100);
      return;
    }

    const pad = { top: 20, right: 20, bottom: 30, left: 50 };
    const w = canvas.width - pad.left - pad.right;
    const h = canvas.height - pad.top - pad.bottom;
    const weights = history.map(h => h.bestWeight);
    const minW = Math.min(...weights) * 0.9;
    const maxW = Math.max(...weights) * 1.1 || 1;

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (h / 4) * i;
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + w, y); ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.font = '10px Inter';
      ctx.textAlign = 'right';
      ctx.fillText(Math.round(maxW - (maxW - minW) * (i / 4)), pad.left - 8, y + 4);
    }

    // Line
    const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + h);
    grad.addColorStop(0, '#3b82f6');
    grad.addColorStop(1, '#8b5cf6');

    ctx.beginPath();
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    history.forEach((pt, i) => {
      const x = pad.left + (w / (history.length - 1)) * i;
      const y = pad.top + h - ((pt.bestWeight - minW) / (maxW - minW)) * h;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Points
    history.forEach((pt, i) => {
      const x = pad.left + (w / (history.length - 1)) * i;
      const y = pad.top + h - ((pt.bestWeight - minW) / (maxW - minW)) * h;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#3b82f6';
      ctx.fill();
      ctx.strokeStyle = '#0a0e1a';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }

  function renderProgressTable(history) {
    const tbody = $('#progress-tbody');
    if (history.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">No data yet</td></tr>';
      return;
    }
    tbody.innerHTML = history.slice(-10).reverse().map(h => `
      <tr>
        <td>${formatDate(h.date)}</td>
        <td>${h.bestReps} × ${h.bestWeight} ${unit}</td>
        <td>${Math.round(h.volume).toLocaleString()} ${unit}</td>
      </tr>
    `).join('');
  }

  // --- Init ---
  function init() {
    loadData();
    const todayIdx = (new Date().getDay() + 6) % 7;
    activeDay = todayIdx;
    initUnitToggle();
    renderCategoryPicker();
    updateWeekNav();
    updateSidebar();
    renderWorkout();
  }

  init();
})();
