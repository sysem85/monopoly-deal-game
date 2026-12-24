// Monopoly Deal Kids - Complete Shared Rules Engine + AI (Browser & Node.js)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const cards = require('./cards.js');
    module.exports = factory(cards);
  } else {
    root.MD_ENGINE = factory(root.MD_CARDS);
  }
})(typeof self !== 'undefined' ? self : this, function (CARDS) {
  const { COLOR_SETS, AVATARS, MYSTERY_EVENTS, createDeck, shuffle } = CARDS;

  function findHeroByAvatar(avatarEmoji) {
    return AVATARS.find((a) => a.emoji === avatarEmoji) || AVATARS[0];
  }

  function makeBonusCoin(value, tag) {
    return {
      uid: `bonus_${tag}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'money',
      value,
      nameZh: `$${value}M 獎勵金幣`,
      nameEn: `$${value}M Bonus Coin`,
      descZh: '特別獎勵現金！',
      descEn: 'Special bonus cash!',
      emoji: value >= 3 ? '💸' : value === 2 ? '💵' : '🪙',
      bg: '#FFF8DC',
      accent: '#E9C46A',
    };
  }

  function refreshDeadline(state) {
    if (state.phase === 'playing' && state.options && state.options.turnTimerSec > 0) {
      state.turnDeadline = Date.now() + state.options.turnTimerSec * 1000;
    } else {
      state.turnDeadline = null;
    }
  }

  function createGame(playersInput, options = {}) {
    const heroMode = options.heroMode !== undefined ? !!options.heroMode : true;
    const mysteryMode = options.mysteryMode !== undefined ? !!options.mysteryMode : true;
    const expansionMode = options.expansionMode !== undefined ? !!options.expansionMode : true;
    const turnTimerSec = Number(options.turnTimerSec || 0);
    const deck = shuffle(createDeck({ expansionMode }));

    const players = playersInput.map((p) => {
      const hero = findHeroByAvatar(p.avatar || '⚡');
      return {
        id: p.id,
        name: p.name,
        avatar: p.avatar || '⚡',
        heroId: hero.id,
        isAI: !!p.isAI,
        aiDifficulty: p.aiDifficulty || options.aiDifficulty || 'easy',
        skipTurns: 0,
        hand: [],
        bank: [],
        properties: {},
        stats: {
          rentCollected: 0,
          actionsPlayed: 0,
          steals: 0,
          blocks: 0,
        },
      };
    });

    // Deal 5 cards to each player
    for (let i = 0; i < 5; i++) {
      for (const pl of players) {
        if (deck.length) pl.hand.push(deck.pop());
      }
    }

    // Apply starting Hero Powers
    if (heroMode) {
      for (const pl of players) {
        if (pl.heroId === 'pikachu') {
          pl.bank.push(makeBonusCoin(3, 'pikachu'));
        } else if (pl.heroId === 'eevee') {
          const idx = deck.findIndex((c) => c.type === 'wildcard' && c.isRainbow);
          if (idx !== -1) pl.hand.push(deck.splice(idx, 1)[0]);
        } else if (pl.heroId === 'snorlax') {
          const idx = deck.findIndex((c) => c.type === 'action' && c.action === 'just_say_no');
          if (idx !== -1) pl.hand.push(deck.splice(idx, 1)[0]);
        }
      }
    }

    const state = {
      id: options.gameId || `g_${Date.now()}`,
      options: {
        heroMode,
        mysteryMode,
        expansionMode,
        turnTimerSec,
      },
      phase: 'playing', // 'playing' | 'gameover'
      turnIndex: 0,
      turnNumber: 1,
      playsLeft: 3,
      maxPlays: 3,
      activeRoundEvent: null, // 'half_rent' | 'turbo_4' | null
      lastMysteryEvent: null,
      turnDeadline: null,
      drawPile: deck,
      discardPile: [],
      players,
      pending: null, // current blocking prompt
      pendingQueue: [], // queued prompts
      winnerId: null,
      logs: [],
      lastEvent: null, // for animations & SFX
      eventSeq: 0,
    };

    // Start first player's turn (draw 2)
    startTurn(state, true);
    return state;
  }

  function pushEvent(state, evt) {
    state.eventSeq += 1;
    state.lastEvent = { seq: state.eventSeq, ...evt };
    if (evt.logZh || evt.logEn) {
      state.logs.unshift({
        seq: state.eventSeq,
        emoji: evt.emoji || '🎲',
        zh: evt.logZh || evt.logEn,
        en: evt.logEn || evt.logZh,
      });
      if (state.logs.length > 40) state.logs.pop();
    }
  }

  function getPlayer(state, id) {
    return state.players.find((p) => p.id === id);
  }

  function getCurrentPlayer(state) {
    return state.players[state.turnIndex];
  }

  function ensureColorBucket(player, color) {
    if (!player.properties[color]) {
      player.properties[color] = { cards: [], house: null, hotel: null };
    }
    return player.properties[color];
  }

  function cleanupEmptyBuckets(player) {
    for (const color of Object.keys(player.properties)) {
      const b = player.properties[color];
      if (!b || b.cards.length === 0) {
        // Any orphaned house/hotel goes to bank if somehow detached
        if (b && b.house) player.bank.push(b.house);
        if (b && b.hotel) player.bank.push(b.hotel);
        delete player.properties[color];
      }
    }
  }

  function isSetComplete(player, color) {
    const b = player.properties[color];
    const info = COLOR_SETS[color];
    if (!b || !info) return false;
    // Must have at least 1 non-rainbow property OR standard count (official rule: rainbow wilds can complete a set if at least 1 property or any cards? Kids-friendly: count >= needed)
    return b.cards.length >= info.needed;
  }

  function getCompleteSets(player) {
    return Object.keys(player.properties).filter((c) => isSetComplete(player, c));
  }

  function calculateRent(player, color) {
    const b = player.properties[color];
    const info = COLOR_SETS[color];
    if (!b || !info || b.cards.length === 0) return 0;
    const count = Math.min(b.cards.length, info.rent.length);
    let rent = info.rent[count - 1];
    if (b.house) rent += 3;
    if (b.hotel) rent += 4;
    return rent;
  }

  function getBankTotal(player) {
    return player.bank.reduce((sum, c) => sum + (c.value || 0), 0);
  }

  function getTablePayableAssets(player) {
    const list = [];
    for (const c of player.bank) {
      list.push({ source: 'bank', uid: c.uid, card: c, value: c.value || 0 });
    }
    for (const color of Object.keys(player.properties)) {
      const b = player.properties[color];
      for (const c of b.cards) {
        if ((c.value || 0) > 0) {
          list.push({ source: 'property', color, uid: c.uid, card: c, value: c.value || 0 });
        }
      }
      if (b.house) {
        list.push({ source: 'house', color, uid: b.house.uid, card: b.house, value: b.house.value || 3 });
      }
      if (b.hotel) {
        list.push({ source: 'hotel', color, uid: b.hotel.uid, card: b.hotel, value: b.hotel.value || 4 });
      }
    }
    return list;
  }

  function drawCards(state, player, count) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
      if (state.drawPile.length === 0) {
        if (state.discardPile.length === 0) break;
        state.drawPile = shuffle(state.discardPile);
        state.discardPile = [];
      }
      const card = state.drawPile.pop();
      if (card) {
        player.hand.push(card);
        drawn.push(card);
      }
    }
    return drawn;
  }

  function triggerMysteryWheel(state) {
    const evt = MYSTERY_EVENTS[Math.floor(Math.random() * MYSTERY_EVENTS.length)];
    state.activeRoundEvent = null;
    state.lastMysteryEvent = { ...evt, round: state.turnNumber };

    if (evt.id === 'money_rain') {
      for (const pl of state.players) {
        pl.bank.push(makeBonusCoin(2, 'rain'));
      }
    } else if (evt.id === 'wind_swap') {
      const taken = state.players.map((pl) => {
        if (pl.hand.length === 0) return null;
        const idx = Math.floor(Math.random() * pl.hand.length);
        return pl.hand.splice(idx, 1)[0];
      });
      for (let i = 0; i < state.players.length; i++) {
        const card = taken[i];
        if (card) {
          const nextIdx = (i + 1) % state.players.length;
          state.players[nextIdx].hand.push(card);
        }
      }
    } else if (evt.id === 'half_rent') {
      state.activeRoundEvent = 'half_rent';
    } else if (evt.id === 'lucky_draw') {
      for (const pl of state.players) {
        drawCards(state, pl, 1);
      }
    } else if (evt.id === 'turbo_4') {
      state.activeRoundEvent = 'turbo_4';
    }

    pushEvent(state, {
      type: 'mystery_wheel',
      mysteryEvent: evt,
      emoji: evt.emoji,
      bannerZh: `🎡 幸運轉盤：${evt.nameZh}`,
      bannerEn: `🎡 Mystery Wheel: ${evt.nameEn}`,
      logZh: `🎡 幸運大轉盤觸發「${evt.emoji} ${evt.nameZh}」— ${evt.descZh}`,
      logEn: `🎡 Mystery Wheel: ${evt.emoji} ${evt.nameEn} — ${evt.descEn}`,
    });
  }

  function startTurn(state, isFirst = false) {
    if (state.phase === 'gameover') return;
    let guard = 0;
    while (guard < state.players.length) {
      const cur = getCurrentPlayer(state);
      if (!isFirst && cur.skipTurns > 0) {
        cur.skipTurns -= 1;
        pushEvent(state, {
          type: 'sleep_skip',
          playerId: cur.id,
          emoji: '💤',
          bannerZh: `💤 ${cur.name} 瞓著咗！跳過今個回合！`,
          bannerEn: `💤 ${cur.name} is asleep! Turn skipped!`,
          logZh: `💤 ${cur.avatar} ${cur.name} 俾胖丁催眠咗，今個回合跳過！`,
          logEn: `💤 ${cur.avatar} ${cur.name} fell asleep and skipped their turn!`,
        });
        state.turnIndex = (state.turnIndex + 1) % state.players.length;
        if (state.turnIndex === 0) state.turnNumber += 1;
        guard += 1;
        continue;
      }
      break;
    }
    const p = getCurrentPlayer(state);

    // Clear round event when a non-event round starts, or trigger Mystery Wheel every 2 rounds!
    if (!isFirst && state.turnIndex === 0) {
      state.activeRoundEvent = null;
      if (state.options && state.options.mysteryMode && state.turnNumber % 2 === 0) {
        triggerMysteryWheel(state);
      }
    }

    state.maxPlays = state.activeRoundEvent === 'turbo_4' ? 4 : 3;
    state.playsLeft = state.maxPlays;

    // Squirtle Hero Power: +$1M allowance if Bank < $3M
    let heroNoteZh = '';
    let heroNoteEn = '';
    if (state.options && state.options.heroMode && p.heroId === 'squirtle' && getBankTotal(p) < 3) {
      p.bank.push(makeBonusCoin(1, 'squirtle'));
      heroNoteZh = '（💧 車厘龜技能送 $1M！）';
      heroNoteEn = ' (💧 Squirtle +$1M!)';
    }

    const drawCount = p.hand.length === 0 ? 5 : 2;
    const drawn = drawCards(state, p, drawCount);
    refreshDeadline(state);

    // Do not overwrite mystery_wheel lastEvent on the exact turn it triggered
    if (!state.lastEvent || state.lastEvent.type !== 'mystery_wheel' || isFirst) {
      pushEvent(state, {
        type: 'turn_start',
        playerId: p.id,
        drawCount: drawn.length,
        emoji: p.avatar,
        logZh: `${p.avatar} ${p.name} 嘅回合！抽咗 ${drawn.length} 張牌。${heroNoteZh}`,
        logEn: `${p.avatar} ${p.name}'s turn! Drew ${drawn.length} cards.${heroNoteEn}`,
      });
    } else if (heroNoteZh) {
      state.logs.unshift({
        seq: state.eventSeq,
        emoji: '🐶',
        zh: `${p.avatar} ${p.name} 抽咗 ${drawn.length} 張牌。${heroNoteZh}`,
        en: `${p.avatar} ${p.name} drew ${drawn.length} cards.${heroNoteEn}`,
      });
    }
  }

  function checkWinner(state) {
    for (const p of state.players) {
      const sets = getCompleteSets(p);
      if (sets.length >= 3) {
        state.phase = 'gameover';
        state.winnerId = p.id;
        state.pending = null;
        state.pendingQueue = [];
        pushEvent(state, {
          type: 'victory',
          playerId: p.id,
          sets,
          emoji: '🏆',
          logZh: `🏆 恭喜 ${p.avatar} ${p.name} 收服 3 套完整屬性道館，成為寶可夢聯盟冠軍！`,
          logEn: `🏆 ${p.avatar} ${p.name} conquered 3 Elemental Gyms and is the Pokémon Champion!`,
        });
        return true;
      }
    }
    return false;
  }

  function hasJustSayNo(player) {
    return player.hand.some((c) => c.type === 'action' && c.action === 'just_say_no');
  }

  function hasReflect(player) {
    return player.hand.some((c) => c.type === 'action' && c.action === 'reflect');
  }

  function advancePendingQueue(state) {
    if (checkWinner(state)) return;
    if (state.pending) return;

    while (state.pendingQueue.length > 0) {
      const next = state.pendingQueue.shift();

      if (next.type === 'action_against_target') {
        const target = getPlayer(state, next.targetId);
        // Check if target has Just Say No OR Reflect
        if (target && (hasJustSayNo(target) || hasReflect(target))) {
          state.pending = {
            type: 'just_say_no',
            responderId: next.targetId,
            actorId: next.actorId,
            targetId: next.targetId,
            canProtect: hasJustSayNo(target),
            canReflect: hasReflect(target),
            chainCount: 0, // even = action will succeed if declined; odd = action blocked if declined
            actionPayload: next,
          };
          refreshDeadline(state);
          return;
        } else {
          // Execute directly
          const paused = executeTargetAction(state, next);
          if (paused || state.phase === 'gameover') return;
        }
      } else if (next.type === 'pay') {
        const payer = getPlayer(state, next.payerId);
        const assets = getTablePayableAssets(payer);
        if (assets.length === 0) {
          pushEvent(state, {
            type: 'broke_skip',
            playerId: payer.id,
            emoji: '🥹',
            logZh: `${payer.avatar} ${payer.name} 冇錢又冇物業可以俾，今次免費過關！`,
            logEn: `${payer.avatar} ${payer.name} has nothing on the table to pay!`,
          });
          continue;
        }
        state.pending = next;
        refreshDeadline(state);
        return;
      }
    }
    refreshDeadline(state);
  }

  function executeTargetAction(state, payload) {
    const actor = getPlayer(state, payload.actorId);
    const target = getPlayer(state, payload.targetId);
    if (!actor || !target) return false;

    if (payload.kind === 'pay') {
      const assets = getTablePayableAssets(target);
      if (assets.length === 0) {
        pushEvent(state, {
          type: 'broke_skip',
          playerId: target.id,
          emoji: '🥹',
          logZh: `${target.avatar} ${target.name} 兩袖清風，冇嘢可以俾！`,
          logEn: `${target.avatar} ${target.name} has no assets to pay!`,
        });
        return false;
      }
      state.pending = {
        type: 'pay',
        payerId: target.id,
        payeeId: actor.id,
        amount: payload.amount,
        reasonZh: payload.reasonZh,
        reasonEn: payload.reasonEn,
        emoji: payload.emoji || '💸',
      };
      refreshDeadline(state);
      return true;
    }

    if (payload.kind === 'jail') {
      target.skipTurns = (target.skipTurns || 0) + 1;
      pushEvent(state, {
        type: 'jail_hit',
        actorId: actor.id,
        targetId: target.id,
        emoji: '💤',
        bannerZh: `💤 ${target.name} 俾胖丁催眠咗！下回合跳過！`,
        bannerEn: `💤 ${target.name} fell asleep! Skips next turn!`,
        logZh: `💤 ${actor.avatar} ${actor.name} 用胖丁催眠咗 ${target.avatar} ${target.name}（下回合暫停）！`,
        logEn: `💤 ${actor.avatar} ${actor.name} put ${target.avatar} ${target.name} to sleep (skips next turn)!`,
      });
      return false;
    }

    if (payload.kind === 'deal_breaker') {
      const color = payload.targetColor;
      const bucket = target.properties[color];
      if (bucket && isSetComplete(target, color)) {
        if (actor.stats) actor.stats.steals += 2;
        const dest = ensureColorBucket(actor, color);
        dest.cards.push(...bucket.cards);
        if (bucket.house) {
          if (!dest.house) dest.house = bucket.house;
          else actor.bank.push(bucket.house);
        }
        if (bucket.hotel) {
          if (!dest.hotel) dest.hotel = bucket.hotel;
          else actor.bank.push(bucket.hotel);
        }
        delete target.properties[color];
        const info = COLOR_SETS[color];
        pushEvent(state, {
          type: 'deal_breaker_hit',
          actorId: actor.id,
          targetId: target.id,
          color,
          emoji: '🟣',
          bannerZh: `🟣 大師球收服成功！奪走${info.nameZh}全套！`,
          bannerEn: `🟣 MASTER BALL! Captured ${info.nameEn} Gym!`,
          logZh: `🟣 ${actor.avatar} ${actor.name} 用大師球收服咗 ${target.avatar} ${target.name} 嘅整套${info.nameZh}道館！`,
          logEn: `🟣 ${actor.avatar} ${actor.name} captured ${target.avatar} ${target.name}'s ${info.nameEn} Gym!`,
        });
        checkWinner(state);
      }
      return false;
    }

    if (payload.kind === 'sly_deal') {
      const removed = removePropertyCard(target, payload.targetPropUid);
      if (removed) {
        if (actor.stats) actor.stats.steals += 1;
        const destColor = removed.card.isRainbow
          ? payload.destColor || removed.color
          : removed.card.colors && removed.card.colors.includes(removed.color)
          ? removed.color
          : removed.card.color;
        ensureColorBucket(actor, destColor).cards.push(removed.card);
        cleanupEmptyBuckets(target);
        pushEvent(state, {
          type: 'sly_deal_hit',
          actorId: actor.id,
          targetId: target.id,
          card: removed.card,
          emoji: '🚀',
          bannerZh: `🚀 火箭兵團偷襲成功！`,
          bannerEn: `🚀 TEAM ROCKET STOLE IT!`,
          logZh: `🚀 ${actor.avatar} ${actor.name} 偷走咗 ${target.avatar} ${target.name} 嘅「${removed.card.nameZh}」！`,
          logEn: `🚀 ${actor.avatar} ${actor.name} stole ${removed.card.nameEn} from ${target.avatar} ${target.name}!`,
        });
        checkWinner(state);
      }
      return false;
    }

    if (payload.kind === 'forced_deal') {
      const myRemoved = removePropertyCard(actor, payload.myPropUid);
      const theirRemoved = removePropertyCard(target, payload.targetPropUid);
      if (myRemoved && theirRemoved) {
        ensureColorBucket(target, myRemoved.color).cards.push(myRemoved.card);
        ensureColorBucket(actor, theirRemoved.color).cards.push(theirRemoved.card);
        cleanupEmptyBuckets(actor);
        cleanupEmptyBuckets(target);
        pushEvent(state, {
          type: 'forced_deal_hit',
          actorId: actor.id,
          targetId: target.id,
          emoji: '🔄',
          bannerZh: `🔄 強制換地成功！`,
          bannerEn: `🔄 FORCED DEAL!`,
          logZh: `🔄 ${actor.avatar} ${actor.name} 用「${myRemoved.card.nameZh}」同 ${target.avatar} ${target.name} 交換咗「${theirRemoved.card.nameZh}」！`,
          logEn: `🔄 ${actor.avatar} ${actor.name} swapped ${myRemoved.card.nameEn} with ${target.avatar} ${target.name}'s ${theirRemoved.card.nameEn}!`,
        });
        checkWinner(state);
      }
      return false;
    }

    return false;
  }

  function removePropertyCard(player, uid) {
    for (const color of Object.keys(player.properties)) {
      const b = player.properties[color];
      const idx = b.cards.findIndex((c) => c.uid === uid);
      if (idx !== -1) {
        const [card] = b.cards.splice(idx, 1);
        // If set is no longer complete, move house/hotel to bank
        if (!isSetComplete(player, color)) {
          if (b.hotel) {
            player.bank.push(b.hotel);
            b.hotel = null;
          }
          if (b.house) {
            player.bank.push(b.house);
            b.house = null;
          }
        }
        return { card, color };
      }
    }
    return null;
  }

  // --- Player Actions ---

  function playCard(state, playerId, cardUid, opts = {}) {
    if (state.phase !== 'playing') return { ok: false, error: 'Game over' };
    if (state.pending) return { ok: false, error: 'Resolve pending action first' };
    const player = getCurrentPlayer(state);
    if (!player || player.id !== playerId) return { ok: false, error: 'Not your turn' };
    if (state.playsLeft <= 0) return { ok: false, error: 'No plays left this turn' };

    const cardIdx = player.hand.findIndex((c) => c.uid === cardUid);
    if (cardIdx === -1) return { ok: false, error: 'Card not in hand' };
    const card = player.hand[cardIdx];

    const mode = opts.mode || (card.type === 'money' ? 'bank' : card.type === 'property' || card.type === 'wildcard' ? 'property' : 'action');

    // 1. Bank the card
    if (mode === 'bank') {
      if (card.type === 'property' || card.type === 'wildcard') {
        return { ok: false, error: 'Property cards cannot go in the bank' };
      }
      player.hand.splice(cardIdx, 1);
      player.bank.push(card);
      state.playsLeft -= 1;
      pushEvent(state, {
        type: 'bank',
        playerId: player.id,
        card,
        amount: card.value,
        emoji: '🏦',
        logZh: `🏦 ${player.avatar} ${player.name} 存入咗 $${card.value}M 入銀行！`,
        logEn: `🏦 ${player.avatar} ${player.name} banked $${card.value}M!`,
      });
      return { ok: true };
    }

    // 2. Place Property / Wildcard
    if (mode === 'property') {
      if (card.type !== 'property' && card.type !== 'wildcard') {
        return { ok: false, error: 'Not a property card' };
      }
      const color = opts.color || card.color;
      if (card.type === 'wildcard' && !card.isRainbow && !card.colors.includes(color)) {
        return { ok: false, error: 'Invalid color for this wildcard' };
      }
      if (!COLOR_SETS[color]) return { ok: false, error: 'Unknown color' };

      const wasComplete = isSetComplete(player, color);
      player.hand.splice(cardIdx, 1);
      card.color = color;
      ensureColorBucket(player, color).cards.push(card);
      state.playsLeft -= 1;

      const nowComplete = isSetComplete(player, color);
      const info = COLOR_SETS[color];
      pushEvent(state, {
        type: nowComplete && !wasComplete ? 'set_complete' : 'play_property',
        playerId: player.id,
        card,
        color,
        emoji: nowComplete && !wasComplete ? '🌟' : card.emoji,
        bannerZh: nowComplete && !wasComplete ? `🌟 ${player.name} 集齊${info.nameZh}全套啦！` : null,
        bannerEn: nowComplete && !wasComplete ? `🌟 ${player.name} completed ${info.nameEn} set!` : null,
        logZh: `${card.emoji} ${player.avatar} ${player.name} 擺出咗「${card.nameZh}」(${info.nameZh})！`,
        logEn: `${card.emoji} ${player.avatar} ${player.name} played ${card.nameEn} (${info.nameEn})!`,
      });
      checkWinner(state);
      return { ok: true };
    }

    // 3. Rent Card
    if (mode === 'action' && card.type === 'rent') {
      const color = opts.color;
      if (!color || !card.colors.includes(color)) return { ok: false, error: 'Invalid rent color' };
      let rent = calculateRent(player, color);
      if (rent <= 0) return { ok: false, error: 'You do not own any property of this color' };

      let doubled = false;
      let doubleCard = null;
      if (opts.doubleRentUid) {
        if (state.playsLeft < 2) return { ok: false, error: 'Need 2 plays left for Double The Rent' };
        const dIdx = player.hand.findIndex((c) => c.uid === opts.doubleRentUid && c.action === 'double_rent');
        if (dIdx === -1) return { ok: false, error: 'Double The Rent card not found' };
        doubleCard = player.hand[dIdx];
      }

      // Validate target for wild rent
      let targets = [];
      if (card.isWildRent) {
        const t = getPlayer(state, opts.targetId);
        if (!t || t.id === player.id) return { ok: false, error: 'Select an opponent to charge rent' };
        targets = [t];
      } else {
        targets = state.players.filter((p) => p.id !== player.id);
      }

      // Remove rent card (and double rent if used)
      player.hand = player.hand.filter((c) => c.uid !== card.uid && (!doubleCard || c.uid !== doubleCard.uid));
      state.discardPile.push(card);
      state.playsLeft -= 1;
      if (doubleCard) {
        state.discardPile.push(doubleCard);
        state.playsLeft -= 1;
        rent *= 2;
        doubled = true;
      }
      // Charmander Hero Power: +$1M rent bonus
      if (state.options && state.options.heroMode && player.heroId === 'charmander') {
        rent += 1;
      }
      // Mystery Wheel: Half-Price Rent Day
      if (state.activeRoundEvent === 'half_rent') {
        rent = Math.max(1, Math.ceil(rent / 2));
      }
      if (player.stats) player.stats.actionsPlayed += 1;

      const info = COLOR_SETS[color];
      pushEvent(state, {
        type: 'rent',
        playerId: player.id,
        color,
        amount: rent,
        doubled,
        emoji: doubled ? '⚡' : '📣',
        bannerZh: doubled ? `⚡ 雙倍收租！$${rent}M！` : `📣 收租時間！$${rent}M！`,
        bannerEn: doubled ? `⚡ DOUBLE RENT! $${rent}M!` : `📣 RENT TIME! $${rent}M!`,
        logZh: `📣 ${player.avatar} ${player.name} 收${info.nameZh}物業租${doubled ? ' (雙倍⚡)' : ''}：$${rent}M！`,
        logEn: `📣 ${player.avatar} ${player.name} charged ${info.nameEn} rent${doubled ? ' (DOUBLED⚡)' : ''}: $${rent}M!`,
      });

      for (const t of targets) {
        state.pendingQueue.push({
          type: 'action_against_target',
          kind: 'pay',
          actorId: player.id,
          targetId: t.id,
          amount: rent,
          emoji: '📣',
          reasonZh: `${player.avatar} ${player.name} 向你收${info.nameZh}租金 $${rent}M！`,
          reasonEn: `${player.avatar} ${player.name} charges you $${rent}M ${info.nameEn} rent!`,
        });
      }
      advancePendingQueue(state);
      return { ok: true };
    }

    // 4. Action Cards
    if (mode === 'action' && card.type === 'action') {
      if (player.stats) player.stats.actionsPlayed += 1;
      if (card.action === 'free_parking') {
        player.hand.splice(cardIdx, 1);
        const scooped = [];
        while (scooped.length < 2 && state.discardPile.length > 0) {
          scooped.push(state.discardPile.pop());
        }
        state.discardPile.push(card);
        state.playsLeft -= 1;
        for (const sc of scooped) player.hand.push(sc);
        const needMore = 2 - scooped.length;
        const extra = needMore > 0 ? drawCards(state, player, needMore) : [];
        const totalGot = scooped.length + extra.length;
        pushEvent(state, {
          type: 'free_parking',
          playerId: player.id,
          emoji: '🅿️',
          bannerZh: `🅿️ 免費泊車尋寶！執返 ${totalGot} 張牌！`,
          bannerEn: `🅿️ FREE PARKING! Grabbed ${totalGot} cards!`,
          logZh: `🅿️ ${player.avatar} ${player.name} 用咗「免費泊車尋寶」，從棄牌堆執返 ${totalGot} 張牌！`,
          logEn: `🅿️ ${player.avatar} ${player.name} played Free Parking and grabbed ${totalGot} cards!`,
        });
        return { ok: true };
      }

      if (card.action === 'chance') {
        player.hand.splice(cardIdx, 1);
        state.discardPile.push(card);
        state.playsLeft -= 1;
        const roll = Math.floor(Math.random() * 4);
        if (roll === 0) {
          player.bank.push(makeBonusCoin(4, 'chance'));
          pushEvent(state, {
            type: 'chance',
            playerId: player.id,
            emoji: '🪙',
            bannerZh: `❓ 神秘機會：拾到 $4M 寶可幣！`,
            bannerEn: `❓ CHANCE: Found $4M Poké Coins!`,
            logZh: `❓ ${player.avatar} ${player.name} 抽中「拾到寶可幣」，銀行免費 +$4M！`,
            logEn: `❓ ${player.avatar} ${player.name} hit Chance: +$4M Poké Coins!`,
          });
        } else if (roll === 1) {
          const drawn = drawCards(state, player, 3);
          pushEvent(state, {
            type: 'chance',
            playerId: player.id,
            emoji: '🎁',
            bannerZh: `❓ 神秘機會：免費抽 ${drawn.length} 張牌！`,
            bannerEn: `❓ CHANCE: Draw ${drawn.length} free cards!`,
            logZh: `❓ ${player.avatar} ${player.name} 抽中「幸運大禮包」，即刻抽 ${drawn.length} 張牌！`,
            logEn: `❓ ${player.avatar} ${player.name} hit Chance: Drew ${drawn.length} cards!`,
          });
        } else if (roll === 2) {
          pushEvent(state, {
            type: 'chance',
            playerId: player.id,
            emoji: '💸',
            bannerZh: `❓ 神秘機會：全場每人送你 $2M！`,
            bannerEn: `❓ CHANCE: Everyone pays you $2M!`,
            logZh: `❓ ${player.avatar} ${player.name} 抽中「聯盟獎金」，所有對手每人俾 $2M！`,
            logEn: `❓ ${player.avatar} ${player.name} hit Chance: Everyone pays $2M!`,
          });
          for (const t of state.players) {
            if (t.id !== player.id) {
              state.pendingQueue.push({
                type: 'action_against_target',
                kind: 'pay',
                actorId: player.id,
                targetId: t.id,
                amount: 2,
                emoji: '❓',
                reasonZh: `❓ ${player.avatar} ${player.name} 抽中神秘機會獎金！請俾 $2M！`,
                reasonEn: `❓ ${player.avatar} ${player.name} drew Chance Bonus! Pay $2M!`,
              });
            }
          }
          advancePendingQueue(state);
        } else {
          player.hand.push({
            uid: `ditto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: 'wildcard',
            color: 'brown',
            colors: Object.keys(COLOR_SETS),
            isRainbow: true,
            value: 0,
            nameZh: '百變怪萬能卡',
            nameEn: 'Ditto Rainbow Wild',
            descZh: '百變怪可以變身做任何屬性！(唔可以入銀行)',
            descEn: 'Ditto transforms into ANY Elemental Type!',
            emoji: '🌈',
          });
          pushEvent(state, {
            type: 'chance',
            playerId: player.id,
            emoji: '🌈',
            bannerZh: `❓ 神秘機會：百變怪萬能卡降臨！`,
            bannerEn: `❓ CHANCE: Free Ditto Rainbow Wild!`,
            logZh: `❓ ${player.avatar} ${player.name} 抽中「百變怪降臨」，獲得 1 張彩虹萬能卡 🌈！`,
            logEn: `❓ ${player.avatar} ${player.name} hit Chance: Got a free Ditto Rainbow Wild 🌈!`,
          });
        }
        return { ok: true };
      }

      if (card.action === 'jail') {
        const target = getPlayer(state, opts.targetId);
        if (!target || target.id === player.id) return { ok: false, error: 'Choose an opponent to put to sleep' };
        player.hand.splice(cardIdx, 1);
        state.discardPile.push(card);
        state.playsLeft -= 1;
        pushEvent(state, {
          type: 'jail',
          playerId: player.id,
          targetId: target.id,
          emoji: '💤',
          bannerZh: `💤 胖丁催眠曲瞄準 ${target.name}！`,
          bannerEn: `💤 JIGGLYPUFF SING on ${target.name}!`,
          logZh: `💤 ${player.avatar} ${player.name} 對 ${target.avatar} ${target.name} 唱出胖丁催眠曲！`,
          logEn: `💤 ${player.avatar} ${player.name} used Jigglypuff Sing on ${target.avatar} ${target.name}!`,
        });
        state.pendingQueue.push({
          type: 'action_against_target',
          kind: 'jail',
          actorId: player.id,
          targetId: target.id,
          emoji: '💤',
          reasonZh: `💤 ${player.avatar} ${player.name} 想用胖丁催眠你（下回合跳過）！`,
          reasonEn: `💤 ${player.avatar} ${player.name} wants to make you skip your next turn!`,
        });
        advancePendingQueue(state);
        return { ok: true };
      }

      if (card.action === 'pass_go') {
        player.hand.splice(cardIdx, 1);
        state.discardPile.push(card);
        state.playsLeft -= 1;
        const passGoCount = state.options && state.options.heroMode && player.heroId === 'jigglypuff' ? 3 : 2;
        const drawn = drawCards(state, player, passGoCount);
        pushEvent(state, {
          type: 'pass_go',
          playerId: player.id,
          drawCount: drawn.length,
          emoji: '🏥',
          bannerZh: `🏥 精靈中心補血！抽 ${drawn.length} 張牌！`,
          bannerEn: `🏥 POKÉ CENTER! +${drawn.length} Cards!`,
          logZh: `🏥 ${player.avatar} ${player.name} 去咗精靈中心，抽多 ${drawn.length} 張牌${passGoCount === 3 ? '（🎀 波波球技能 +1！）' : ''}！`,
          logEn: `🏥 ${player.avatar} ${player.name} visited Poké Center and drew ${drawn.length} cards${passGoCount === 3 ? ' (🎀 Jigglypuff +1!)' : ''}!`,
        });
        return { ok: true };
      }

      if (card.action === 'house') {
        const color = opts.color;
        const info = COLOR_SETS[color];
        const b = player.properties[color];
        if (!info || !info.canBuild || !b || !isSetComplete(player, color) || b.house) {
          return { ok: false, error: 'Pick a complete color set (not railroad/utility) without a House' };
        }
        player.hand.splice(cardIdx, 1);
        b.house = card;
        state.playsLeft -= 1;
        pushEvent(state, {
          type: 'build',
          playerId: player.id,
          color,
          emoji: '🏠',
          bannerZh: `🏠 起好靚屋仔！租金 +$3M！`,
          bannerEn: `🏠 HOUSE BUILT! +$3M Rent!`,
          logZh: `🏠 ${player.avatar} ${player.name} 喺${info.nameZh}物業起咗間屋仔！`,
          logEn: `🏠 ${player.avatar} ${player.name} built a House on ${info.nameEn}!`,
        });
        return { ok: true };
      }

      if (card.action === 'hotel') {
        const color = opts.color;
        const info = COLOR_SETS[color];
        const b = player.properties[color];
        if (!info || !info.canBuild || !b || !isSetComplete(player, color) || !b.house || b.hotel) {
          return { ok: false, error: 'Pick a complete color set that already has a House' };
        }
        player.hand.splice(cardIdx, 1);
        b.hotel = card;
        state.playsLeft -= 1;
        pushEvent(state, {
          type: 'build',
          playerId: player.id,
          color,
          emoji: '🏨',
          bannerZh: `🏨 起好大酒店！租金 +$4M！`,
          bannerEn: `🏨 HOTEL BUILT! +$4M Rent!`,
          logZh: `🏨 ${player.avatar} ${player.name} 喺${info.nameZh}物業起咗間大酒店！`,
          logEn: `🏨 ${player.avatar} ${player.name} built a Hotel on ${info.nameEn}!`,
        });
        return { ok: true };
      }

      if (card.action === 'birthday') {
        player.hand.splice(cardIdx, 1);
        state.discardPile.push(card);
        state.playsLeft -= 1;
        pushEvent(state, {
          type: 'birthday',
          playerId: player.id,
          emoji: '🎂',
          bannerZh: `🎂 ${player.name} 生日快樂！每人派 $2M！`,
          bannerEn: `🎂 HAPPY BIRTHDAY ${player.name}! Everyone pays $2M!`,
          logZh: `🎂 今日係 ${player.avatar} ${player.name} 生日！所有對手要俾 $2M！`,
          logEn: `🎂 It's ${player.avatar} ${player.name}'s Birthday! Everyone pays $2M!`,
        });
        for (const t of state.players) {
          if (t.id !== player.id) {
            state.pendingQueue.push({
              type: 'action_against_target',
              kind: 'pay',
              actorId: player.id,
              targetId: t.id,
              amount: 2,
              emoji: '🎂',
              reasonZh: `🎂 ${player.avatar} ${player.name} 生日！請派 $2M 利是！`,
              reasonEn: `🎂 It's ${player.avatar} ${player.name}'s Birthday! Pay $2M!`,
            });
          }
        }
        advancePendingQueue(state);
        return { ok: true };
      }

      if (card.action === 'debt_collector') {
        const target = getPlayer(state, opts.targetId);
        if (!target || target.id === player.id) return { ok: false, error: 'Choose an opponent' };
        player.hand.splice(cardIdx, 1);
        state.discardPile.push(card);
        state.playsLeft -= 1;
        if (state.options && state.options.heroMode && player.heroId === 'gengar') drawCards(state, player, 1);
        pushEvent(state, {
          type: 'debt_collector',
          playerId: player.id,
          targetId: target.id,
          emoji: '💰',
          bannerZh: `💰 追數專員！${target.name} 俾 $5M！`,
          bannerEn: `💰 DEBT COLLECTOR! ${target.name} pays $5M!`,
          logZh: `💰 ${player.avatar} ${player.name} 向 ${target.avatar} ${target.name} 追數 $5M！`,
          logEn: `💰 ${player.avatar} ${player.name} played Debt Collector ($5M) on ${target.avatar} ${target.name}!`,
        });
        state.pendingQueue.push({
          type: 'action_against_target',
          kind: 'pay',
          actorId: player.id,
          targetId: target.id,
          amount: 5,
          emoji: '💰',
          reasonZh: `💰 ${player.avatar} ${player.name} 用咗追數專員，請俾 $5M！`,
          reasonEn: `💰 ${player.avatar} ${player.name} demands $5M with Debt Collector!`,
        });
        advancePendingQueue(state);
        return { ok: true };
      }

      if (card.action === 'deal_breaker') {
        const target = getPlayer(state, opts.targetId);
        const color = opts.targetColor;
        if (!target || target.id === player.id || !isSetComplete(target, color)) {
          return { ok: false, error: 'Pick a complete property set from an opponent' };
        }
        player.hand.splice(cardIdx, 1);
        state.discardPile.push(card);
        state.playsLeft -= 1;
        const info = COLOR_SETS[color];
        pushEvent(state, {
          type: 'deal_breaker',
          playerId: player.id,
          targetId: target.id,
          color,
          emoji: '💥',
          bannerZh: `💥 超級搶地王瞄準 ${target.name}！`,
          bannerEn: `💥 DEAL BREAKER on ${target.name}!`,
          logZh: `💥 ${player.avatar} ${player.name} 對 ${target.avatar} ${target.name} 嘅${info.nameZh}全套出咗「超級搶地王」！`,
          logEn: `💥 ${player.avatar} ${player.name} played Deal Breaker on ${target.avatar} ${target.name}'s ${info.nameEn} set!`,
        });
        state.pendingQueue.push({
          type: 'action_against_target',
          kind: 'deal_breaker',
          actorId: player.id,
          targetId: target.id,
          targetColor: color,
          emoji: '💥',
          reasonZh: `💥 ${player.avatar} ${player.name} 想搶走你整套${info.nameZh}物業！`,
          reasonEn: `💥 ${player.avatar} ${player.name} wants to steal your ${info.nameEn} full set!`,
        });
        advancePendingQueue(state);
        return { ok: true };
      }

      if (card.action === 'sly_deal') {
        const target = getPlayer(state, opts.targetId);
        if (!target || target.id === player.id) return { ok: false, error: 'Invalid target' };
        const found = findStealableProperty(target, opts.targetPropUid);
        if (!found) return { ok: false, error: 'Pick an opponent property not in a complete set' };

        player.hand.splice(cardIdx, 1);
        state.discardPile.push(card);
        state.playsLeft -= 1;
        if (state.options && state.options.heroMode && player.heroId === 'gengar') drawCards(state, player, 1);
        pushEvent(state, {
          type: 'sly_deal',
          playerId: player.id,
          targetId: target.id,
          emoji: '🦊',
          bannerZh: `🦊 偷偷摸地！`,
          bannerEn: `🦊 SLY DEAL!`,
          logZh: `🦊 ${player.avatar} ${player.name} 想偷走 ${target.avatar} ${target.name} 嘅「${found.card.nameZh}」！`,
          logEn: `🦊 ${player.avatar} ${player.name} wants to steal ${found.card.nameEn} from ${target.avatar} ${target.name}!`,
        });
        state.pendingQueue.push({
          type: 'action_against_target',
          kind: 'sly_deal',
          actorId: player.id,
          targetId: target.id,
          targetPropUid: opts.targetPropUid,
          destColor: opts.destColor,
          emoji: '🦊',
          reasonZh: `🦊 ${player.avatar} ${player.name} 想偷走你嘅「${found.card.nameZh}」！`,
          reasonEn: `🦊 ${player.avatar} ${player.name} wants to steal your ${found.card.nameEn}!`,
        });
        advancePendingQueue(state);
        return { ok: true };
      }

      if (card.action === 'forced_deal') {
        const target = getPlayer(state, opts.targetId);
        if (!target || target.id === player.id) return { ok: false, error: 'Invalid target' };
        const myFound = findAnyProperty(player, opts.myPropUid);
        const theirFound = findStealableProperty(target, opts.targetPropUid);
        if (!myFound || !theirFound) return { ok: false, error: 'Pick one of your properties and one opponent property (not in a full set)' };

        player.hand.splice(cardIdx, 1);
        state.discardPile.push(card);
        state.playsLeft -= 1;
        if (state.options && state.options.heroMode && player.heroId === 'gengar') drawCards(state, player, 1);
        pushEvent(state, {
          type: 'forced_deal',
          playerId: player.id,
          targetId: target.id,
          emoji: '🔄',
          bannerZh: `🔄 強制換地！`,
          bannerEn: `🔄 FORCED DEAL!`,
          logZh: `🔄 ${player.avatar} ${player.name} 想用「${myFound.card.nameZh}」換 ${target.avatar} ${target.name} 嘅「${theirFound.card.nameZh}」！`,
          logEn: `🔄 ${player.avatar} ${player.name} wants to swap ${myFound.card.nameEn} for ${target.avatar} ${target.name}'s ${theirFound.card.nameEn}!`,
        });
        state.pendingQueue.push({
          type: 'action_against_target',
          kind: 'forced_deal',
          actorId: player.id,
          targetId: target.id,
          myPropUid: opts.myPropUid,
          targetPropUid: opts.targetPropUid,
          emoji: '🔄',
          reasonZh: `🔄 ${player.avatar} ${player.name} 想用「${myFound.card.nameZh}」強制換走你嘅「${theirFound.card.nameZh}」！`,
          reasonEn: `🔄 ${player.avatar} ${player.name} wants to swap ${myFound.card.nameEn} for your ${theirFound.card.nameEn}!`,
        });
        advancePendingQueue(state);
        return { ok: true };
      }

      return { ok: false, error: 'This card cannot be played directly as an action right now (try Banking it!)' };
    }

    return { ok: false, error: 'Unsupported play mode' };
  }

  function findStealableProperty(player, uid) {
    for (const color of Object.keys(player.properties)) {
      if (isSetComplete(player, color)) continue;
      const card = player.properties[color].cards.find((c) => c.uid === uid);
      if (card) return { color, card };
    }
    return null;
  }

  function findAnyProperty(player, uid) {
    for (const color of Object.keys(player.properties)) {
      const card = player.properties[color].cards.find((c) => c.uid === uid);
      if (card) return { color, card };
    }
    return null;
  }

  function flipWildcard(state, playerId, cardUid, newColor) {
    if (state.phase !== 'playing' || state.pending) return { ok: false, error: 'Cannot rearrange right now' };
    const current = getCurrentPlayer(state);
    if (!current || current.id !== playerId) return { ok: false, error: 'Can only flip wildcards on your turn' };
    if (!COLOR_SETS[newColor]) return { ok: false, error: 'Invalid color' };

    const found = findAnyProperty(current, cardUid);
    if (!found || found.card.type !== 'wildcard') return { ok: false, error: 'Wildcard not found' };
    if (!found.card.isRainbow && !found.card.colors.includes(newColor)) {
      return { ok: false, error: 'Wildcard cannot switch to that color' };
    }
    if (found.color === newColor) return { ok: true };

    removePropertyCard(current, cardUid);
    found.card.color = newColor;
    ensureColorBucket(current, newColor).cards.push(found.card);
    cleanupEmptyBuckets(current);

    const info = COLOR_SETS[newColor];
    pushEvent(state, {
      type: 'flip_wildcard',
      playerId: current.id,
      color: newColor,
      emoji: '🃏',
      logZh: `🃏 ${current.avatar} ${current.name} 將萬能地契轉咗做${info.nameZh}！`,
      logEn: `🃏 ${current.avatar} ${current.name} flipped a wildcard to ${info.nameEn}!`,
    });
    checkWinner(state);
    return { ok: true };
  }

  function respondJustSayNo(state, playerId, response) {
    const p = state.pending;
    if (!p || p.type !== 'just_say_no' || p.responderId !== playerId) {
      return { ok: false, error: 'Not waiting for your response' };
    }
    const responder = getPlayer(state, playerId);

    // Wobbuffet Reflect!
    if (response === 'reflect' && p.chainCount === 0) {
      const rIdx = responder.hand.findIndex((c) => c.type === 'action' && c.action === 'reflect');
      if (rIdx === -1) return { ok: false, error: 'You do not have a Reflect card' };
      const [rcard] = responder.hand.splice(rIdx, 1);
      state.discardPile.push(rcard);
      if (responder.stats) responder.stats.blocks += 1;

      const payload = p.actionPayload;
      const attacker = getPlayer(state, p.actorId);
      state.pending = null;

      pushEvent(state, {
        type: 'just_say_no_used',
        playerId: responder.id,
        emoji: '🪞',
        bannerZh: `🪞 ${responder.name} 使出「果然翁反彈鏡！」反彈攻擊！`,
        bannerEn: `🪞 ${responder.name} used WOBBUFFET REFLECT!`,
        logZh: `🪞 ${responder.avatar} ${responder.name} 用果然翁反彈鏡將 ${attacker.avatar} ${attacker.name} 嘅招式反彈返去！`,
        logEn: `🪞 ${responder.avatar} ${responder.name} bounced ${attacker.avatar} ${attacker.name}'s attack right back!`,
      });

      if (payload.kind === 'pay' && attacker) {
        state.pendingQueue.unshift({
          type: 'pay',
          payerId: attacker.id,
          payeeId: responder.id,
          amount: payload.amount,
          emoji: '🪞',
          reasonZh: `🪞 你嘅收費俾 ${responder.avatar} ${responder.name} 反彈返嚟！請俾 $${payload.amount}M！`,
          reasonEn: `🪞 ${responder.avatar} ${responder.name} reflected your charge! Pay $${payload.amount}M!`,
        });
      } else if (payload.kind === 'jail' && attacker) {
        attacker.skipTurns = (attacker.skipTurns || 0) + 1;
      } else {
        drawCards(state, responder, 2);
      }
      advancePendingQueue(state);
      return { ok: true };
    }

    const useCard = !!response;
    if (useCard) {
      const idx = responder.hand.findIndex((c) => c.type === 'action' && c.action === 'just_say_no');
      if (idx === -1) return { ok: false, error: 'You do not have a Protect card' };
      const [card] = responder.hand.splice(idx, 1);
      state.discardPile.push(card);
      p.chainCount += 1;
      if (responder.stats) responder.stats.blocks += 1;

      const otherId = playerId === p.targetId ? p.actorId : p.targetId;
      const other = getPlayer(state, otherId);

      pushEvent(state, {
        type: 'just_say_no_used',
        playerId: responder.id,
        chainCount: p.chainCount,
        emoji: '🛡️',
        bannerZh: `🛡️ ${responder.name} 使出「守住！Protect！」`,
        bannerEn: `🛡️ ${responder.name} used PROTECT!`,
        logZh: `🛡️ ${responder.avatar} ${responder.name} 使出「守住！Protect」擋住攻擊！`,
        logEn: `🛡️ ${responder.avatar} ${responder.name} used PROTECT!`,
      });

      if (other && hasJustSayNo(other)) {
        p.responderId = otherId;
        p.canProtect = true;
        p.canReflect = false;
        refreshDeadline(state);
        return { ok: true };
      }
      // Other player cannot counter -> finalize!
    }

    // Finalize based on chainCount
    const blocked = p.chainCount % 2 === 1;
    const payload = p.actionPayload;
    state.pending = null;

    if (blocked) {
      const target = getPlayer(state, p.targetId);
      pushEvent(state, {
        type: 'action_blocked',
        playerId: target.id,
        emoji: '🛡️',
        logZh: `🛡️ ${target.avatar} ${target.name} 成功擋住咗呢次攻擊！`,
        logEn: `🛡️ ${target.avatar} ${target.name} successfully blocked the action!`,
      });
      advancePendingQueue(state);
    } else {
      const paused = executeTargetAction(state, payload);
      if (!paused) advancePendingQueue(state);
    }
    return { ok: true };
  }

  function submitPayment(state, playerId, selectedUids) {
    const p = state.pending;
    if (!p || p.type !== 'pay' || p.payerId !== playerId) {
      return { ok: false, error: 'Not waiting for your payment' };
    }
    const payer = getPlayer(state, p.payerId);
    const payee = getPlayer(state, p.payeeId);
    const allAssets = getTablePayableAssets(payer);
    const totalAvailable = allAssets.reduce((s, a) => s + a.value, 0);

    const uniqueUids = Array.from(new Set(selectedUids || []));
    const chosen = allAssets.filter((a) => uniqueUids.includes(a.uid));
    const chosenValue = chosen.reduce((s, a) => s + a.value, 0);

    if (chosenValue < p.amount && chosen.length < allAssets.length) {
      return {
        ok: false,
        error: `Need at least $${Math.min(p.amount, totalAvailable)}M (or all your table assets)`,
      };
    }

    // Transfer each chosen asset
    for (const item of chosen) {
      if (item.source === 'bank') {
        payer.bank = payer.bank.filter((c) => c.uid !== item.uid);
        payee.bank.push(item.card);
      } else if (item.source === 'property') {
        const rem = removePropertyCard(payer, item.uid);
        if (rem) {
          ensureColorBucket(payee, rem.color).cards.push(rem.card);
        }
      } else if (item.source === 'house') {
        const b = payer.properties[item.color];
        if (b && b.house && b.house.uid === item.uid) {
          payee.bank.push(b.house);
          b.house = null;
        }
      } else if (item.source === 'hotel') {
        const b = payer.properties[item.color];
        if (b && b.hotel && b.hotel.uid === item.uid) {
          payee.bank.push(b.hotel);
          b.hotel = null;
        }
      }
    }
    cleanupEmptyBuckets(payer);

    if (payee.stats) payee.stats.rentCollected += chosenValue;
    state.pending = null;
    pushEvent(state, {
      type: 'payment_done',
      payerId: payer.id,
      payeeId: payee.id,
      amount: chosenValue,
      emoji: '💸',
      logZh: `💸 ${payer.avatar} ${payer.name} 俾咗 $${chosenValue}M 俾 ${payee.avatar} ${payee.name}！`,
      logEn: `💸 ${payer.avatar} ${payer.name} paid $${chosenValue}M to ${payee.avatar} ${payee.name}!`,
    });

    if (!checkWinner(state)) {
      advancePendingQueue(state);
    }
    return { ok: true };
  }

  function endTurn(state, playerId) {
    if (state.phase !== 'playing') return { ok: false, error: 'Game over' };
    if (state.pending) return { ok: false, error: 'Resolve pending action first' };
    const player = getCurrentPlayer(state);
    if (!player || player.id !== playerId) return { ok: false, error: 'Not your turn' };

    const handLimit = state.options && state.options.heroMode && player.heroId === 'bulbasaur' ? 9 : 7;
    if (player.hand.length > handLimit) {
      state.pending = {
        type: 'discard',
        playerId: player.id,
        mustDiscardCount: player.hand.length - handLimit,
        handLimit,
      };
      refreshDeadline(state);
      return { ok: true, needsDiscard: true };
    }

    finishTurnAdvance(state);
    return { ok: true };
  }

  function forceTimeout(state) {
    if (state.phase !== 'playing') return false;
    if (state.pending) {
      const p = state.pending;
      if (p.type === 'just_say_no') {
        respondJustSayNo(state, p.responderId, false);
        return true;
      }
      if (p.type === 'pay') {
        const payer = getPlayer(state, p.payerId);
        const uids = autoSelectPayment(payer, p.amount);
        submitPayment(state, p.payerId, uids);
        return true;
      }
      if (p.type === 'discard') {
        const pl = getPlayer(state, p.playerId);
        const sorted = pl.hand.slice().sort((a, b) => (a.value || 0) - (b.value || 0));
        submitDiscard(state, p.playerId, sorted.slice(0, p.mustDiscardCount).map((c) => c.uid));
        return true;
      }
    }
    const cur = getCurrentPlayer(state);
    if (!cur) return false;
    const res = endTurn(state, cur.id);
    if (res.needsDiscard && state.pending && state.pending.type === 'discard') {
      const sorted = cur.hand.slice().sort((a, b) => (a.value || 0) - (b.value || 0));
      submitDiscard(state, cur.id, sorted.slice(0, state.pending.mustDiscardCount).map((c) => c.uid));
    }
    return true;
  }

  function getMatchAwards(state) {
    const awards = [];
    const byRent = state.players.slice().sort((a, b) => (b.stats?.rentCollected || 0) - (a.stats?.rentCollected || 0))[0];
    if (byRent && (byRent.stats?.rentCollected || 0) > 0) {
      awards.push({
        emoji: '💰',
        titleZh: '最佳收租王',
        titleEn: 'Rent King',
        player: byRent,
        value: `$${byRent.stats.rentCollected}M`,
      });
    }
    const bySteal = state.players.slice().sort((a, b) => (b.stats?.steals || 0) - (a.stats?.steals || 0))[0];
    if (bySteal && (bySteal.stats?.steals || 0) > 0) {
      awards.push({
        emoji: '🦊',
        titleZh: '偷地小精靈',
        titleEn: 'Sneaky Bandit',
        player: bySteal,
        value: `${bySteal.stats.steals}x`,
      });
    }
    const byBlock = state.players.slice().sort((a, b) => (b.stats?.blocks || 0) - (a.stats?.blocks || 0))[0];
    if (byBlock && (byBlock.stats?.blocks || 0) > 0) {
      awards.push({
        emoji: '🛡️',
        titleZh: '神級擋招王',
        titleEn: 'Shield Master',
        player: byBlock,
        value: `${byBlock.stats.blocks}x`,
      });
    }
    return awards;
  }

  function submitDiscard(state, playerId, cardUids) {
    const p = state.pending;
    if (!p || p.type !== 'discard' || p.playerId !== playerId) {
      return { ok: false, error: 'Not waiting for discard' };
    }
    const player = getPlayer(state, playerId);
    const unique = Array.from(new Set(cardUids || []));
    if (unique.length !== p.mustDiscardCount) {
      return { ok: false, error: `Please select exactly ${p.mustDiscardCount} card(s) to discard` };
    }

    for (const uid of unique) {
      const idx = player.hand.findIndex((c) => c.uid === uid);
      if (idx === -1) return { ok: false, error: 'Card not found in hand' };
      const [removed] = player.hand.splice(idx, 1);
      state.discardPile.push(removed);
    }

    state.pending = null;
    pushEvent(state, {
      type: 'discard',
      playerId: player.id,
      count: unique.length,
      emoji: '🗑️',
      logZh: `🗑️ ${player.avatar} ${player.name} 棄咗 ${unique.length} 張牌。`,
      logEn: `🗑️ ${player.avatar} ${player.name} discarded ${unique.length} card(s).`,
    });
    finishTurnAdvance(state);
    return { ok: true };
  }

  function finishTurnAdvance(state) {
    state.turnIndex = (state.turnIndex + 1) % state.players.length;
    if (state.turnIndex === 0) state.turnNumber += 1;
    startTurn(state);
  }

  // --- Helper: Auto-select optimal payment for Kids Helper & AI ---
  function autoSelectPayment(player, amount) {
    const assets = getTablePayableAssets(player);
    const total = assets.reduce((s, a) => s + a.value, 0);
    if (total <= amount) return assets.map((a) => a.uid);

    // Sort: bank cards first (ascending), then incomplete-set properties, then houses/hotels, then complete-set properties
    const scored = assets.map((a) => {
      let priority = 1;
      if (a.source === 'bank') priority = 0;
      else if (a.source === 'property') priority = isSetComplete(player, a.color) ? 3 : 1;
      else priority = 2;
      return { ...a, priority };
    });
    scored.sort((a, b) => a.priority - b.priority || a.value - b.value);

    // Try bank-only exact/minimal subset first
    const bankOnly = scored.filter((a) => a.source === 'bank');
    const bankSum = bankOnly.reduce((s, a) => s + a.value, 0);
    if (bankSum >= amount) {
      // Greedy from largest <= remaining, or smallest >= amount
      const exactSingle = bankOnly.find((a) => a.value === amount);
      if (exactSingle) return [exactSingle.uid];
      const pick = [];
      let sum = 0;
      const desc = bankOnly.slice().sort((a, b) => b.value - a.value);
      for (const item of desc) {
        if (sum >= amount) break;
        if (sum + item.value <= amount) {
          pick.push(item.uid);
          sum += item.value;
        }
      }
      if (sum < amount) {
        const remaining = bankOnly.filter((a) => !pick.includes(a.uid)).sort((a, b) => a.value - b.value);
        for (const item of remaining) {
          pick.push(item.uid);
          sum += item.value;
          if (sum >= amount) break;
        }
      }
      return pick;
    }

    const pick = [];
    let sum = 0;
    for (const item of scored) {
      pick.push(item.uid);
      sum += item.value;
      if (sum >= amount) break;
    }
    return pick;
  }

  // --- AI Bot Controller ---
  function stepAI(state) {
    if (state.phase !== 'playing') return false;

    // 1. Check if an AI needs to respond to a pending prompt
    if (state.pending) {
      const p = state.pending;
      if (p.type === 'just_say_no') {
        const bot = getPlayer(state, p.responderId);
        if (!bot || !bot.isAI) return false;
        const payload = p.actionPayload;
        if (p.canReflect && p.chainCount === 0 && (payload.kind === 'pay' && payload.amount >= 3 || payload.kind === 'jail' || payload.kind === 'deal_breaker')) {
          respondJustSayNo(state, bot.id, 'reflect');
          return true;
        }
        let shouldBlock = false;
        if (p.canProtect) {
          if (payload.kind === 'deal_breaker') shouldBlock = true;
          else if (payload.kind === 'sly_deal' || payload.kind === 'forced_deal' || payload.kind === 'jail') shouldBlock = bot.aiDifficulty === 'normal' || Math.random() < 0.5;
          else if (payload.kind === 'pay' && payload.amount >= 4) shouldBlock = bot.aiDifficulty === 'normal' || Math.random() < 0.4;
        }
        respondJustSayNo(state, bot.id, shouldBlock);
        return true;
      }
      if (p.type === 'pay') {
        const bot = getPlayer(state, p.payerId);
        if (!bot || !bot.isAI) return false;
        const uids = autoSelectPayment(bot, p.amount);
        submitPayment(state, bot.id, uids);
        return true;
      }
      if (p.type === 'discard') {
        const bot = getPlayer(state, p.playerId);
        if (!bot || !bot.isAI) return false;
        const sorted = bot.hand.slice().sort((a, b) => (a.value || 0) - (b.value || 0));
        const toDiscard = sorted.slice(0, p.mustDiscardCount).map((c) => c.uid);
        submitDiscard(state, bot.id, toDiscard);
        return true;
      }
      return false;
    }

    // 2. Active AI player's turn
    const bot = getCurrentPlayer(state);
    if (!bot || !bot.isAI) return false;

    if (state.playsLeft <= 0 || bot.hand.length === 0) {
      endTurn(state, bot.id);
      return true;
    }

    const opponents = state.players.filter((p) => p.id !== bot.id);

    // Priority 1: Deal Breaker if any opponent has a complete set (in easy mode, 65% chance to use)
    const dbCard = bot.hand.find((c) => c.type === 'action' && c.action === 'deal_breaker');
    if (dbCard && (bot.aiDifficulty === 'normal' || Math.random() < 0.7)) {
      for (const opp of opponents) {
        const sets = getCompleteSets(opp);
        if (sets.length > 0) {
          playCard(state, bot.id, dbCard.uid, { mode: 'action', targetId: opp.id, targetColor: sets[0] });
          return true;
        }
      }
    }

    // Priority 2: Pass Go / Chance / Free Parking
    const chanceCard = bot.hand.find((c) => c.type === 'action' && c.action === 'chance');
    if (chanceCard) {
      playCard(state, bot.id, chanceCard.uid, { mode: 'action' });
      return true;
    }
    const fpCard = bot.hand.find((c) => c.type === 'action' && c.action === 'free_parking');
    if (fpCard && state.discardPile.length >= 2 && bot.hand.length <= 7) {
      playCard(state, bot.id, fpCard.uid, { mode: 'action' });
      return true;
    }
    const jailCard = bot.hand.find((c) => c.type === 'action' && c.action === 'jail');
    if (jailCard && opponents.length > 0) {
      const leader = opponents.slice().sort((a, b) => getCompleteSets(b).length - getCompleteSets(a).length)[0];
      playCard(state, bot.id, jailCard.uid, { mode: 'action', targetId: leader.id });
      return true;
    }
    const passGo = bot.hand.find((c) => c.type === 'action' && c.action === 'pass_go');
    if (passGo && bot.hand.length <= 7) {
      playCard(state, bot.id, passGo.uid, { mode: 'action' });
      return true;
    }

    // Priority 3: Play Properties
    const propCard = bot.hand.find((c) => c.type === 'property');
    if (propCard) {
      playCard(state, bot.id, propCard.uid, { mode: 'property', color: propCard.color });
      return true;
    }

    // Priority 4: Play Wildcards into best color
    const wildCard = bot.hand.find((c) => c.type === 'wildcard');
    if (wildCard) {
      const candidateColors = wildCard.isRainbow ? Object.keys(COLOR_SETS) : wildCard.colors;
      // Pick color where bot already has incomplete cards closest to completion
      let bestColor = candidateColors[0];
      let bestScore = -1;
      for (const c of candidateColors) {
        const b = bot.properties[c];
        const count = b ? b.cards.length : 0;
        const needed = COLOR_SETS[c].needed;
        if (count > 0 && count < needed) {
          const score = 10 + (needed - count === 1 ? 10 : count);
          if (score > bestScore) {
            bestScore = score;
            bestColor = c;
          }
        }
      }
      playCard(state, bot.id, wildCard.uid, { mode: 'property', color: bestColor });
      return true;
    }

    // Priority 5: Build House / Hotel
    const houseCard = bot.hand.find((c) => c.type === 'action' && c.action === 'house');
    if (houseCard) {
      const validColor = getCompleteSets(bot).find((c) => COLOR_SETS[c].canBuild && !bot.properties[c].house);
      if (validColor) {
        playCard(state, bot.id, houseCard.uid, { mode: 'action', color: validColor });
        return true;
      }
    }
    const hotelCard = bot.hand.find((c) => c.type === 'action' && c.action === 'hotel');
    if (hotelCard) {
      const validColor = getCompleteSets(bot).find((c) => COLOR_SETS[c].canBuild && bot.properties[c].house && !bot.properties[c].hotel);
      if (validColor) {
        playCard(state, bot.id, hotelCard.uid, { mode: 'action', color: validColor });
        return true;
      }
    }

    // Priority 6: Sly Deal
    const slyCard = bot.hand.find((c) => c.type === 'action' && c.action === 'sly_deal');
    if (slyCard) {
      for (const opp of opponents) {
        for (const color of Object.keys(opp.properties)) {
          if (!isSetComplete(opp, color) && opp.properties[color].cards.length > 0) {
            const targetCard = opp.properties[color].cards[0];
            playCard(state, bot.id, slyCard.uid, { mode: 'action', targetId: opp.id, targetPropUid: targetCard.uid });
            return true;
          }
        }
      }
    }

    // Priority 7: Rent Cards (with optional Double Rent!)
    const rentCard = bot.hand.find((c) => c.type === 'rent');
    if (rentCard) {
      let bestColor = null;
      let bestRent = 0;
      for (const c of rentCard.colors) {
        const r = calculateRent(bot, c);
        if (r > bestRent) {
          bestRent = r;
          bestColor = c;
        }
      }
      if (bestColor && bestRent >= 2) {
        const doubleCard = state.playsLeft >= 2 ? bot.hand.find((c) => c.action === 'double_rent') : null;
        if (rentCard.isWildRent) {
          // Pick richest opponent
          const richest = opponents.slice().sort((a, b) => getBankTotal(b) - getBankTotal(a))[0];
          if (richest) {
            playCard(state, bot.id, rentCard.uid, {
              mode: 'action',
              color: bestColor,
              targetId: richest.id,
              doubleRentUid: doubleCard ? doubleCard.uid : null,
            });
            return true;
          }
        } else {
          playCard(state, bot.id, rentCard.uid, {
            mode: 'action',
            color: bestColor,
            doubleRentUid: doubleCard ? doubleCard.uid : null,
          });
          return true;
        }
      }
    }

    // Priority 8: Birthday or Debt Collector
    const bday = bot.hand.find((c) => c.type === 'action' && c.action === 'birthday');
    if (bday) {
      playCard(state, bot.id, bday.uid, { mode: 'action' });
      return true;
    }
    const debt = bot.hand.find((c) => c.type === 'action' && c.action === 'debt_collector');
    if (debt) {
      const richest = opponents.slice().sort((a, b) => getBankTotal(b) - getBankTotal(a))[0];
      if (richest && getTablePayableAssets(richest).length > 0) {
        playCard(state, bot.id, debt.uid, { mode: 'action', targetId: richest.id });
        return true;
      }
    }

    // Priority 9: Bank Money
    const moneyCard = bot.hand.find((c) => c.type === 'money');
    if (moneyCard) {
      playCard(state, bot.id, moneyCard.uid, { mode: 'bank' });
      return true;
    }

    // Priority 10: Bank unused rent/action card if hand is getting full (keep Just Say No)
    if (bot.hand.length >= 6) {
      const bankable = bot.hand.find((c) => (c.type === 'action' || c.type === 'rent') && c.action !== 'just_say_no' && c.action !== 'deal_breaker');
      if (bankable) {
        playCard(state, bot.id, bankable.uid, { mode: 'bank' });
        return true;
      }
    }

    // Otherwise end turn
    endTurn(state, bot.id);
    return true;
  }

  // --- Sanitized State for Multiplayer Clients ---
  function getStateForViewer(state, viewerId) {
    return {
      ...state,
      drawPileCount: state.drawPile.length,
      drawPile: undefined,
      discardTop: state.discardPile.length ? state.discardPile[state.discardPile.length - 1] : null,
      discardCount: state.discardPile.length,
      discardPile: undefined,
      players: state.players.map((p) => ({
        ...p,
        handCount: p.hand.length,
        hand: p.id === viewerId ? p.hand : [],
      })),
    };
  }

  return {
    createGame,
    getPlayer,
    getCurrentPlayer,
    isSetComplete,
    getCompleteSets,
    calculateRent,
    getBankTotal,
    getTablePayableAssets,
    playCard,
    flipWildcard,
    respondJustSayNo,
    submitPayment,
    endTurn,
    submitDiscard,
    forceTimeout,
    getMatchAwards,
    autoSelectPayment,
    stepAI,
    getStateForViewer,
  };
});
