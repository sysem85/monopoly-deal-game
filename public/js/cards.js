// Shared Card Definitions, Elemental Gym Sets, Pokémon Mascot Avatars & Events (Browser + Node.js)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MD_CARDS = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  const AVATARS = [
    {
      id: 'pikachu',
      emoji: '⚡',
      nameZh: '比卡超',
      nameEn: 'Pikachu',
      bg: '#FFF3B0',
      powerZh: '開局銀行免費多 $3M 寶可幣',
      powerEn: 'Start with +$3M Poké Coins',
    },
    {
      id: 'squirtle',
      emoji: '💧',
      nameZh: '車厘龜',
      nameEn: 'Squirtle',
      bg: '#CAF0F8',
      powerZh: '銀行少過 $3M 每回合送 $1M',
      powerEn: '+$1M allowance if Bank < $3M',
    },
    {
      id: 'bulbasaur',
      emoji: '🌿',
      nameZh: '奇異種子',
      nameEn: 'Bulbasaur',
      bg: '#D8F3DC',
      powerZh: '手牌上限提升到 9 張',
      powerEn: 'Hand limit increased to 9',
    },
    {
      id: 'gengar',
      emoji: '👻',
      nameZh: '耿鬼',
      nameEn: 'Gengar',
      bg: '#E2D4FF',
      powerZh: '火箭偷襲／聚寶功額外抽 1 張',
      powerEn: 'Draw +1 on Rocket/Trade/PayDay',
    },
    {
      id: 'jigglypuff',
      emoji: '🎀',
      nameZh: '波波球',
      nameEn: 'Jigglypuff',
      bg: '#FFD6E0',
      powerZh: '精靈中心補血多抽 1 張 (共3張)',
      powerEn: 'Poké Center draws 3 cards',
    },
    {
      id: 'charmander',
      emoji: '🔥',
      nameZh: '小火龍',
      nameEn: 'Charmander',
      bg: '#FFDAC1',
      powerZh: '每次道館收租自動 +$1M',
      powerEn: 'All Gym Rent gets +$1M',
    },
    {
      id: 'eevee',
      emoji: '🦊',
      nameZh: '伊貝',
      nameEn: 'Eevee',
      bg: '#FFE5B4',
      powerZh: '開局必送百變怪萬能卡 🌈',
      powerEn: 'Start with Ditto Rainbow Wild 🌈',
    },
    {
      id: 'snorlax',
      emoji: '💤',
      nameZh: '卡比獸',
      nameEn: 'Snorlax',
      bg: '#D0E8F2',
      powerZh: '開局送 1 張「守住！Protect」🛡️',
      powerEn: 'Start with a Protect! 🛡️',
    },
  ];

  const MYSTERY_EVENTS = [
    {
      id: 'money_rain',
      emoji: '🪙',
      nameZh: '喵喵怪撒金幣！',
      nameEn: 'Meowth Coin Rain!',
      descZh: '全場每位訓練家免費獲得 $2M 寶可幣！',
      descEn: 'Every Trainer gets $2M Poké Coins in their Bank!',
    },
    {
      id: 'wind_swap',
      emoji: '🌪️',
      nameZh: '比比鳥烈暴風！',
      nameEn: 'Pidgeot Gust Swap!',
      descZh: '每人隨機傳 1 張手牌俾下一位訓練家！',
      descEn: 'Everyone passes 1 random hand card to the next Trainer!',
    },
    {
      id: 'half_rent',
      emoji: '💤',
      nameZh: '卡比獸午睡日！',
      nameEn: 'Snorlax Nap Day!',
      descZh: '今輪所有道館挑戰費一律半價（最少 $1M）！',
      descEn: 'All Gym Rent is HALF PRICE this round (min $1M)!',
    },
    {
      id: 'lucky_draw',
      emoji: '🎁',
      nameZh: '大木博士派禮物！',
      nameEn: 'Prof. Oak Gift Drop!',
      descZh: '全場每位訓練家即刻免費抽多 1 張牌！',
      descEn: 'Every Trainer immediately draws 1 bonus card!',
    },
    {
      id: 'turbo_4',
      emoji: '⚡',
      nameZh: '比卡超電光一閃！',
      nameEn: 'Pikachu Quick Attack!',
      descZh: '今輪每人每回合可以出 4 張牌（⚡⚡⚡⚡）！',
      descEn: 'Every Trainer gets 4 plays per turn this round!',
    },
  ];

  const REACTION_EMOJIS = ['⚡', '🔴', '😂', '😱', '🔥', '🛡️', '🎉', '💸'];

  const COLOR_SETS = {
    brown: {
      id: 'brown',
      nameZh: '岩石系',
      nameEn: 'Rock Type',
      hex: '#9C6644',
      light: '#EDE0D4',
      emoji: '🪨',
      needed: 2,
      rent: [1, 2],
      canBuild: true,
    },
    lightblue: {
      id: 'lightblue',
      nameZh: '水系',
      nameEn: 'Water Type',
      hex: '#00B4D8',
      light: '#E0F7FF',
      emoji: '💧',
      needed: 3,
      rent: [1, 2, 3],
      canBuild: true,
    },
    pink: {
      id: 'pink',
      nameZh: '妖精系',
      nameEn: 'Fairy Type',
      hex: '#F72585',
      light: '#FFE3F1',
      emoji: '🎀',
      needed: 3,
      rent: [1, 2, 4],
      canBuild: true,
    },
    orange: {
      id: 'orange',
      nameZh: '火系',
      nameEn: 'Fire Type',
      hex: '#FB8500',
      light: '#FFF0D6',
      emoji: '🔥',
      needed: 3,
      rent: [1, 3, 5],
      canBuild: true,
    },
    red: {
      id: 'red',
      nameZh: '電系',
      nameEn: 'Electric Type',
      hex: '#E63946',
      light: '#FFE2E5',
      emoji: '⚡',
      needed: 3,
      rent: [2, 3, 6],
      canBuild: true,
    },
    yellow: {
      id: 'yellow',
      nameZh: '超能系',
      nameEn: 'Psychic Type',
      hex: '#FFB703',
      light: '#FFF8D6',
      emoji: '✨',
      needed: 3,
      rent: [2, 4, 6],
      canBuild: true,
    },
    green: {
      id: 'green',
      nameZh: '草系',
      nameEn: 'Grass Type',
      hex: '#2DC653',
      light: '#DCFCE7',
      emoji: '🌿',
      needed: 3,
      rent: [2, 4, 7],
      canBuild: true,
    },
    darkblue: {
      id: 'darkblue',
      nameZh: '龍系',
      nameEn: 'Dragon Type',
      hex: '#3A0CA3',
      light: '#E8E0FF',
      emoji: '🐉',
      needed: 2,
      rent: [3, 8],
      canBuild: true,
    },
    railroad: {
      id: 'railroad',
      nameZh: '精靈球',
      nameEn: 'Poké Balls',
      hex: '#D62828',
      light: '#FFE8E8',
      emoji: '🔴',
      needed: 4,
      rent: [1, 2, 3, 4],
      canBuild: false,
    },
    utility: {
      id: 'utility',
      nameZh: '聯盟設施',
      nameEn: 'Poké Centers',
      hex: '#3B82F6',
      light: '#DBEAFE',
      emoji: '🏥',
      needed: 2,
      rent: [1, 2],
      canBuild: false,
    },
  };

  function createDeck(options = {}) {
    let uid = 1;
    const deck = [];
    const push = (card, count = 1) => {
      for (let i = 0; i < count; i++) {
        deck.push({ ...card, uid: `c_${uid++}` });
      }
    };

    // 1. Money Cards (20) - Poké Coins
    const moneySpecs = [
      { value: 1, count: 6, emoji: '🪙', bg: '#FFF8DC', accent: '#E9C46A' },
      { value: 2, count: 5, emoji: '💵', bg: '#FFE5EC', accent: '#FF758F' },
      { value: 3, count: 3, emoji: '💸', bg: '#E0F7FA', accent: '#00B4D8' },
      { value: 4, count: 3, emoji: '💰', bg: '#E8F5E9', accent: '#52B788' },
      { value: 5, count: 2, emoji: '💎', bg: '#F3E8FF', accent: '#9D4EDD' },
      { value: 10, count: 1, emoji: '👑', bg: '#FFF3BF', accent: '#F59F00' },
    ];
    for (const m of moneySpecs) {
      push(
        {
          type: 'money',
          value: m.value,
          nameZh: `$${m.value}M 寶可幣`,
          nameEn: `$${m.value}M Poké Coin`,
          descZh: `存入銀行，用來俾道館挑戰費！`,
          descEn: `Put in your Bank to pay Gym Rent!`,
          emoji: m.emoji,
          bg: m.bg,
          accent: m.accent,
        },
        m.count
      );
    }

    // 2. Property Cards (28) - Pokémon & Gyms across 10 Elemental Types
    const properties = [
      // Brown - Rock (2)
      { color: 'brown', value: 1, nameZh: '小拳石山洞', nameEn: 'Geodude Cave', emoji: '🪨' },
      { color: 'brown', value: 1, nameZh: '大岩蛇道館', nameEn: 'Onix Gym', emoji: '⛰️' },
      // Light Blue - Water (3)
      { color: 'lightblue', value: 1, nameZh: '車厘龜沙灘', nameEn: 'Squirtle Beach', emoji: '🐢' },
      { color: 'lightblue', value: 1, nameZh: '可達鴨池塘', nameEn: 'Psyduck Pond', emoji: '🦆' },
      { color: 'lightblue', value: 1, nameZh: '華藍水系道館', nameEn: 'Cerulean Gym', emoji: '🌊' },
      // Pink - Fairy (3)
      { color: 'pink', value: 2, nameZh: '波波球舞台', nameEn: 'Jigglypuff Stage', emoji: '🎤' },
      { color: 'pink', value: 2, nameZh: '皮皮月亮山', nameEn: 'Clefairy Moon', emoji: '🌙' },
      { color: 'pink', value: 2, nameZh: '仙子伊貝花園', nameEn: 'Sylveon Garden', emoji: '🎀' },
      // Orange - Fire (3)
      { color: 'orange', value: 2, nameZh: '小火龍火山', nameEn: 'Charmander Peak', emoji: '🔥' },
      { color: 'orange', value: 2, nameZh: '卡蒂狗營地', nameEn: 'Growlithe Camp', emoji: '🐕' },
      { color: 'orange', value: 2, nameZh: '噴火龍峽谷', nameEn: 'Charizard Valley', emoji: '🌋' },
      // Red - Electric (3)
      { color: 'red', value: 3, nameZh: '比卡超樂園', nameEn: 'Pikachu Park', emoji: '⚡' },
      { color: 'red', value: 3, nameZh: '雷丘發電塔', nameEn: 'Raichu Tower', emoji: '🔋' },
      { color: 'red', value: 3, nameZh: '枯葉電系道館', nameEn: 'Vermilion Gym', emoji: '🌩️' },
      // Yellow - Psychic (3)
      { color: 'yellow', value: 3, nameZh: '凱西魔法屋', nameEn: 'Abra Magic', emoji: '🔮' },
      { color: 'yellow', value: 3, nameZh: '呆呆獸海岸', nameEn: 'Slowpoke Bay', emoji: '🐚' },
      { color: 'yellow', value: 3, nameZh: '超夢秘密基地', nameEn: 'Mewtwo Lab', emoji: '🧬' },
      // Green - Grass (3)
      { color: 'green', value: 4, nameZh: '奇異種子森林', nameEn: 'Bulbasaur Woods', emoji: '🌱' },
      { color: 'green', value: 4, nameZh: '妙蛙花溫室', nameEn: 'Venusaur Park', emoji: '🌺' },
      { color: 'green', value: 4, nameZh: '玉虹草系道館', nameEn: 'Celadon Gym', emoji: '🌿' },
      // Dark Blue - Dragon (2)
      { color: 'darkblue', value: 4, nameZh: '迷你龍瀑布', nameEn: 'Dratini Falls', emoji: '🌀' },
      { color: 'darkblue', value: 4, nameZh: '快龍天空神殿', nameEn: 'Dragonite Temple', emoji: '🐉' },
      // Railroad - Poké Balls (4)
      { color: 'railroad', value: 2, nameZh: '紅白精靈球', nameEn: 'Poké Ball', emoji: '🔴' },
      { color: 'railroad', value: 2, nameZh: '藍白超級球', nameEn: 'Great Ball', emoji: '🔵' },
      { color: 'railroad', value: 2, nameZh: '黑黃高級球', nameEn: 'Ultra Ball', emoji: '🟡' },
      { color: 'railroad', value: 2, nameZh: '紫色大師球', nameEn: 'Master Ball', emoji: '🟣' },
      // Utility - Facilities (2)
      { color: 'utility', value: 2, nameZh: '精靈中心', nameEn: 'Pokémon Center', emoji: '🏥' },
      { color: 'utility', value: 2, nameZh: '友好商店', nameEn: 'Poké Mart', emoji: '🏪' },
    ];
    for (const p of properties) {
      const setInfo = COLOR_SETS[p.color];
      push({
        type: 'property',
        color: p.color,
        colors: [p.color],
        value: p.value,
        nameZh: p.nameZh,
        nameEn: p.nameEn,
        descZh: `集齊 ${setInfo.needed} 張${setInfo.nameZh}就收服完整道館！`,
        descEn: `Collect ${setInfo.needed} ${setInfo.nameEn} cards to complete the Gym!`,
        emoji: p.emoji,
      });
    }

    // 3. Property Wildcards (11) - Eevee Dual-Type & Ditto Rainbow Wild
    const wilds = [
      { colors: ['brown', 'lightblue'], value: 1, count: 1 },
      { colors: ['pink', 'orange'], value: 2, count: 2 },
      { colors: ['red', 'yellow'], value: 3, count: 2 },
      { colors: ['green', 'darkblue'], value: 4, count: 1 },
      { colors: ['green', 'railroad'], value: 4, count: 1 },
      { colors: ['lightblue', 'railroad'], value: 4, count: 1 },
      { colors: ['utility', 'railroad'], value: 2, count: 1 },
      { colors: Object.keys(COLOR_SETS), value: 0, count: 2, isRainbow: true },
    ];
    for (const w of wilds) {
      const isRainbow = !!w.isRainbow;
      const c1 = COLOR_SETS[w.colors[0]];
      const c2 = COLOR_SETS[w.colors[1]];
      push(
        {
          type: 'wildcard',
          color: w.colors[0],
          colors: w.colors,
          isRainbow,
          value: w.value,
          nameZh: isRainbow ? '百變怪萬能卡' : `${c1.nameZh}/${c2.nameZh} 伊貝進化`,
          nameEn: isRainbow ? 'Ditto Rainbow Wild' : `${c1.nameEn}/${c2.nameEn} Wild`,
          descZh: isRainbow
            ? '百變怪可以變身做任何屬性！(唔可以入銀行)'
            : `可以隨時切換做${c1.nameZh}或者${c2.nameZh}！`,
          descEn: isRainbow
            ? 'Ditto transforms into ANY Elemental Type!'
            : `Flip between ${c1.nameEn} or ${c2.nameEn} anytime on your turn!`,
          emoji: isRainbow ? '🌈' : '🦊',
        },
        w.count
      );
    }

    // 4. Action Cards (34) - Pokémon Moves & Items
    push(
      {
        type: 'action',
        action: 'pass_go',
        value: 1,
        nameZh: '精靈中心補血！抽2張',
        nameEn: 'Poké Center (Draw 2)',
        descZh: '去精靈中心休息，即刻再抽 2 張新牌！',
        descEn: 'Rest at Poké Center and draw 2 extra cards!',
        emoji: '🏥',
        accent: '#06D6A0',
        bg: '#E6FCF5',
      },
      10
    );
    push(
      {
        type: 'action',
        action: 'deal_breaker',
        value: 5,
        nameZh: '大師球！超級收服王！',
        nameEn: 'Master Ball (Deal Breaker)',
        descZh: '拋出大師球！直接搶走對手一整套完整道館！',
        descEn: 'Throw a Master Ball! Steal a COMPLETE Gym set!',
        emoji: '🟣',
        accent: '#7209B7',
        bg: '#F3E8FF',
      },
      2
    );
    push(
      {
        type: 'action',
        action: 'sly_deal',
        value: 3,
        nameZh: '火箭兵團偷襲！',
        nameEn: 'Team Rocket (Sly Deal)',
        descZh: '偷走對手 1 張未成套嘅寶可夢！',
        descEn: 'Steal 1 Pokémon (not in a full Gym) from an opponent!',
        emoji: '🚀',
        accent: '#F77F00',
        bg: '#FFF3E0',
      },
      3
    );
    push(
      {
        type: 'action',
        action: 'forced_deal',
        value: 3,
        nameZh: '連線交換精靈！',
        nameEn: 'Link Trade (Forced Deal)',
        descZh: '用你 1 張寶可夢同對手強制交換 1 張！',
        descEn: 'Swap 1 of your Pokémon with 1 opponent Pokémon!',
        emoji: '🔄',
        accent: '#0096C7',
        bg: '#E0F7FA',
      },
      3
    );
    push(
      {
        type: 'action',
        action: 'debt_collector',
        value: 3,
        nameZh: '喵喵怪聚寶功 $5M',
        nameEn: 'Meowth Pay Day ($5M)',
        descZh: '揀 1 位對手即刻俾你 $5M 寶可幣！',
        descEn: 'Pick 1 Trainer to pay you $5M Poké Coins!',
        emoji: '🪙',
        accent: '#D62828',
        bg: '#FFE5E5',
      },
      3
    );
    push(
      {
        type: 'action',
        action: 'birthday',
        value: 2,
        nameZh: '比卡超開派對！',
        nameEn: 'Pikachu Party ($2M)',
        descZh: '所有訓練家每人送你 $2M 寶可幣禮物！',
        descEn: 'Every Trainer pays you $2M Poké Coins!',
        emoji: '🎂',
        accent: '#FF4D6D',
        bg: '#FFE5EC',
      },
      3
    );
    push(
      {
        type: 'action',
        action: 'just_say_no',
        value: 4,
        nameZh: '守住！Protect！',
        nameEn: 'Protect! (Just Say No)',
        descZh: '使出「守住」保護罩！隨時擋住對手嘅攻擊！',
        descEn: 'Use Protect! Cancel an action card played against you!',
        emoji: '🛡️',
        accent: '#3B4CCA',
        bg: '#E0E7FF',
      },
      3
    );
    push(
      {
        type: 'action',
        action: 'double_rent',
        value: 1,
        nameZh: '效果絕佳！租金 x2',
        nameEn: 'Super Effective! (x2 Rent)',
        descZh: '同道館收租牌一齊出，收費即刻變兩倍！',
        descEn: 'Play with a Gym Rent card to DOUBLE the rent!',
        emoji: '⚡',
        accent: '#FF9F1C',
        bg: '#FFF3BF',
      },
      2
    );
    push(
      {
        type: 'action',
        action: 'house',
        value: 3,
        nameZh: '升級道館徽章',
        nameEn: 'Gym Badge (+$3M)',
        descZh: '放喺完整屬性上升級做道館，收租 +$3M！',
        descEn: 'Place on a complete set to add +$3M rent!',
        emoji: '🏟️',
        accent: '#2A9D8F',
        bg: '#E6FCF5',
      },
      3
    );
    push(
      {
        type: 'action',
        action: 'hotel',
        value: 4,
        nameZh: '升級四天王冠軍館',
        nameEn: 'Champion League (+$4M)',
        descZh: '放喺已有道館嘅屬性上，收租再 +$4M！',
        descEn: 'Place on a set with a Gym Badge for +$4M more rent!',
        emoji: '🏆',
        accent: '#E76F51',
        bg: '#FFE8E0',
      },
      2
    );

    // 5. Rent Cards (13) - Elemental Gym Battle Rent
    const dualRents = [
      ['brown', 'lightblue'],
      ['pink', 'orange'],
      ['red', 'yellow'],
      ['green', 'darkblue'],
      ['railroad', 'utility'],
    ];
    for (const pair of dualRents) {
      const c1 = COLOR_SETS[pair[0]];
      const c2 = COLOR_SETS[pair[1]];
      push(
        {
          type: 'rent',
          colors: pair,
          isWildRent: false,
          value: 1,
          nameZh: `道館挑戰！${c1.nameZh}/${c2.nameZh}`,
          nameEn: `Gym Battle: ${c1.nameEn}/${c2.nameEn}`,
          descZh: `向所有訓練家收${c1.nameZh}或${c2.nameZh}道館挑戰費！`,
          descEn: `Charge ALL Trainers rent for ${c1.nameEn} or ${c2.nameEn}!`,
          emoji: '📣',
          accent: c1.hex,
          bg: '#FFF9DB',
        },
        2
      );
    }
    push(
      {
        type: 'rent',
        colors: Object.keys(COLOR_SETS),
        isWildRent: true,
        value: 3,
        nameZh: '全屬性道館收租！',
        nameEn: 'Champion Wild Rent',
        descZh: '揀 1 位訓練家，收你任何一種屬性道館嘅租金！',
        descEn: 'Charge 1 Trainer rent for ANY Elemental Type you own!',
        emoji: '🌈',
        accent: '#8338EC',
        bg: '#F3E8FF',
      },
      3
    );

    // 6. Optional Expansion Pack Cards (9 cards)
    if (options.expansionMode) {
      push(
        {
          type: 'action',
          action: 'jail',
          isExpansion: true,
          value: 3,
          nameZh: '胖丁催眠曲（暫停）',
          nameEn: 'Jigglypuff Sing (Skip)',
          descZh: '揀 1 位對手催眠，令佢下個回合跳過！💤',
          descEn: 'Put 1 opponent to sleep — they skip their next turn! 💤',
          emoji: '💤',
          accent: '#FF6B9D',
          bg: '#FFE3F1',
        },
        2
      );
      push(
        {
          type: 'action',
          action: 'free_parking',
          isExpansion: true,
          value: 2,
          nameZh: '免費泊車尋寶！',
          nameEn: 'Free Parking Treasure',
          descZh: '直接從棄牌堆執返最頂 2 張牌入手牌（唔夠就抽牌）！🅿️',
          descEn: 'Grab the top 2 cards from the Discard Pile into your hand! 🅿️',
          emoji: '🅿️',
          accent: '#0096C7',
          bg: '#E0F7FA',
        },
        2
      );
      push(
        {
          type: 'action',
          action: 'chance',
          isExpansion: true,
          value: 2,
          nameZh: '大木博士神秘機會！',
          nameEn: 'Prof. Oak Chance!',
          descZh: '隨機觸發超正驚喜（+$4M、抽3張、全場收$2M、或送百變怪🌈）！',
          descEn: 'Trigger a random surprise (+$4M, Draw 3, Collect $2M, or Ditto 🌈)!',
          emoji: '❓',
          accent: '#F59F00',
          bg: '#FFF3BF',
        },
        3
      );
      push(
        {
          type: 'action',
          action: 'reflect',
          isExpansion: true,
          value: 4,
          nameZh: '果然翁反彈鏡！',
          nameEn: 'Wobbuffet Reflect!',
          descZh: '將對手打向你嘅收租／追數／催眠直接反彈返俾佢！🪞',
          descEn: 'Bounce an opponent attack or rent RIGHT BACK at them! 🪞',
          emoji: '🪞',
          accent: '#3A86FF',
          bg: '#DBEAFE',
        },
        2
      );
    }

    return deck;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  return {
    AVATARS,
    MYSTERY_EVENTS,
    REACTION_EMOJIS,
    COLOR_SETS,
    createDeck,
    shuffle,
  };
});
