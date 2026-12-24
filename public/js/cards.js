// Shared Card Definitions, Color Sets, Avatars & Cartoon Art (Browser + Node.js)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MD_CARDS = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  const AVATARS = [
    {
      id: 'cat',
      emoji: '🐱',
      nameZh: '貓咪小富翁',
      nameEn: 'Kitty Rich',
      bg: '#FFE5B4',
      powerZh: '開局銀行免費多 $3M',
      powerEn: 'Start with +$3M in Bank',
    },
    {
      id: 'dog',
      emoji: '🐶',
      nameZh: '狗狗大亨',
      nameEn: 'Puppy Boss',
      bg: '#FFD6E0',
      powerZh: '銀行少過 $3M 每回合送 $1M',
      powerEn: '+$1M allowance if Bank < $3M',
    },
    {
      id: 'panda',
      emoji: '🐼',
      nameZh: '熊貓店長',
      nameEn: 'Panda Shop',
      bg: '#D8F3DC',
      powerZh: '手牌上限提升到 9 張',
      powerEn: 'Hand limit increased to 9',
    },
    {
      id: 'fox',
      emoji: '🦊',
      nameZh: '狐狸精明鬼',
      nameEn: 'Foxy Clever',
      bg: '#FFDAC1',
      powerZh: '偷地／追數額外抽 1 張牌',
      powerEn: 'Draw +1 on Sly/Forced/Debt',
    },
    {
      id: 'rabbit',
      emoji: '🐰',
      nameZh: '兔仔店長',
      nameEn: 'Bunny Star',
      bg: '#E2D4FF',
      powerZh: '經過起點多抽 1 張 (共3張)',
      powerEn: 'Pass Go draws 3 cards',
    },
    {
      id: 'dino',
      emoji: '🦖',
      nameZh: '恐龍地主',
      nameEn: 'Dino King',
      bg: '#C7F9CC',
      powerZh: '每次收租自動 +$1M',
      powerEn: 'All Rent charges get +$1M',
    },
    {
      id: 'unicorn',
      emoji: '🦄',
      nameZh: '獨角獸公主',
      nameEn: 'Uni Sparkle',
      bg: '#FDE2FF',
      powerZh: '開局必送彩虹萬能地契 🌈',
      powerEn: 'Start with a Rainbow Wild 🌈',
    },
    {
      id: 'frog',
      emoji: '🐸',
      nameZh: '青蛙大隊長',
      nameEn: 'Froggy Chief',
      bg: '#CAF0F8',
      powerZh: '開局送 1 張 Just Say No 🛑',
      powerEn: 'Start with a Just Say No 🛑',
    },
  ];

  const MYSTERY_EVENTS = [
    {
      id: 'money_rain',
      emoji: '🌧️',
      nameZh: '天降利是雨！',
      nameEn: 'Money Rain!',
      descZh: '全場每人銀行免費獲得 $2M 利是！',
      descEn: 'Everyone gets a free $2M bonus in their Bank!',
    },
    {
      id: 'wind_swap',
      emoji: '🌪️',
      nameZh: '開心大風吹！',
      nameEn: 'Card Wind Swap!',
      descZh: '每人隨機傳 1 張手牌俾下一位玩家！',
      descEn: 'Everyone passes 1 random hand card to the next player!',
    },
    {
      id: 'half_rent',
      emoji: '🎈',
      nameZh: '租金半價日！',
      nameEn: 'Half-Price Rent Day!',
      descZh: '今輪所有收租一律半價（最少 $1M）！',
      descEn: 'All Rent is HALF PRICE this round (min $1M)!',
    },
    {
      id: 'lucky_draw',
      emoji: '🎁',
      nameZh: '幸運禮物派送！',
      nameEn: 'Lucky Gift Draw!',
      descZh: '全場每位玩家即刻免費抽多 1 張牌！',
      descEn: 'Every player immediately draws 1 bonus card!',
    },
    {
      id: 'turbo_4',
      emoji: '⚡',
      nameZh: '超級加速回合！',
      nameEn: 'Turbo 4-Move Round!',
      descZh: '今輪每人每回合可以出 4 張牌（⚡⚡⚡⚡）！',
      descEn: 'Everyone gets 4 plays per turn this round!',
    },
  ];

  const REACTION_EMOJIS = ['😂', '😱', '🎉', '😤', '🥹', '👍', '🔥', '💸'];

  const COLOR_SETS = {
    brown: {
      id: 'brown',
      nameZh: '啡色',
      nameEn: 'Brown',
      hex: '#9C6644',
      light: '#EDE0D4',
      emoji: '🥐',
      needed: 2,
      rent: [1, 2],
      canBuild: true,
    },
    lightblue: {
      id: 'lightblue',
      nameZh: '淺藍',
      nameEn: 'Light Blue',
      hex: '#4CC9F0',
      light: '#E0F7FF',
      emoji: '🎠',
      needed: 3,
      rent: [1, 2, 3],
      canBuild: true,
    },
    pink: {
      id: 'pink',
      nameZh: '粉紅',
      nameEn: 'Pink',
      hex: '#F72585',
      light: '#FFE3F1',
      emoji: '🍬',
      needed: 3,
      rent: [1, 2, 4],
      canBuild: true,
    },
    orange: {
      id: 'orange',
      nameZh: '橙色',
      nameEn: 'Orange',
      hex: '#FB8500',
      light: '#FFF0D6',
      emoji: '🦁',
      needed: 3,
      rent: [1, 3, 5],
      canBuild: true,
    },
    red: {
      id: 'red',
      nameZh: '紅色',
      nameEn: 'Red',
      hex: '#E63946',
      light: '#FFE2E5',
      emoji: '🎡',
      needed: 3,
      rent: [2, 3, 6],
      canBuild: true,
    },
    yellow: {
      id: 'yellow',
      nameZh: '黃色',
      nameEn: 'Yellow',
      hex: '#FFB703',
      light: '#FFF8D6',
      emoji: '🏖️',
      needed: 3,
      rent: [2, 4, 6],
      canBuild: true,
    },
    green: {
      id: 'green',
      nameZh: '綠色',
      nameEn: 'Green',
      hex: '#2DC653',
      light: '#DCFCE7',
      emoji: '🏰',
      needed: 3,
      rent: [2, 4, 7],
      canBuild: true,
    },
    darkblue: {
      id: 'darkblue',
      nameZh: '深藍',
      nameEn: 'Dark Blue',
      hex: '#3A0CA3',
      light: '#E8E0FF',
      emoji: '💎',
      needed: 2,
      rent: [3, 8],
      canBuild: true,
    },
    railroad: {
      id: 'railroad',
      nameZh: '火車站',
      nameEn: 'Railroad',
      hex: '#343A40',
      light: '#E9ECEF',
      emoji: '🚂',
      needed: 4,
      rent: [1, 2, 3, 4],
      canBuild: false,
    },
    utility: {
      id: 'utility',
      nameZh: '水電廠',
      nameEn: 'Utility',
      hex: '#70E000',
      light: '#ECFCCB',
      emoji: '⚡',
      needed: 2,
      rent: [1, 2],
      canBuild: false,
    },
  };

  function createDeck() {
    let uid = 1;
    const deck = [];
    const push = (card, count = 1) => {
      for (let i = 0; i < count; i++) {
        deck.push({ ...card, uid: `c_${uid++}` });
      }
    };

    // 1. Money Cards (20)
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
          nameZh: `$${m.value}M 現金`,
          nameEn: `$${m.value}M Cash`,
          descZh: `存入銀行，用來交租或者起樓！`,
          descEn: `Put in your Bank to pay rent & fees!`,
          emoji: m.emoji,
          bg: m.bg,
          accent: m.accent,
        },
        m.count
      );
    }

    // 2. Property Cards (28)
    const properties = [
      // Brown (2)
      { color: 'brown', value: 1, nameZh: '香噴噴麵包店', nameEn: 'Bakery', emoji: '🥐' },
      { color: 'brown', value: 1, nameZh: '雪糕小木屋', nameEn: 'Ice Cream', emoji: '🍦' },
      // Light Blue (3)
      { color: 'lightblue', value: 1, nameZh: '陽光大公園', nameEn: 'Sunny Park', emoji: '🌳' },
      { color: 'lightblue', value: 1, nameZh: '童話圖書館', nameEn: 'Library', emoji: '📚' },
      { color: 'lightblue', value: 1, nameZh: '夢幻玩具店', nameEn: 'Toy Shop', emoji: '🧸' },
      // Pink (3)
      { color: 'pink', value: 2, nameZh: '彩虹糖果屋', nameEn: 'Candy House', emoji: '🍬' },
      { color: 'pink', value: 2, nameZh: '爆谷電影院', nameEn: 'Cinema', emoji: '🍿' },
      { color: 'pink', value: 2, nameZh: '開心遊樂場', nameEn: 'Arcade', emoji: '🎮' },
      // Orange (3)
      { color: 'orange', value: 2, nameZh: '野生動物園', nameEn: 'Zoo Park', emoji: '🦁' },
      { color: 'orange', value: 2, nameZh: '海底水族館', nameEn: 'Aquarium', emoji: '🐠' },
      { color: 'orange', value: 2, nameZh: '英雄消防局', nameEn: 'Fire Station', emoji: '🚒' },
      // Red (3)
      { color: 'red', value: 3, nameZh: '恐龍博物館', nameEn: 'Dino Museum', emoji: '🦕' },
      { color: 'red', value: 3, nameZh: '天空摩天輪', nameEn: 'Ferris Wheel', emoji: '🎡' },
      { color: 'red', value: 3, nameZh: '太空科學館', nameEn: 'Space Hall', emoji: '🚀' },
      // Yellow (3)
      { color: 'yellow', value: 3, nameZh: '金色陽光灘', nameEn: 'Sunny Beach', emoji: '🏖️' },
      { color: 'yellow', value: 3, nameZh: '滑梯水上樂園', nameEn: 'Water Park', emoji: '🌊' },
      { color: 'yellow', value: 3, nameZh: '超級檸檬茶店', nameEn: 'Lemonade HQ', emoji: '🍋' },
      // Green (3)
      { color: 'green', value: 4, nameZh: '精靈樹屋村', nameEn: 'Treehouse', emoji: '🌲' },
      { color: 'green', value: 4, nameZh: '翡翠植物園', nameEn: 'Botanic Park', emoji: '🌺' },
      { color: 'green', value: 4, nameZh: '綠林大城堡', nameEn: 'Forest Castle', emoji: '🏰' },
      // Dark Blue (2)
      { color: 'darkblue', value: 4, nameZh: '閃亮鑽石廣場', nameEn: 'Diamond Plaza', emoji: '💎' },
      { color: 'darkblue', value: 4, nameZh: '皇家水晶宮殿', nameEn: 'Royal Palace', emoji: '👑' },
      // Railroad (4)
      { color: 'railroad', value: 2, nameZh: '北極快車站', nameEn: 'North Station', emoji: '🚂' },
      { color: 'railroad', value: 2, nameZh: '南島快車站', nameEn: 'South Station', emoji: '🚆' },
      { color: 'railroad', value: 2, nameZh: '日出東站', nameEn: 'East Station', emoji: '🚄' },
      { color: 'railroad', value: 2, nameZh: '晚霞西站', nameEn: 'West Station', emoji: '🚝' },
      // Utility (2)
      { color: 'utility', value: 2, nameZh: '閃電發電廠', nameEn: 'Electric Co.', emoji: '⚡' },
      { color: 'utility', value: 2, nameZh: '清泉自來水廠', nameEn: 'Water Works', emoji: '💧' },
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
        descZh: `集齊 ${setInfo.needed} 張${setInfo.nameZh}物業就成套！`,
        descEn: `Collect ${setInfo.needed} ${setInfo.nameEn} properties for a full set!`,
        emoji: p.emoji,
      });
    }

    // 3. Property Wildcards (11)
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
          nameZh: isRainbow ? '彩虹萬能地契' : `${c1.nameZh}/${c2.nameZh} 萬能地`,
          nameEn: isRainbow ? 'Rainbow Wild' : `${c1.nameEn}/${c2.nameEn} Wild`,
          descZh: isRainbow
            ? '可以當任何顏色嘅物業用！(唔可以入銀行)'
            : `可以隨時切換做${c1.nameZh}或者${c2.nameZh}物業！`,
          descEn: isRainbow
            ? 'Can be used as ANY color property!'
            : `Flip between ${c1.nameEn} or ${c2.nameEn} anytime on your turn!`,
          emoji: isRainbow ? '🌈' : '🃏',
        },
        w.count
      );
    }

    // 4. Action Cards (34)
    push(
      {
        type: 'action',
        action: 'pass_go',
        value: 1,
        nameZh: '經過起點！抽2張',
        nameEn: 'Pass Go',
        descZh: '即刻再抽 2 張新牌！',
        descEn: 'Draw 2 extra cards right now!',
        emoji: '🎁',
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
        nameZh: '超級搶地王！',
        nameEn: 'Deal Breaker',
        descZh: '直接搶走對手一整套完整物業（連屋仔酒店）！',
        descEn: 'Steal a COMPLETE property set from any opponent!',
        emoji: '💥',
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
        nameZh: '偷偷摸地',
        nameEn: 'Sly Deal',
        descZh: '偷走對手 1 張未成套嘅物業！',
        descEn: 'Steal 1 property (not in a full set) from an opponent!',
        emoji: '🦊',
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
        nameZh: '強制換地',
        nameEn: 'Forced Deal',
        descZh: '用你 1 張物業同對手交換 1 張未成套嘅物業！',
        descEn: 'Swap 1 of your properties with 1 opponent property!',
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
        nameZh: '追數專員 $5M',
        nameEn: 'Debt Collector',
        descZh: '揀 1 位對手即刻俾你 $5M！',
        descEn: 'Pick 1 opponent to pay you $5M!',
        emoji: '💰',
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
        nameZh: '今日我生日！',
        nameEn: "It's My Birthday",
        descZh: '所有對手每人送你 $2M 生日利是！',
        descEn: 'Every opponent pays you $2M!',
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
        nameZh: '唔制！Just Say No',
        nameEn: 'Just Say No!',
        descZh: '隨時擋住對手對你出嘅行動牌！',
        descEn: 'Cancel an action card played against you!',
        emoji: '🛑',
        accent: '#EF233C',
        bg: '#FFD6DA',
      },
      3
    );
    push(
      {
        type: 'action',
        action: 'double_rent',
        value: 1,
        nameZh: '租金雙倍！x2',
        nameEn: 'Double The Rent',
        descZh: '同收租牌一齊出，租金即刻變兩倍！',
        descEn: 'Play with a Rent card to DOUBLE the rent!',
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
        nameZh: '起間靚屋仔',
        nameEn: 'House (+$3M)',
        descZh: '擺喺完整物業上面，租金 +$3M！',
        descEn: 'Place on a complete set to add +$3M rent!',
        emoji: '🏠',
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
        nameZh: '起間大酒店',
        nameEn: 'Hotel (+$4M)',
        descZh: '擺喺已有屋仔嘅完整物業上，租金再 +$4M！',
        descEn: 'Place on a set with a House for +$4M more rent!',
        emoji: '🏨',
        accent: '#E76F51',
        bg: '#FFE8E0',
      },
      2
    );

    // 5. Rent Cards (13)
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
          nameZh: `收租！${c1.nameZh}/${c2.nameZh}`,
          nameEn: `Rent: ${c1.nameEn}/${c2.nameEn}`,
          descZh: `向所有對手收${c1.nameZh}或者${c2.nameZh}物業嘅租！`,
          descEn: `Charge ALL players rent for ${c1.nameEn} or ${c2.nameEn}!`,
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
        nameZh: '彩虹萬能收租！',
        nameEn: 'Wild Rent',
        descZh: '揀 1 位對手，收你任何一種顏色物業嘅租！',
        descEn: 'Charge 1 opponent rent for ANY color you own!',
        emoji: '🌈',
        accent: '#8338EC',
        bg: '#F3E8FF',
      },
      3
    );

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
