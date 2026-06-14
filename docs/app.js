/* ═══════════════════════════════════════════════════
   RPG Engine — Dungeon Adventure Visualizer
   Interactive Simulation & Animation Engine
   ═══════════════════════════════════════════════════ */

(() => {
  'use strict';

  // ─── Particle Background ───
  const canvas = document.getElementById('particles-canvas');
  const ctx = canvas.getContext('2d');
  let particles = [];
  const PARTICLE_COUNT = 60;

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  class Particle {
    constructor() { this.reset(); }
    reset() {
      this.x = Math.random() * canvas.width;
      this.y = Math.random() * canvas.height;
      this.size = Math.random() * 2 + 0.5;
      this.speedX = (Math.random() - 0.5) * 0.3;
      this.speedY = (Math.random() - 0.5) * 0.3;
      this.opacity = Math.random() * 0.4 + 0.1;
      this.hue = Math.random() > 0.5 ? 45 : 270; // gold or purple
    }
    update() {
      this.x += this.speedX;
      this.y += this.speedY;
      if (this.x < 0 || this.x > canvas.width || this.y < 0 || this.y > canvas.height) {
        this.reset();
      }
    }
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${this.hue}, 80%, 60%, ${this.opacity})`;
      ctx.fill();
    }
  }

  for (let i = 0; i < PARTICLE_COUNT; i++) particles.push(new Particle());

  function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => { p.update(); p.draw(); });

    // Draw connections
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 120) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(124, 58, 237, ${0.06 * (1 - dist / 120)})`;
          ctx.lineWidth = 0.5;
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(animateParticles);
  }
  animateParticles();

  // ─── Utility ───
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);
  const delay = (ms) => new Promise(r => setTimeout(r, ms));
  let startTime = Date.now();

  function timestamp() {
    const elapsed = Date.now() - startTime;
    const s = Math.floor(elapsed / 1000);
    const ms = elapsed % 1000;
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
  }

  // ─── IPC Logger ───
  function ipcLog(type, msg) {
    const log = $('#ipc-log');
    const entry = document.createElement('div');
    entry.className = `ipc-entry ${type}`;
    entry.innerHTML = `
      <span class="ipc-time">${timestamp()}</span>
      <span class="ipc-badge ${type}">${type.toUpperCase()}</span>
      <span class="ipc-msg">${msg}</span>
    `;
    log.appendChild(entry);
    log.scrollTop = log.scrollHeight;
  }

  // ─── Narration ───
  function narrate(text) {
    const el = $('#narration-text');
    el.style.opacity = '0';
    setTimeout(() => {
      el.innerHTML = text;
      el.style.opacity = '1';
    }, 200);
  }

  // ─── Flash SHM value ───
  function flashValue(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 500);
  }

  // ─── Character Status ───
  function setCharStatus(who, dotClass, text) {
    const el = $(`#status-${who}`);
    el.innerHTML = `<span class="status-dot ${dotClass}"></span> ${text}`;
  }

  function activateCard(who) {
    $$('.char-card').forEach(c => c.classList.remove('active-char'));
    $(`#card-${who}`).classList.add('active-char');
  }
  function deactivateCards() {
    $$('.char-card').forEach(c => c.classList.remove('active-char'));
  }

  // ─── Stage Map ───
  function setMapStage(index) {
    $$('.stage-node').forEach((n, i) => {
      n.classList.remove('active', 'completed');
      if (i < index) n.classList.add('completed');
      if (i === index) n.classList.add('active');
    });
    const pct = index <= 0 ? 0 : (index / 3) * 100;
    $('#map-progress').style.width = pct + '%';
  }

  function showPanel(index) {
    $$('.detail-panel').forEach((p, i) => {
      p.classList.toggle('visible', i === index);
    });
  }

  // ─── PID Generator ───
  function assignPIDs() {
    const base = 1000 + Math.floor(Math.random() * 8000);
    $('#pid-barbarian').textContent = base;
    $('#pid-wizard').textContent = base + 1;
    $('#pid-rogue').textContent = base + 2;
    return { barbarian: base, wizard: base + 1, rogue: base + 2, parent: base - 1 };
  }

  // ═══════════════ STATE MACHINE ═══════════════
  const STATE = {
    IDLE: 'idle',
    RUNNING: 'running',
    STAGE_0: 'enemy',
    STAGE_1: 'barrier',
    STAGE_2: 'trap',
    STAGE_3: 'treasure',
    VICTORY: 'victory',
  };

  let currentState = STATE.IDLE;
  let currentStage = -1;
  let isAutoPlay = false;
  let abortController = null;
  let pids = {};

  function canInterrupt() {
    return currentState !== STATE.IDLE;
  }

  // ─── Abort-aware delay ───
  function adealy(ms) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, ms);
      if (abortController) {
        abortController.signal.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        });
      }
    });
  }

  // ═══════════════ STAGE 0: ENEMY ═══════════════
  async function runEnemyStage() {
    currentState = STATE.STAGE_0;
    setMapStage(0);
    showPanel(0);
    activateCard('barbarian');
    setCharStatus('barbarian', 'active', 'Engaging enemy!');

    narrate(`⚔️ <strong>Stage 1 — Enemy Encounter!</strong><br/>The Barbarian reads the dragon's HP from shared memory, calculates attack damage, and writes it back. The game process uses <code>kill(pid, SIGUSR1)</code> to signal the Barbarian to act.`);

    ipcLog('fork', `game.c: fork() → Barbarian PID ${pids.barbarian}`);
    await adealy(400);
    ipcLog('fork', `game.c: fork() → Wizard PID ${pids.wizard}`);
    await adealy(400);
    ipcLog('fork', `game.c: fork() → Rogue PID ${pids.rogue}`);
    await adealy(600);

    ipcLog('signal', `kill(${pids.barbarian}, SIGUSR1) — Barbarian, it's your turn!`);
    await adealy(500);
    ipcLog('shm', `Barbarian reads shm_enemy→enemy_hp = 120`);
    await adealy(400);

    let enemyHP = 120;
    const attacks = [
      { dmg: 35, name: 'Cleave' },
      { dmg: 42, name: 'Fury Strike' },
      { dmg: 28, name: 'Reckless Blow' },
      { dmg: 15 + enemyHP % 10, name: 'Finishing Slam' },
    ];

    for (let i = 0; i < attacks.length && enemyHP > 0; i++) {
      const atk = attacks[i];
      const dmg = Math.min(atk.dmg, enemyHP);
      enemyHP -= dmg;

      // Attack animation
      const barbIcon = $('#barb-fight-icon');
      barbIcon.classList.add('attack-anim');
      await adealy(200);
      barbIcon.classList.remove('attack-anim');

      const enemyIcon = $('#enemy-icon');
      enemyIcon.classList.add('hit-anim');
      await adealy(200);
      enemyIcon.classList.remove('hit-anim');

      // Update values
      $('#shm-attack-dmg').textContent = dmg;
      flashValue('shm-attack-dmg');
      ipcLog('shm', `Barbarian writes shm_enemy→attack_dmg = ${dmg} (${atk.name})`);
      await adealy(300);

      $('#shm-enemy-hp').textContent = enemyHP;
      flashValue('shm-enemy-hp');
      $('#enemy-hp-val').textContent = enemyHP;
      $('#enemy-arena-hp').style.width = (enemyHP / 120 * 100) + '%';
      ipcLog('action', `🐉 Dragon takes ${dmg} damage! HP: ${enemyHP}/120`);
      await adealy(500);
    }

    ipcLog('signal', `Barbarian sends SIGUSR2 to parent — enemy defeated!`);
    setCharStatus('barbarian', 'done', 'Enemy slain ✓');
    narrate(`⚔️ The Barbarian fells the dragon! The party advances deeper into the dungeon…`);
    await adealy(600);
  }

  // ═══════════════ STAGE 1: BARRIER ═══════════════
  async function runBarrierStage() {
    currentState = STATE.STAGE_1;
    setMapStage(1);
    showPanel(1);
    activateCard('wizard');
    setCharStatus('wizard', 'active', 'Decoding barrier!');

    const shift = 3;
    const encrypted = 'RSHQ VHVDPH';
    const decrypted = 'OPEN SESAME';

    narrate(`🔮 <strong>Stage 2 — Magic Barrier!</strong><br/>A cipher-locked barrier blocks the path. The Wizard reads the encrypted text from shared memory, applies a Caesar cipher shift of ${shift}, and writes the decoded password back.`);

    ipcLog('signal', `kill(${pids.wizard}, SIGUSR1) — Wizard, decode the barrier!`);
    await adealy(500);
    ipcLog('shm', `Wizard reads shm_barrier→cipher_text = "${encrypted}"`);
    await adealy(600);

    // Decode letter by letter
    let decoded = '';
    const decodedEl = $('#cipher-decoded');

    for (let i = 0; i < encrypted.length; i++) {
      const ch = encrypted[i];
      let dc;
      if (ch === ' ') {
        dc = ' ';
      } else {
        const code = ch.charCodeAt(0) - shift;
        dc = String.fromCharCode(code < 65 ? code + 26 : code);
      }
      decoded += dc;
      decodedEl.textContent = decoded + (i < encrypted.length - 1 ? '█' : '');
      $('#shm-decoded').textContent = `"${decoded}"`;
      flashValue('shm-decoded');

      if (ch !== ' ') {
        ipcLog('action', `Wizard: '${ch}' → shift(-${shift}) → '${dc}'`);
      }
      await adealy(280);
    }

    ipcLog('shm', `Wizard writes shm_barrier→decoded = "${decoded}"`);
    await adealy(400);
    ipcLog('signal', `Wizard sends SIGUSR2 to parent — barrier decoded!`);
    setCharStatus('wizard', 'done', 'Barrier opened ✓');
    narrate(`🔮 <em>"${decoded}"</em> — The magic barrier dissolves! The passage is clear.`);
    await adealy(600);
  }

  // ═══════════════ STAGE 2: TRAP ═══════════════
  async function runTrapStage() {
    currentState = STATE.STAGE_2;
    setMapStage(2);
    showPanel(2);
    activateCard('rogue');
    setCharStatus('rogue', 'active', 'Picking lock!');

    const target = 37 + Math.floor(Math.random() * 50); // 37-86
    $('#lock-target').textContent = '???';

    narrate(`🗝️ <strong>Stage 3 — Lock Trap!</strong><br/>A combination lock guards the door. The Rogue uses binary search — writing guesses to shared memory and reading the response (too high / too low / correct). Target is hidden!`);

    ipcLog('signal', `kill(${pids.rogue}, SIGUSR1) — Rogue, pick the lock!`);
    await adealy(500);

    let low = 1, high = 100, attempts = 0;
    const logEl = $('#bs-log');
    logEl.innerHTML = '';

    // Draw initial range bar
    updateBSViz(low, high, Math.floor((low + high) / 2));

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      attempts++;

      updateBSViz(low, high, mid);
      $('#bs-low').textContent = low;
      $('#bs-mid').textContent = mid;
      $('#bs-high').textContent = high;

      $('#shm-guess').textContent = mid;
      flashValue('shm-guess');
      ipcLog('shm', `Rogue writes shm_trap→guess = ${mid}`);
      await adealy(400);

      let result, tagClass;
      if (mid < target) {
        result = 'TOO LOW ↑';
        tagClass = 'too-low';
        low = mid + 1;
        $('#shm-result').textContent = 'TOO_LOW';
      } else if (mid > target) {
        result = 'TOO HIGH ↓';
        tagClass = 'too-high';
        high = mid - 1;
        $('#shm-result').textContent = 'TOO_HIGH';
      } else {
        result = 'CORRECT ✓';
        tagClass = 'correct';
        $('#shm-result').textContent = 'CORRECT';
      }

      flashValue('shm-result');
      ipcLog('shm', `Rogue reads shm_trap→result = ${result}`);

      const tag = document.createElement('span');
      tag.className = `bs-guess-tag ${tagClass}`;
      tag.textContent = `${mid} ${result}`;
      logEl.appendChild(tag);

      await adealy(500);

      if (mid === target) break;
    }

    $('#lock-target').textContent = target;
    $('#lock-icon').textContent = '🔓';
    $('#lock-icon').classList.add('unlocked');
    ipcLog('action', `🔓 Lock picked in ${attempts} attempts! Target was ${target}`);
    ipcLog('signal', `Rogue sends SIGUSR2 to parent — trap disarmed!`);
    setCharStatus('rogue', 'done', 'Lock picked ✓');
    narrate(`🗝️ The Rogue cracks the lock in <strong>${attempts} binary search steps</strong>! Target: ${target}. The way forward is open.`);
    await adealy(600);
  }

  function updateBSViz(low, high, mid) {
    const range = $('#bs-range');
    range.innerHTML = '';

    const fillEl = document.createElement('div');
    fillEl.className = 'bs-range-fill';
    fillEl.style.left = ((low - 1) / 100 * 100) + '%';
    fillEl.style.width = ((high - low + 1) / 100 * 100) + '%';
    range.appendChild(fillEl);

    const marker = document.createElement('div');
    marker.className = 'bs-marker';
    marker.style.left = ((mid - 1) / 100 * 100) + '%';
    range.appendChild(marker);
  }

  // ═══════════════ STAGE 3: TREASURE ═══════════════
  async function runTreasureStage() {
    currentState = STATE.STAGE_3;
    setMapStage(3);
    showPanel(3);
    deactivateCards();

    narrate(`💎 <strong>Stage 4 — The Treasure Room!</strong><br/>A massive door requires two levers held simultaneously. The Barbarian and Wizard each call <code>sem_wait()</code> on a named semaphore. Once both levers are held (semaphores decremented to 0), the Rogue slips through to claim the treasure.`);

    ipcLog('sem', `sem_open("/dungeon_door", O_CREAT, 0644, 1) × 2`);
    await adealy(600);

    // Barbarian grabs lever 1
    activateCard('barbarian');
    setCharStatus('barbarian', 'active', 'Holding lever!');
    ipcLog('signal', `kill(${pids.barbarian}, SIGUSR1) — Hold lever 1!`);
    await adealy(500);
    ipcLog('sem', `Barbarian: sem_wait(&sem[0]) — decrement 1 → 0`);
    $('#sem-val-0').textContent = '0';
    $('#sem-val-0').classList.add('zero');
    $('#lever-1').classList.add('holding');
    $('#sem1-ind').classList.remove('off');
    $('#sem1-ind').classList.add('on');
    $('#lever1-status').innerHTML = '<span class="sem-indicator on" id="sem1-ind"></span> HOLDING ✓';
    $('#lever1-action').textContent = 'sem_wait() ✓';
    await adealy(600);

    // Wizard grabs lever 2
    activateCard('wizard');
    setCharStatus('wizard', 'active', 'Holding lever!');
    ipcLog('signal', `kill(${pids.wizard}, SIGUSR1) — Hold lever 2!`);
    await adealy(500);
    ipcLog('sem', `Wizard: sem_wait(&sem[1]) — decrement 1 → 0`);
    $('#sem-val-1').textContent = '0';
    $('#sem-val-1').classList.add('zero');
    $('#lever-2').classList.add('holding');
    $('#sem2-ind').classList.remove('off');
    $('#sem2-ind').classList.add('on');
    $('#lever2-status').innerHTML = '<span class="sem-indicator on" id="sem2-ind"></span> HOLDING ✓';
    $('#lever2-action').textContent = 'sem_wait() ✓';
    await adealy(600);

    // Door opens
    ipcLog('action', `Both semaphores at 0 — Door mechanism activating!`);
    $('#door-left').classList.add('open');
    $('#door-right').classList.add('open');
    $('#door-gap').classList.add('open');
    await adealy(800);

    // Rogue enters
    activateCard('rogue');
    setCharStatus('rogue', 'active', 'Grabbing treasure!');
    ipcLog('signal', `kill(${pids.rogue}, SIGUSR1) — Get the treasure!`);
    await adealy(500);
    $('#sem-rogue-status').textContent = '🗝️ Rogue entering treasure room…';
    await adealy(600);

    // Treasure appears
    $('#treasure-chest').classList.add('visible');
    ipcLog('action', `🗝️ Rogue collects the treasure! 💎`);
    $('#sem-rogue-status').textContent = '🗝️ Rogue has the treasure! 💎';
    await adealy(600);

    // Rogue signals sem_post
    ipcLog('sem', `Rogue: sem_post(&sem[0]) — increment 0 → 1`);
    await adealy(300);
    ipcLog('sem', `Rogue: sem_post(&sem[1]) — increment 0 → 1`);
    $('#sem-val-0').textContent = '1';
    $('#sem-val-0').classList.remove('zero');
    $('#sem-val-1').textContent = '1';
    $('#sem-val-1').classList.remove('zero');
    await adealy(400);

    // Release levers
    ipcLog('signal', `Rogue sends SIGUSR2 to parent — treasure acquired!`);
    setCharStatus('barbarian', 'done', 'Lever released ✓');
    setCharStatus('wizard', 'done', 'Lever released ✓');
    setCharStatus('rogue', 'done', 'Treasure secured ✓');

    // Mark all stages complete
    setMapStage(4);
    narrate(`💎 <strong>Victory!</strong> The Rogue secures the treasure. Both levers are released (<code>sem_post</code>) and all child processes signal completion to the parent.`);
    await adealy(600);

    // Cleanup
    ipcLog('sys', `Parent: shm_unlink() — cleaning shared memory segments`);
    await adealy(300);
    ipcLog('sys', `Parent: sem_unlink() — cleaning semaphores`);
    await adealy(300);
    ipcLog('sys', `Parent: waitpid() — reaping child processes`);
    await adealy(300);
    ipcLog('sys', `🏆 All resources freed. Dungeon complete!`);
  }

  // ═══════════════ VICTORY ═══════════════
  function showVictory() {
    const overlay = document.createElement('div');
    overlay.className = 'victory-overlay';
    overlay.innerHTML = `
      <div class="victory-content">
        <div class="victory-icon">🏆</div>
        <div class="victory-title">Dungeon Complete!</div>
        <div class="victory-sub">All stages cleared. IPC mechanisms demonstrated successfully.</div>
        <button class="victory-close" onclick="this.closest('.victory-overlay').remove()">Continue</button>
      </div>
    `;
    document.body.appendChild(overlay);
  }

  // ═══════════════ PUBLIC API ═══════════════
  window.app = {
    async runDungeon() {
      if (currentState === STATE.RUNNING) return;
      this.reset();
      await delay(100);

      abortController = new AbortController();
      currentState = STATE.RUNNING;
      isAutoPlay = true;
      startTime = Date.now();
      pids = assignPIDs();

      const btnRun = $('#btn-run');
      const btnStep = $('#btn-step');
      btnRun.disabled = true;
      btnStep.disabled = true;

      ipcLog('sys', `game.c launched — parent PID ${pids.parent}`);

      try {
        // Scroll to dungeon section
        document.getElementById('dungeon').scrollIntoView({ behavior: 'smooth', block: 'start' });
        await adealy(500);

        await runEnemyStage();
        await adealy(800);
        await runBarrierStage();
        await adealy(800);
        await runTrapStage();
        await adealy(800);
        await runTreasureStage();
        await adealy(600);

        currentState = STATE.VICTORY;
        showVictory();
      } catch (e) {
        if (e.name !== 'AbortError') throw e;
      } finally {
        btnRun.disabled = false;
        btnStep.disabled = false;
        isAutoPlay = false;
      }
    },

    async stepThrough() {
      if (isAutoPlay) return;

      abortController = new AbortController();

      if (currentStage === -1) {
        startTime = Date.now();
        pids = assignPIDs();
        ipcLog('sys', `game.c launched — parent PID ${pids.parent}`);
      }

      currentStage++;
      const btnStep = $('#btn-step');
      const btnRun = $('#btn-run');
      btnStep.disabled = true;
      btnRun.disabled = true;

      try {
        switch (currentStage) {
          case 0:
            document.getElementById('dungeon').scrollIntoView({ behavior: 'smooth', block: 'start' });
            await adealy(300);
            await runEnemyStage();
            break;
          case 1:
            await runBarrierStage();
            break;
          case 2:
            await runTrapStage();
            break;
          case 3:
            await runTreasureStage();
            await adealy(400);
            currentState = STATE.VICTORY;
            showVictory();
            currentStage = -1;
            break;
        }
      } catch (e) {
        if (e.name !== 'AbortError') throw e;
      } finally {
        btnStep.disabled = false;
        btnRun.disabled = false;
      }
    },

    reset() {
      // Abort any running animation
      if (abortController) {
        abortController.abort();
        abortController = null;
      }

      currentState = STATE.IDLE;
      currentStage = -1;
      isAutoPlay = false;
      startTime = Date.now();

      // Reset PIDs
      $('#pid-barbarian').textContent = '---';
      $('#pid-wizard').textContent = '---';
      $('#pid-rogue').textContent = '---';

      // Reset character statuses
      setCharStatus('barbarian', 'idle', 'Waiting at camp');
      setCharStatus('wizard', 'idle', 'Studying scrolls');
      setCharStatus('rogue', 'idle', 'Sharpening picks');
      deactivateCards();

      // Reset map
      setMapStage(-1);
      showPanel(0);

      // Reset narration
      narrate(`The party stands at the dungeon entrance. Press <strong>Run Dungeon</strong> or <strong>Step Through</strong> to begin the adventure…`);

      // Reset enemy panel
      $('#shm-enemy-hp').textContent = '120';
      $('#shm-attack-dmg').textContent = '0';
      $('#enemy-hp-val').textContent = '120';
      $('#enemy-arena-hp').style.width = '100%';

      // Reset cipher panel
      $('#cipher-decoded').innerHTML = '<span class="cursor-blink">_</span>';
      $('#shm-decoded').textContent = '""';

      // Reset lock panel
      $('#lock-icon').textContent = '🔒';
      $('#lock-icon').classList.remove('unlocked');
      $('#lock-target').textContent = '???';
      $('#shm-guess').textContent = '—';
      $('#shm-result').textContent = '—';
      $('#bs-low').textContent = '1';
      $('#bs-mid').textContent = '50';
      $('#bs-high').textContent = '100';
      $('#bs-log').innerHTML = '';
      $('#bs-range').innerHTML = '';

      // Reset treasure panel
      $('#door-left').classList.remove('open');
      $('#door-right').classList.remove('open');
      $('#door-gap').classList.remove('open');
      $('#treasure-chest').classList.remove('visible');
      $('#lever-1').classList.remove('holding');
      $('#lever-2').classList.remove('holding');
      $('#sem1-ind').className = 'sem-indicator off';
      $('#sem2-ind').className = 'sem-indicator off';
      $('#lever1-status').innerHTML = '<span class="sem-indicator off" id="sem1-ind"></span> Not holding';
      $('#lever2-status').innerHTML = '<span class="sem-indicator off" id="sem2-ind"></span> Not holding';
      $('#lever1-action').textContent = 'sem_wait()';
      $('#lever2-action').textContent = 'sem_wait()';
      $('#sem-val-0').textContent = '1';
      $('#sem-val-0').classList.remove('zero');
      $('#sem-val-1').textContent = '1';
      $('#sem-val-1').classList.remove('zero');
      $('#sem-rogue-status').textContent = '🗝️ Rogue waiting outside…';

      // Reset IPC log
      const log = $('#ipc-log');
      log.innerHTML = `
        <div class="ipc-entry system">
          <span class="ipc-time">00:00.000</span>
          <span class="ipc-badge sys">SYSTEM</span>
          <span class="ipc-msg">Dungeon visualizer reset. Awaiting orders…</span>
        </div>
      `;

      // Remove victory overlay
      const overlay = document.querySelector('.victory-overlay');
      if (overlay) overlay.remove();

      // Reset buttons
      $('#btn-run').disabled = false;
      $('#btn-step').disabled = false;
    }
  };

  // ─── Intersection Observer for scroll animations ───
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0)';
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.arch-card, .char-card').forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(30px)';
    el.style.transition = 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1)';
    observer.observe(el);
  });

})();
