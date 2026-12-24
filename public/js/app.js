// Monopoly Deal Kids - Frontend Controller (Single-Player + Multiplayer WebSocket)
(function () {
  const CARDS = window.MD_CARDS;
  const ENGINE = window.MD_ENGINE;
  const SOUND = window.MD_SOUND;
  const ANIM = window.MD_ANIM;

  // --- App State ---
  let lang = localStorage.getItem('md_lang') || 'zh';
  let myName = localStorage.getItem('md_name') || '小智訓練家';
  let savedAvatar = localStorage.getItem('md_avatar') || '⚡';
  let myAvatar = CARDS.AVATARS.some((a) => a.emoji === savedAvatar) ? savedAvatar : '⚡';
  let soloBotCount = 2;
  let soloDiff = 'easy';
  let soloHeroMode = true;
  let soloMysteryMode = true;
  let soloExpansionMode = true;
  let soloTimerSec = 0; // 0 | 30 | 45

  let mode = null; // 'solo' | 'multi'
  let gameState = null;
  let myPlayerId = null;
  let multiHostId = null;
  let roomLeaderboard = [];
  let lastHandledEventSeq = 0;
  let soloBotTimer = null;
  let countdownInterval = null;
  let lastTickSec = -1;
  let winRecordedLocal = false;

  // Multiplayer WS
  let ws = null;
  let currentRoom = null;

  // --- Bilingual Dictionary ---
  const I18N = {
    zh: {
      heroTitle: '寶可夢紙牌大作戰！',
      heroSub: '最快收服 3 套完整屬性道館就成為聯盟冠軍！支援單人打 AI 同多人連線 🔴✨',
      chooseProfile: '第一步：揀你嘅訓練家名字同拍檔寶可夢',
      soloTitle: '個人模式 (對戰 AI 訓練家)',
      soloDesc: '隨時隨地即刻對戰！同可愛寶可夢電腦訓練家一決高下 ⚡🔥💧',
      botCountLabel: '對手數量：',
      diffLabel: '難度選擇：',
      startSoloBtn: '出發去道館對戰！',
      multiTitle: '多人連線模式 (2-4人)',
      multiDesc: '開一間對戰房俾屋企人或者朋友輸入房號一齊連線收服寶可夢！🔴',
      createRoomBtn: '開新對戰房 (做房主)',
      joinRoomBtn: '加入',
      shareCodeHint: '把呢個房間號碼話俾朋友知，一齊入嚟對戰：',
      myHandLabel: '我嘅手牌（撳卡片出招！）',
      endTurn: '⏭️ 完結回合',
      yourTurn: '輪到你出招啦！',
      waitingTurn: '思考緊...',
      movesLeft: '剩餘步數',
      bank: '寶可幣',
      sets: '道館',
      cards: '手牌',
      noProps: '仲未收服任何道館',
      close: '關閉',
      cancel: '取消',
      confirm: '確定',
      autoPick: '💡 幫我揀',
    },
    en: {
      heroTitle: 'Poké Deal Kids!',
      heroSub: 'First Trainer to conquer 3 complete Elemental Gyms wins! Solo vs AI or Online Multiplayer 🔴✨',
      chooseProfile: 'Step 1: Pick your Trainer name & Partner Pokémon',
      soloTitle: 'Single-Player (vs AI Trainers)',
      soloDesc: 'Battle cute Pokémon AI Trainers anytime — even offline! ⚡🔥💧',
      botCountLabel: 'AI Trainers:',
      diffLabel: 'Difficulty:',
      startSoloBtn: 'Start Gym Battle!',
      multiTitle: 'Online Multiplayer (2-4 Players)',
      multiDesc: 'Create a Battle Room and share the 4-letter code with family or friends! 🔴',
      createRoomBtn: 'Create Room (Host)',
      joinRoomBtn: 'Join',
      shareCodeHint: 'Share this Room Code with friends to battle:',
      myHandLabel: 'Your Hand (Tap a card to play!)',
      endTurn: '⏭️ End Turn',
      yourTurn: 'Your Turn, Trainer!',
      waitingTurn: 'Thinking...',
      movesLeft: 'Moves Left',
      bank: 'Poké Coins',
      sets: 'Gyms',
      cards: 'Cards',
      noProps: 'No Gyms captured yet',
      close: 'Close',
      cancel: 'Cancel',
      confirm: 'Confirm',
      autoPick: '💡 Auto Pick',
    },
  };

  function t(key) {
    return (I18N[lang] && I18N[lang][key]) || key;
  }

  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (I18N[lang][k]) el.textContent = I18N[lang][k];
    });
    const endBtn = document.getElementById('btn-end-turn');
    if (endBtn) endBtn.textContent = t('endTurn');
  }

  // --- DOM Helpers ---
  const $ = (id) => document.getElementById(id);

  function showScreen(screenId) {
    ['home-screen', 'lobby-screen', 'game-screen'].forEach((id) => {
      $(id).classList.toggle('hidden', id !== screenId);
    });
  }

  function openModal(html) {
    $('modal-card').innerHTML = html;
    $('modal-backdrop').classList.remove('hidden');
  }

  function closeModal() {
    $('modal-backdrop').classList.add('hidden');
    $('modal-card').innerHTML = '';
  }

  // --- Init Home UI ---
  function initHome() {
    $('player-name-input').value = myName;
    $('player-name-input').addEventListener('input', (e) => {
      myName = e.target.value.trim() || '小富翁';
      localStorage.setItem('md_name', myName);
    });

    // Avatars
    const grid = $('avatar-grid');
    grid.innerHTML = '';
    for (const av of CARDS.AVATARS) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `avatar-chip ${av.emoji === myAvatar ? 'selected' : ''}`;
      chip.innerHTML = `
        <span class="avatar-chip__emoji">${av.emoji}</span>
        <span class="avatar-chip__label">${lang === 'zh' ? av.nameZh : av.nameEn}</span>
        <span class="avatar-chip__power">${lang === 'zh' ? av.powerZh : av.powerEn}</span>
      `;
      chip.addEventListener('click', () => {
        SOUND.click();
        myAvatar = av.emoji;
        localStorage.setItem('md_avatar', myAvatar);
        grid.querySelectorAll('.avatar-chip').forEach((c) => c.classList.remove('selected'));
        chip.classList.add('selected');
      });
      grid.appendChild(chip);
    }

    // Bot count pills
    $('bot-count-pills').querySelectorAll('.pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        SOUND.click();
        soloBotCount = Number(btn.dataset.bots);
        $('bot-count-pills').querySelectorAll('.pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    // Difficulty pills
    $('diff-pills').querySelectorAll('.pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        SOUND.click();
        soloDiff = btn.dataset.diff;
        $('diff-pills').querySelectorAll('.pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    // Solo fun mode toggles
    const updateSoloToggleUI = () => {
      const hBtn = $('toggle-solo-hero');
      const mBtn = $('toggle-solo-mystery');
      const eBtn = $('toggle-solo-expansion');
      const tBtn = $('toggle-solo-timer');
      hBtn.classList.toggle('active', soloHeroMode);
      hBtn.textContent = lang === 'zh' ? `🦄 角色技能: ${soloHeroMode ? '開' : '關'}` : `🦄 Hero Powers: ${soloHeroMode ? 'ON' : 'OFF'}`;
      mBtn.classList.toggle('active', soloMysteryMode);
      mBtn.textContent = lang === 'zh' ? `🎡 幸運轉盤: ${soloMysteryMode ? '開' : '關'}` : `🎡 Mystery Wheel: ${soloMysteryMode ? 'ON' : 'OFF'}`;
      eBtn.classList.toggle('active', soloExpansionMode);
      eBtn.textContent = lang === 'zh' ? `📦 擴充包: ${soloExpansionMode ? '開' : '關'}` : `📦 Expansion: ${soloExpansionMode ? 'ON' : 'OFF'}`;
      tBtn.classList.toggle('active', soloTimerSec > 0);
      tBtn.textContent =
        soloTimerSec === 0
          ? lang === 'zh' ? '⏱️ 限時: 關' : '⏱️ Timer: OFF'
          : lang === 'zh' ? `⏱️ 限時: ${soloTimerSec}秒` : `⏱️ Timer: ${soloTimerSec}s`;
    };
    $('toggle-solo-hero').addEventListener('click', () => {
      SOUND.click();
      soloHeroMode = !soloHeroMode;
      updateSoloToggleUI();
    });
    $('toggle-solo-mystery').addEventListener('click', () => {
      SOUND.click();
      soloMysteryMode = !soloMysteryMode;
      updateSoloToggleUI();
    });
    $('toggle-solo-expansion').addEventListener('click', () => {
      SOUND.click();
      soloExpansionMode = !soloExpansionMode;
      updateSoloToggleUI();
    });
    $('toggle-solo-timer').addEventListener('click', () => {
      SOUND.click();
      soloTimerSec = soloTimerSec === 0 ? 30 : soloTimerSec === 30 ? 45 : 0;
      updateSoloToggleUI();
    });
    updateSoloToggleUI();

    // Multi lobby setting toggles (host only)
    $('toggle-multi-hero').addEventListener('click', () => {
      if (!currentRoom || currentRoom.hostId !== myPlayerId) return;
      SOUND.click();
      const s = currentRoom.settings || { heroMode: true, mysteryMode: true, expansionMode: true, turnTimerSec: 30 };
      ws.send(JSON.stringify({ type: 'update_settings', heroMode: !s.heroMode }));
    });
    $('toggle-multi-mystery').addEventListener('click', () => {
      if (!currentRoom || currentRoom.hostId !== myPlayerId) return;
      SOUND.click();
      const s = currentRoom.settings || { heroMode: true, mysteryMode: true, expansionMode: true, turnTimerSec: 30 };
      ws.send(JSON.stringify({ type: 'update_settings', mysteryMode: !s.mysteryMode }));
    });
    $('toggle-multi-expansion').addEventListener('click', () => {
      if (!currentRoom || currentRoom.hostId !== myPlayerId) return;
      SOUND.click();
      const s = currentRoom.settings || { heroMode: true, mysteryMode: true, expansionMode: true, turnTimerSec: 30 };
      ws.send(JSON.stringify({ type: 'update_settings', expansionMode: !s.expansionMode }));
    });
    $('toggle-multi-timer').addEventListener('click', () => {
      if (!currentRoom || currentRoom.hostId !== myPlayerId) return;
      SOUND.click();
      const s = currentRoom.settings || { heroMode: true, mysteryMode: true, expansionMode: true, turnTimerSec: 30 };
      const next = s.turnTimerSec === 0 ? 30 : s.turnTimerSec === 30 ? 45 : 0;
      ws.send(JSON.stringify({ type: 'update_settings', turnTimerSec: next }));
    });

    // Voice Narrator Toggle
    const updateVoiceUI = () => {
      const on = SOUND.isVoiceEnabled();
      $('btn-voice').textContent = on ? (lang === 'zh' ? '🗣️ 語音開' : '🗣️ Voice On') : (lang === 'zh' ? '🔇 語音關' : '🔇 Voice Off');
      $('btn-game-voice').textContent = on ? '🗣️' : '🔇';
    };
    const toggleVoice = () => {
      SOUND.click();
      const on = SOUND.toggleVoice();
      updateVoiceUI();
      if (on) SOUND.speak(lang === 'zh' ? '卡通語音旁白開咗啦！' : 'Cartoon voice narrator is on!', lang);
    };
    $('btn-voice').addEventListener('click', toggleVoice);
    $('btn-game-voice').addEventListener('click', toggleVoice);
    updateVoiceUI();

    $('btn-leaderboard').addEventListener('click', showLocalLeaderboardModal);

    // Emoji reaction bar
    const eBar = $('emoji-bar');
    eBar.innerHTML = '';
    for (const em of CARDS.REACTION_EMOJIS) {
      const b = document.createElement('button');
      b.className = 'emoji-btn';
      b.textContent = em;
      b.title = em;
      b.addEventListener('click', () => sendEmojiReaction(em));
      eBar.appendChild(b);
    }

    // Utility buttons
    const toggleLang = () => {
      SOUND.click();
      lang = lang === 'zh' ? 'en' : 'zh';
      localStorage.setItem('md_lang', lang);
      applyI18n();
      initHomeAvatarsText();
      updateSoloToggleUI();
      updateVoiceUI();
      if (gameState) renderGame();
    };
    $('btn-lang').addEventListener('click', toggleLang);
    $('btn-game-lang').addEventListener('click', toggleLang);

    const toggleSound = () => {
      const m = SOUND.toggleMute();
      const label = m ? (lang === 'zh' ? '🔇 靜音' : '🔇 Muted') : (lang === 'zh' ? '🔊 音效開' : '🔊 SFX On');
      $('btn-sound').textContent = label;
      $('btn-game-sound').textContent = m ? '🔇' : '🔊';
    };
    $('btn-sound').addEventListener('click', toggleSound);
    $('btn-game-sound').addEventListener('click', toggleSound);

    $('btn-rules').addEventListener('click', showRulesModal);
    $('btn-game-rules').addEventListener('click', showRulesModal);

    // Start Solo
    $('btn-start-solo').addEventListener('click', startSoloGame);

    // Multiplayer buttons
    $('btn-create-room').addEventListener('click', () => {
      SOUND.click();
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
      connectWS(code, () => {
        ws.send(JSON.stringify({ type: 'create_room', code, name: myName, avatar: myAvatar }));
      });
    });
    $('btn-join-room').addEventListener('click', () => {
      const code = $('join-code-input').value.trim().toUpperCase();
      if (code.length < 4) {
        ANIM.floatToast(lang === 'zh' ? '請輸入 4 位房間號碼！' : 'Please enter a 4-char room code!');
        return;
      }
      SOUND.click();
      connectWS(code, () => {
        ws.send(JSON.stringify({ type: 'join_room', code, name: myName, avatar: myAvatar }));
      });
    });
    $('btn-leave-lobby').addEventListener('click', leaveMultiplayer);
    $('btn-copy-code').addEventListener('click', () => {
      if (!currentRoom) return;
      const shareUrl = `${location.origin}/?room=${currentRoom.code}`;
      navigator.clipboard?.writeText(shareUrl).catch(() => {});
      SOUND.click();
      ANIM.floatToast(lang === 'zh' ? `已複製房間連結 (${currentRoom.code})！` : `Copied invite link (${currentRoom.code})!`);
    });
    $('btn-add-bot').addEventListener('click', () => {
      SOUND.click();
      if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'add_bot' }));
    });
    $('btn-start-multi').addEventListener('click', () => {
      SOUND.click();
      if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'start_game', aiDifficulty: soloDiff }));
    });

    // Game buttons
    $('btn-end-turn').addEventListener('click', () => {
      SOUND.click();
      dispatchAction('end_turn');
    });
    $('btn-exit-game').addEventListener('click', () => {
      SOUND.click();
      stopSoloLoop();
      stopCountdownLoop();
      if (ws) {
        ws.close();
        ws = null;
      }
      gameState = null;
      currentRoom = null;
      closeModal();
      showScreen('home-screen');
    });

    // Auto-fill room code from URL query (?room=XXXX)
    const params = new URLSearchParams(location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      $('join-code-input').value = roomParam.toUpperCase().slice(0, 4);
    }

    applyI18n();
  }

  function initHomeAvatarsText() {
    const chips = $('avatar-grid').querySelectorAll('.avatar-chip__label');
    const powers = $('avatar-grid').querySelectorAll('.avatar-chip__power');
    CARDS.AVATARS.forEach((av, idx) => {
      if (chips[idx]) chips[idx].textContent = lang === 'zh' ? av.nameZh : av.nameEn;
      if (powers[idx]) powers[idx].textContent = lang === 'zh' ? av.powerZh : av.powerEn;
    });
  }

  // --- Local Leaderboard Storage ---
  function getLocalLeaderboard() {
    try {
      return JSON.parse(localStorage.getItem('md_leaderboard') || '[]');
    } catch {
      return [];
    }
  }

  function recordLocalWin(winner) {
    if (!winner) return;
    const list = getLocalLeaderboard();
    const existing = list.find((r) => r.name === winner.name && r.avatar === winner.avatar);
    if (existing) existing.wins += 1;
    else list.push({ name: winner.name, avatar: winner.avatar, wins: 1 });
    list.sort((a, b) => b.wins - a.wins);
    localStorage.setItem('md_leaderboard', JSON.stringify(list.slice(0, 12)));
  }

  function showLocalLeaderboardModal() {
    SOUND.click();
    const list = getLocalLeaderboard();
    openModal(`
      <h3 class="modal-title">🏆 ${lang === 'zh' ? '超級大富翁戰績排行榜' : 'Monopoly Deal Leaderboard'}</h3>
      ${
        list.length
          ? `<div class="lb-list">
              ${list
                .map(
                  (r, i) => `<div class="lb-row">
                    <span>${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`} ${r.avatar} ${r.name}</span>
                    <span>🏆 ${r.wins} ${lang === 'zh' ? '勝' : 'Wins'}</span>
                  </div>`
                )
                .join('')}
            </div>`
          : `<p class="modal-desc">${lang === 'zh' ? '仲未有戰績紀錄！快啲開一局爭奪冠軍啦！🚀' : 'No wins recorded yet! Play a match to claim #1! 🚀'}</p>`
      }
      <div class="modal-actions">
        <button class="btn btn-green" id="lb-close">${t('close')}</button>
      </div>
    `);
    $('lb-close').onclick = closeModal;
  }

  // --- Single Player Mode ---
  function startSoloGame() {
    SOUND.action();
    mode = 'solo';
    myPlayerId = 'human_1';
    lastHandledEventSeq = 0;
    winRecordedLocal = false;

    const usedAvatars = new Set([myAvatar]);
    const botPool = CARDS.AVATARS.filter((a) => !usedAvatars.has(a.emoji));
    const players = [{ id: myPlayerId, name: myName, avatar: myAvatar, isAI: false }];

    for (let i = 0; i < soloBotCount; i++) {
      const av = botPool[i % botPool.length];
      players.push({
        id: `bot_${i + 1}`,
        name: lang === 'zh' ? av.nameZh : av.nameEn,
        avatar: av.emoji,
        isAI: true,
        aiDifficulty: soloDiff,
      });
    }

    gameState = ENGINE.createGame(players, {
      aiDifficulty: soloDiff,
      heroMode: soloHeroMode,
      mysteryMode: soloMysteryMode,
      expansionMode: soloExpansionMode,
      turnTimerSec: soloTimerSec,
    });
    $('game-room-badge').classList.add('hidden');
    showScreen('game-screen');
    renderGame();
    startCountdownLoop();
    scheduleSoloBot();
  }

  function stopCountdownLoop() {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
  }

  function startCountdownLoop() {
    stopCountdownLoop();
    lastTickSec = -1;
    countdownInterval = setInterval(() => {
      const pill = $('turn-timer-pill');
      if (!gameState || gameState.phase !== 'playing' || !gameState.turnDeadline) {
        if (pill) pill.classList.add('hidden');
        return;
      }
      const remMs = gameState.turnDeadline - Date.now();
      const remSec = Math.max(0, Math.ceil(remMs / 1000));
      pill.classList.remove('hidden');
      pill.textContent = `⏱️ ${remSec}s`;
      pill.classList.toggle('timer-pill--urgent', remSec <= 5);
      if (remSec <= 5 && remSec > 0 && remSec !== lastTickSec) {
        lastTickSec = remSec;
        SOUND.tick();
      }
      if (remMs <= 0 && mode === 'solo') {
        lastTickSec = -1;
        if (ENGINE.forceTimeout(gameState)) {
          closeModal();
          ANIM.floatToast(lang === 'zh' ? '⏱️ 時間到！自動完成操作' : '⏱️ Time up! Auto-completed');
          renderGame();
          scheduleSoloBot();
        }
      }
    }, 250);
  }

  function stopSoloLoop() {
    if (soloBotTimer) {
      clearTimeout(soloBotTimer);
      soloBotTimer = null;
    }
  }

  function scheduleSoloBot() {
    stopSoloLoop();
    if (mode !== 'solo' || !gameState || gameState.phase !== 'playing') return;

    let needsBot = false;
    if (gameState.pending) {
      const targetId =
        gameState.pending.type === 'just_say_no'
          ? gameState.pending.responderId
          : gameState.pending.type === 'pay'
          ? gameState.pending.payerId
          : gameState.pending.playerId;
      const p = ENGINE.getPlayer(gameState, targetId);
      if (p && p.isAI) needsBot = true;
    } else {
      const cur = ENGINE.getCurrentPlayer(gameState);
      if (cur && cur.isAI) needsBot = true;
    }

    if (needsBot) {
      soloBotTimer = setTimeout(() => {
        soloBotTimer = null;
        if (!gameState || gameState.phase !== 'playing') return;
        const acted = ENGINE.stepAI(gameState);
        if (acted) {
          renderGame();
          scheduleSoloBot();
        }
      }, 950);
    }
  }

  // --- Multiplayer WebSocket ---
  function connectWS(roomCode, onOpen) {
    if (ws) {
      ws.close();
      ws = null;
    }
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const qs = roomCode ? `?room=${encodeURIComponent(roomCode)}` : '';
    ws = new WebSocket(`${proto}//${location.host}/ws${qs}`);

    ws.onopen = () => onOpen();
    ws.onerror = () => {
      ANIM.floatToast(lang === 'zh' ? '連線失敗，請確定伺服器已啟動！' : 'Connection failed! Is the server running?');
    };
    ws.onmessage = (e) => {
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      if (msg.type === 'error') {
        ANIM.floatToast(lang === 'zh' ? msg.messageZh : msg.messageEn);
        return;
      }
      if (msg.type === 'room_update') {
        mode = 'multi';
        myPlayerId = msg.yourId;
        currentRoom = msg.room;
        renderLobby();
        showScreen('lobby-screen');
        return;
      }
      if (msg.type === 'game_state') {
        mode = 'multi';
        myPlayerId = msg.yourId;
        multiHostId = msg.hostId || multiHostId;
        roomLeaderboard = msg.leaderboard || [];
        gameState = msg.state;
        $('game-room-badge').textContent = `🔑 ${msg.roomCode}`;
        $('game-room-badge').classList.remove('hidden');
        showScreen('game-screen');
        startCountdownLoop();
        renderGame();
        return;
      }
      if (msg.type === 'emoji') {
        SOUND.emoji();
        ANIM.floatEmoji(msg.emoji, msg.name, msg.avatar);
      }
    };
  }

  function leaveMultiplayer() {
    SOUND.click();
    if (ws) {
      ws.close();
      ws = null;
    }
    currentRoom = null;
    showScreen('home-screen');
  }

  function renderLobby() {
    if (!currentRoom) return;
    $('lobby-room-code').textContent = currentRoom.code;
    const isHost = currentRoom.hostId === myPlayerId;
    $('lobby-host-controls').classList.toggle('hidden', !isHost);
    $('lobby-guest-wait').classList.toggle('hidden', isHost);

    // Sync room settings pills
    const s = currentRoom.settings || { heroMode: true, mysteryMode: true, expansionMode: true, turnTimerSec: 30 };
    const mh = $('toggle-multi-hero');
    const mm = $('toggle-multi-mystery');
    const me = $('toggle-multi-expansion');
    const mt = $('toggle-multi-timer');
    mh.classList.toggle('active', s.heroMode);
    mh.textContent = lang === 'zh' ? `🦄 角色技能: ${s.heroMode ? '開' : '關'}` : `🦄 Hero: ${s.heroMode ? 'ON' : 'OFF'}`;
    mm.classList.toggle('active', s.mysteryMode);
    mm.textContent = lang === 'zh' ? `🎡 幸運轉盤: ${s.mysteryMode ? '開' : '關'}` : `🎡 Wheel: ${s.mysteryMode ? 'ON' : 'OFF'}`;
    me.classList.toggle('active', s.expansionMode !== false);
    me.textContent = lang === 'zh' ? `📦 擴充包: ${s.expansionMode !== false ? '開' : '關'}` : `📦 Expansion: ${s.expansionMode !== false ? 'ON' : 'OFF'}`;
    mt.classList.toggle('active', s.turnTimerSec > 0);
    mt.textContent =
      s.turnTimerSec === 0
        ? lang === 'zh' ? '⏱️ 限時: 關' : '⏱️ Timer: OFF'
        : lang === 'zh' ? `⏱️ 限時: ${s.turnTimerSec}秒` : `⏱️ Timer: ${s.turnTimerSec}s`;
    [mh, mm, me, mt].forEach((b) => (b.disabled = !isHost));

    const container = $('lobby-players');
    container.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const p = currentRoom.players[i];
      const div = document.createElement('div');
      if (p) {
        div.className = 'lobby-seat';
        const badge = p.id === currentRoom.hostId ? '👑 房主' : p.isAI ? '🤖 AI' : '🎮 玩家';
        div.innerHTML = `
          <div style="font-size:2.4rem;">${p.avatar}</div>
          <div style="font-weight:900;">${p.name}</div>
          <div class="stat-pill">${badge}</div>
          ${isHost && p.isAI ? `<button class="btn btn-sm" data-rm="${p.id}">❌ 移除</button>` : ''}
        `;
        const rmBtn = div.querySelector('[data-rm]');
        if (rmBtn) {
          rmBtn.addEventListener('click', () => {
            ws.send(JSON.stringify({ type: 'remove_bot', botId: p.id }));
          });
        }
      } else {
        div.className = 'lobby-seat lobby-seat--empty';
        div.innerHTML = `<div style="font-size:1.8rem;">🪑</div><div>${lang === 'zh' ? '等待加入...' : 'Open Seat'}</div>`;
      }
      container.appendChild(div);
    }
  }

  // --- Unified Action Dispatcher ---
  function dispatchAction(action, payload = {}) {
    if (mode === 'multi') {
      if (ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'action', action, ...payload }));
      }
      return;
    }
    // Solo local execution
    let res = { ok: false };
    if (action === 'play_card') {
      res = ENGINE.playCard(gameState, myPlayerId, payload.cardUid, payload.opts || {});
    } else if (action === 'flip_wildcard') {
      res = ENGINE.flipWildcard(gameState, myPlayerId, payload.cardUid, payload.color);
    } else if (action === 'respond_just_say_no') {
      res = ENGINE.respondJustSayNo(gameState, myPlayerId, payload.useCard);
    } else if (action === 'submit_payment') {
      res = ENGINE.submitPayment(gameState, myPlayerId, payload.selectedUids);
    } else if (action === 'end_turn') {
      res = ENGINE.endTurn(gameState, myPlayerId);
    } else if (action === 'submit_discard') {
      res = ENGINE.submitDiscard(gameState, myPlayerId, payload.cardUids);
    }

    if (!res.ok && res.error) {
      ANIM.floatToast(res.error);
    } else {
      renderGame();
      scheduleSoloBot();
    }
  }

  function sendEmojiReaction(emoji) {
    if (mode === 'multi' && ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ type: 'emoji', emoji }));
    } else {
      SOUND.emoji();
      ANIM.floatEmoji(emoji, myName, myAvatar);
    }
  }

  // --- Event SFX & Animations ---
  function handleStateEvent(evt) {
    if (!evt || evt.seq <= lastHandledEventSeq) return;
    lastHandledEventSeq = evt.seq;

    if (evt.type === 'mystery_wheel') {
      SOUND.wheelSpin();
      ANIM.confetti(55);
      if (evt.mysteryEvent) {
        const name = lang === 'zh' ? evt.mysteryEvent.nameZh : evt.mysteryEvent.nameEn;
        const desc = lang === 'zh' ? evt.mysteryEvent.descZh : evt.mysteryEvent.descEn;
        SOUND.speak(`${lang === 'zh' ? '幸運大轉盤！' : 'Mystery Wheel!'} ${name}`, lang);
        openModal(`
          <div style="text-align:center;">
            <div class="wheel-spin-icon">🎡</div>
            <h2 class="modal-title">${evt.mysteryEvent.emoji} ${name}</h2>
            <p class="modal-desc" style="font-size:1.05rem;">${desc}</p>
            <div class="modal-actions" style="justify-content:center;">
              <button class="btn btn-green" id="wheel-ok">🎉 ${lang === 'zh' ? '太正啦！繼續！' : 'Awesome!'}</button>
            </div>
          </div>
        `);
        $('wheel-ok').onclick = closeModal;
      }
      return;
    }

    if (evt.type === 'bank' || evt.type === 'payment_done') SOUND.coin();
    else if (evt.type === 'play_property' || evt.type === 'flip_wildcard') SOUND.property();
    else if (evt.type === 'set_complete') {
      SOUND.setComplete();
      ANIM.confetti(65);
    } else if (evt.type === 'just_say_no_used') {
      SOUND.justSayNo();
      ANIM.shakeTable();
    } else if (evt.type === 'deal_breaker' || evt.type === 'deal_breaker_hit') {
      SOUND.dealBreaker();
      ANIM.shakeTable();
    } else if (evt.type === 'victory') {
      SOUND.victory();
      ANIM.confetti(160);
      setTimeout(() => ANIM.confetti(120), 650);
      SOUND.speak(lang === 'zh' ? evt.logZh : evt.logEn, lang);
    } else if (evt.type === 'turn_start' || evt.type === 'pass_go') {
      SOUND.draw();
    } else {
      SOUND.action();
    }

    const bannerText = lang === 'zh' ? evt.bannerZh : evt.bannerEn;
    if (bannerText) {
      const theme =
        evt.type.includes('deal_breaker')
          ? 'purple'
          : evt.type.includes('just_say_no')
          ? 'red'
          : evt.type === 'set_complete'
          ? 'green'
          : 'yellow';
      ANIM.showBanner(bannerText, evt.emoji || '✨', theme);
      SOUND.speak(bannerText, lang);
    }
  }

  // --- Render Game Board ---
  function renderGame() {
    if (!gameState) return;
    handleStateEvent(gameState.lastEvent);

    const me = gameState.players.find((p) => p.id === myPlayerId);
    const opponents = gameState.players.filter((p) => p.id !== myPlayerId);
    const activePlayer = gameState.players[gameState.turnIndex];
    const isMyTurn = activePlayer && activePlayer.id === myPlayerId && gameState.phase === 'playing' && !gameState.pending;

    // 1. Opponents
    const oppRow = $('opponents-row');
    oppRow.innerHTML = '';
    for (const opp of opponents) {
      const isActive = activePlayer && activePlayer.id === opp.id;
      const setsCount = ENGINE.getCompleteSets(opp).length;
      const bankTotal = ENGINE.getBankTotal(opp);
      const handCnt = typeof opp.handCount === 'number' ? opp.handCount : opp.hand.length;

      const board = document.createElement('div');
      board.className = `player-board ${isActive ? 'player-board--active' : ''}`;
      const heroInfo = CARDS.AVATARS.find((a) => a.emoji === opp.avatar);
      const heroBadge =
        gameState.options && gameState.options.heroMode && heroInfo
          ? `<span class="hero-tag" title="${lang === 'zh' ? heroInfo.powerZh : heroInfo.powerEn}">🦄 ${lang === 'zh' ? heroInfo.powerZh : heroInfo.powerEn}</span>`
          : '';
      board.innerHTML = `
        <div class="player-header">
          <div class="player-ident">
            <span class="avatar-badge">${opp.avatar}</span>
            <span>${opp.name} ${isActive ? '⭐' : ''}</span>
            ${heroBadge}
          </div>
          <div class="stats-badges">
            <span class="stat-pill stat-pill--sets">🏆 ${setsCount}/3</span>
            <span class="stat-pill stat-pill--bank">🏦 $${bankTotal}M</span>
            <span class="stat-pill stat-pill--cards">🃏 ${handCnt}</span>
          </div>
        </div>
        <div class="props-strip"></div>
      `;
      renderPropertyStacks(board.querySelector('.props-strip'), opp, false);
      oppRow.appendChild(board);
    }

    // 2. Deck & Discard
    const drawCnt = typeof gameState.drawPileCount === 'number' ? gameState.drawPileCount : gameState.drawPile.length;
    $('deck-count').textContent = drawCnt;
    const topDiscard = gameState.discardTop !== undefined
      ? gameState.discardTop
      : gameState.discardPile.length
      ? gameState.discardPile[gameState.discardPile.length - 1]
      : null;
    $('discard-pile').innerHTML = topDiscard
      ? `<div style="font-size:1.8rem;">${topDiscard.emoji}</div><div>${lang === 'zh' ? topDiscard.nameZh : topDiscard.nameEn}</div>`
      : `<div style="font-size:1.5rem;">🗑️</div><div>${lang === 'zh' ? '棄牌堆' : 'Discard'}</div>`;

    // Active Round Event Pill
    const evPill = $('round-event-pill');
    if (gameState.activeRoundEvent === 'half_rent') {
      evPill.classList.remove('hidden');
      evPill.textContent = lang === 'zh' ? '🎈 今輪租金半價！' : '🎈 Half-Price Rent!';
    } else if (gameState.activeRoundEvent === 'turbo_4') {
      evPill.classList.remove('hidden');
      evPill.textContent = lang === 'zh' ? '⚡ 加速回合 (4步)!' : '⚡ Turbo 4 Moves!';
    } else {
      evPill.classList.add('hidden');
    }

    // 3. Turn Info
    const maxP = gameState.maxPlays || 3;
    if (gameState.phase === 'gameover') {
      const winner = gameState.players.find((p) => p.id === gameState.winnerId);
      $('turn-who').textContent = `🏆 ${winner ? winner.avatar + ' ' + winner.name : ''} ${lang === 'zh' ? '大獲全勝！' : 'WINS!'}`;
      $('moves-stars').innerHTML = '';
      $('btn-end-turn').disabled = true;
    } else {
      $('turn-who').textContent =
        activePlayer.id === myPlayerId
          ? `✨ ${t('yourTurn')} (${activePlayer.avatar} ${activePlayer.name})`
          : `${activePlayer.avatar} ${activePlayer.name} ${t('waitingTurn')}`;
      const starsHtml = Array.from({ length: maxP }, (_, i) => i)
        .map((i) => `<span class="star-dot ${i >= gameState.playsLeft ? 'used' : ''}">⚡</span>`)
        .join('');
      $('moves-stars').innerHTML = `<span>${t('movesLeft')}:</span> ${starsHtml} <span>(${gameState.playsLeft}/${maxP})</span>`;
      $('btn-end-turn').disabled = !isMyTurn;
    }

    // 4. Logs
    const logBox = $('log-box');
    logBox.innerHTML = gameState.logs
      .slice(0, 12)
      .map((l) => `<div class="log-item">${lang === 'zh' ? l.zh : l.en}</div>`)
      .join('');

    // 5. My Board
    if (me) {
      $('my-board').classList.toggle('player-board--active', isMyTurn);
      $('my-avatar').textContent = me.avatar;
      const myHero = CARDS.AVATARS.find((a) => a.emoji === me.avatar);
      $('my-name').innerHTML =
        gameState.options && gameState.options.heroMode && myHero
          ? `${me.name} <span class="hero-tag">🦄 ${lang === 'zh' ? myHero.powerZh : myHero.powerEn}</span>`
          : me.name;
      const mySets = ENGINE.getCompleteSets(me).length;
      const myBank = ENGINE.getBankTotal(me);
      $('my-stats').innerHTML = `
        <span class="stat-pill stat-pill--sets">🏆 ${t('sets')}: ${mySets}/3</span>
        <span class="stat-pill stat-pill--bank">🏦 ${t('bank')}: $${myBank}M</span>
        <span class="stat-pill stat-pill--cards">🃏 ${t('cards')}: ${me.hand.length}</span>
      `;
      renderPropertyStacks($('my-props'), me, isMyTurn);

      // Bank chips
      const bankEl = $('my-bank-chips');
      bankEl.innerHTML = me.bank.length
        ? `<span style="font-size:0.76rem;font-weight:800;">🏦 ${t('bank')}:</span> ` +
          me.bank.map((c) => `<span class="bank-chip">${c.emoji} $${c.value}M</span>`).join('')
        : '';

      // My Hand
      const handEl = $('my-hand');
      handEl.innerHTML = '';
      for (const card of me.hand) {
        const cardEl = buildCardElement(card, isMyTurn && gameState.playsLeft > 0);
        if (isMyTurn && gameState.playsLeft > 0) {
          cardEl.addEventListener('click', () => {
            SOUND.click();
            openCardPlayModal(card, me);
          });
        } else {
          cardEl.addEventListener('click', () => {
            SOUND.click();
            ANIM.floatToast(lang === 'zh' ? card.descZh : card.descEn);
          });
        }
        handEl.appendChild(cardEl);
      }
    }

    // 6. Pending Prompts or Victory Modal
    if (gameState.phase === 'gameover') {
      showVictoryModal();
    } else if (gameState.pending) {
      checkAndShowPendingModal();
    }
  }

  function renderPropertyStacks(container, player, canFlipWild) {
    container.innerHTML = '';
    const colors = Object.keys(player.properties || {});
    if (colors.length === 0) {
      container.innerHTML = `<div class="empty-hint">${t('noProps')}</div>`;
      return;
    }
    for (const color of colors) {
      const bucket = player.properties[color];
      const info = CARDS.COLOR_SETS[color];
      if (!bucket || !info || bucket.cards.length === 0) continue;
      const complete = ENGINE.isSetComplete(player, color);
      const rent = ENGINE.calculateRent(player, color);

      const stack = document.createElement('div');
      stack.className = `prop-stack ${complete ? 'prop-stack--complete' : ''}`;
      stack.innerHTML = `
        <div class="prop-stack__hdr" style="background:${info.hex}">
          <span>${info.emoji} ${lang === 'zh' ? info.nameZh : info.nameEn}</span>
          <span>${complete ? '⭐FULL' : `${bucket.cards.length}/${info.needed}`}</span>
        </div>
        <div class="prop-stack__body"></div>
        <div class="prop-stack__rent">
          💰 $${rent}M ${bucket.house ? '🏠' : ''}${bucket.hotel ? '🏨' : ''}
        </div>
      `;
      const body = stack.querySelector('.prop-stack__body');
      for (const c of bucket.cards) {
        const item = document.createElement('div');
        item.className = `prop-mini ${c.type === 'wildcard' ? 'prop-mini--wild' : ''}`;
        item.innerHTML = `<span>${c.emoji} ${lang === 'zh' ? c.nameZh : c.nameEn}</span><span>$${c.value}M</span>`;
        if (canFlipWild && c.type === 'wildcard') {
          item.title = lang === 'zh' ? '撳一下免費轉顏色！' : 'Tap to flip color (Free!)';
          item.addEventListener('click', () => {
            SOUND.click();
            openFlipWildcardModal(c, color);
          });
        }
        body.appendChild(item);
      }
      container.appendChild(stack);
    }
  }

  function buildCardElement(card, playable) {
    const el = document.createElement('div');
    el.className = `md-card ${playable ? '' : 'md-card--disabled'}`;

    let headerBg = '#4cc9f0';
    let bodyBg = '#ffffff';
    let badgeText = '';

    if (card.type === 'money') {
      headerBg = card.accent || '#06d6a0';
      bodyBg = card.bg || '#fff8dc';
      badgeText = lang === 'zh' ? '現金' : 'CASH';
    } else if (card.type === 'property') {
      const info = CARDS.COLOR_SETS[card.color];
      headerBg = info.hex;
      bodyBg = info.light;
      badgeText = `${info.needed}${lang === 'zh' ? '張成套' : ' to set'}`;
    } else if (card.type === 'wildcard') {
      headerBg = card.isRainbow
        ? 'linear-gradient(90deg, #ff5d8f, #ffd166, #06d6a0, #4cc9f0, #9b5de5)'
        : `linear-gradient(90deg, ${CARDS.COLOR_SETS[card.colors[0]].hex} 50%, ${CARDS.COLOR_SETS[card.colors[1]].hex} 50%)`;
      bodyBg = '#fffdf5';
      badgeText = lang === 'zh' ? '萬能地' : 'WILD';
    } else if (card.type === 'rent') {
      headerBg = card.isWildRent
        ? 'linear-gradient(90deg, #8338ec, #ff006e, #fb5607)'
        : `linear-gradient(90deg, ${CARDS.COLOR_SETS[card.colors[0]].hex} 50%, ${CARDS.COLOR_SETS[card.colors[1]].hex} 50%)`;
      bodyBg = card.bg || '#fff9db';
      badgeText = lang === 'zh' ? '收租' : 'RENT';
    } else {
      headerBg = card.accent || '#9b5de5';
      bodyBg = card.bg || '#f3e8ff';
      badgeText = lang === 'zh' ? '行動' : 'ACTION';
    }

    el.innerHTML = `
      <div class="md-card__top" style="background:${headerBg}">
        <span>${badgeText}</span>
        <span class="md-card__val">$${card.value}M</span>
      </div>
      <div class="md-card__art" style="background:${bodyBg}">
        <div class="md-card__emoji">${card.emoji}</div>
        <div class="md-card__name">${lang === 'zh' ? card.nameZh : card.nameEn}</div>
        <div class="md-card__sub">${lang === 'zh' ? card.nameEn : card.nameZh}</div>
      </div>
      <div class="md-card__foot">${card.type === 'property' ? '💰 ' + CARDS.COLOR_SETS[card.color].rent.map((r) => '$' + r).join('/') : (lang === 'zh' ? card.descZh : card.descEn).slice(0, 22)}</div>
    `;
    return el;
  }

  // --- Card Play Modal ---
  function openCardPlayModal(card, me) {
    const opponents = gameState.players.filter((p) => p.id !== me.id);
    const title = `${card.emoji} ${lang === 'zh' ? card.nameZh : card.nameEn}`;
    const desc = lang === 'zh' ? card.descZh : card.descEn;

    // 1. Money card -> direct Bank
    if (card.type === 'money') {
      openModal(`
        <h3 class="modal-title">${title}</h3>
        <p class="modal-desc">${desc}</p>
        <div class="modal-actions">
          <button class="btn" id="m-cancel">${t('cancel')}</button>
          <button class="btn btn-green" id="m-bank">🏦 ${lang === 'zh' ? `存入銀行 (+$${card.value}M)` : `Bank (+$${card.value}M)`}</button>
        </div>
      `);
      $('m-cancel').onclick = closeModal;
      $('m-bank').onclick = () => {
        closeModal();
        dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'bank' } });
      };
      return;
    }

    // 2. Single-color Property
    if (card.type === 'property') {
      const info = CARDS.COLOR_SETS[card.color];
      openModal(`
        <h3 class="modal-title">${title}</h3>
        <p class="modal-desc">${desc}</p>
        <div class="modal-actions">
          <button class="btn" id="m-cancel">${t('cancel')}</button>
          <button class="btn btn-green" id="m-play">🏡 ${lang === 'zh' ? `擺落${info.nameZh}區` : `Place in ${info.nameEn}`}</button>
        </div>
      `);
      $('m-cancel').onclick = closeModal;
      $('m-play').onclick = () => {
        closeModal();
        dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'property', color: card.color } });
      };
      return;
    }

    // 3. Wildcard Property -> choose color
    if (card.type === 'wildcard') {
      const colorBtns = card.colors
        .map((c) => {
          const info = CARDS.COLOR_SETS[c];
          return `<button class="choice-item" data-color="${c}" style="border-top: 8px solid ${info.hex}">${info.emoji} ${lang === 'zh' ? info.nameZh : info.nameEn}</button>`;
        })
        .join('');
      openModal(`
        <h3 class="modal-title">${title}</h3>
        <p class="modal-desc">${lang === 'zh' ? '請揀你想將呢張萬能地擺喺邊隻顏色：' : 'Pick a color for this wildcard:'}</p>
        <div class="choice-grid">${colorBtns}</div>
        <div class="modal-actions"><button class="btn" id="m-cancel">${t('cancel')}</button></div>
      `);
      $('m-cancel').onclick = closeModal;
      $('modal-card').querySelectorAll('[data-color]').forEach((btn) => {
        btn.onclick = () => {
          closeModal();
          dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'property', color: btn.dataset.color } });
        };
      });
      return;
    }

    // 4. Rent Card
    if (card.type === 'rent') {
      const validColors = card.colors.filter((c) => ENGINE.calculateRent(me, c) > 0);
      const doubleCard = gameState.playsLeft >= 2 ? me.hand.find((c) => c.action === 'double_rent') : null;
      let selColor = validColors[0] || null;
      let selTarget = opponents[0] ? opponents[0].id : null;
      let useDouble = false;

      const renderRentModal = () => {
        const colorHtml = validColors.length
          ? validColors
              .map((c) => {
                const info = CARDS.COLOR_SETS[c];
                const r = ENGINE.calculateRent(me, c) * (useDouble ? 2 : 1);
                return `<button class="choice-item ${selColor === c ? 'selected' : ''}" data-c="${c}" style="border-top:8px solid ${info.hex}">
                  ${info.emoji} ${lang === 'zh' ? info.nameZh : info.nameEn}<br/><strong>$${r}M</strong>
                </button>`;
              })
              .join('')
          : `<p style="color:#e63946;font-weight:800;">${lang === 'zh' ? '你仲未有呢啲顏色嘅物業，可以先存入銀行！' : 'You have no matching properties yet — you can Bank it!'}</p>`;

        const targetHtml =
          card.isWildRent && validColors.length
            ? `<p style="font-weight:800;margin:10px 0 4px;">${lang === 'zh' ? '揀 1 位收租對象：' : 'Pick 1 opponent to charge:'}</p>
               <div class="choice-grid">
                 ${opponents
                   .map(
                     (o) => `<button class="choice-item ${selTarget === o.id ? 'selected' : ''}" data-t="${o.id}">${o.avatar} ${o.name}<br/>🏦 $${ENGINE.getBankTotal(o)}M</button>`
                   )
                   .join('')}
               </div>`
            : '';

        const doubleHtml =
          doubleCard && validColors.length
            ? `<label style="display:flex;align-items:center;gap:8px;font-weight:900;background:#fff3bf;padding:10px;border:3px solid #24263b;border-radius:14px;margin-top:10px;cursor:pointer;">
                 <input type="checkbox" id="chk-double" ${useDouble ? 'checked' : ''} />
                 ⚡ ${lang === 'zh' ? '同時使用「租金雙倍 x2」！（多用 1 步）' : 'Combo with Double The Rent x2! (Uses 1 extra move)'}
               </label>`
            : '';

        openModal(`
          <h3 class="modal-title">${title}</h3>
          <p class="modal-desc">${desc}</p>
          <div class="choice-grid">${colorHtml}</div>
          ${targetHtml}
          ${doubleHtml}
          <div class="modal-actions">
            <button class="btn" id="m-cancel">${t('cancel')}</button>
            <button class="btn btn-yellow" id="m-bank">🏦 ${lang === 'zh' ? `存銀行 ($${card.value}M)` : `Bank ($${card.value}M)`}</button>
            ${validColors.length ? `<button class="btn btn-green" id="m-go">📣 ${lang === 'zh' ? '即刻收租！' : 'Charge Rent!'}</button>` : ''}
          </div>
        `);
        $('m-cancel').onclick = closeModal;
        $('m-bank').onclick = () => {
          closeModal();
          dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'bank' } });
        };
        $('modal-card').querySelectorAll('[data-c]').forEach((b) => {
          b.onclick = () => {
            selColor = b.dataset.c;
            renderRentModal();
          };
        });
        $('modal-card').querySelectorAll('[data-t]').forEach((b) => {
          b.onclick = () => {
            selTarget = b.dataset.t;
            renderRentModal();
          };
        });
        const chk = $('chk-double');
        if (chk) {
          chk.onchange = () => {
            useDouble = chk.checked;
            renderRentModal();
          };
        }
        const go = $('m-go');
        if (go) {
          go.onclick = () => {
            closeModal();
            dispatchAction('play_card', {
              cardUid: card.uid,
              opts: {
                mode: 'action',
                color: selColor,
                targetId: selTarget,
                doubleRentUid: useDouble && doubleCard ? doubleCard.uid : null,
              },
            });
          };
        }
      };
      renderRentModal();
      return;
    }

    // 5. Action Cards
    if (card.type === 'action') {
      // Simple direct actions: pass_go, birthday, free_parking, chance
      if (card.action === 'pass_go' || card.action === 'birthday' || card.action === 'free_parking' || card.action === 'chance') {
        openModal(`
          <h3 class="modal-title">${title}</h3>
          <p class="modal-desc">${desc}</p>
          <div class="modal-actions">
            <button class="btn" id="m-cancel">${t('cancel')}</button>
            <button class="btn btn-yellow" id="m-bank">🏦 ${lang === 'zh' ? `存銀行 ($${card.value}M)` : `Bank ($${card.value}M)`}</button>
            <button class="btn btn-green" id="m-act">${card.emoji} ${lang === 'zh' ? '發動技能！' : 'Play Action!'}</button>
          </div>
        `);
        $('m-cancel').onclick = closeModal;
        $('m-bank').onclick = () => {
          closeModal();
          dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'bank' } });
        };
        $('m-act').onclick = () => {
          closeModal();
          dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'action' } });
        };
        return;
      }

      // Just Say No / Reflect / Double Rent (bankable only on your own turn directly)
      if (card.action === 'just_say_no' || card.action === 'reflect' || card.action === 'double_rent') {
        const tip =
          card.action === 'just_say_no'
            ? lang === 'zh'
              ? '提示：留喺手度可以隨時用「守住」擋對手攻擊！或者存入銀行當 $4M 用。'
              : 'Tip: Keep in hand to Protect against opponent attacks! Or Bank it for $4M.'
            : card.action === 'reflect'
            ? lang === 'zh'
              ? '提示：留喺手度，對手攻擊你嗰陣可以將招式直接反彈返俾佢！或者存入銀行當 $4M 用。'
              : 'Tip: Keep in hand to bounce opponent attacks RIGHT BACK! Or Bank it for $4M.'
            : lang === 'zh'
            ? '提示：撳「收租牌」嗰陣可以一齊勾選使用！或者存入銀行當 $1M 用。'
            : 'Tip: Combine with a Rent card when playing Rent! Or Bank it for $1M.';
        openModal(`
          <h3 class="modal-title">${title}</h3>
          <p class="modal-desc">${tip}</p>
          <div class="modal-actions">
            <button class="btn" id="m-cancel">${t('cancel')}</button>
            <button class="btn btn-yellow" id="m-bank">🏦 ${lang === 'zh' ? `存入銀行 ($${card.value}M)` : `Bank ($${card.value}M)`}</button>
          </div>
        `);
        $('m-cancel').onclick = closeModal;
        $('m-bank').onclick = () => {
          closeModal();
          dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'bank' } });
        };
        return;
      }

      // House / Hotel
      if (card.action === 'house' || card.action === 'hotel') {
        const validSets = ENGINE.getCompleteSets(me).filter((c) => {
          const info = CARDS.COLOR_SETS[c];
          const b = me.properties[c];
          if (!info.canBuild) return false;
          return card.action === 'house' ? !b.house : b.house && !b.hotel;
        });
        openModal(`
          <h3 class="modal-title">${title}</h3>
          <p class="modal-desc">${desc}</p>
          <div class="choice-grid">
            ${
              validSets.length
                ? validSets
                    .map((c) => {
                      const info = CARDS.COLOR_SETS[c];
                      return `<button class="choice-item" data-c="${c}" style="border-top:8px solid ${info.hex}">${info.emoji} ${lang === 'zh' ? info.nameZh : info.nameEn}</button>`;
                    })
                    .join('')
                : `<p style="color:#e63946;font-weight:800;">${lang === 'zh' ? '暫時冇合適嘅完整物業可以起！' : 'No eligible complete set yet!'}</p>`
            }
          </div>
          <div class="modal-actions">
            <button class="btn" id="m-cancel">${t('cancel')}</button>
            <button class="btn btn-yellow" id="m-bank">🏦 ${lang === 'zh' ? `存銀行 ($${card.value}M)` : `Bank ($${card.value}M)`}</button>
          </div>
        `);
        $('m-cancel').onclick = closeModal;
        $('m-bank').onclick = () => {
          closeModal();
          dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'bank' } });
        };
        $('modal-card').querySelectorAll('[data-c]').forEach((b) => {
          b.onclick = () => {
            closeModal();
            dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'action', color: b.dataset.c } });
          };
        });
        return;
      }

      // Jail (Jigglypuff Sing - Skip Turn)
      if (card.action === 'jail') {
        openModal(`
          <h3 class="modal-title">${title}</h3>
          <p class="modal-desc">${lang === 'zh' ? '揀 1 位對手催眠，令佢下個回合跳過：' : 'Pick 1 opponent to skip their next turn:'}</p>
          <div class="choice-grid">
            ${opponents
              .map(
                (o) => `<button class="choice-item" data-t="${o.id}">${o.avatar} ${o.name}<br/>🏆 ${ENGINE.getCompleteSets(o).length}/3</button>`
              )
              .join('')}
          </div>
          <div class="modal-actions">
            <button class="btn" id="m-cancel">${t('cancel')}</button>
            <button class="btn btn-yellow" id="m-bank">🏦 ${lang === 'zh' ? `存銀行 ($${card.value}M)` : `Bank ($${card.value}M)`}</button>
          </div>
        `);
        $('m-cancel').onclick = closeModal;
        $('m-bank').onclick = () => {
          closeModal();
          dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'bank' } });
        };
        $('modal-card').querySelectorAll('[data-t]').forEach((b) => {
          b.onclick = () => {
            closeModal();
            dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'action', targetId: b.dataset.t } });
          };
        });
        return;
      }

      // Debt Collector
      if (card.action === 'debt_collector') {
        openModal(`
          <h3 class="modal-title">${title}</h3>
          <p class="modal-desc">${lang === 'zh' ? '揀 1 位對手向佢追數 $5M：' : 'Pick 1 opponent to pay you $5M:'}</p>
          <div class="choice-grid">
            ${opponents
              .map(
                (o) => `<button class="choice-item" data-t="${o.id}">${o.avatar} ${o.name}<br/>🏦 $${ENGINE.getBankTotal(o)}M</button>`
              )
              .join('')}
          </div>
          <div class="modal-actions">
            <button class="btn" id="m-cancel">${t('cancel')}</button>
            <button class="btn btn-yellow" id="m-bank">🏦 ${lang === 'zh' ? `存銀行 ($${card.value}M)` : `Bank ($${card.value}M)`}</button>
          </div>
        `);
        $('m-cancel').onclick = closeModal;
        $('m-bank').onclick = () => {
          closeModal();
          dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'bank' } });
        };
        $('modal-card').querySelectorAll('[data-t]').forEach((b) => {
          b.onclick = () => {
            closeModal();
            dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'action', targetId: b.dataset.t } });
          };
        });
        return;
      }

      // Deal Breaker
      if (card.action === 'deal_breaker') {
        const targets = [];
        for (const o of opponents) {
          for (const c of ENGINE.getCompleteSets(o)) {
            targets.push({ opp: o, color: c });
          }
        }
        openModal(`
          <h3 class="modal-title">${title}</h3>
          <p class="modal-desc">${desc}</p>
          <div class="choice-grid">
            ${
              targets.length
                ? targets
                    .map(({ opp, color }) => {
                      const info = CARDS.COLOR_SETS[color];
                      return `<button class="choice-item" data-t="${opp.id}" data-c="${color}" style="border-top:8px solid ${info.hex}">
                        ${opp.avatar} ${opp.name}<br/>${info.emoji} ${lang === 'zh' ? info.nameZh : info.nameEn} ⭐
                      </button>`;
                    })
                    .join('')
                : `<p style="color:#e63946;font-weight:800;">${lang === 'zh' ? '對手仲未有完整物業可以搶！' : 'No opponent has a complete set yet!'}</p>`
            }
          </div>
          <div class="modal-actions">
            <button class="btn" id="m-cancel">${t('cancel')}</button>
            <button class="btn btn-yellow" id="m-bank">🏦 ${lang === 'zh' ? `存銀行 ($${card.value}M)` : `Bank ($${card.value}M)`}</button>
          </div>
        `);
        $('m-cancel').onclick = closeModal;
        $('m-bank').onclick = () => {
          closeModal();
          dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'bank' } });
        };
        $('modal-card').querySelectorAll('[data-t]').forEach((b) => {
          b.onclick = () => {
            closeModal();
            dispatchAction('play_card', {
              cardUid: card.uid,
              opts: { mode: 'action', targetId: b.dataset.t, targetColor: b.dataset.c },
            });
          };
        });
        return;
      }

      // Sly Deal
      if (card.action === 'sly_deal') {
        const stealables = [];
        for (const o of opponents) {
          for (const c of Object.keys(o.properties)) {
            if (ENGINE.isSetComplete(o, c)) continue;
            for (const prop of o.properties[c].cards) {
              stealables.push({ opp: o, color: c, prop });
            }
          }
        }
        openModal(`
          <h3 class="modal-title">${title}</h3>
          <p class="modal-desc">${desc}</p>
          <div class="choice-grid">
            ${
              stealables.length
                ? stealables
                    .map(({ opp, color, prop }) => {
                      const info = CARDS.COLOR_SETS[color];
                      return `<button class="choice-item" data-t="${opp.id}" data-u="${prop.uid}" style="border-top:8px solid ${info.hex}">
                        ${opp.avatar} ${opp.name}<br/>${prop.emoji} ${lang === 'zh' ? prop.nameZh : prop.nameEn}
                      </button>`;
                    })
                    .join('')
                : `<p style="color:#e63946;font-weight:800;">${lang === 'zh' ? '對手冇未成套嘅物業可以偷！' : 'No stealable opponent properties!'}</p>`
            }
          </div>
          <div class="modal-actions">
            <button class="btn" id="m-cancel">${t('cancel')}</button>
            <button class="btn btn-yellow" id="m-bank">🏦 ${lang === 'zh' ? `存銀行 ($${card.value}M)` : `Bank ($${card.value}M)`}</button>
          </div>
        `);
        $('m-cancel').onclick = closeModal;
        $('m-bank').onclick = () => {
          closeModal();
          dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'bank' } });
        };
        $('modal-card').querySelectorAll('[data-u]').forEach((b) => {
          b.onclick = () => {
            closeModal();
            dispatchAction('play_card', {
              cardUid: card.uid,
              opts: { mode: 'action', targetId: b.dataset.t, targetPropUid: b.dataset.u },
            });
          };
        });
        return;
      }

      // Forced Deal
      if (card.action === 'forced_deal') {
        const myProps = [];
        for (const c of Object.keys(me.properties)) {
          for (const prop of me.properties[c].cards) myProps.push({ color: c, prop });
        }
        const theirProps = [];
        for (const o of opponents) {
          for (const c of Object.keys(o.properties)) {
            if (ENGINE.isSetComplete(o, c)) continue;
            for (const prop of o.properties[c].cards) theirProps.push({ opp: o, color: c, prop });
          }
        }
        let selMine = myProps[0] ? myProps[0].prop.uid : null;
        let selTheirs = theirProps[0] ? { t: theirProps[0].opp.id, u: theirProps[0].prop.uid } : null;

        const renderForced = () => {
          const canSwap = myProps.length > 0 && theirProps.length > 0;
          openModal(`
            <h3 class="modal-title">${title}</h3>
            <p class="modal-desc">${desc}</p>
            ${
              canSwap
                ? `<p style="font-weight:800;">1. ${lang === 'zh' ? '揀你交出嘅物業：' : 'Pick your property to give:'}</p>
                   <div class="choice-grid">
                     ${myProps
                       .map(({ color, prop }) => {
                         const info = CARDS.COLOR_SETS[color];
                         return `<button class="choice-item ${selMine === prop.uid ? 'selected' : ''}" data-m="${prop.uid}" style="border-top:8px solid ${info.hex}">${prop.emoji} ${lang === 'zh' ? prop.nameZh : prop.nameEn}</button>`;
                       })
                       .join('')}
                   </div>
                   <p style="font-weight:800;">2. ${lang === 'zh' ? '揀對手嘅物業：' : 'Pick opponent property to take:'}</p>
                   <div class="choice-grid">
                     ${theirProps
                       .map(({ opp, color, prop }) => {
                         const info = CARDS.COLOR_SETS[color];
                         const active = selTheirs && selTheirs.u === prop.uid;
                         return `<button class="choice-item ${active ? 'selected' : ''}" data-t="${opp.id}" data-u="${prop.uid}" style="border-top:8px solid ${info.hex}">${opp.avatar} ${opp.name}<br/>${prop.emoji} ${lang === 'zh' ? prop.nameZh : prop.nameEn}</button>`;
                       })
                       .join('')}
                   </div>`
                : `<p style="color:#e63946;font-weight:800;">${lang === 'zh' ? '你同對手都要有物業先可以強制換地！' : 'Both you and an opponent need a property to swap!'}</p>`
            }
            <div class="modal-actions">
              <button class="btn" id="m-cancel">${t('cancel')}</button>
              <button class="btn btn-yellow" id="m-bank">🏦 ${lang === 'zh' ? `存銀行 ($${card.value}M)` : `Bank ($${card.value}M)`}</button>
              ${canSwap ? `<button class="btn btn-green" id="m-swap">🔄 ${lang === 'zh' ? '交換！' : 'Swap!'}</button>` : ''}
            </div>
          `);
          $('m-cancel').onclick = closeModal;
          $('m-bank').onclick = () => {
            closeModal();
            dispatchAction('play_card', { cardUid: card.uid, opts: { mode: 'bank' } });
          };
          $('modal-card').querySelectorAll('[data-m]').forEach((b) => {
            b.onclick = () => {
              selMine = b.dataset.m;
              renderForced();
            };
          });
          $('modal-card').querySelectorAll('[data-u]').forEach((b) => {
            b.onclick = () => {
              selTheirs = { t: b.dataset.t, u: b.dataset.u };
              renderForced();
            };
          });
          const swapBtn = $('m-swap');
          if (swapBtn) {
            swapBtn.onclick = () => {
              closeModal();
              dispatchAction('play_card', {
                cardUid: card.uid,
                opts: { mode: 'action', targetId: selTheirs.t, myPropUid: selMine, targetPropUid: selTheirs.u },
              });
            };
          }
        };
        renderForced();
      }
    }
  }

  function openFlipWildcardModal(card, currentColor) {
    const others = card.colors.filter((c) => c !== currentColor);
    openModal(`
      <h3 class="modal-title">🃏 ${lang === 'zh' ? '免費轉換萬能地顏色！' : 'Flip Wildcard Color (Free!)'}</h3>
      <p class="modal-desc">${lang === 'zh' ? '唔會扣步數㗎！揀一隻新顏色：' : 'Costs 0 moves! Pick a new color:'}</p>
      <div class="choice-grid">
        ${others
          .map((c) => {
            const info = CARDS.COLOR_SETS[c];
            return `<button class="choice-item" data-c="${c}" style="border-top:8px solid ${info.hex}">${info.emoji} ${lang === 'zh' ? info.nameZh : info.nameEn}</button>`;
          })
          .join('')}
      </div>
      <div class="modal-actions"><button class="btn" id="m-cancel">${t('cancel')}</button></div>
    `);
    $('m-cancel').onclick = closeModal;
    $('modal-card').querySelectorAll('[data-c]').forEach((b) => {
      b.onclick = () => {
        closeModal();
        dispatchAction('flip_wildcard', { cardUid: card.uid, color: b.dataset.c });
      };
    });
  }

  // --- Pending Modals (Just Say No / Pay / Discard) ---
  function checkAndShowPendingModal() {
    const p = gameState.pending;
    if (!p) return;

    // 1. Just Say No / Wobbuffet Reflect
    if (p.type === 'just_say_no' && p.responderId === myPlayerId) {
      const payload = p.actionPayload;
      const reason = lang === 'zh' ? payload.reasonZh : payload.reasonEn;
      const canProtect = p.canProtect !== false;
      const canReflect = !!p.canReflect && p.chainCount === 0;
      openModal(`
        <h3 class="modal-title">🛡️ ${lang === 'zh' ? '要發動防禦／反彈卡嗎？' : 'Use Protect or Reflect?'}</h3>
        <p class="modal-desc">${reason}</p>
        <div class="modal-actions" style="justify-content:center;">
          <button class="btn btn-lg" id="jsn-no">😅 ${lang === 'zh' ? '唔用，接受' : 'Let it happen'}</button>
          ${canProtect ? `<button class="btn btn-lg btn-pink" id="jsn-yes">🛡️ ${lang === 'zh' ? '守住！Protect！' : 'PROTECT!'}</button>` : ''}
          ${canReflect ? `<button class="btn btn-lg btn-purple" id="jsn-reflect">🪞 ${lang === 'zh' ? '果然翁反彈鏡！' : 'REFLECT BACK!'}</button>` : ''}
        </div>
      `);
      $('jsn-no').onclick = () => {
        closeModal();
        dispatchAction('respond_just_say_no', { useCard: false });
      };
      if ($('jsn-yes')) {
        $('jsn-yes').onclick = () => {
          closeModal();
          dispatchAction('respond_just_say_no', { useCard: true });
        };
      }
      if ($('jsn-reflect')) {
        $('jsn-reflect').onclick = () => {
          closeModal();
          dispatchAction('respond_just_say_no', { useCard: 'reflect' });
        };
      }
      return;
    }

    // 2. Payment Modal
    if (p.type === 'pay' && p.payerId === myPlayerId) {
      const me = gameState.players.find((pl) => pl.id === myPlayerId);
      const assets = ENGINE.getTablePayableAssets(me);
      const totalAvail = assets.reduce((s, a) => s + a.value, 0);
      const selected = new Set();

      const renderPay = () => {
        const chosenSum = assets.filter((a) => selected.has(a.uid)).reduce((s, a) => s + a.value, 0);
        const canSubmit = chosenSum >= p.amount || selected.size === assets.length;
        openModal(`
          <h3 class="modal-title">${p.emoji || '💸'} ${lang === 'zh' ? `要俾錢啦！$${p.amount}M` : `Time to Pay $${p.amount}M!`}</h3>
          <p class="modal-desc">${lang === 'zh' ? p.reasonZh : p.reasonEn}<br/>
            <strong>${lang === 'zh' ? '已揀金額' : 'Selected'}: $${chosenSum}M / $${Math.min(p.amount, totalAvail)}M</strong>
            <span style="font-size:0.82rem;"> (${lang === 'zh' ? '唔設找贖呀！' : 'No change given!'})</span>
          </p>
          <div class="choice-grid">
            ${assets
              .map((a) => {
                const isSel = selected.has(a.uid);
                const srcTag = a.source === 'bank' ? '🏦' : '🏡';
                return `<button class="choice-item ${isSel ? 'selected' : ''}" data-u="${a.uid}">
                  ${srcTag} ${a.card.emoji} ${lang === 'zh' ? a.card.nameZh : a.card.nameEn}<br/>
                  <strong>$${a.value}M</strong>
                </button>`;
              })
              .join('')}
          </div>
          <div class="modal-actions">
            <button class="btn btn-yellow" id="pay-auto">${t('autoPick')}</button>
            <button class="btn btn-green" id="pay-ok" ${canSubmit ? '' : 'disabled'}>💸 ${lang === 'zh' ? '確認俾錢' : 'Pay Now'}</button>
          </div>
        `);
        $('modal-card').querySelectorAll('[data-u]').forEach((b) => {
          b.onclick = () => {
            SOUND.click();
            if (selected.has(b.dataset.u)) selected.delete(b.dataset.u);
            else selected.add(b.dataset.u);
            renderPay();
          };
        });
        $('pay-auto').onclick = () => {
          SOUND.click();
          selected.clear();
          ENGINE.autoSelectPayment(me, p.amount).forEach((u) => selected.add(u));
          renderPay();
        };
        $('pay-ok').onclick = () => {
          closeModal();
          dispatchAction('submit_payment', { selectedUids: Array.from(selected) });
        };
      };
      renderPay();
      return;
    }

    // 3. Discard Modal
    if (p.type === 'discard' && p.playerId === myPlayerId) {
      const me = gameState.players.find((pl) => pl.id === myPlayerId);
      const selected = new Set();
      const renderDiscard = () => {
        openModal(`
          <h3 class="modal-title">🗑️ ${lang === 'zh' ? `手牌超過 7 張！請棄掉 ${p.mustDiscardCount} 張` : `Hand > 7! Discard ${p.mustDiscardCount} card(s)`}</h3>
          <p class="modal-desc">${lang === 'zh' ? `已揀 ${selected.size} / ${p.mustDiscardCount} 張` : `Selected ${selected.size} / ${p.mustDiscardCount}`}</p>
          <div class="choice-grid">
            ${me.hand
              .map(
                (c) => `<button class="choice-item ${selected.has(c.uid) ? 'selected' : ''}" data-u="${c.uid}">
                  ${c.emoji} ${lang === 'zh' ? c.nameZh : c.nameEn}<br/>$${c.value}M
                </button>`
              )
              .join('')}
          </div>
          <div class="modal-actions">
            <button class="btn btn-orange" id="disc-ok" ${selected.size === p.mustDiscardCount ? '' : 'disabled'}>🗑️ ${t('confirm')}</button>
          </div>
        `);
        $('modal-card').querySelectorAll('[data-u]').forEach((b) => {
          b.onclick = () => {
            SOUND.click();
            if (selected.has(b.dataset.u)) selected.delete(b.dataset.u);
            else if (selected.size < p.mustDiscardCount) selected.add(b.dataset.u);
            renderDiscard();
          };
        });
        $('disc-ok').onclick = () => {
          closeModal();
          dispatchAction('submit_discard', { cardUids: Array.from(selected) });
        };
      };
      renderDiscard();
    }
  }

  function showVictoryModal() {
    stopCountdownLoop();
    const winner = gameState.players.find((p) => p.id === gameState.winnerId);
    const isMe = winner && winner.id === myPlayerId;
    if (mode === 'solo' && !winRecordedLocal && winner) {
      winRecordedLocal = true;
      recordLocalWin(winner);
    }

    const awards = ENGINE.getMatchAwards(gameState);
    const awardsHtml = awards.length
      ? `<div class="awards-grid">
          ${awards
            .map(
              (a) => `<div class="award-card">
                <div style="font-size:1.5rem;">${a.emoji}</div>
                <div>${lang === 'zh' ? a.titleZh : a.titleEn}</div>
                <div>${a.player.avatar} ${a.player.name} (${a.value})</div>
              </div>`
            )
            .join('')}
        </div>`
      : '';

    const lbData = mode === 'multi' ? roomLeaderboard : getLocalLeaderboard().slice(0, 5);
    const lbHtml = lbData.length
      ? `<div style="margin-top:10px;font-weight:900;">🏆 ${mode === 'multi' ? (lang === 'zh' ? '房間戰績排行榜' : 'Room Leaderboard') : (lang === 'zh' ? '戰績排行榜' : 'Leaderboard')}</div>
         <div class="lb-list">
           ${lbData
             .map(
               (r, i) => `<div class="lb-row">
                 <span>${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`} ${r.avatar} ${r.name}</span>
                 <span>🏆 ${r.wins}</span>
               </div>`
             )
             .join('')}
         </div>`
      : '';

    const canRematch = mode === 'solo' || (mode === 'multi' && multiHostId === myPlayerId);
    openModal(`
      <div style="text-align:center;">
        <div style="font-size:3.8rem;animation:bounceFloat 1.5s infinite;">🏆</div>
        <h2 class="modal-title" style="font-size:1.7rem;">
          ${winner ? `${winner.avatar} ${winner.name}` : ''} ${lang === 'zh' ? '成為超級大富翁！' : 'WINS THE GAME!'}
        </h2>
        <p class="modal-desc">${isMe ? (lang === 'zh' ? '太勁啦！你最快集齊 3 套完整物業！🎉✨' : 'Awesome! You collected 3 full sets first! 🎉✨') : (lang === 'zh' ? '好精彩嘅一局！再挑戰一次啦！💪' : 'What a fun game! Ready for a rematch? 💪')}</p>
        ${awardsHtml}
        ${lbHtml}
        <div class="modal-actions" style="justify-content:center;">
          <button class="btn btn-lg btn-yellow" id="win-home">🏠 ${lang === 'zh' ? '返主頁' : 'Home'}</button>
          ${canRematch ? `<button class="btn btn-lg btn-green" id="win-again">🔄 ${lang === 'zh' ? '再玩一局！' : 'Play Again!'}</button>` : ''}
        </div>
      </div>
    `);
    $('win-home').onclick = () => {
      closeModal();
      $('btn-exit-game').click();
    };
    const again = $('win-again');
    if (again) {
      again.onclick = () => {
        closeModal();
        if (mode === 'solo') {
          startSoloGame();
        } else if (ws && ws.readyState === 1) {
          ws.send(JSON.stringify({ type: 'play_again' }));
        }
      };
    }
  }

  function showRulesModal() {
    SOUND.click();
    openModal(`
      <h3 class="modal-title">📖 ${lang === 'zh' ? '點玩寶可夢紙牌大作戰？(超簡單教學！)' : 'How to Play Poké Deal Kids!'}</h3>
      <div style="line-height:1.65;font-weight:700;font-size:0.93rem;">
        <p>🏆 <strong>${lang === 'zh' ? '勝利目標' : 'Goal'}：</strong>${lang === 'zh' ? '最快喺桌面收服 <strong>3 套唔同屬性嘅完整道館（⭐FULL）</strong> 就成為寶可夢聯盟冠軍！' : 'Be the first Trainer to conquer <strong>3 complete Elemental Gyms (⭐FULL)</strong>!'}</p>
        <p>🃏 <strong>${lang === 'zh' ? '每回合流程' : 'Your Turn'}：</strong>${lang === 'zh' ? '系統會自動抽 2 張牌（如果手牌 0 張會抽 5 張！），每回合最多出 <strong>3 張牌（⚡⚡⚡）</strong>。' : 'Auto-draw 2 cards (or 5 if empty!), then play up to <strong>3 cards (⚡⚡⚡)</strong> per turn.'}</p>
        <p>🏦 <strong>${lang === 'zh' ? '寶可幣與道館收租' : 'Poké Coins & Rent'}：</strong>${lang === 'zh' ? '寶可幣同行動牌都可以存入銀行用來俾道館挑戰費；俾錢唔設找贖，如果桌面乜都冇就免費過關！' : 'Bank Poké Coins or Action cards to pay Gym Rent. No change is given!'}</p>
        <p>💥 <strong>${lang === 'zh' ? '寶可夢必殺行動牌' : 'Pokémon Action Cards'}：</strong>${lang === 'zh' ? '🟣 <strong>大師球</strong>搶走對手整套道館、🚀 <strong>火箭兵團</strong>偷 1 張、🔄 <strong>連線交換</strong>換精靈、🛡️ <strong>守住 Protect</strong> 隨時擋攻擊、⚡ <strong>效果絕佳</strong>租金雙倍！' : '🟣 <strong>Master Ball</strong> steals a full Gym, 🚀 <strong>Team Rocket</strong> steals 1 Pokémon, 🔄 <strong>Link Trade</strong> swaps, 🛡️ <strong>Protect</strong> blocks attacks, ⚡ <strong>Super Effective</strong> doubles rent!'}</p>
        <p>🦄 <strong>${lang === 'zh' ? '拍檔技能 & 🎡 幸運大轉盤' : 'Partner Powers & 🎡 Mystery Wheel'}：</strong>${lang === 'zh' ? '8 位寶可夢拍檔（比卡超、小火龍、車厘龜、伊貝等）各有專屬技能；每隔 2 輪會轉動 🎡 幸運大轉盤觸發全場驚喜（喵喵怪撒金幣、卡比獸租金半價日、電光一閃 4 步回合等）！' : 'All 8 Partner Pokémon have unique Hero Powers, and every 2 rounds the 🎡 Mystery Wheel triggers fun global events!'}</p>
        <p>📦 <strong>${lang === 'zh' ? '狂熱擴充包新牌' : 'Expansion Pack Cards'}：</strong><br/>
          • 💤 <strong>${lang === 'zh' ? '胖丁催眠曲' : 'Jigglypuff Sing'}</strong>：${lang === 'zh' ? '揀 1 位對手催眠，令佢下個回合跳過！' : 'Make 1 opponent skip their next turn!'}<br/>
          • 🅿️ <strong>${lang === 'zh' ? '免費泊車尋寶' : 'Free Parking'}</strong>：${lang === 'zh' ? '直接從棄牌堆執返最頂 2 張牌入手牌！' : 'Grab the top 2 cards from the Discard Pile!'}<br/>
          • ❓ <strong>${lang === 'zh' ? '大木博士神秘機會' : 'Prof. Oak Chance'}</strong>：${lang === 'zh' ? '隨機送 +$4M、抽 3 張、全場收 $2M 或免費百變怪 🌈！' : 'Random bonus: +$4M, Draw 3, Collect $2M, or a free Ditto Wild 🌈!'}<br/>
          • 🪞 <strong>${lang === 'zh' ? '果然翁反彈鏡' : 'Wobbuffet Reflect'}</strong>：${lang === 'zh' ? '將對手向你出嘅收租／追數／催眠直接反彈返俾佢！' : 'Bounce an opponent rent/attack RIGHT BACK at them!'}
        </p>
      </div>
      <div class="modal-actions">
        <button class="btn btn-green" id="rules-ok">👍 ${lang === 'zh' ? '明白！出發對戰！' : 'Got it! Let’s Battle!'}</button>
      </div>
    `);
    $('rules-ok').onclick = closeModal;
  }

  // --- PWA Install & Service Worker ---
  let deferredInstallPrompt = null;

  function initPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const installBtn = $('btn-install');
    if (!installBtn) return;

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

    if (isIOS && !isStandalone) {
      installBtn.classList.remove('hidden');
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (!isStandalone) installBtn.classList.remove('hidden');
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
      ANIM.confetti(80);
      ANIM.floatToast(lang === 'zh' ? '🎉 已經成功安裝做 App 啦！' : '🎉 App installed successfully!');
    });

    installBtn.addEventListener('click', async () => {
      SOUND.click();
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
          installBtn.classList.add('hidden');
        }
        return;
      }
      // iOS / Manual install guide modal
      openModal(`
        <h3 class="modal-title">📲 ${lang === 'zh' ? '安裝去主畫面做 App！' : 'Install as an App!'}</h3>
        <div style="line-height:1.7;font-weight:700;">
          <p><strong>iPhone / iPad (Safari)：</strong></p>
          <p>1️⃣ 撳瀏覽器下方／上方嘅 <strong>「分享」按鈕 ⬆️</strong></p>
          <p>2️⃣ 向下掃揀 <strong>「加入主畫面」➕ (Add to Home Screen)</strong></p>
          <p>3️⃣ 撳右上角 <strong>「新增」</strong>，桌面就會出現卡通 App 圖示啦！🎉</p>
          <hr style="border:none;border-top:2px dashed #ccc;margin:10px 0;"/>
          <p><strong>Android / 電腦 Chrome / Edge：</strong></p>
          <p>${lang === 'zh' ? '撳網址列右邊嘅「安裝 📲」圖示或者瀏覽器選單 →「安裝應用程式」即可！個人模式仲可以離線玩㗎！✈️' : 'Click the Install 📲 icon in the address bar or browser menu → Install App! Solo mode even works offline! ✈️'}</p>
        </div>
        <div class="modal-actions">
          <button class="btn btn-green" id="pwa-ok">👍 ${lang === 'zh' ? '明白！' : 'Got it!'}</button>
        </div>
      `);
      $('pwa-ok').onclick = closeModal;
    });
  }

  // Boot!
  initHome();
  initPWA();
})();
