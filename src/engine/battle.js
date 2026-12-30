/*
 * PKM Battle Engine - singles and doubles (up to 6v6 teams).
 * Pure logic, no DOM. Depends on global PKMTypeChart.
 * Phase 1 scope: stats/IV/nature, damage formula, priority/speed order,
 * accuracy, crit, STAB, burn, weather basics (sun/rain/sand), major status
 * (par/brn/psn/tox/slp/frz), confusion, stat stages, secondary effects,
 * boosts/drain/recoil/heal/multihit from Showdown-style move data,
 * switching, simple AI. Phase 3 adds a curated ability/item set, weather
 * abilities/moves, terrains, entry hazards, screens, Tailwind and Trick Room.
 * Phase 4A adds Mega Evolution, Z-Moves, Dynamax/Gigantamax and Terastallization
 * in singles and doubles.
 */
(function (root) {
  'use strict';
  const { effectiveness } = root.PKMTypeChart || (typeof require !== 'undefined' ? require('./typechart.js') : {});

  const L = root.PKMMoveLifecycle || (typeof require !== 'undefined' ? require('./move-lifecycle.js') : null);
  const NORMAL_ABILITY = root.PKMNormalAbility || (typeof require !== 'undefined' ? require('../../st-bridge/ability-random.js') : null);
  const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
  const BATTLE_STATS = ['atk', 'def', 'spa', 'spd', 'spe', 'accuracy', 'evasion'];
  const NATURES = {
    adamant: ['atk', 'spa'], modest: ['spa', 'atk'], jolly: ['spe', 'spa'], timid: ['spe', 'atk'],
    bold: ['def', 'atk'], calm: ['spd', 'atk'], impish: ['def', 'spa'], careful: ['spd', 'spa'],
    brave: ['atk', 'spe'], quiet: ['spa', 'spe'], relaxed: ['def', 'spe'], sassy: ['spd', 'spe'],
    lonely: ['atk', 'def'], mild: ['spa', 'def'], hasty: ['spe', 'def'], naive: ['spe', 'spd'],
    naughty: ['atk', 'spd'], rash: ['spa', 'spd'], lax: ['def', 'spd'], gentle: ['spd', 'def'],
  };
  const STATUS_NAMES = { par: 'Tê Liệt', brn: 'Bỏng', psn: 'Trúng Độc', tox: 'Kịch Độc', slp: 'Ngủ', frz: 'Đóng Băng' };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clampStage = v => Math.max(-6, Math.min(6, v));
  function stageMult(stage, kind) {
    stage = clampStage(stage);
    if (kind === 'acc') return stage >= 0 ? (3 + stage) / 3 : 3 / (3 - stage);
    if (kind === 'eva') return stage >= 0 ? 3 / (3 + stage) : (3 - stage) / 3;
    return stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage);
  }

  function calcStats(species, level, opts = {}) {
    const ivs = Object.assign({ hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, opts.ivs || {});
    const evs = Object.assign({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, opts.evs || {});
    const nature = (opts.nature || '').toLowerCase();
    const [up, down] = NATURES[nature] || [null, null];
    const out = {};
    for (const k of STAT_KEYS) {
      const base = species.baseStats[k], evQuarter=Math.floor(Math.max(0,Math.min(252,Number(evs[k])||0))/4);
      if (k === 'hp') { out.hp = base === 1 ? 1 : Math.floor(((2 * base + ivs[k] + evQuarter) * level) / 100) + level + 10; continue; }
      let v = Math.floor(((2 * base + ivs[k] + evQuarter) * level) / 100) + 5;
      if (up === k) v = Math.floor(v * 1.1);
      if (down === k) v = Math.floor(v * 0.9);
      out[k] = v;
    }
    return out;
  }

  let DEX = {}, MOVES = {};
  // 数据包里没有描述的“自我替换 / 强制替换 / 无视地面免疫”，在装载数据时补上
  const MOVE_EFFECT_PATCH = {
    voltswitch: { selfSwitch: true }, uturn: { selfSwitch: true }, flipturn: { selfSwitch: true },
    partingshot: { selfSwitch: true }, chillyreception: { selfSwitch: true }, shedtail: { selfSwitch: true },
    teleport: { selfSwitch: true }, batonpass: { selfSwitch: 'copyvolatile' },
    roar: { forceSwitch: true }, whirlwind: { forceSwitch: true },
    dragontail: { forceSwitch: true }, circlethrow: { forceSwitch: true },
    thousandarrows: { ignoreImmunity: { Ground: true } }, thousandwaves: { ignoreImmunity: { Ground: true } },
  };
  function setData(dex, moves) {
    DEX = dex || {}; MOVES = moves || {};
    for (const [id, extra] of Object.entries(PS_DATA?.moves || {})) if (MOVES[id]) for (const [k, v] of Object.entries(extra)) if (!(k in MOVES[id])) MOVES[id][k] = v;
    for (const [id, extra] of Object.entries(MOVE_EFFECT_PATCH)) if (MOVES[id]) Object.assign(MOVES[id], extra);
  }
  const normId = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  // Unknown is deliberately not genderless and cannot satisfy a move that
  // requires two explicitly known, opposite sexes. Works without the UI module.
  function battleGender(value) {
    const s=String(value??'').trim().toLowerCase();
    if(['m','male','♂','đực','nam'].includes(s))return 'M';
    if(['f','female','♀','cái','nữ'].includes(s))return 'F';
    if(['n','genderless','neuter','vô tính','không'].includes(s))return 'N';
    return null;
  }
  const oppositeGenders=(a,b)=>{const x=battleGender(a?.gender),y=battleGender(b?.gender);return (x==='M'&&y==='F')||(x==='F'&&y==='M');};
  const MECH = root.PKMMechanics || null;
  const TYPE_ITEMS = MECH?.TYPE_ITEMS || {};
  // Showdown literal move fields + breakable ability list (generated, MIT) and per-move scripts.
  const PS_DATA = root.PKMPSMoveData || (typeof require !== 'undefined' ? require('./ps-move-data.js') : null);
  const BREAKABLE = new Set(PS_DATA?.breakableAbilities || []);
  const SCRIPTS_API = root.PKMMoveScripts || (typeof require !== 'undefined' ? require('./move-scripts.js') : null);
  // Mold Breaker / Teravolt / Turboblaze and ignoreAbility moves: the current target's breakable ability is ignored.
  const abilityId = p => {
    if (!p || p._abilitySuppressed) return '';
    const id = normId(p.ability || '');
    return p._battle && p._battle._moldTarget === p && BREAKABLE.has(id) ? '' : id;
  };
  const itemId = p => normId(p?.item || '');
  // Keep raw held-item identity for theft/Knock Off. Passive effects must also
  // obey Klutz, Embargo and Magic Room (PS Pokemon.ignoringItem / hasItem).
  const activeItemId = p => p?.volatile?.embargo || p?._battle?.field?.magicRoom > 0 || abilityId(p) === 'klutz' ? '' : itemId(p);
  const hasAbility = (p, ...ids) => ids.includes(abilityId(p));
  const sheerForceApplies = (p, move) => hasAbility(p, 'sheerforce') && !!(move?.secondary || move?.secondaries?.length);
  const bypassesSubstitute = (p, move) => !!(move?.flags?.sound || move?.flags?.bypasssub || hasAbility(p, 'infiltrator'));
  const STAT_LABELS = { atk: 'Công', def: 'Thủ', spa: 'Công ĐB', spd: 'Thủ ĐB', spe: 'Tốc Độ', accuracy: 'Chính Xác', evasion: 'Né Tránh' };
  const PINCH_ABILITIES = { Fire: 'blaze', Water: 'torrent', Grass: 'overgrow', Bug: 'swarm' };
  const S = SCRIPTS_API ? SCRIPTS_API.create({ hasAbility, abilityId, itemId, isGrounded: p => isGrounded(p), effStat: (p, k) => effStat(p, k),
    effectiveness: (t, types) => effectiveness(t, types), normId, moves: () => MOVES, dex: () => DEX }) : null;
  const umbrellaWeather = (battle, p) => (battle && ['sun', 'rain'].includes(battle.weather) && itemId(p) === 'utilityumbrella') ? null : battle?.weather;
  const MOLD_ABILITIES = ['moldbreaker', 'teravolt', 'turboblaze'];
  const STATUS_BY_ABILITY = { static: 'par', flamebody: 'brn', poisonpoint: 'psn' };
  const newSideField = () => ({ stealthrock: false, spikes: 0, toxicspikes: 0, stickyweb: false, reflect: 0, lightscreen: 0, auroraveil: 0, tailwind: 0, safeguard: 0, wideguard: false, quickguard: false, matblock: false });

  // 千箭齐发 / 千波激荡：数据里带 ignoreImmunity，可以打中飞行系与飘浮特性
  const ignoresImmunity = (move, type) => !!move && (move.ignoreImmunity === true
    || !!(move.ignoreImmunity && type && move.ignoreImmunity[type]));
  function isGrounded(p) {
    if (!p) return false;
    if (p._battle?.field?.gravity > 0) return true;
    if (p.volatile?.smackdown || p.volatile?.ingrain) return true;   // 被击落 / 扎根
    if (p.volatile?.magnetrise || p.volatile?.telekinesis) return false; // 电磁飘浮 / 念力挪移
    return !p.types?.includes('Flying') && abilityId(p) !== 'levitate';
  }
  const MAJOR_STATUSES = new Set(['par', 'brn', 'psn', 'tox', 'slp', 'frz']);
  function statusImmunityReason(p, status, battle = p?._battle) {
    const st = String(status || '').toLowerCase(), ab = abilityId(p), types = p?.types || [];
    if (!MAJOR_STATUSES.has(st)) return 'invalid';
    if (st === 'slp' && L?.preventsSleep(battle)) return 'uproar';
    const abilityBlocked = (st === 'brn' && ab === 'waterveil') || (st === 'par' && ab === 'limber')
      || (st === 'slp' && ['insomnia', 'vitalspirit'].includes(ab)) || (['psn', 'tox'].includes(st) && ab === 'immunity')
      || (st === 'frz' && ab === 'magmaarmor') || ab === 'purifyingsalt' || ab === 'comatose'
      || (st === 'slp' && ab === 'leafguard' && battle?.weather === 'sun');
    if (abilityBlocked) return 'ability';
    if ((st === 'brn' && types.includes('Fire')) || (st === 'frz' && types.includes('Ice'))
      || (st === 'par' && types.includes('Electric')) || (['psn', 'tox'].includes(st) && (types.includes('Poison') || types.includes('Steel')))) return 'type';
    if (battle && isGrounded(p)) {
      if (battle.field?.terrain === 'misty') return 'misty';
      if (battle.field?.terrain === 'electric' && st === 'slp') return 'electric';
    }
    return null;
  }

  function battleStat(p, key, opts = {}) {
    let stage = opts.ignoreStages ? 0 : (p.stages[key] || 0);
    if (opts.crit) stage = opts.isAttackStat ? Math.max(stage, 0) : Math.min(stage, 0);
    let v = p.stats[key] * stageMult(stage, key === 'accuracy' ? 'acc' : key === 'evasion' ? 'eva' : undefined);
    const battle = p._battle;
    if (key === 'atk') {
      if (hasAbility(p, 'hugepower', 'purepower')) v *= 2;
      if (hasAbility(p, 'hustle')) v *= 1.5;
      if (hasAbility(p, 'guts') && p.status) v *= 1.5;
      if (hasAbility(p, 'defeatist') && p.hp <= p.maxHp / 2) v *= 0.5;
      if (itemId(p) === 'choiceband') v *= 1.5;
      if (itemId(p) === 'lightball' && p.speciesId === 'pikachu') v *= 2;
    }
    if (key === 'def') {
      if (hasAbility(p, 'furcoat')) v *= 2;
      if (hasAbility(p, 'marvelscale') && p.status) v *= 1.5;
      if (hasAbility(p, 'grassypelt') && battle?.field?.terrain === 'grassy' && isGrounded(p)) v *= 1.5;
      if (battle?.weather === 'snow' && p.types.includes('Ice')) v *= 1.5;
    }
    if (key === 'spa') {
      if (hasAbility(p, 'defeatist') && p.hp <= p.maxHp / 2) v *= 0.5;
      if (hasAbility(p, 'solarpower') && battle?.weather === 'sun') v *= 1.5;
      if (itemId(p) === 'choicespecs') v *= 1.5;
      if (itemId(p) === 'lightball' && p.speciesId === 'pikachu') v *= 2;
    }
    if (key === 'spd') {
      if (battle?.weather === 'sand' && p.types.includes('Rock')) v *= 1.5;
    }
    if (key === 'spe') {
      if (p.status === 'par' && !hasAbility(p, 'quickfeet')) v *= 0.5;
      if (hasAbility(p, 'quickfeet') && p.status) v *= 1.5;
      if (battle?.weather === 'rain' && hasAbility(p, 'swiftswim')) v *= 2;
      if (battle?.weather === 'sun' && hasAbility(p, 'chlorophyll')) v *= 2;
      if (battle?.weather === 'sand' && hasAbility(p, 'sandrush')) v *= 2;
      if (battle?.weather === 'snow' && hasAbility(p, 'slushrush')) v *= 2;
      if (itemId(p) === 'choicescarf') v *= 1.5;
      if (battle?.field?.sides?.[p._side]?.tailwind > 0) v *= 2;
      if (battle?.field?.sides?.[p._side]?.swamp > 0) v *= 0.25;
    }
    return Math.max(1, Math.floor(v));
  }

  function abilityMoveInteraction(attacker, defender, move) {
    if (!move || !defender || defender === attacker) return null;
    if (['self', 'allySide', 'foeSide', 'all'].includes(move.target)) return null;
    if (move.flags?.sound && hasAbility(defender, 'soundproof')) return { kind: 'immune', label: 'Cách Âm' };
    if (move.flags?.bullet && hasAbility(defender, 'bulletproof')) return { kind: 'immune', label: 'Chống Đạn' };
    const t = move.type;
    if (t === 'Ground' && (move.basePower || move.ohko || move.category !== 'Status') && hasAbility(defender, 'levitate') && !(defender._battle?.field?.gravity > 0)) return { kind: 'immune', label: 'Lơ Lửng' };
    if (t === 'Fire' && hasAbility(defender, 'flashfire')) return { kind: 'flashfire', label: 'Bắt Lửa' };
    if (t === 'Electric' && hasAbility(defender, 'voltabsorb')) return { kind: 'heal', label: 'Tích Điện' };
    if (t === 'Electric' && hasAbility(defender, 'lightningrod')) return { kind: 'boost', boosts: { spa: 1 }, label: 'Cột Thu Lôi' };
    if (t === 'Electric' && hasAbility(defender, 'motordrive')) return { kind: 'boost', boosts: { spe: 1 }, label: 'Động Cơ Điện' };
    if (t === 'Water' && hasAbility(defender, 'waterabsorb', 'dryskin')) return { kind: 'heal', label: 'Trữ Nước' };
    if (t === 'Water' && hasAbility(defender, 'stormdrain')) return { kind: 'boost', boosts: { spa: 1 }, label: 'Dẫn Nước' };
    if (t === 'Grass' && hasAbility(defender, 'sapsipper')) return { kind: 'boost', boosts: { atk: 1 }, label: 'Ăn Cỏ' };
    if (t === 'Ground' && hasAbility(defender, 'eartheater')) return { kind: 'heal', label: 'Nuốt Đất' };
    if (move.basePower && hasAbility(defender, 'wonderguard') && effectiveness(t, defender.types) <= 1) return { kind: 'immune', label: 'Hộ Vệ Thần Kỳ' };
    return null;
  }

  function modifiedPower(attacker, defender, move) {
    const battle = attacker._battle;
    const lifecycleBase = L ? L.power(attacker, defender, move) : (move.basePower || 0);
    const effectiveBase = S && battle ? S.basePower(battle, attacker, defender, move, lifecycleBase) : lifecycleBase;
    let power = effectiveBase;
    const wx = umbrellaWeather(battle, defender);
    if (wx === 'sun') { if (move.type === 'Fire') power *= 1.5; if (move.type === 'Water') power *= 0.5; }
    if (wx === 'rain') { if (move.type === 'Water') power *= 1.5; if (move.type === 'Fire') power *= 0.5; }
    const terrain = battle?.field?.terrain;
    if (terrain === 'electric' && move.type === 'Electric' && isGrounded(attacker)) power *= 1.3;
    if (terrain === 'grassy') {
      if (move.type === 'Grass' && isGrounded(attacker)) power *= 1.3;
      if (['earthquake', 'bulldoze', 'magnitude'].includes(move.id) && isGrounded(defender)) power *= 0.5;
    }
    if (terrain === 'psychic' && move.type === 'Psychic' && isGrounded(attacker)) power *= 1.3;
    if (terrain === 'misty' && move.type === 'Dragon' && isGrounded(defender)) power *= 0.5;
    const pinch = PINCH_ABILITIES[move.type];
    if (pinch && hasAbility(attacker, pinch) && attacker.hp <= attacker.maxHp / 3) power *= 1.5;
    if (effectiveBase > 0 && effectiveBase <= 60 && hasAbility(attacker, 'technician')) power *= 1.5;
    if (move.flags?.punch && hasAbility(attacker, 'ironfist')) power *= 1.2;
    if (move.flags?.contact && hasAbility(attacker, 'toughclaws')) power *= 1.3;
    if (attacker.volatile?.helpinghand && move.basePower) power *= 1.5;
    if (move.flags?.bite && hasAbility(attacker, 'strongjaw')) power *= 1.5;
    if (move.flags?.pulse && hasAbility(attacker, 'megalauncher')) power *= 1.5;
    if (move.recoil && hasAbility(attacker, 'reckless')) power *= 1.2;
    if (sheerForceApplies(attacker, move)) power *= 1.3;
    if (move.type === 'Fire' && attacker.volatile?.flashfire && hasAbility(attacker, 'flashfire')) power *= 1.5;
    if (battle?.weather === 'sand' && ['Rock', 'Ground', 'Steel'].includes(move.type) && hasAbility(attacker, 'sandforce')) power *= 1.3;
    if (TYPE_ITEMS[itemId(attacker)] === move.type) power *= 1.2;
    if (itemId(attacker) === 'muscleband' && move.category === 'Physical') power *= 1.1;
    if (itemId(attacker) === 'wiseglasses' && move.category === 'Special') power *= 1.1;
    return power;
  }

  function defenderDamageMultiplier(attacker, defender, move, eff, opts = {}) {
    let mult = 1;
    if (hasAbility(defender, 'thickfat') && ['Fire', 'Ice'].includes(move.type)) mult *= 0.5;
    if (hasAbility(defender, 'heatproof') && move.type === 'Fire') mult *= 0.5;
    if (hasAbility(defender, 'purifyingsalt') && move.type === 'Ghost') mult *= 0.5;
    if (eff > 1 && hasAbility(defender, 'filter', 'solidrock', 'prismarmor')) mult *= 0.75;
    if ((hasAbility(defender, 'multiscale', 'shadowshield')) && defender.hp === defender.maxHp) mult *= 0.5;
    if (hasAbility(defender, 'icescales') && move.category === 'Special') mult *= 0.5;
    if (hasAbility(defender, 'punkrock') && move.flags?.sound) mult *= 0.5;
    if (hasAbility(defender, 'fluffy')) { if (move.flags?.contact) mult *= 0.5; if (move.type === 'Fire') mult *= 2; }
    if (hasAbility(attacker, 'tintedlens') && eff > 0 && eff < 1) mult *= 2;
    if (activeItemId(attacker) === 'lifeorb') mult *= 1.3;
    if (itemId(attacker) === 'expertbelt' && eff > 1) mult *= 1.2;
    const battle = defender._battle;
    if (battle && !opts.crit && !hasAbility(attacker, 'infiltrator')) {
      const sc = battle.field?.sides?.[defender._side];
      if (sc) {
        if ((move.category === 'Physical' && sc.reflect > 0) || (move.category === 'Special' && sc.lightscreen > 0) || sc.auroraveil > 0) mult *= 0.5;
      }
    }
    return mult;
  }

  function createPokemon(speciesId, level, moveIds, opts = {}) {
    const id = normId(speciesId);
    const species = DEX[id];
    if (!species) throw new Error('Unknown species: ' + speciesId);
    const stats = calcStats(species, level, opts);
    const moves = (moveIds || []).slice(0, 4).map(mid => {
      const m = MOVES[normId(mid)];
      if (!m) throw new Error('Unknown move: ' + mid);
      return { id: normId(mid), ...m, ppLeft: m.pp ?? 10 };
    });
    if (!moves.length) throw new Error('Pokemon needs at least one move: ' + speciesId);
    const item = opts.item ? normId(opts.item) : null;
    const zType = MECH?.canonType(opts.zType || opts.zMoveType) || MECH?.typeForZCrystal(item) || null;
    let mechanic = normId(typeof opts.mechanic === 'string' ? opts.mechanic : (opts.mechanic?.kind || opts.mechanic?.type || ''));
    if (mechanic.includes('mega')) mechanic = 'mega';
    else if (mechanic.includes('tera')) mechanic = 'tera';
    else if (mechanic.includes('dynamax') || mechanic.includes('gigantamax') || mechanic.includes('gmax')) mechanic = 'dynamax';
    else if (mechanic === 'z' || mechanic.includes('zmove')) mechanic = 'z';
    if (!mechanic && (opts.megaForm || opts.mega)) mechanic = 'mega';
    if (!mechanic && opts.teraType) mechanic = 'tera';
    if (!mechanic && zType && item) mechanic = 'z';
    if (!['mega', 'z', 'dynamax', 'tera'].includes(mechanic)) mechanic = null;
    let identityRandom = typeof opts.identityRandom === 'function' ? opts.identityRandom : Math.random;
    if (opts.identitySeed != null) {
      let h = 2166136261; for (const ch of String(opts.identitySeed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
      identityRandom = mulberry32(h);
    }
    const selectedAbility = NORMAL_ABILITY?.select(id, opts.ability, species.abilities || [], opts.abilityNames || {}, identityRandom)
      || opts.ability || species.abilities?.[0] || null;
    let gender = root.PKMGender?.normalize(opts.gender) || battleGender(opts.gender);
    if (opts.generateIdentity === true && root.PKMGender && !root.PKMGender.allowed(id, gender)) gender = root.PKMGender.roll(id, identityRandom);
    return {
      speciesId: id, originalSpeciesId: id, name: opts.nickname || species.name, speciesName: species.name, hasNickname: !!opts.nickname,
      types: species.types.slice(), originalTypes: species.types.slice(), level, stats, maxHp: stats.hp, hp: stats.hp,
      ivs: Object.assign({ hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, opts.ivs || {}), evs: Object.assign({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, opts.evs || {}), nature: opts.nature || '',
      moves, status: null, statusTurns: 0, toxicCounter: 1, sleepTurns: 0,
      stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, accuracy: 0, evasion: 0 },
      volatile: {}, ability: normId(selectedAbility) || null, item,
      _initialHeldItem: item, _consumedItems: [], _itemTransferOccurred: false,
      gender: gender || null, shiny: !!opts.shiny, fainted: false,
      mechanic, megaForm: opts.megaForm || opts.mega ? normId(opts.megaForm || opts.mega) : null,
      teraType: MECH?.canonType(opts.teraType) || null, terastallized: false,
      zType, dynamaxForm: opts.dynamaxForm === 'gmax' || opts.gmax ? 'gmax' : null,
      isMega: id.includes('mega'), dynamaxed: false, dynamaxTurns: 0, normalMaxHp: null, _preDynamax: null,
      choiceLockedMove: null, enteredTurn: 0, _enteredThisTurn: false, _side: null, _protectStreak: 0,
    };
  }

  function effStat(p, key) { return battleStat(p, key); }
  function struggleMove() {
    const m = MOVES.struggle || { name: 'Struggle', type: 'Normal', category: 'Physical', basePower: 50, accuracy: true, pp: 1, priority: 0, flags: { contact: 1 }, target: 'normal' };
    return { id: 'struggle', ...m, target: 'normal', ppLeft: 1, pp: 1 };
  }

  // —— v1.3.55：脚本化招式的“代打执行”——在选择行动时替换成真正要用的招式对象 ——
  const BANNED_SCRIPTED = new Set(['metronome', 'struggle', 'assist', 'copycat', 'mirrormove', 'sleeptalk', 'naturepower',
    'mefirst', 'instruct', 'quash', 'afteryou', 'allyswitch', 'snatch', 'imprison', 'magiccoat', 'bide', 'spitup',
    'swallow', 'destinybond', 'grudge', 'transform', 'sketch', 'mimic', 'counter', 'mirrorcoat', 'metalburst',
    'comeuppance', 'finalgambit', 'revivalblessing', 'healingwish', 'lunardance']);
  const FLING_POWER = { ironball: 100, toxicorb: 30, flameorb: 30, lifeorb: 30, lightball: 30, kingsrock: 30,
    razorfang: 30, leftovers: 10, choiceband: 10, choicespecs: 10, choicescarf: 10, whiteherb: 10, focusband: 10,
    clearamulet: 10, loadeddice: 10, sitrusberry: 80, oranberry: 60 };
  const NATURAL_GIFT_TYPE = { cheriberry: 'Fire', chestoberry: 'Water', pechaberry: 'Electric', oranberry: 'Poison',
    sitrusberry: 'Psychic', rawstberry: 'Grass', aspearberry: 'Ice', leppaberry: 'Fighting' };
  function resolveScriptedMove(battle, p, base) {
    const id = base?.id;
    if (!id) return base;
    if (p.volatile?.afteryou) delete p.volatile.afteryou; // 请客：优先度加成用完即消耗
    // 号令：被号令的宝可梦这一回合自动重复上一招
    if (p.volatile?.instructMove) {
      const mid = p.volatile.instructMove;
      if (MOVES[mid] && mid !== 'instruct') {
        delete p.volatile.instructMove;
        battle.say(`${p.name} nhận hiệu lệnh, lặp lại chiêu ${MOVES[mid].name}!`);
        return { ...MOVES[mid], id: mid, ppLeft: 99, _ppSource: base, _calledBy: id };
      }
    }
    const okMove = m => m && !m.isZ && !m.isMax && !BANNED_SCRIPTED.has(m.id);
    const pickFrom = arr => arr.length ? arr[Math.floor(battle.rng() * arr.length)] : null;
    const copy = m => ({ ...m, ppLeft: 99, _ppSource: base, _calledBy: id });
    if (id === 'metronome') {
      const pool = Object.keys(MOVES).map(k => ({ ...MOVES[k], id: k })).filter(okMove);
      const m = pickFrom(pool);
      if (m) { battle.say(`${p.name} vẫy ngón tay, thi triển ${m.name}!`); return { ...m, ppLeft: 99, _ppSource: base, _calledBy: id }; }
      battle.say('Nhưng thất bại!'); return { ...base, _ppSource: base, _callFailed: true };
    }
    if (id === 'sleeptalk') {
      const mine = (p.moves || []).filter(m => okMove(m) && !m.flags?.nosleeptalk && !m.flags?.charge);
      const m = pickFrom(mine);
      if (m) { battle.say(`${p.name} dùng ${m.name} ngay trong giấc mơ!`); return { ...m, ppLeft: 99, _ppSource: base, _calledBy: id }; }
      battle.say('Nhưng thất bại!'); return { ...base, _ppSource: base, _callFailed: true };
    }
    if (id === 'assist') {
      const side = battle.sideOf(p);
      const pool = [];
      for (const q of battle.teams[side] || []) if (q !== p) for (const m of q.moves || []) if (okMove(m) && m.basePower) pool.push(m);
      const m = pickFrom(pool);
      if (m) { battle.say(`${p.name} mượn chiêu của đồng đội, tung ra ${m.name}!`); return copy(m); }
      battle.say('Nhưng thất bại!'); return { ...base, _ppSource: base, _callFailed: true };
    }
    if (id === 'copycat') {
      const last = battle._lastExecutedMove;
      if (last && MOVES[last] && okMove({ ...MOVES[last], id: last })) { battle.say(`${p.name} bắt chước ${MOVES[last].name}!`); return { ...MOVES[last], id: last, ppLeft: 99, _ppSource: base, _calledBy: id }; }
      battle.say('Nhưng thất bại!'); return { ...base, _ppSource: base, _callFailed: true };
    }
    if (id === 'mirrormove') {
      const last = p._moveAgainst;
      if (last && MOVES[last] && okMove({ ...MOVES[last], id: last })) { battle.say(`${p.name} phản công bằng ${MOVES[last].name}!`); return { ...MOVES[last], id: last, ppLeft: 99, _ppSource: base, _calledBy: id }; }
      battle.say('Nhưng thất bại!'); return { ...base, _ppSource: base, _callFailed: true };
    }
    if (id === 'mefirst') {
      const foe = battle.cur(battle.other(battle.sideOf(p)));
      const last = foe?._lastMoveId;
      if (last && MOVES[last] && MOVES[last].basePower && okMove(MOVES[last])) {
        battle.say(`${p.name} ra tay trước với ${MOVES[last].name}!`);
        return { ...MOVES[last], id: last, basePower: Math.floor(MOVES[last].basePower * 1.5), ppLeft: 99, _ppSource: base, _calledBy: id };
      }
      battle.say('Nhưng thất bại!'); return { ...base, _ppSource: base, _callFailed: true };
    }
    if (id === 'naturepower') {
      const mid = { electric: 'thunderbolt', grassy: 'energyball', misty: 'moonblast', psychic: 'psychic' }[battle.field?.terrain] || 'triattack';
      const m = MOVES[mid];
      if (m) { battle.say(`Sức Mạnh Tự Nhiên biến thành ${m.name}!`); return { ...m, id: mid, ppLeft: 99, _ppSource: base, _calledBy: id }; }
      return base;
    }
    return base;
  }
  function stabMultiplier(attacker, move) {
    if (!move?.type) return 1;
    const adaptable = hasAbility(attacker, 'adaptability');
    if (attacker.terastallized && attacker.teraType) {
      const tera = move.type === attacker.teraType;
      const original = (attacker.originalTypes || []).includes(move.type);
      if (tera && original) return adaptable ? 2.25 : 2;
      if (tera || original) return adaptable ? 2 : 1.5;
      return 1;
    }
    if ((attacker.types || []).includes(move.type)) return adaptable ? 2 : 1.5;
    return 1;
  }
  function zMovePower(move) {
    const bp = move.basePower || 0;
    if (bp <= 55) return 100; if (bp <= 65) return 120; if (bp <= 75) return 140; if (bp <= 85) return 160;
    if (bp <= 95) return 175; if (bp <= 100) return 180; if (bp <= 110) return 185; if (bp <= 120) return 190;
    if (bp <= 130) return 195; return 200;
  }
  function maxMovePower(move) {
    const bp = move.basePower || 0;
    let power = bp <= 40 ? 90 : bp <= 50 ? 100 : bp <= 60 ? 110 : bp <= 70 ? 120 : bp <= 80 ? 130 : bp <= 90 ? 130 : bp <= 100 ? 135 : bp <= 110 ? 140 : bp <= 120 ? 145 : 150;
    if (['Fighting', 'Poison'].includes(move.type)) power = Math.max(70, power - 20);
    return power;
  }
  function makeZMove(user, baseMove) {
    if (!baseMove) return baseMove;
    if (baseMove.category === 'Status') return { ...baseMove, _isZ: true, _zStatus: true, _baseId: baseMove.id, name: `Z·${baseMove.name}`, accuracy: true };
    const crystal = MECH?.zCrystalForType(user.zType || baseMove.type);
    const generic = Object.values(MOVES).find(m => m.isZ && normId(m.isZ) === crystal);
    return {
      ...baseMove, id: generic?.id || `z${baseMove.id}`, name: generic?.name || `Z·${baseMove.name}`, basePower: zMovePower(baseMove), accuracy: true,
      secondary: undefined, secondaries: undefined, self: undefined, drain: undefined, recoil: undefined, multihit: undefined,
      status: undefined, volatileStatus: undefined, boosts: undefined, _isZ: true, _baseId: baseMove.id,
    };
  }
  function makeMaxMove(user, baseMove) {
    if (!baseMove) return baseMove;
    if (baseMove.category === 'Status' || !baseMove.basePower) {
      const guard = MOVES.maxguard || { id: 'maxguard', name: 'Cực Cự Phòng Bích', type: 'Normal', category: 'Status', basePower: 0, accuracy: true, pp: 10, priority: 4, target: 'self', volatileStatus: 'maxguard', flags: {} };
      return { ...guard, id: 'maxguard', _isMax: true, _baseId: baseMove.id, ppLeft: baseMove.ppLeft };
    }
    let info = MECH?.maxMoveForType(baseMove.type) || { id: 'maxstrike', name: 'Cực Cự Công Kích' };
    let name = info.name, id = info.id;
    if (user.dynamaxForm === 'gmax' && baseMove.type === (user.types || [])[0]) {
      const g = Object.values(MOVES).find(m => String(m.name || '').startsWith('G-Max') && m.type === baseMove.type);
      if (g) { id = Object.keys(MOVES).find(k => MOVES[k] === g) || id; name = g.name; }
    }
    return {
      ...baseMove, id, name, basePower: maxMovePower(baseMove) + (name.startsWith('G-Max') ? 10 : 0), accuracy: true,
      secondary: undefined, secondaries: undefined, self: undefined, drain: undefined, recoil: undefined, multihit: undefined,
      status: undefined, volatileStatus: undefined, boosts: undefined, _isMax: true, _maxType: baseMove.type, _baseId: baseMove.id,
    };
  }
  function transformMove(user, baseMove, mechanic = null) {
    if (mechanic === 'z' && user.mechanic === 'z' && user.zType === baseMove.type) return makeZMove(user, baseMove);
    if (user.dynamaxed) return makeMaxMove(user, baseMove);
    return baseMove;
  }

  // v1.3.5：威力为 0 的特殊伤害招式（固定伤害 / 按体重、速度、体力计算威力 / 一击必杀）
  const FIXED_DAMAGE_IDS = ['seismictoss', 'nightshade', 'sonicboom', 'dragonrage', 'superfang', 'naturesmadness', 'ruination', 'psywave', 'endeavor', 'finalgambit'];
  const VARIABLE_POWER_IDS = ['lowkick', 'grassknot', 'heavyslam', 'heatcrash', 'gyroball', 'electroball', 'flail', 'reversal', 'present', 'return', 'frustration', 'hardpress', 'crushgrip', 'wringout', 'magnitude', 'beatup', 'punishment', 'trumpcard', 'spitup', 'fling', 'naturalgift'];
  const weightOf = p => DEX[p.speciesId]?.weightkg || 50;
  function specialDamageInfo(user, target, move, rnd = 0.5) {
    if (!move || move.basePower || move.category === 'Status') return null;
    const id = move.id;
    if (move.ohko) return { kind: 'ohko' };
    if (FIXED_DAMAGE_IDS.includes(id)) {
      let fixed = 0;
      if (id === 'seismictoss' || id === 'nightshade') fixed = user.level;
      else if (id === 'sonicboom') fixed = 20;
      else if (id === 'dragonrage') fixed = 40;
      else if (id === 'superfang' || id === 'naturesmadness' || id === 'ruination') fixed = Math.max(1, Math.floor(target.hp / 2));
      else if (id === 'psywave') fixed = Math.max(1, Math.floor(user.level * (0.5 + rnd)));
      else if (id === 'endeavor') fixed = Math.max(0, target.hp - user.hp);
      else if (id === 'finalgambit') fixed = user.hp;
      return { kind: 'fixed', damage: fixed };
    }
    if (VARIABLE_POWER_IDS.includes(id)) {
      let bp = 0;
      if (id === 'lowkick' || id === 'grassknot') { const w = weightOf(target); bp = w < 10 ? 20 : w < 25 ? 40 : w < 50 ? 60 : w < 100 ? 80 : w < 200 ? 100 : 120; }
      else if (id === 'heavyslam' || id === 'heatcrash') { const r = weightOf(user) / Math.max(0.1, weightOf(target)); bp = r >= 5 ? 120 : r >= 4 ? 100 : r >= 3 ? 80 : r >= 2 ? 60 : 40; }
      else if (id === 'gyroball') bp = Math.min(150, Math.floor(25 * effStat(target, 'spe') / Math.max(1, effStat(user, 'spe'))) + 1);
      else if (id === 'electroball') { const r = effStat(user, 'spe') / Math.max(1, effStat(target, 'spe')); bp = r >= 4 ? 150 : r >= 3 ? 120 : r >= 2 ? 80 : r >= 1 ? 60 : 40; }
      else if (id === 'flail' || id === 'reversal') { const x = Math.floor(48 * user.hp / user.maxHp); bp = x <= 1 ? 200 : x <= 4 ? 150 : x <= 9 ? 100 : x <= 16 ? 80 : x <= 32 ? 40 : 20; }
      else if (id === 'present') bp = rnd < 0.4 ? 40 : rnd < 0.7 ? 80 : 120;
      else if (id === 'return' || id === 'frustration') bp = 102;
      else if (id === 'hardpress') bp = Math.max(1, Math.floor(100 * target.hp / Math.max(1, target.maxHp)));
      else if (id === 'crushgrip' || id === 'wringout') bp = Math.max(1, Math.floor(120 * target.hp / Math.max(1, target.maxHp)));
      else if (id === 'magnitude') { const r = rnd * 100; let n = 10; if (r < 5) n = 4; else if (r < 15) n = 5; else if (r < 35) n = 6; else if (r < 65) n = 7; else if (r < 85) n = 8; else if (r < 95) n = 9; bp = [10, 30, 50, 70, 90, 110, 150][n - 4]; user._magN = n; }
      else if (id === 'beatup') { const team = user._battle?.teams?.[user._side] || [user]; bp = 10 * Math.max(1, team.filter(x => !x.fainted).length); }
      else if (id === 'punishment') { const n = Object.values(target.stages || {}).filter(v => v > 0).length; bp = Math.min(200, 60 + 20 * n); }
      else if (id === 'trumpcard') { const pp = move.ppLeft == null ? 1 : move.ppLeft; bp = pp === 0 ? 200 : pp === 1 ? 70 : pp === 2 ? 60 : pp === 3 ? 50 : 40; }
      else if (id === 'spitup') { const n = user.volatile?.stockpile || 0; if (n <= 0) return { kind: 'fixed', damage: 0 }; bp = 100 * n; }
      else if (id === 'fling') { if (!user.item) return { kind: 'fixed', damage: 0 }; bp = FLING_POWER[itemId(user)] || 30; }
      else if (id === 'naturalgift') { const it = itemId(user); if (!it || !it.endsWith('berry')) return { kind: 'fixed', damage: 0 }; bp = 80; }
      return { kind: 'power', basePower: bp, label: id === 'magnitude' ? `Cấp độ chấn động ${user._magN || 7}!` : null, type: id === 'naturalgift' ? (NATURAL_GIFT_TYPE[itemId(user)] || 'Normal') : null };
    }
    if (id === 'counter' || id === 'mirrorcoat' || id === 'metalburst' || id === 'comeuppance') {
      const rec = user._lastTaken;
      const ok = rec && rec.turn === user._battle?.turnCount && rec.by && !rec.by.fainted;
      const catOk = id === 'counter' ? rec?.cat === 'Physical' : id === 'mirrorcoat' ? rec?.cat === 'Special' : true;
      if (!ok || !catOk) return { kind: 'fixed', damage: 0 };
      const mult = { counter: 2, mirrorcoat: 2, metalburst: 1.5, comeuppance: 1.5 }[id];
      return { kind: 'fixed', damage: Math.max(1, Math.floor(rec.amount * mult)), counterHit: true };
    }
    return null;
  }

  /** Showdown-style move preparation (Weather Ball / Terrain Pulse type & power, Photon Geyser category...). */
  function prepareMove(attacker, defender, move) {
    const battle = attacker?._battle;
    if (!S || !battle || !move || move._psPrepared) return move;
    try { return S.prepare(battle, attacker, defender, move); } catch (e) { return move; }
  }
  function effectiveBasePower(user, target, move) {
    const m = prepareMove(user, target, move);
    const lc = L ? L.power(user, target, m) : (m.basePower || 0);
    return S && user?._battle ? S.basePower(user._battle, user, target, m, lc) : lc;
  }
  function estimateDamage(attacker, defender, move, rngVal = 0.925, opts = {}) {
    move = prepareMove(attacker, defender, move);
    if (!move.basePower) return { damage: 0, eff: 1, crit: false };
    if (L && !L.canHit(attacker, defender, move).allowed) return { damage: 0, eff: 0, crit: false };
    const abilityBlock = abilityMoveInteraction(attacker, defender, move);
    // 千箭齐发 / 千波激荡 可以打中“飘浮”“食土”的免疫
    const groundPierce = (move.type === 'Ground' && ignoresImmunity(move, 'Ground'));
    if (abilityBlock && !(groundPierce && abilityBlock.kind === 'immune' && ['Lơ Lửng', 'Nuốt Đất'].includes(abilityBlock.label)))
      return { damage: 0, eff: 0, crit: false };
    const isPhys = move.category === 'Physical';
    // Showdown overrides: Body Press (own Def), Foul Play (target's Atk), Psyshock family (target's Def), Sacred Sword (ignore Def stages).
    const atkKey = move.overrideOffensiveStat === 'def' ? 'def' : (isPhys ? 'atk' : 'spa');
    let atk;
    if (move.overrideOffensivePokemon === 'target') {
      let st = hasAbility(defender, 'unaware') ? 0 : (defender.stages[atkKey] || 0); if (opts.crit) st = Math.max(st, 0);
      atk = Math.max(1, Math.floor(defender.stats[atkKey] * stageMult(st)));
    } else atk = battleStat(attacker, atkKey, { ignoreStages: hasAbility(defender, 'unaware'), crit: !!opts.crit, isAttackStat: true });
    const _wr = !!(attacker._battle?.field?.wonderRoom); // 奇妙空间：防御/特防互换
    const defPhys = move.overrideDefensiveStat === 'def' ? true : move.overrideDefensiveStat === 'spd' ? false : isPhys;
    const def = battleStat(defender, _wr ? (defPhys ? 'spd' : 'def') : (defPhys ? 'def' : 'spd'), { ignoreStages: hasAbility(attacker, 'unaware') || !!move.ignoreDefensive, crit: !!opts.crit, isAttackStat: false });
    let power = modifiedPower(attacker, defender, move);
    // v1.3.54：玩水 / 玩泥巴 —— 火电威力减半
    const _pw = attacker._battle?.field.pseudoWeather || null;
    if (_pw?.watersport && move.type === 'Fire') power = Math.max(1, Math.floor(power / 2));
    if (_pw?.mudsport && move.type === 'Electric') power = Math.max(1, Math.floor(power / 2));
    const level = attacker.level;
    let dmg = Math.floor(((Math.floor((2 * level / 5 + 2) * power * atk / def)) / 50)) + 2;
    // v1.3.54：输电（目标被 electrify）/ 等离子浴 —— 一般属性攻击招式变成电属性
    let effType = move.type;
    if (move.category !== 'Status') {
      if (attacker.volatile?.electrify) effType = 'Electric';
      else if (_pw?.iondeluge && effType === 'Normal') effType = 'Electric';
    }
    let eff = effectiveness(effType, defender.types);
    // 千箭齐发这类招式对“本来免疫该属性”的宝可梦依然造成等倍伤害
    if (eff === 0 && ignoresImmunity(move, move.type)) eff = 1;
    if (eff === 0 && defender.volatile?.foresight && ['Normal', 'Fighting'].includes(move.type) && defender.types.includes('Ghost')) eff = 1;
    if (eff === 0 && defender.volatile?.miracleeye && move.type === 'Dark' && defender.types.includes('Psychic')) eff = 1;
    if (S && attacker._battle) eff = S.effectiveness(attacker._battle, attacker, defender, move, eff, effType);
    let mult = eff * rngVal;
    if (move._spreadTargets > 1) mult *= 0.75;
    mult *= stabMultiplier(attacker, { ...move, type: effType }); // STAB (incl. Terastal rules; v1.3.54 输电/等离子浴)
    if (isPhys && attacker.status === 'brn' && !hasAbility(attacker, 'guts') && move.id !== 'facade') mult *= 0.5;
    mult *= defenderDamageMultiplier(attacker, defender, move, eff, opts);
    if (S && attacker._battle) mult *= S.damageMultiplier(attacker._battle, attacker, defender, move);
    if ((move._isZ || move._isMax) && defender.volatile?.protect) mult *= 0.25;
    dmg = Math.floor(dmg * mult);
    return { damage: eff === 0 ? 0 : Math.max(1, dmg), eff, crit: !!opts.crit };
  }

  class Battle {
    constructor(teamA, teamB, opts = {}) {
      if (!teamA?.length || !teamB?.length) throw new Error('Both sides need a team');
      this.teams = [teamA, teamB];
      const battleFormat = String(opts.battleMode || opts.format || opts.mode || '').trim().toLowerCase();
      this.double = opts.double === true || opts.doubles === true || ['double', 'doubles', '2v2', 'Đấu Đôi'].includes(battleFormat);
      this.firstFaintLoses = this.double && opts.firstFaintLoses === true; // 榴柑道馆特例，不影响普通双打
      this.activeSlots = this.teams.map(team => {
        const living = team.map((p, i) => ({ p, i })).filter(x => !x.p.fainted).map(x => x.i);
        return (this.double ? living.slice(0, 2) : living.slice(0, 1));
      });
      this.active = [this.activeSlots[0][0] ?? 0, this.activeSlots[1][0] ?? 0];
      this.rng = opts.seed != null ? mulberry32(opts.seed) : Math.random;
      this.difficulty = opts.difficulty || 'normal';
      this.weather = opts.weather || null;
      this.weatherTurns = opts.weatherTurns || 0;
      this.field = { terrain: null, terrainTurns: 0, trickRoom: 0, gravity: 0, sides: [newSideField(), newSideField()] };
      this.turnCount = 0;
      this.moveCount = 0;
      this.captureContext = opts.captureContext || {};
      this.log = [];
      this.turnMarks = []; // 每回合在 log 中的起始下标（仅供战后生成“战斗经过”，不影响结算）
      this.winner = null; // 0: player | 1: enemy | 2: unresolved simultaneous defeat | null
      this.encounterType = opts.encounterType === 'wild' && teamB.length === 1 ? 'wild' : 'trainer';
      const ballIds=Object.keys(root.PKMCapture?.BALLS||{pokeball:1,greatball:1,ultraball:1,masterball:1,safariball:1,quickball:1,duskball:1,timerball:1,repeatball:1,netball:1,nestball:1,diveball:1,luxuryball:1,healball:1,premierball:1});
      this.ballStock = Object.fromEntries(ballIds.map(id => [id,
        Number.isInteger(opts.balls?.[id]) && opts.balls[id] >= 0 ? opts.balls[id] : 0]));
      this.itemStock = Object.fromEntries(Object.entries(opts.itemStock||{}).map(([id,n])=>[id,Math.max(0,Math.floor(Number(n)||0))]));
      this.outcome = null; this.capture = null; this.lastCapture = null;
      this.pendingSwitch = null; // player-facing active slot that must be replaced
      this.pendingSwitches = [];
      // A move-triggered player switch can pause a turn; queued actions keep their original actors.
      this._turnState = null;
      this.mechanicUsed = [{ mega: false, z: false, dynamax: false, tera: false }, { mega: false, z: false, dynamax: false, tera: false }];
      this.teams.forEach((team, side) => team.forEach(p => {
        p._battle = this; p._side = side; p._enteredThisTurn = false; p._protectStreak = 0;
        // Participation is per battle, not per successfully executed move.
        p._participated = false;
        // Public-only AI memory is scoped to this encounter, never the save.
        p._aiPublicMoves = []; delete p._aiPublicLastMove; delete p._aiPublicAbility;
        delete p._aiPublicItem; delete p._aiPublicItemKnown; delete p._aiPublicSnapshot; p._aiPublicProtectStreak = 0;
        delete p._initialStatusRejected;
        if (p.status && !p.fainted) {
          const reason = statusImmunityReason(p, p.status, this);
          if (reason) {
            p._initialStatusRejected = { status: p.status, reason };
            p.status = null; p.sleepTurns = 0;
          } else if (p.status === 'slp' && !(p.sleepTurns > 0)) p.sleepTurns = 1 + Math.floor(this.rng() * 3);
          else if (p.status === 'tox' && !(p.toxicCounter > 0)) p.toxicCounter = 1;
        }
      }));
      const intro = side => this.activeSlots[side].map(i => this.teams[side][i].name).join('、');
      this.say(`Trận đấu bắt đầu! ${intro(1)} đấu với ${intro(0)}${this.double ? ' (Đấu Đôi)' : ''}`);
      for (const p of this.teams.flat()) if (p._initialStatusRejected) {
        const { status, reason } = p._initialStatusRejected;
        const cause = reason === 'type' ? 'hệ' : reason === 'ability' ? 'Đặc tính' : reason === 'invalid' ? 'giá trị trạng thái không hợp lệ' : 'địa hình';
        this.say(`Trạng thái ban đầu bên ngoài của ${p.name} (${STATUS_NAMES[status] || status}) không có hiệu lực do ${cause}, đã bỏ qua.`);
        delete p._initialStatusRejected;
      }
      const entrants = [0, 1].flatMap(side => this.activeSlots[side].map((slot, pos) => ({ side, pos, p: this.cur(side, pos) })));
      entrants.sort((a, b) => effStat(b.p, 'spe') - effStat(a.p, 'spe')).forEach(x => this.onEnter(x.side, true, x.pos));
    }
    say(msg) { if (this._animOn) this._animSync(); this.log.push(msg); }
    /* Presentation-only animation event stream (PS-style battle playback in the UI).
       Disabled unless the UI calls animReset(); never affects battle state or RNG. */
    animReset() {
      this._animOn = true; this.animEvents = []; this._animSeen = new Map();
      for (const team of this.teams) for (const p of team) this._animSeen.set(p, this._animKey(p));
    }
    animFlush() { if (this._animOn) this._animSync(); return this.animEvents || []; }
    _animKey(p) {
      return { hp: p.hp, maxHp: p.maxHp, status: p.status || null, fainted: !!p.fainted, isMega: !!p.isMega,
        dynamaxed: !!p.dynamaxed, terastallized: !!p.terastallized, speciesId: p.speciesId };
    }
    _animPos(p) {
      const side = this.sideOf(p), index = side >= 0 ? this.teams[side].indexOf(p) : -1;
      return { side, index, slot: side >= 0 ? (this.activeSlots?.[side] || []).indexOf(index) : -1 };
    }
    _animMon(p) { return p ? { ...p, stages: { ...(p.stages || {}) }, volatile: {} } : null; }
    _animPush(type, data) {
      const ev = { ...data, type, log: this.log.length };
      this.animEvents.push(ev);
      if (this.animEvents.length > 800) this.animEvents.splice(0, this.animEvents.length - 800);
      return ev;
    }
    _animSync() {
      for (const team of this.teams) for (const p of team) {
        const prev = this._animSeen.get(p), now = this._animKey(p);
        this._animSeen.set(p, now);
        if (!prev) continue;
        const pos = this._animPos(p);
        if (prev.isMega !== now.isMega || prev.dynamaxed !== now.dynamaxed || prev.terastallized !== now.terastallized || prev.speciesId !== now.speciesId) {
          const kind = !prev.isMega && now.isMega ? 'mega' : !prev.dynamaxed && now.dynamaxed ? 'dynamax'
            : prev.dynamaxed && !now.dynamaxed ? 'undynamax' : !prev.terastallized && now.terastallized ? 'tera' : 'forme';
          this._animPush('form', { ...pos, kind, mon: this._animMon(p) });
        }
        if (prev.hp !== now.hp || prev.maxHp !== now.maxHp) this._animPush('hp', { ...pos, hp: now.hp, prev: prev.hp, maxHp: now.maxHp, prevMax: prev.maxHp });
        if (prev.status !== now.status) this._animPush('status', { ...pos, status: now.status, prevStatus: prev.status });
        if (!prev.fainted && now.fainted) this._animPush('faint', pos);
      }
    }
    anim(type, data = {}) {
      if (!this._animOn) return null;
      this._animSync();
      return this._animPush(type, data);
    }
    cur(side, slot = 0) { const index = this.activeSlots?.[side]?.[slot] ?? (slot === 0 ? this.active[side] : -1); return index >= 0 ? this.teams[side][index] : null; }
    activeIndex(side, slot = 0) { return this.activeSlots?.[side]?.[slot] ?? -1; }
    activeMons(side) { return (this.activeSlots?.[side] || []).map((_, slot) => this.cur(side, slot)).filter(p => p && !p.fainted); }
    setActive(side, slot, index) {
      const slots = this.activeSlots[side];
      while (slots.length <= slot) slots.push(-1);
      const from = slots[slot];
      slots[slot] = index;
      if (slot === 0) this.active[side] = index;
      if (this._animOn && from !== index) {
        this._animSync();
        const out = from >= 0 ? this.teams[side][from] : null;
        this._animPush('switch', { side, slot, from: from ?? -1, to: index, drag: !!this._animDrag, outFainted: !out || !!out.fainted, mon: this._animMon(this.teams[side][index]) });
      }
    }
    alive(side) { return this.teams[side].filter(p => !p.fainted); }
    other(side) { return 1 - side; }
    sideOf(p) { return p?._side ?? this.teams.findIndex(team => team.includes(p)); }
    clearInfatuationFrom(source) {
      const side=this.sideOf(source),index=this.teams[side]?.indexOf(source);
      if(index==null||index<0)return;
      for(const p of this.teams.flat()){
        const a=p.volatile?.attract;
        if(a&&a.sourceSide===side&&a.sourceIndex===index){delete p.volatile.attract;this.say(`Trạng thái mê hoặc của ${p.name} đã được giải trừ.`);}
      }
    }

    setWeather(id, turns = 5, source = null, opts = {}) {
      const map = { sunnyday: 'sun', raindance: 'rain', sandstorm: 'sand', snowscape: 'snow', hail: 'snow', sun: 'sun', rain: 'rain', sand: 'sand', snow: 'snow' };
      const w = map[normId(id)] || null;
      if (!w) return false;
      if (opts.failIfSame && this.weather === w) { this.say('Nhưng thất bại! (Đã đang ở thời tiết này rồi)'); return false; }
      const rock = { sun: 'heatrock', rain: 'damprock', sand: 'smoothrock', snow: 'icyrock' }[w];
      if (source && itemId(source) === rock) turns = 8;
      this.weather = w; this.weatherTurns = turns;
      this.say({ sun: 'Ánh nắng trở nên gay gắt!', rain: 'Trời bắt đầu đổ mưa!', sand: 'Bão cát nổi lên!', snow: 'Tuyết bắt đầu rơi!' }[w]);
    }
    setTerrain(id, turns = 5, source = null, opts = {}) {
      const t = normId(id).replace(/terrain$/, '');
      if (!['electric', 'grassy', 'misty', 'psychic'].includes(t)) return false;
      if (opts.failIfSame && this.field.terrain === t) { this.say('Nhưng thất bại! (Đã đang ở địa hình này rồi)'); return false; }
      if (source && itemId(source) === 'terrainextender') turns = 8;
      this.field.terrain = t; this.field.terrainTurns = turns;
      this.say({ electric: 'Tia điện lóe lên dưới chân (Sân Điện)!', grassy: 'Cỏ xanh mọc lên dưới chân (Sân Cỏ)!', misty: 'Sương mù bao phủ sân đấu (Sân Sương Mù)!', psychic: 'Sân đấu trở nên kỳ bí (Sân Tâm Linh)!' }[t]);
    }
    clearHazards(side) {
      const sc = this.field.sides[side];
      const had = sc.stealthrock || sc.spikes || sc.toxicspikes || sc.stickyweb;
      sc.stealthrock = false; sc.spikes = 0; sc.toxicspikes = 0; sc.stickyweb = false;
      return had;
    }
    applyEntryHazards(side, p, slot = 0) {
      if (!p || p.fainted || itemId(p) === 'heavydutyboots') return;
      const sc = this.field.sides[side], foe = this.cur(this.other(side), 0);
      if (sc.stealthrock) {
        const dmg = Math.max(1, Math.floor(p.maxHp * effectiveness('Rock', p.types) / 8));
        this.applyDamage(p, dmg, `${p.name} chịu sát thương từ Đá Ẩn!`);
        if (p.hp <= 0) return;
      }
      // Flying/Levitate users ignore grounded hazards entirely; only grounded Poison types absorb Toxic Spikes.
      if (!isGrounded(p)) return;
      if (sc.spikes) {
        const frac = [0, 1 / 8, 1 / 6, 1 / 4][Math.min(3, sc.spikes)];
        this.applyDamage(p, Math.max(1, Math.floor(p.maxHp * frac)), `${p.name} chịu sát thương từ Chông!`);
        if (p.hp <= 0) return;
      }
      if (sc.toxicspikes) {
        if (p.types.includes('Poison')) { sc.toxicspikes = 0; this.say(`${p.name} đã hấp thụ Chông Độc!`); }
        else this.tryStatus(p, sc.toxicspikes >= 2 ? 'tox' : 'psn', foe, { fromStatusMove: false });
        if (p.hp <= 0) return;
      }
      if (sc.stickyweb) this.changeStages(p, { spe: -1 }, foe);
    }
    onEnter(side, initial = false, slot = 0) {
      const p = this.cur(side, slot);
      if (!p || p.fainted) return;
      // 首发、换入、被迫补位都算实际出场；首回合直接投球也不能把首发算成候补。
      p._participated = true;
      // v1.3.54：治愈之愿 / 新月舞 —— 换上来的宝可梦完全回复
      const _se = this._slotEffect?.[side]?.[slot];
      if (_se && !initial) {
        delete this._slotEffect[side][slot];
        p.status = null; delete p.volatile.confusion; delete p.toxicCounter;
        this.heal(p, p.maxHp, `${p.name} kế thừa lời chúc phúc từ ${_se === 'healingwish' ? 'Healing Wish' : 'Lunar Dance'}!`);
      }
      p.enteredTurn = this.turnCount;
      p._enteredThisTurn = !initial;
      p.choiceLockedMove = null;
      this.applyEntryHazards(side, p, slot);
      if (p.hp <= 0 || p.fainted) return;
      this.applyEntryAbility(side, slot);
      this.aiObserver?.see(p);
    }
    applyEntryAbility(side, slot = 0) {
      const p = this.cur(side, slot);
      if (!p || p.fainted || p.hp <= 0) return;
      const foes = this.activeMons(this.other(side)); const foe = foes[0]; let ab = abilityId(p);
      if (ab === 'trace' && foe?.ability) { p.ability = abilityId(foe); ab = p.ability; p._aiPublicAbility = ab; foe._aiPublicAbility = ab; this.say(`Đặc tính Trace của ${p.name} đã sao chép Đặc tính của đối thủ!`); }
      const weatherAbility = { drought: 'sun', drizzle: 'rain', sandstream: 'sand', snowwarning: 'snow' }[ab];
      if (weatherAbility) { p._aiPublicAbility = ab; this.setWeather(weatherAbility, 5, p); }
      const terrainAbility = { electricsurge: 'electric', grassysurge: 'grassy', psychicsurge: 'psychic', mistysurge: 'misty' }[ab];
      if (terrainAbility) { p._aiPublicAbility = ab; this.setTerrain(terrainAbility, 5, p); }
      if (ab === 'intimidate' && foes.length) {
        p._aiPublicAbility = ab;
        this.say(`Đặc tính Intimidate của ${p.name} làm giảm khí thế đối thủ!`);
        foes.forEach(target => this.changeStages(target, { atk: -1 }, p));
      }
      if (ab === 'download' && foe && !foe.fainted) {
        p._aiPublicAbility = ab;
        const key = effStat(foe, 'def') < effStat(foe, 'spd') ? 'atk' : 'spa';
        this.say(`Đặc tính Download của ${p.name} đã phân tích đối thủ!`);
        this.changeStages(p, { [key]: 1 }, p);
      }
      if (ab === 'frisk' && foe?.item) { p._aiPublicAbility = ab; foe._aiPublicItem = foe.item; foe._aiPublicItemKnown = true; this.say(`${p.name} đã phát hiện vật phẩm đối thủ mang theo!`); }
      if (ab === 'anticipation' && foe && foe.moves.some(m => m.basePower && effectiveness(m.type, p.types) > 1)) this.say(`${p.name} run rẩy vì cảm nhận nguy hiểm (Anticipation)!`);
    }
    megaEvolve(side, slot = 0) {
      const p = this.cur(side, slot);
      if (!p || p.fainted || this.mechanicUsed[side].mega || p.mechanic !== 'mega' || !p.megaForm || !DEX[p.megaForm] || p.isMega) return false;
      const form = DEX[p.megaForm];
      if (!form || normId(form.baseSpecies || '') !== p.originalSpeciesId) return false;
      const hpRatio = p.hp / p.maxHp;
      p.speciesId = p.megaForm; p.speciesName = form.name; if (!p.hasNickname) p.name = form.name;
      p.types = form.types.slice(); p.originalTypes = form.types.slice();
p.stats = calcStats(form, p.level, { ivs: p.ivs, evs: p.evs, nature: p.nature });
      p.maxHp = p.stats.hp; p.hp = Math.max(1, Math.round(p.maxHp * hpRatio));
      p.ability = normId(form.abilities?.[0] || p.ability);
      p.isMega = true; this.mechanicUsed[side].mega = true;
      this.say(`✨ ${p.name} đã Tiến hóa Mega!`);
      this.applyEntryAbility(side, slot);
      return true;
    }
    dynamax(side, slot = 0) {
      const p = this.cur(side, slot);
      if (!p || p.fainted || this.mechanicUsed[side].dynamax || p.mechanic !== 'dynamax' || p.dynamaxed) return false;
      p.normalMaxHp = p.maxHp;
      p._preDynamax = { speciesId: p.speciesId, speciesName: p.speciesName, name: p.name, types: p.types.slice(), stats: p.stats };
      if (p.dynamaxForm === 'gmax' && DEX[`${p.originalSpeciesId}gmax`]) {
        const form = DEX[`${p.originalSpeciesId}gmax`];
        p.speciesId = `${p.originalSpeciesId}gmax`; p.speciesName = form.name; if (!p.hasNickname) p.name = form.name;
        p.types = form.types.slice(); p.stats = calcStats(form, p.level, { ivs: p.ivs, evs: p.evs, nature: p.nature });
      }
      // Standard maximum Dynamax level: scale current and maximum HP equally.
      // Shedinja is the explicit one-HP exception in PS conditions.ts.
      const factor = p.originalSpeciesId === 'shedinja' ? 1 : 2;
      p.maxHp = (p.normalMaxHp || p.maxHp) * factor;
      p.hp = Math.min(p.maxHp, p.hp * factor);
      p.dynamaxed = true; p.dynamaxTurns = 3; this.mechanicUsed[side].dynamax = true;
      this.say(`🔴 ${p.name} đã ${p.dynamaxForm === 'gmax' ? 'Gigantamax' : 'Dynamax'}! (3 lượt)`);
      return true;
    }
    endDynamax(p, silent = false) {
      if (!p?.dynamaxed) return;
      const normal = p.normalMaxHp || Math.floor(p.maxHp / 2);
      if (p._preDynamax) { const pre = p._preDynamax; p.speciesId = pre.speciesId; p.speciesName = pre.speciesName; if (!p.hasNickname) p.name = pre.name; p.types = pre.types.slice(); p.stats = pre.stats; }
      const factor = p.maxHp / normal;
      p.maxHp = normal; p.hp = p.fainted || p.hp <= 0 ? 0 : Math.max(1, Math.ceil(p.hp / factor));
      p.dynamaxed = false; p.dynamaxTurns = 0; p.normalMaxHp = null; p._preDynamax = null;
      if (!silent) this.say(`Dynamax của ${p.name} đã kết thúc.`);
    }
    terastallize(side, slot = 0) {
      const p = this.cur(side, slot);
      if (!p || p.fainted || this.mechanicUsed[side].tera || p.mechanic !== 'tera' || !p.teraType || p.terastallized) return false;
      p.originalTypes = p.types.slice();
      p.types = [p.teraType]; p.terastallized = true; this.mechanicUsed[side].tera = true;
      this.say(`💎 ${p.name} đã Terastal hóa! Hệ chuyển thành ${root.PKMMechanics?.TYPE_ZH?.[p.teraType] || p.teraType}!`);
      return true;
    }
    activateMechanic(side, kind, slot = 0) {
      if (kind === 'mega') return this.megaEvolve(side, slot);
      if (kind === 'dynamax') return this.dynamax(side, slot);
      if (kind === 'tera') return this.terastallize(side, slot);
      return false;
    }
    changeStages(p, boosts, source = p, opts = {}) {
      if (!p || p.fainted || p.hp <= 0 || !boosts) return false;
      let changed = false, lowered = false;
      for (const [k, raw] of Object.entries(boosts)) {
        if (!(k in p.stages) || !raw) continue;
        let amt = raw;
        if (hasAbility(p, 'contrary')) amt = -amt;
        if (hasAbility(p, 'simple')) amt *= 2;
        // Mist only prevents negative stages actually caused by an opponent; it never blocks boosts.
        if (amt < 0 && source && source._side != null && p._side != null && source._side !== p._side && !opts.abilityBoost && this.field.sides[p._side]?.mist > 0) {
          this.say(`Sương Mù bảo vệ ${p.name}, ${STAT_LABELS[k] || k} không bị giảm!`); continue;
        }
        if (amt < 0 && source && source !== p && !opts.abilityBoost) {
          const blocked = hasAbility(p, 'clearbody', 'whitesmoke', 'fullmetalbody')
            || (k === 'atk' && hasAbility(p, 'hypercutter'))
            || (k === 'def' && hasAbility(p, 'bigpecks'))
            || (k === 'accuracy' && hasAbility(p, 'keeneye'));
          if (blocked) { p._aiPublicAbility = abilityId(p); this.say(`Đặc tính của ${p.name} đã ngăn ${STAT_LABELS[k]} bị giảm!`); continue; }
          if (hasAbility(p, 'mirrorarmor') && !opts.noMirror) {
            this.say(`Giáp Gương của ${p.name} đã phản lại hiệu ứng giảm chỉ số!`);
            this.changeStages(source, { [k]: amt }, p, { noMirror: true });
            continue;
          }
        }
        const before = p.stages[k];
        p.stages[k] = clampStage(before + amt);
        if (p.stages[k] !== before) {
          changed = true; if (p.stages[k] < before) { lowered = true; p._statsLoweredTurn = this.turnCount; } else p._statsRaisedTurn = this.turnCount;
          this.say(`${STAT_LABELS[k] || k} của ${p.name} đã ${p.stages[k] > before ? 'tăng' : 'giảm'}!`);
          this.anim('boost', { ...this._animPos(p), stat: k, amount: p.stages[k] - before, stage: p.stages[k] });
        }
      }
      if (lowered && source && source !== p && !opts.abilityBoost) {
        if (hasAbility(p, 'defiant')) this.changeStages(p, { atk: 2 }, p, { abilityBoost: true });
        if (hasAbility(p, 'competitive')) this.changeStages(p, { spa: 2 }, p, { abilityBoost: true });
        if (hasAbility(p, 'rattled')) this.changeStages(p, { spe: 1 }, p, { abilityBoost: true });
      }
      if (itemId(p) === 'whiteherb' && Object.values(p.stages).some(v => v < 0)) {
        for (const k of Object.keys(p.stages)) if (p.stages[k] < 0) p.stages[k] = 0;
        this.consumeItem(p); this.say(`White Herb của ${p.name} đã khôi phục các chỉ số bị giảm!`);
      }
      return changed;
    }
    tryStatus(p, status, source = null, opts = {}) {
      if (!p || p.fainted || p.hp <= 0 || p.status || !status) return false;
      if (p.volatile?.substitute && source && source !== p) { this.say(`Thế Thân của ${p.name} đã chặn hiệu ứng!`); return false; }
      const st = String(status || '').toLowerCase();
      if (source && source !== p && source._side !== p._side && (this.field.sides[p._side]?.safeguard || 0) > 0 && !hasAbility(source, 'infiltrator')) {
        if (opts.fromStatusMove) this.say(`${p.name} đang được Safeguard bảo vệ!`); return false;
      }
      const immunity = statusImmunityReason(p, st, this);
      if (immunity === 'ability') { p._aiPublicAbility = abilityId(p); this.say(`Đặc tính của ${p.name} giúp nó miễn nhiễm trạng thái bất lợi này!`); return false; }
      if (opts.fromStatusMove && source && source !== p && abilityId(p) === 'goodasgold') { p._aiPublicAbility = abilityId(p); this.say(`Good as Gold của ${p.name} đã chặn chiêu biến hóa!`); return false; }
      if (immunity === 'type' || immunity === 'invalid') return false;
      if (immunity === 'misty') { this.say('Misty Terrain đang bảo vệ Pokémon!'); return false; }
      if (immunity === 'electric') { this.say('Electric Terrain khiến Pokémon không thể ngủ!'); return false; }
      p.status = st;
      if (st === 'tox') p.toxicCounter = 1;
      if (st === 'slp') p.sleepTurns = 2 + Math.floor(this.rng() * 3);
      this.say(`${p.name} bị ${STATUS_NAMES[st] || st}!`);
      if (source && source !== p && !opts.noSync && hasAbility(p, 'synchronize') && ['brn', 'psn', 'tox', 'par'].includes(st)) {
        this.say(`Synchronize của ${p.name} đã truyền trạng thái sang đối thủ!`);
        this.tryStatus(source, st, p, { noSync: true, fromStatusMove: false });
      }
      this.checkItemTrigger(p, 'status');
      return true;
    }
    consumeItem(p) { const old = p.item; if (old) { p._aiPublicItem = null; p._aiPublicItemKnown = true; } p.item = null; if (old) { p._lastConsumed = old; p._consumedItems.push(old); } return old; }
    checkItemTrigger(p, event, ctx = {}) {
      if (!p || p.fainted || p.hp <= 0 || !p.item) return;
      // v1.3.55：查封 / 魔法空间 —— 道具（树果/装备自动触发）无效
      if (p.volatile?.embargo || this.field?.magicRoom) return;
      const item = itemId(p), healFrac = f => this.heal(p, Math.max(1, Math.floor(p.maxHp * f)), 'vật phẩm kích hoạt');
      if (item === 'mentalherb' && p.volatile.confusion) { delete p.volatile.confusion; this.consumeItem(p); this.say(`Mental Herb của ${p.name} đã giải trừ hỗn loạn!`); return; }
      if (item === 'lumberry' && (p.status || p.volatile.confusion)) { p.status = null; delete p.volatile.confusion; this.consumeItem(p); this.say(`${p.name} ăn Lum Berry và hồi phục hoàn toàn trạng thái!`); return; }
      const berryStatus = { cheriberry: 'par', chestoberry: 'slp', pechaberry: 'psn', rawstberry: 'brn', aspearberry: 'frz' }[item];
      if (berryStatus && (p.status === berryStatus || (item === 'pechaberry' && p.status === 'tox'))) { p.status = null; this.consumeItem(p); this.say(`${p.name} ăn quả Berry và giải trừ trạng thái bất lợi!`); return; }
      if (item === 'persimberry' && p.volatile.confusion) { delete p.volatile.confusion; this.consumeItem(p); this.say(`${p.name} ăn Persim Berry và hết hỗn loạn!`); return; }
      if (item === 'leppaberry' && p.moves.some(m => m.ppLeft <= 0)) { const m = p.moves.find(x => x.ppLeft <= 0); m.ppLeft = Math.min(m.pp, m.ppLeft + 10); this.consumeItem(p); this.say(`${p.name} ăn Leppa Berry, hồi phục PP cho chiêu ${m.name}!`); return; }
      if (event === 'hit') {
        if (item === 'keeberry' && ctx.move?.category === 'Physical') { this.consumeItem(p); this.changeStages(p, { def: 1 }, p); return; }
        if (item === 'marangaberry' && ctx.move?.category === 'Special') { this.consumeItem(p); this.changeStages(p, { spd: 1 }, p); return; }
        if (item === 'enigmaberry' && ctx.eff > 1) { this.consumeItem(p); healFrac(1 / 4); return; }
        if (item === 'weaknesspolicy' && ctx.eff > 1) { this.consumeItem(p); this.say(`Weakness Policy của ${p.name} đã kích hoạt!`); this.changeStages(p, { atk: 2, spa: 2 }, p); return; }
        if (item === 'jabocaberry' && ctx.move?.category === 'Physical' && ctx.attacker && !ctx.attacker.fainted) { this.consumeItem(p); this.applyDamage(ctx.attacker, Math.max(1, Math.floor(ctx.attacker.maxHp / 8)), `${ctx.attacker.name} chịu sát thương từ Jaboca Berry!`); return; }
        if (item === 'rowapberry' && ctx.move?.category === 'Special' && ctx.attacker && !ctx.attacker.fainted) { this.consumeItem(p); this.applyDamage(ctx.attacker, Math.max(1, Math.floor(ctx.attacker.maxHp / 8)), `${ctx.attacker.name} chịu sát thương từ Rowap Berry!`); return; }
      }
      if (p.hp <= p.maxHp / 2) {
        if (item === 'sitrusberry') { this.consumeItem(p); healFrac(1 / 4); return; }
        if (item === 'oranberry') { this.consumeItem(p); this.heal(p, 10, 'vật phẩm kích hoạt'); return; }
      }
      if (p.hp <= p.maxHp / 4) {
        const stat = { liechiberry: 'atk', ganlonberry: 'def', salacberry: 'spe', petayaberry: 'spa', apicotberry: 'spd' }[item];
        if (stat) { this.consumeItem(p); this.changeStages(p, { [stat]: 1 }, p); }
      }
    }
    /** Damage ledger belongs to ONE move action, shared across all hits and
     * spread targets. Life Orb / Shell Bell are not per-hit contact effects.
     * Rules: PS data/items.ts + sim/battle-actions.ts, commit
     * f827a1d41064e0dec4c19c6ea0394fcf0c23479c, MIT (see THIRD-PARTY-NOTICES).
     */
    _recordMoveDamage(attacker, target, move, damage) {
      const scope = this._activeMoveScope;
      if (scope?.user === attacker && target !== attacker && move?.category !== 'Status') {
        scope.shared.hitForItems = true;
        scope.shared.totalMoveDamage = (scope.shared.totalMoveDamage || 0) + damage;
      }
      return damage;
    }
    applyMoveDamage(p, amount, attacker, move) {
      this._lastMoveDamage = { target: p, source: attacker, move, substitute: false };
      let dmg = Number.isFinite(Number(amount)) ? Math.max(0, Math.floor(Number(amount))) : 0;
      if (!p || p.fainted || p.hp <= 0 || dmg <= 0) return 0;
      // Excess damage to a Substitute never spills into the owner's HP. Later
      // hits of the same multihit move can hit its owner after it has broken.
      if (p !== attacker && p.volatile?.substitute && !bypassesSubstitute(attacker, move)) {
        this._lastMoveDamage.substitute = true;
        const dealt = Math.min(dmg, p.volatile.substitute);
        p.volatile.substitute -= dealt;
        if (p.volatile.substitute <= 0) { delete p.volatile.substitute; this.say(`Thế thân của ${p.name} đã vỡ tan!`); }
        else this.say(`Thế thân của ${p.name} đã gánh sát thương (Thế thân còn ${p.volatile.substitute})!`);
        return this._recordMoveDamage(attacker, p, move, dealt);
      }
      if (S && move) dmg = S.damageCap(this, attacker, p, move, dmg);
      if (dmg > 0) p._hurtTurn = this.turnCount;
      if (dmg >= p.hp && p.hp > 0) {
        // Endure lasts the whole turn, even when the next hit starts at 1 HP.
        if (p.volatile?.endure) { dmg = p.hp - 1; this.say(`${p.name} đã gồng mình chịu đựng đòn tấn công!`); }
        else if (hasAbility(p, 'sturdy') && p.hp === p.maxHp) { dmg = p.hp - 1; this.say(`${p.name} trụ lại đòn đánh nhờ Sturdy!`); }
        else if (itemId(p) === 'focussash' && p.hp === p.maxHp) { dmg = p.hp - 1; this.consumeItem(p); this.say(`${p.name} trụ lại đòn đánh nhờ Focus Sash!`); }
        else if (itemId(p) === 'focusband' && this.rng() < 0.1) { dmg = p.hp - 1; this.say(`${p.name} trụ lại đòn đánh nhờ Focus Band!`); }
      }
      const before = p.hp;
      p.hp = Math.max(0, p.hp - dmg);
      return this._recordMoveDamage(attacker, p, move, before - p.hp);
    }
    onDamagingHit(attacker, target, move, damage, crit, eff, beforeHp) {
      if (!target || target.fainted || damage <= 0) return;
      if (this._lastMoveDamage?.target === target && this._lastMoveDamage?.source === attacker && this._lastMoveDamage?.move === move && this._lastMoveDamage.substitute) return;
      S?.onDamagingHit(this, attacker, target, move, damage);
      if (target.status === 'frz' && target.hp > 0 && ((move.type === 'Fire' && move.category !== 'Status') || move.thawsTarget)) { target.status = null; this.say(`Lớp băng trên ${target.name} đã tan chảy!`); }
      // v1.3.54：记录最后一次受到的伤害（双倍奉还/镜面反射/金属爆炸/复仇用）
      target._lastTaken = { amount: damage, cat: move.category, by: attacker, turn: this.turnCount };
      // v1.3.55：忍耐 —— 积蓄受到的伤害
      L?.onDamage(target, attacker, damage);
      // v1.3.55：怨念 —— 直接受到攻击致死时，对手该招式的 PP 归零
      if (target.hp <= 0 && target.volatile?.grudge && !attacker.fainted) {
        const _gm = (attacker.moves || []).find(m => m.id === move.id);
        if (_gm && _gm.ppLeft > 0) { _gm.ppLeft = 0; this.say(`Grudge của ${target.name} khiến PP chiêu ${move.name} của ${attacker.name} tụt về 0!`); }
      }
      // v1.3.54：同命 —— 直接受到攻击致死时，把对手一起带走
      if (target.hp <= 0 && target.volatile?.destinybond && !attacker.fainted) {
        attacker.hp = 0;
        this.say(`${target.name} kích hoạt Destiny Bond, kéo ${attacker.name} gục theo!`);
      }
      if (move.category === 'Physical') {
        if (hasAbility(target, 'stamina')) this.changeStages(target, { def: 1 }, target);
        if (hasAbility(target, 'weakarmor')) this.changeStages(target, { def: -1, spe: 2 }, target);
      }
      if (move.type === 'Dark' && hasAbility(target, 'justified')) this.changeStages(target, { atk: 1 }, target);
      if (['Dark', 'Ghost', 'Bug'].includes(move.type) && hasAbility(target, 'rattled')) this.changeStages(target, { spe: 1 }, target);
      if (move.type === 'Water' && hasAbility(target, 'watercompaction')) this.changeStages(target, { def: 2 }, target);
      if (hasAbility(target, 'berserk') && beforeHp > target.maxHp / 2 && target.hp <= target.maxHp / 2) this.changeStages(target, { spa: 1 }, target);
      if (crit && hasAbility(target, 'angerpoint')) { target.stages.atk = 6; this.say(`Anger Point của ${target.name} bị đánh trúng, Tấn công tăng lên mức tối đa!`); }
      if (hasAbility(target, 'cursedbody') && attacker && !attacker.fainted && this.rng() < 0.3) { attacker.volatile.disableMove = move.id; attacker.volatile.disableTurns = 4; this.say(`${attacker.name} chịu ảnh hưởng Cursed Body, chiêu ${move.name} bị khóa!`); }
      this.checkItemTrigger(target, 'hit', { move, eff, attacker });
      if (move.flags?.contact && attacker && !attacker.fainted && attacker.hp > 0) {
        if (hasAbility(target, 'roughskin', 'ironbarbs')) this.applyDamage(attacker, Math.max(1, Math.floor(attacker.maxHp / 8)), `${attacker.name} chịu sát thương từ Rough Skin / Iron Barbs!`);
        if (attacker.hp > 0 && itemId(target) === 'rockyhelmet') this.applyDamage(attacker, Math.max(1, Math.floor(attacker.maxHp / 6)), `${attacker.name} chịu sát thương từ Rocky Helmet!`);
        const contactAbility = attacker.hp > 0 ? abilityId(target) : '';
        if (STATUS_BY_ABILITY[contactAbility] && this.rng() < 0.3) this.tryStatus(attacker, STATUS_BY_ABILITY[contactAbility], target, { fromStatusMove: false });
        else if (contactAbility === 'effectspore' && this.rng() < 0.3) this.tryStatus(attacker, ['par', 'psn', 'slp'][Math.floor(this.rng() * 3)], target, { fromStatusMove: false });
      }
    }
    movePriority(user, move, target) {
      let prio = move.priority || 0;
      if (user.dynamaxed && move.category === 'Status') prio = 4; // becomes Max Guard
      if (hasAbility(user, 'prankster') && move.category === 'Status') prio += 1;
      if (hasAbility(user, 'galewings') && move.type === 'Flying' && user.hp === user.maxHp) prio += 1;
      if (hasAbility(user, 'triage') && (move.heal || move.flags?.heal)) prio += 3;
      if (S) prio += S.priority(this, user, move);
      return prio;
    }
    applyMaxMoveEffect(user, target, move) {
      const type = move._maxType || move.type, side = this.sideOf(user);
      const userBoost = { Fighting: { atk: 1 }, Poison: { spa: 1 }, Flying: { spe: 1 }, Ground: { spd: 1 }, Steel: { def: 1 } }[type];
      if (userBoost) this.changeStages(user, userBoost, user);
      const foeDrop = { Normal: { spe: -1 }, Bug: { spa: -1 }, Ghost: { def: -1 }, Dragon: { atk: -1 }, Dark: { spd: -1 } }[type];
      if (foeDrop && target && !target.fainted) this.changeStages(target, foeDrop, user);
      if (type === 'Fire') this.setWeather('sun', 5);
      if (type === 'Water') this.setWeather('rain', 5);
      if (type === 'Rock') this.setWeather('sand', 5);
      if (type === 'Grass') this.setTerrain('grassy', 5);
      if (type === 'Electric') this.setTerrain('electric', 5);
      if (type === 'Psychic') this.setTerrain('psychic', 5);
      if (type === 'Fairy') this.setTerrain('misty', 5);
      if (type === 'Ice') this.setWeather('snow', 5);
    }

    /* ---------- AI ---------- */
    aiAction(side, slot = 0, reserved = new Set()) {
      // Prepared independently of playerActions; browser search never receives them.
      if (side === 1 && this.aiController) return this.aiController.consume(slot, reserved);
      const me = this.cur(side, slot), foe = this.activeMons(this.other(side))[0];
      if (!me || me.fainted || !foe) return { kind: 'pass' };
      const forced = L?.forcedMove(me, MOVES);
      if (forced) return { kind: 'move', index: Math.max(0, me.moves.findIndex(m => m.id === forced.id)) };
      if (me.choiceLockedMove) {
        const locked = me.moves.findIndex(m => m.id === me.choiceLockedMove && m.ppLeft > 0);
        if (locked >= 0) return { kind: 'move', index: locked };
      }
      const diff = this.difficulty;
      const mistakes = diff === 'easy' ? 0.35 : diff === 'normal' ? 0.12 : 0;
      // Consider switching when badly matched and a healthy counter exists (hard+).
      if (diff !== 'easy') {
        const incoming = Math.max(...foe.moves.map(m => m.basePower ? effectiveness(m.type, me.types) : 0));
        const activeSet = new Set(this.activeSlots[side]);
        const bench = this.teams[side].map((p, i) => ({ p, i })).filter(x => !x.p.fainted && !activeSet.has(x.i) && !reserved.has(x.i));
        if (incoming >= 2 && bench.length && this.rng() < (diff === 'expert' ? 0.55 : 0.3)) {
          bench.sort((a, b) => {
            const score = p => Math.max(...p.moves.map(m => m.basePower ? effectiveness(m.type, foe.types) : 0)) * (p.hp / p.maxHp);
            return score(b.p) - score(a.p);
          });
          if (bench[0]) return { kind: 'switch', index: bench[0].i };
        }
      }
      let best = null;
      for (let i = 0; i < me.moves.length; i++) {
        const m = me.moves[i];
        if (m.ppLeft <= 0) continue;
        if (me.volatile.disableMove === m.id) continue;
        let score;
        if (!m.basePower) {
          score = 18;
          if (m.status && !foe.status) score = 42;
          if (m.boosts && Object.values(m.boosts).some(v => v > 0)) score = me.stages.atk >= 2 ? 8 : 38;
          if (m.heal) score = me.hp < me.maxHp * 0.45 ? 55 : 4;
          if (m.weather && !this.weather) score = 36;
          if (m.terrain && !this.field.terrain) score = 32;
          if (m.pseudoWeather === 'trickroom') score = effStat(me, 'spe') < effStat(foe, 'spe') ? 44 : 8;
          if (m.sideCondition) {
            const foeSide = this.field.sides[this.other(side)], mySide = this.field.sides[side];
            if (['stealthrock', 'spikes', 'toxicspikes', 'stickyweb'].includes(m.sideCondition)) score = (foeSide.spikes || foeSide.stealthrock || foeSide.toxicspikes || foeSide.stickyweb) ? 10 : 38;
            else if (m.sideCondition === 'tailwind') score = mySide.tailwind ? 8 : 30;
            else score = me.hp > me.maxHp * 0.6 ? 32 : 12;
          }
          if (m.id === 'defog') score = (this.field.sides[side].spikes || this.field.sides[side].stealthrock || this.field.terrain) ? 40 : 10;
          if (m.id === 'tidyup') score = 34;
        } else {
          const est = estimateDamage(me, foe, m);
          score = est.damage * ((m.accuracy === true ? 100 : m.accuracy || 100) / 100);
          if (m.id === 'rapidspin' && (this.field.sides[side].spikes || this.field.sides[side].stealthrock || this.field.sides[side].toxicspikes)) score += 45;
          if (est.damage >= foe.hp) score += 120;
          score *= 0.85 + this.rng() * 0.3;
        }
        if (mistakes && this.rng() < mistakes) score = this.rng() * 50;
        if (!best || score > best.score) best = { kind: 'move', index: i, score };
      }
      if (!best) return { kind: 'move', index: 0, struggle: true };
      const chosenMove = me.moves[best.index];
      const used = this.mechanicUsed?.[side];
      if (used && chosenMove) {
        if (me.mechanic === 'mega' && !used.mega && !me.isMega) best.mechanic = 'mega';
        else if (me.mechanic === 'dynamax' && !used.dynamax && !me.dynamaxed && chosenMove.basePower && me.hp > me.maxHp * 0.4) best.mechanic = 'dynamax';
        else if (me.mechanic === 'tera' && !used.tera && !me.terastallized && (chosenMove.type === me.teraType || effectiveness(chosenMove.type, foe.types) > 1)) best.mechanic = 'tera';
        else if (me.mechanic === 'z' && !used.z && me.zType === chosenMove.type && chosenMove.basePower) best.mechanic = 'z';
      }
      return best;
    }

    bestSwitch(side) {
      if (side === 1 && this.aiController) return this.aiController.replacement();
      const foe = this.activeMons(this.other(side))[0];
      let best = null;
      this.teams[side].forEach((p, i) => {
        if (p.fainted || this.activeSlots[side].includes(i)) return;
        const off = foe ? Math.max(...p.moves.map(m => m.basePower ? effectiveness(m.type, foe.types) : 0)) : 0;
        const score = off * 2 + p.hp / p.maxHp;
        if (!best || score > best.score) best = { index: i, score };
      });
      return best?.index ?? -1;
    }

    doSwitch(side, index, opts = {}) {
      const slot = opts.slot || 0;
      const p = this.teams[side][index];
      if (!p || p.fainted || p.hp <= 0 || this.activeSlots[side].includes(index)) return false;
      const old = this.cur(side, slot);
      const lockReason = !opts.forced && L?.actionReason(old, { kind: 'switch' });
      if (lockReason) { this.say(lockReason); return false; }
      const foes = this.activeMons(this.other(side));
      if (!opts.forced && foes.some(foe => hasAbility(foe, 'shadowtag')) && !old.types.includes('Ghost')) { this.say(`${old.name} bị Shadow Tag giữ chân, không thể đổi ra!`); return false; }
      // v1.3.54：妖精之锁 / 被盯住（黑色目光、挡路、蛛网） / 蛸固 —— 无法交换
      if (!opts.forced && (this.field.pseudoWeather?.fairylock > 0)) { this.say('Fairy Lock đã khóa sân đấu, không thể đổi Pokémon!'); return false; }
      if (!opts.forced && (old.volatile?.cannotEscape || old.volatile?.octolock) && !old.types.includes('Ghost') && itemId(old) !== 'shedshell') { this.say(`${old.name} bị khóa chân, không thể thoát!`); return false; }
      if (!opts.forced && S) { const why = S.trapped(this, old); if (why) { this.say(why); return false; } }
      this.aiObserver?.see(old); // Before private off-field regeneration/cure.
      this.clearInfatuationFrom(old);
      if (old.dynamaxed && !old.fainted) this.endDynamax(old);
      if (!old.fainted && hasAbility(old, 'regenerator')) this.heal(old, Math.floor(old.maxHp / 3), 'hồi HP nhờ Regenerator');
      if (!old.fainted && hasAbility(old, 'naturalcure') && old.status) { old.status = null; this.say(`Natural Cure của ${old.name} đã chữa khỏi trạng thái bất lợi.`); }
      // v1.3.55：下场时还原被互换/覆盖的能力值、特性、变身
      if (old._transformed && old._transformBackup) {
        const _tb = old._transformBackup;
        old.speciesId = _tb.speciesId; old.stats = _tb.stats; old.types = _tb.types; old.ability = _tb.ability; old.moves = _tb.moves;
        delete old._transformed; delete old._transformBackup;
        this.say(`${old.name} trở lại hình dạng ban đầu.`);
      }
      if (old._statBackup) { old.stats = old._statBackup; delete old._statBackup; }
      if (old._abilityBackup) { old.ability = old._abilityBackup; delete old._abilityBackup; }
      old._abilitySuppressed = false;
      old._moveAgainst = null;
      old.stages = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, accuracy: 0, evasion: 0 };
      old.volatile = {};
      old._protectStreak = 0; old._aiPublicProtectStreak = 0;
      old.choiceLockedMove = null;
      old._lastMoveId = null;
      this.setActive(side, slot, index);
      // 接力棒：把能力变化与部分持续效果交给换上来的宝可梦
      if (this._batonPass && this._batonPass.side === side && this._batonPass.slot === slot) {
        const bp = this._batonPass; this._batonPass = null;
        p.stages = { ...p.stages, ...bp.stages };
        const keep = ['substitute', 'focusenergy', 'critBoost', 'magnetrise', 'aquaring', 'ingrain', 'leechseed'];
        for (const k of keep) if (bp.volatile?.[k]) p.volatile[k] = bp.volatile[k];
        this.say(`${p.name} nhận Baton Pass và kế thừa các biến đổi chỉ số!`);
      }
      this.say(`${side === 0 ? 'Phe ta' : 'Đối thủ'} thu hồi ${old.name}, tung ${p.name} ra sân!`);
      this.onEnter(side, false, slot);
      return true;
    }

    useTrainerItem(id, slot = 0){
      const item=String(id||'');if((this.itemStock[item]||0)<=0)return false;
      const p=this.cur(0, slot);if(!p||p.fainted)return false;
      const locked=L?.actionReason(p,{kind:'item'});if(locked){this.say(locked);return false;}
      const effects={xattack:[{atk:2}],xdefense:[{def:2}],xspatk:[{spa:2}],xspdef:[{spd:2}],xspeed:[{spe:2}],xaccuracy:[{accuracy:1}]};
      if(item==='guardspec'){
        this.field.sides[0].mist=5;this.itemStock[item]--;this.say('Đã dùng Guard Spec.! Chỉ số đội ta sẽ không bị đối thủ làm giảm (5 lượt).');return true;
      }
      if(item==='direhit'){
        p.volatile.critBoost=Math.max(2,Number(p.volatile.critBoost)||0);this.itemStock[item]--;this.say(`Tỉ lệ chí mạng của ${p.name} tăng mạnh!`);return true;
      }
      const boosts=effects[item]?.[0];if(!boosts)return false;
      const changed=this.changeStages(p,boosts,p);if(!changed){this.say(`Chỉ số liên quan của ${p.name} không thể tăng thêm; vật phẩm chưa bị tiêu hao.`);return false;}
      this.itemStock[item]--;this.say(`Đã dùng ${({xattack:'X Attack',xdefense:'X Defense',xspatk:'X Sp. Atk',xspdef:'X Sp. Def',xspeed:'X Speed',xaccuracy:'X Accuracy'})[item]}!`);return true;
    }
    escapeWithDoll(){
      if(this.winner!==null||this.encounterType!=='wild'||(this.itemStock.pokemondoll||0)<=0)return[];
      const start=this.log.length;const locked=L?.actionReason(this.cur(0),{kind:'run'});if(locked){this.say(locked);return this.log.slice(start);}this.itemStock.pokemondoll--;this.winner=0;this.outcome='escaped';this.escapeReason='doll';this.pendingSwitch=null;this.pendingSwitches=[];this.say('Đã dùng Poké Doll, thoát khỏi trận hoang dã thành công!');return this.log.slice(start);
    }

    /** A selected switch occupies that actor's action, while faint replacements never start a new turn. */
    turn(playerAction) {
      if (playerAction?.kind === 'capture') return this.captureTurn ? this.captureTurn(playerAction) : [];
      if (this.winner !== null || this.pendingSwitch !== null || this._turnState) return [];
      if (this.double && playerAction?.kind === 'double') return this.turnDouble(playerAction.actions || []);
      if (playerAction?.kind === 'item' && playerAction.id === 'pokemondoll') return this.escapeWithDoll();
      return this._startTurn([playerAction || { kind: 'pass' }]);
    }

    // Resolve targets from the actual move metadata. "normal" can target an ally in doubles,
    // whereas adjacentFoe cannot; neither normal nor any can target the user itself.
    doubleTargets(side, slot, move, chosen) {
      const user = this.cur(side, slot);
      if (!user || user.fainted || user.hp <= 0) return [];
      const foes = this.activeMons(this.other(side)).filter(p => p.hp > 0);
      const allies = this.activeMons(side).filter(p => p.hp > 0);
      const others = [...foes, ...allies.filter(p => p !== user)];
      const all = [user, ...others];
      const selected = chosen && Number.isInteger(chosen.slot) ? this.cur(chosen.side ?? this.other(side), chosen.slot) : null;
      let targets;
      switch (move.target) {
        case 'self': return [user];
        case 'adjacentAlly': targets = allies.filter(p => p !== user); break;
        case 'adjacentAllyOrSelf': targets = allies; break;
        case 'allies': return allies;
        case 'allyTeam': case 'allySide': return [user];
        case 'allAdjacentFoes': return foes;
        case 'allAdjacent': return others;
        case 'all': return all;
        case 'foeSide': return [foes[0] || user];
        case 'randomNormal': return foes.length ? [foes[Math.floor(this.rng() * foes.length)]] : [];
        case 'any': case 'normal': targets = others; break;
        case 'adjacentFoe': case 'scripted': default: targets = foes;
      }
      if (!targets.length) return [];
      // A vanished ally is not silently replaced with an opponent. A vanished foe may be retargeted.
      if (chosen && chosen.side === side && !targets.includes(selected)) return [];
      let target = selected && targets.includes(selected) ? selected : (foes.find(p => targets.includes(p)) || targets[0]);
      if (target._side !== side && !['self', 'adjacentAlly', 'adjacentAllyOrSelf'].includes(move.target) && !move.tracksTarget && !hasAbility(user, 'stalwart', 'propellertail')) {
        const redirected = foes.find(p => p.volatile?.followme || p.volatile?.ragepowder || (p.volatile?.spotlight && target !== p)
          || (move.type === 'Electric' && hasAbility(p, 'lightningrod'))
          || (move.type === 'Water' && hasAbility(p, 'stormdrain')));
        if (redirected) target = redirected;
      }
      return [target];
    }
    turnDouble(playerActions) { return this._startTurn(playerActions || []); }
    // Flinch has a one-turn lifetime even if no canMove check consumed it.
    // Include benched/fainted members: a skipped action must never defer it.
    _clearTurnFlinch() {
      for (const team of this.teams) for (const p of team) if (p?.volatile) delete p.volatile.flinch;
    }
    _startTurn(playerActions) {
      if (this.winner !== null || this.pendingSwitch !== null || this._turnState) return [];
      const start = this.log.length, count = this.double ? 2 : 1;
      for (let slot = 0; slot < count; slot++) {
        const reason = L?.actionReason(this.cur(0, slot), playerActions[slot]);
        if (reason) { this.say(reason); return this.log.slice(start); }
      }
      // Only a genuinely new round reaches here; a pending replacement resumes
      // _continueTurn instead, retaining any still-pending same-turn flinch.
      this._clearTurnFlinch();
      for (const side of [0, 1]) for (let slot = 0; slot < count; slot++) {
        const p = this.cur(side, slot); if (p) { p._enteredThisTurn = false; delete p.volatile.protect; delete p.volatile.endure; }
      }
      const reserved = new Set();
      const enemy = Array.from({ length: count }, (_, slot) => {
        const a = this.aiAction(1, slot, reserved);
        if (a.kind === 'switch') reserved.add(a.index);
        return a;
      });
      const actions = [0, 1].flatMap(side => Array.from({ length: count }, (_, slot) => ({
        side, slot, actor: this.cur(side, slot), action: side === 0 ? (playerActions[slot] || { kind: 'pass' }) : enemy[slot]
      }))).filter(a => a.actor && !a.actor.fainted && a.actor.hp > 0);
      for (const a of actions) if (L?.lockInfo(a.actor)) a.action = { kind: 'move', index: a.action.index ?? 0 };
      // Items affect the selected doubles slot, not always slot 0. An invalid single item costs no turn.
      for (const a of actions) if (a.side === 0 && a.action.kind === 'item') {
        if (a.action.id === 'pokemondoll') return this.escapeWithDoll();
        const used = this.useTrainerItem(a.action.id, a.slot);
        if (!used && !this.double) return this.log.slice(start);
        a.action = { kind: 'pass' };
      }
      this.turnCount++;
      this.turnMarks.push(start);
      // Switches precede moves. Do not substitute a switched-in mon for a queued actor.
      for (const a of actions) if (a.action.kind === 'switch' && this.cur(a.side, a.slot) === a.actor) {
        if (!this.doSwitch(a.side, a.action.index, { slot: a.slot })) this.say(`${a.actor.name} không thể đổi ra, kết thúc hành động lượt này.`);
        this.checkFaints({ deferReplacement: true });
      }
      this.updateWinner();
      if (this.winner !== null) return this.log.slice(start);
      const moveActions = actions.filter(a => a.action.kind === 'move' && this.cur(a.side, a.slot) === a.actor && !a.actor.fainted);
      [...moveActions].filter(a => ['mega', 'dynamax', 'tera'].includes(a.action.mechanic))
        .sort((a, b) => effStat(b.actor, 'spe') - effStat(a.actor, 'spe'))
        .forEach(a => { if (this.cur(a.side, a.slot) === a.actor && !a.actor.fainted) this.activateMechanic(a.side, a.action.mechanic, a.slot); });
      const movers = moveActions.map(a => {
        const p = a.actor;
        const usable = p.moves.filter(m => m.ppLeft > 0 && p.volatile.disableMove !== m.id);
        const locked = p.choiceLockedMove ? p.moves.findIndex(m => m.id === p.choiceLockedMove && m.ppLeft > 0) : -1;
        const encIdx = p.volatile?.encore ? p.moves.findIndex(m => m.id === p.volatile.encore.moveId && m.ppLeft > 0) : -1;
        const picked = p.moves[locked >= 0 ? locked : (encIdx >= 0 ? encIdx : a.action.index)];
        const forced = L?.forcedMove(p, MOVES);
        const logIndex = this.log.length;
        const base = forced || ((a.action.struggle || !usable.length) ? struggleMove() : resolveScriptedMove(this, p, picked || p.moves[0]));
        const callLogs = this.log.splice(logIndex);
        if (callLogs.length) base._callLogs = callLogs;
        const move = { ...transformMove(p, base, a.action.mechanic) };
        if (S) move.target = S.modifyTarget(this, p, move);
        const targets = this.doubleTargets(a.side, a.slot, move, a.action.target);
        return { ...a, move, base, prio: p.volatile?.quash ? -9 : (p.volatile?.afteryou ? 3 : this.movePriority(p, move, targets[0] || p)),
          speed: effStat(p, 'spe'), tie: this.rng(), mechanic: a.action.mechanic || null };
      });
      const trick = this.field.trickRoom > 0;
      movers.sort((x, y) => (y.prio - x.prio) || (trick ? (x.speed - y.speed) || (x.tie - y.tie) : (y.speed - x.speed) || (x.tie - y.tie)));
      S?.beforeTurn(this, movers);
      this._turnState = { movers, index: 0 };
      this._continueTurn();
      return this.log.slice(start);
    }
    _continueTurn() {
      const state = this._turnState;
      if (!state || this.pendingSwitch !== null || this.winner !== null) return;
      while (state.index < state.movers.length) {
        const m = state.movers[state.index++];
        const user = this.cur(m.side, m.slot);
        if (!user || user !== m.actor || user.fainted || user.hp <= 0) continue;
        const charged = user.volatile?.chargingMove;
        const originalTarget = charged && Number.isInteger(charged.targetSide) && Number.isInteger(charged.targetSlot) ? { side: charged.targetSide, slot: charged.targetSlot } : m.action.target;
        const targets = this.doubleTargets(m.side, m.slot, m.move, originalTarget);
        if (!targets.length) { this.say(`Chiêu thức của ${user.name} không có mục tiêu hợp lệ!`); L?.abort(user); continue; }
        const shared = {};
        for (let i = 0; i < targets.length; i++) {
          if (!targets[i] || targets[i].fainted || targets[i].hp <= 0 || user.fainted || user.hp <= 0) continue;
          this.useMove(m.side, user, targets[i], m.base, { mechanic: m.mechanic, _shared: shared,
            _doubleIndex: i, _doubleCount: targets.length, _spreadTargets: targets.length > 1 ? targets.length : 0 });
        }
        this._finishMoveScripts(user, m.base, shared);
        L?.finish(this, user, m.base, shared);
        if (m.base.basePower) delete user.volatile.helpinghand;
        this._struggled = false;
        if (this._boom === user && !user.fainted && user.hp > 0) { user.hp = 0; this.say(`${user.name} đã gục ngã!`); }
        this._boom = null;
        // Ordinary faint replacements happen after the remaining actions and residual effects.
        this.checkFaints({ deferReplacement: true });
        this.updateWinner();
        if (this.winner !== null) { this._turnState = null; return; }
        // Volt Switch / Baton Pass / forced switches must resolve before the queued actions resume.
        if (this.pendingSwitch !== null) return;
      }
      this.endOfTurn();
      this.checkFaints({ deferReplacement: true });
      this.updateWinner();
      this._turnState = null;
      if (this.winner !== null) return;
      this.checkFaints();
      this.updateWinner();
    }

    // 出招前的“不能使用”判定（挑衅 / 再来一次以外的限制都在这里）
    moveBlocked(p, move) {
      if (!p || !move) return null;
      if (p.volatile?.taunt && move.category === 'Status') return `${p.name} đang bị Taunt, không thể dùng chiêu biến hóa!`;
      const scripted = S?.blocked(this, p, move); if (scripted) return scripted;
      // v1.3.55：封印 —— 对手使用封印者也会的招式无效
      if (this.activeMons) {
        const _opp = this.activeMons(this.other(this.sideOf(p)));
        if (_opp.some(f => f.volatile?.imprison && (f.moves || []).some(m => m.id === move.id))) return `${p.name} bị Imprison phong ấn, không thể dùng ${move.name}!`;
      }
      if (p.volatile?.torment && p._lastMoveId === move.id) return `${p.name} bị Torment, không thể dùng liên tiếp cùng một chiêu!`;
      if (p.volatile?.healblock && (move.heal || move.drain || ['recover', 'roost', 'softboiled', 'milkdrink', 'slackoff', 'healorder', 'synthesis', 'moonlight', 'morningsun', 'shoreup', 'strengthsap', 'wish', 'rest'].includes(move.id))) return `${p.name} bị Heal Block, không thể hồi phục HP!`;
      return null;
    }

    canMove(p, move = null) {
      if (move && p.volatile.disableMove === move.id) { this.say(`Chiêu ${move.name} của ${p.name} bị Disable khóa lại!`); return false; }
      if (p.status === 'slp') {
        p.sleepTurns--;
        if (p.sleepTurns > 0) {
          if (!['sleeptalk', 'snore'].includes(move?.id)) { this.say(`${p.name} đang ngủ say.`); return false; }
        } else { p.status = null; this.say(`${p.name} đã tỉnh giấc!`); }
      }
      if (p.status === 'frz') {
        if (move?.flags?.defrost && !(move.id === 'burnup' && !p.types.includes('Fire'))) { p.status = null; this.say(`${p.name} dùng ${move.name} làm tan băng trên người!`); }
        else if (this.rng() < 0.2) { p.status = null; this.say(`${p.name} đã thoát khỏi trạng thái đóng băng!`); }
        else { this.say(`${p.name} bị đóng băng, không thể hành động!`); return false; }
      }
      if (p.status === 'par' && this.rng() < 0.25) { this.say(`${p.name} bị tê liệt, không thể hành động!`); return false; }
      if (p.volatile.confusion) {
        p.volatile.confusion--;
        this.say(`${p.name} rơi vào trạng thái hỗn loạn!`);
        if (p.volatile.confusion <= 0) { delete p.volatile.confusion; this.say(`${p.name} đã hết hỗn loạn.`); }
        else if (this.rng() < 0.33) {
          const dmg = Math.max(1, Math.floor((((2 * p.level / 5 + 2) * 40 * effStat(p, 'atk') / effStat(p, 'def')) / 50) + 2));
          this.applyDamage(p, dmg, `${p.name} tự đánh trúng mình trong cơn hỗn loạn!`, { direct: true });
          return false;
        }
      }
      if (p.volatile?.attract) {
        const a=p.volatile.attract,source=this.teams[a.sourceSide]?.[a.sourceIndex];
        if(!source||source.fainted||source.hp<=0||!this.activeMons(a.sourceSide).includes(source)){
          delete p.volatile.attract;this.say(`Trạng thái mê hoặc của ${p.name} đã được giải trừ.`);
        }else if(this.rng()<0.5){this.say(`${p.name} bị mê hoặc, không thể hành động!`);return false;}
      }
      if (p.volatile.flinch) { delete p.volatile.flinch; if (p.dynamaxed) { /* Dynamax cannot flinch */ } else { this.say(`${p.name} bị chùn bước, không thể hành động!`); if (hasAbility(p, 'steadfast')) this.changeStages(p, { spe: 1 }, p); return false; } }
      return true;
    }

    lockInfo(p) { return L?.lockInfo(p) || null; }
    actionReason(p, action) { return L?.actionReason(p, action) || null; }
    confusionBlocked(p, source) {
      if (source && source !== p && isGrounded(p) && this.field.terrain === 'misty') { this.say('Misty Terrain bảo vệ Pokémon khỏi hỗn loạn!'); return true; }
      if (source && source !== p && source._side !== p._side && (this.field.sides[p._side]?.safeguard || 0) > 0 && !hasAbility(source, 'infiltrator')) { this.say(`${p.name} đang được Safeguard bảo vệ!`); return true; }
      return false;
    }
    tryConfusion(p, source = p) {
      if (!p || p.fainted || p.hp <= 0 || p.volatile.confusion) return false;
      if (this.confusionBlocked(p, source)) return false;
      if (hasAbility(p, 'owntempo')) { this.say(`Own Tempo giúp ${p.name} không bị hỗn loạn!`); return false; }
      p.volatile.confusion = 2 + Math.floor(this.rng() * 4); this.say(`${p.name} rơi vào trạng thái hỗn loạn!`); this.checkItemTrigger(p, 'confusion'); return true;
    }
    useMove(side, user, target, baseMove, opts = {}) {
      const own = !opts._shared, shared = opts._shared || {};
      const prevMold = this._moldTarget, prevScope = this._activeMoveScope;
      this._activeMoveScope = { user, shared };
      if (target && target !== user && (baseMove?.ignoreAbility || hasAbility(user, ...MOLD_ABILITIES))) this._moldTarget = target;
      try { return this._useMove(side, user, target, baseMove, { ...opts, _shared: shared }); }
      finally { this._moldTarget = prevMold; this._activeMoveScope = prevScope; if (own) { this._finishMoveScripts(user, baseMove, shared); L?.finish(this, user, baseMove, shared); } }
    }
    /** After all targets: crash / recoil scripts and the "last move failed" flag (Stomping Tantrum). */
    _finishMoveScripts(user, base, shared) {
      if (!shared || shared._finScripts || !user) return;
      shared._finScripts = true;
      if (!shared.started) return;
      const move = shared.move || base;
      // Ordinary recoil uses actual total damage and happens before held-item
      // AfterMoveSecondarySelf; zero HP is not allowed to heal back to life.
      if (shared.totalMoveDamage > 0 && move.recoil && user.hp > 0 && !user.fainted && !hasAbility(user, 'rockhead'))
        this.applyDamage(user, Math.max(1, Math.round(shared.totalMoveDamage * move.recoil[0] / move.recoil[1])), `${user.name} chịu sát thương phản chấn!`);
      if (move.id === 'struggle' && shared.hitForItems && user.hp > 0 && !user.fainted)
        this.applyDamage(user, Math.max(1, Math.round((user.normalMaxHp || user.maxHp) / 4)), `${user.name} chịu sát thương phản chấn!`, { direct: true });
      S?.afterMove(this, user, move, shared);
      if (shared.hitForItems && !move.flags?.futuremove && !sheerForceApplies(user, move) && user.hp > 0 && !user.fainted) {
        const item = activeItemId(user);
        if (item === 'lifeorb') { const lost = this.applyDamage(user, Math.max(1, Math.floor((user.normalMaxHp || user.maxHp) / 10)), `${user.name} mất HP do Life Orb!`); if (lost > 0) { user._aiPublicItem = item; user._aiPublicItemKnown = true; } }
        else if (item === 'shellbell' && shared.totalMoveDamage > 0) { const healed = this.heal(user, Math.max(1, Math.floor(shared.totalMoveDamage / 8)), 'hồi HP nhờ Shell Bell'); if (healed > 0) { user._aiPublicItem = item; user._aiPublicItemKnown = true; } }
      }
      // Resolve pivots only after recoil/items, for both player and AI. This
      // prevents a fainted U-turn user switching and Regenerator healing first.
      if (shared.selfSwitch && user.hp > 0 && !user.fainted && this.winner === null) this.requestSelfSwitch(user, shared.selfSwitch);
      if (shared.forceSwitch && shared.forceSwitch.target.hp > 0 && !shared.forceSwitch.target.fainted && this.winner === null && this.outcome !== 'escaped') this.forceTargetOut(shared.forceSwitch.target, user, shared.forceSwitch.move);
      const lines = this.log.slice(shared.logStart ?? this.log.length);
      user._lastMoveFailed = !!shared.scriptFailed || (!!shared.reachedTarget && !shared.anyHit) || lines.some(l => typeof l === 'string' && (l.includes('Nhưng thất bại') || l.includes('nhưng đã thất bại')));
    }
    /** A wild Pokémon leaves the battle by itself (Teleport). */
    wildFlee(p, msg) {
      this.outcome = 'escaped'; this.escapeReason = 'wildFled'; this.winner = 0;
      this.pendingSwitch = null; this.pendingSwitches = [];
      this.say(`${msg} Trận đấu kết thúc.`);
    }
    /** Future Sight / Doom Desire landing at the end of a turn. */
    futureHit(user, target, move) {
      const est = estimateDamage(user, target, move, 0.85 + this.rng() * 0.15);
      if (est.eff === 0) { this.say(`Không có tác dụng lên ${target.name}...`); return; }
      const beforeHp = target.hp;
      const dealt = this.applyMoveDamage(target, est.damage, user, move);
      if (est.eff > 1) this.say('Hiệu quả tuyệt vời!'); else if (est.eff < 1) this.say('Hiệu quả không tốt lắm...');
      if (dealt > 0) this.onDamagingHit(user, target, move, dealt, false, est.eff, beforeHp);
    }
    _useMove(side, user, target, baseMove, opts = {}) {
      const shared = opts._shared || null;
      const firstAction = !shared || !shared.started;
      if (shared?.cancelled) return;
      if (!firstAction && target && shared?._animEv) { const tp = this._animPos(target); if (!shared._animEv.targets.some(t => t.side === tp.side && t.index === tp.index)) shared._animEv.targets.push(tp); }
      let move = shared?.move || baseMove;
      const ppSource = baseMove._ppSource || baseMove;
      // The first target receives an empty shared object as well. Compute the
      // Z decision there, then reuse it for the remaining spread targets.
      let wantsZ = firstAction ? (opts.mechanic === 'z' && !this.mechanicUsed[side].z && user.mechanic === 'z' && user.zType === baseMove.type) : !!shared.wantsZ;
      if (firstAction) {
        if (wantsZ) move = makeZMove(user, baseMove);
        if (user.dynamaxed) move = makeMaxMove(user, baseMove);
        if (S) move = S.prepare(this, user, target, move, { exec: true });
        move = { ...move, _spreadTargets: opts._spreadTargets || 0, _executing: true };
        if (shared) { shared.started = true; shared.move = move; shared.wantsZ = wantsZ; }
      }
      if (firstAction && baseMove._isRecharge) { this.anim('recharge', this._animPos(user)); L?.before(this, user, target, move, shared); return; }
      const protectMove = ['protect', 'maxguard', 'endure'].includes(move.volatileStatus);
      if (firstAction && !protectMove) user._protectStreak = 0;
      if (firstAction) {
        const blocked = this.moveBlocked(user, ppSource);
        if (blocked) { this.say(blocked); if (shared) shared.cancelled = true; return; }
      }
      if (firstAction && !this.canMove(user, ppSource)) { this.anim('cant', { ...this._animPos(user), status: user.status || null }); if (protectMove) user._protectStreak = 0; if (shared) shared.cancelled = true; return; }
      if (firstAction) {
        user._participated = true;
        this.moveCount++;
        if (baseMove.id === 'struggle') { this._struggled = true; this.say(`${user.name} không còn chiêu nào dùng được nữa!`); }
        if (!baseMove._continuation && ppSource.ppLeft > 0 && baseMove.id !== 'struggle') ppSource.ppLeft--;
        if (wantsZ) { this.mechanicUsed[side].z = true; this.say(`💥 ${user.name} tung ra Z-Move!`); this.anim('zpower', this._animPos(user)); }
        if (['choiceband', 'choicespecs', 'choicescarf'].includes(itemId(user)) && !user.choiceLockedMove) user.choiceLockedMove = baseMove.id;
        if (baseMove._callLogs) for (const line of baseMove._callLogs) this.say(line);
        if ((['sleeptalk', 'snore'].includes(ppSource.id) && user.status !== 'slp' && !hasAbility(user, 'comatose')) || baseMove._callFailed) {
          this.say('Nhưng thất bại! (Hiện không thể thi triển chiêu này)'); return;
        }
        this.say(`${user.name} sử dụng ${move.name}!`);
        if (shared) shared.logStart = this.log.length;
        if (move._scriptNote) this.say(move._scriptNote);
        this._prevMoveRecord = this._lastMoveRecord; this._lastMoveRecord = { id: baseMove.id, turn: this.turnCount };
        (user.volatile.usedMoves ||= {})[baseMove.id] = true; user._actedTurn = this.turnCount;
        // Only a publicly executed learned command is remembered; called/random
        // moves do not falsely reveal an extra learned moveslot. No pending action.
        const publicId = ppSource.id || baseMove.id;
        const publicMoves = (user._aiPublicMoves ||= []);
        let publicMove = publicMoves.find(m => m.id === publicId);
        if (!publicMove) publicMoves.push(publicMove = { id: publicId, used: 0 });
        if (!baseMove._continuation && publicId !== 'struggle') publicMove.used++;
        user._aiPublicLastMove = baseMove.id;
        user._aiPublicProtectStreak = protectMove ? (user._aiPublicProtectStreak || 0) + 1 : 0;
        const moveEv = this.anim('move', { ...this._animPos(user), moveId: move.id, baseId: baseMove.id, category: move.category, moveType: move.type,
          moveTarget: move.target, z: !!move._isZ, max: !!move._isMax, targets: target ? [this._animPos(target)] : [] });
        if (shared && moveEv) shared._animEv = moveEv;
        user._lastMoveId = baseMove.id; user._lastMoveType = baseMove.type; this._lastExecutedMove = baseMove.id;
        if (L?.before(this, user, target, move, shared)) { if (moveEv && shared?.charging) moveEv.prepare = true; return; }
      }
      if (firstAction && protectMove) {
        const streak = Math.max(0, Number(user._protectStreak) || 0);
        const chance = streak ? 1 / (3 ** streak) : 1;
        if (chance < 1 && this.rng() >= chance) {
          user._protectStreak = 0;
          this.say('Nhưng thất bại!');
          this.checkItemTrigger(user, 'pp');
          return;
        }
        user._protectStreak = streak + 1;
      }
      if (firstAction && S) {
        const r = S.tryMove(this, user, target, move, shared || {});
        if (r) {
          if (typeof r === 'string') this.say(r);
          if (shared) { shared.cancelled = true; shared.scriptFailed = typeof r === 'string'; }
          if (r.handled && shared) shared.scriptHandled = true;
          this.checkItemTrigger(user, 'pp');
          return;
        }
      }
      if (firstAction && (move.selfdestruct === 'always' || baseMove.id === 'finalgambit')) this._boom = user; // v1.3.5：大爆炸 / 自爆 / 搏命，使用后自己倒下
      // Status moves are not inherently self-targeting: use the explicit target chosen by the caller.
      const ghostCurse = move.id === 'curse' && user.types?.includes('Ghost');
      let realTarget = move.id === 'curse' ? (ghostCurse ? target : user) : (move.target === 'self' ? user : target);
      // v1.3.55：魔法反射 / 抢夺 —— 弹回对手的变化招式
      if (target && target !== user && move.category === 'Status' && !move.sideCondition && !move.pseudoWeather) {
        if (target.volatile?.magiccoat && move.target !== 'self') { this.say(`Magic Coat của ${target.name} đã phản ngược chiêu thức!`); realTarget = user; opts._reflectedBy = target; }
        else if (target.volatile?.snatch && (move.heal || (move.boosts && move.target === 'self'))) { this.say(`${target.name} đã cướp hiệu ứng chiêu thức của đối thủ!`); realTarget = target; opts._snatched = true; }
      }
      if (realTarget !== user) realTarget._moveAgainst = move.id;
      if (realTarget !== user && shared) shared.reachedTarget = true;
      if (firstAction && !baseMove._continuation && !baseMove._calledBy && realTarget !== user && hasAbility(realTarget, 'pressure') && ppSource.ppLeft > 0) ppSource.ppLeft--;
      if (realTarget !== user && !L?.canHit(user, realTarget, move).allowed) { this.anim('miss', { ...this._animPos(user), target: this._animPos(realTarget) }); this.say(`${realTarget.name} ở vị trí đặc biệt nên tránh được đòn đánh!`); return; }
      if (realTarget !== user && ['phantomforce', 'shadowforce', 'feint', 'hyperspacefury', 'hyperspacehole'].includes(move.id)) delete realTarget.volatile.protect;
      const priority = this.movePriority(user, move, realTarget);
      if (realTarget !== user && priority > 0 && hasAbility(realTarget, 'dazzling', 'queenlymajesty', 'armortail')) { this.say(`Đặc tính của ${realTarget.name} đã chặn chiêu ưu tiên!`); return; }
      if (realTarget !== user && priority > 0 && this.field.terrain === 'psychic' && isGrounded(realTarget)) { this.say('Psychic Terrain bảo vệ Pokémon, chiêu ưu tiên thất bại!'); return; }
      if (realTarget !== user && hasAbility(user, 'prankster') && move.category === 'Status' && realTarget.types.includes('Dark')) { this.say(`Không có tác dụng lên ${realTarget.name}...`); return; }
      if (realTarget !== user && realTarget.volatile.protect && move.flags?.protect && !(move.basePower && (move._isZ || move._isMax))) { this.say(`${realTarget.name} đã phòng thủ trước đòn tấn công!`); return; }
      if (realTarget !== user) {
        const guard = this.field.sides[this.sideOf(realTarget)];
        if (guard?.wideguard && move.basePower && ['allAdjacent', 'allAdjacentFoes', 'all'].includes(move.target)) { this.say(`Phe của ${realTarget.name} đang được Wide Guard bảo vệ!`); return; }
        if (guard?.quickguard && this.movePriority(user, move, realTarget) > 0) { this.say(`Phe của ${realTarget.name} đang được Quick Guard bảo vệ!`); return; }
        if (guard?.matblock && move.basePower) { this.say(`Phe của ${realTarget.name} đã chặn đòn bằng Mat Block!`); return; }
      }
      if (S && realTarget !== user) {
        const r = S.tryHit(this, user, realTarget, move);
        if (r) { if (typeof r === 'string') this.say(r); else if (r.handled && shared) shared.anyHit = true; this.checkItemTrigger(user, 'pp'); return; }
      }
      let interaction = realTarget !== user ? abilityMoveInteraction(user, realTarget, move) : null;
    // 千箭齐发 / 千波激荡可以打中飘浮特性
    if (interaction && interaction.kind === 'immune' && move.type === 'Ground' && ignoresImmunity(move, 'Ground')
      && ['Lơ Lửng', 'Nuốt Đất'].includes(interaction.label)) interaction = null;
      if (interaction) {
        realTarget._aiPublicAbility = abilityId(realTarget);
        this.say(`${interaction.label} của ${realTarget.name} vô hiệu hóa chiêu thức!`);
        if (interaction.kind === 'heal') this.heal(realTarget, Math.floor(realTarget.maxHp / 4), 'hồi HP nhờ Đặc tính');
        if (interaction.kind === 'boost') this.changeStages(realTarget, interaction.boosts, realTarget);
        if (interaction.kind === 'flashfire') { realTarget.volatile.flashfire = true; this.say(`Flash Fire của ${realTarget.name} đã được kích hoạt!`); }
        return;
      }
      // Showdown-style OHKO type metadata (for example Sheer Cold's `ohko: 'Ice'`) is an explicit immunity rule.
      if (typeof move.ohko === 'string' && realTarget.types?.includes(move.ohko)) {
        this.say(`Không có tác dụng lên ${realTarget.name}...`);
        return;
      }
      // Accuracy
      let acc = move.accuracy === true || move.accuracy == null ? 100 : move.accuracy;
      if (move.ohko && realTarget !== user) {
        if (user.level < realTarget.level) { this.say(`Không có tác dụng lên ${realTarget.name}... (cấp độ thấp hơn đối thủ)`); return; }
        acc = 30 + (user.level - realTarget.level);
      }
      const targetEvasion = move.ignoreEvasion ? 0 : hasAbility(user, 'keeneye') ? Math.min(0, realTarget.stages.evasion || 0) : (realTarget.stages.evasion || 0);
      if (S && realTarget !== user && S.accuracy(this, user, realTarget, move, acc) === true) acc = Infinity;
      // accuracy:true denotes a never-miss move, not a 100%-accuracy move.
      if (!move.ohko && move.accuracy !== true) acc *= stageMult((user.stages.accuracy || 0), 'acc') * stageMult(targetEvasion, 'eva');
      if (move.accuracy !== true && move.category === 'Physical' && hasAbility(user, 'hustle')) acc *= 0.8;
      if (move.accuracy !== true && this.field.gravity > 0) acc *= 5 / 3;
      if (move.accuracy !== true && hasAbility(user, 'compoundeyes')) acc *= 1.3;
      if (move.accuracy !== true && itemId(user) === 'widelens') acc *= 1.1;
      if (move.type === 'Fire' && user.volatile?.powder) {
        delete user.volatile.powder;
        this.say(`Bột trên người ${user.name} bốc cháy do tia lửa!`);
        this.applyDamage(user, Math.max(1, Math.floor(user.maxHp / 4)), `${user.name} chịu sát thương từ vụ nổ bột!`);
        return;
      }
      if (realTarget !== user && !realTarget.volatile?.lockon && this.rng() * 100 > acc) { this.anim('miss', { ...this._animPos(user), target: this._animPos(realTarget) }); this.say(`Nhưng đòn đánh đã trượt ${realTarget.name}!`); return; }
      if (move.id === 'pollenpuff' && realTarget !== user && this.sideOf(realTarget) === side) {
        this.heal(realTarget, Math.floor(realTarget.maxHp / 2), 'được hồi HP nhờ Pollen Puff');
        if (firstAction) { user._lastMoveId = baseMove.id; user._lastMoveType = baseMove.type; }
        this.checkItemTrigger(user, 'pp');
        return;
      }
      if (move.id === 'curse') {
        if (!ghostCurse) {
          this.changeStages(user, { atk: 1, def: 1, spe: -1 }, user);
          return;
        }
        if (!target || target === user || target.fainted || target.volatile?.curse) { this.say('Nhưng thất bại!'); return; }
        const cost = Math.max(1, Math.floor(user.maxHp / 2));
        if (user.hp <= cost) { this.say('Không đủ HP để thi triển Curse; nhưng thất bại!'); return; }
        this.applyDamage(user, cost, `${user.name} tiêu hao một nửa HP tối đa để gieo lời nguyền!`, { direct: true });
        target.volatile.curse = true;
        this.say(`${target.name} đã bị dính Curse! Cuối mỗi lượt sẽ mất 1/4 HP tối đa.`);
        return;
      }
      if (['brickbreak', 'psychicfangs'].includes(move.id) && realTarget !== user) {
        const sc = this.field.sides[this.sideOf(realTarget)];
        if (sc.reflect || sc.lightscreen || sc.auroraveil) { sc.reflect = 0; sc.lightscreen = 0; sc.auroraveil = 0; this.say(`Lá chắn của phe ${realTarget.name} đã bị phá vỡ!`); }
      }

      const hits = L ? L.hitCount(move, user, this.rng) : (Array.isArray(move.multihit) ? move.multihit[1] : (move.multihit || 1));
      const multiAccuracy = L?.MULTI_ACCURACY.has(move.id) && !hasAbility(user, 'skilllink') && itemId(user) !== 'loadeddice';
      let landedHits = 0;
      let anyHit = false;
      let lastDealt = 0;
      for (let h = 0; h < hits; h++) {
        if (realTarget.fainted || realTarget.hp <= 0 || user.fainted || user.hp <= 0) break;
        if (h > 0 && multiAccuracy && this.rng() * 100 > acc) { this.say(`Đòn đánh kế tiếp đã trượt ${realTarget.name}!`); break; }
        const hitMove = ['triplekick', 'tripleaxel'].includes(move.id) ? { ...move, basePower: move.basePower * (h + 1) } : move;
        let connected = true, hitSubstitute = false;
        if (move.basePower) {
          // PS critRatio starts at 1 (ordinary); engine table starts at 0.
          let critStage = Math.max(0, (move.critRatio || 1) - 1);
          critStage += user.volatile.critBoost || 0;
          if (hasAbility(user, 'superluck')) critStage += 1;
          if (['scopelens', 'razorclaw'].includes(itemId(user))) critStage += 1;
          const crit = !(this.field.sides[this.sideOf(realTarget)]?.luckychant > 0) && !hasAbility(realTarget, 'battlearmor', 'shellarmor') && (user.volatile.laserFocusUntil != null || move.willCrit === true || this.rng() < [1 / 24, 1 / 8, 1 / 2, 1][Math.min(3, critStage)]);
          const est = estimateDamage(user, realTarget, hitMove, 0.85 + this.rng() * 0.15, { crit });
          if (est.eff === 0 && !ignoresImmunity(move, move.type)) { this.say(`Không có tác dụng lên ${realTarget.name}...`); connected = false; }
          else {
            anyHit = true;
            const beforeHp = realTarget.hp;
            let dmg = est.damage;
            if (crit) dmg = Math.floor(dmg * (hasAbility(user, 'sniper') ? 2.25 : 1.5));
            const dealt = this.applyMoveDamage(realTarget, dmg, user, move); lastDealt = dealt; hitSubstitute = !!this._lastMoveDamage?.substitute;
            if (crit) this.say('Đòn chí mạng!');
            if (est.eff > 1) this.say('Hiệu quả tuyệt vời!'); else if (est.eff < 1 && est.eff > 0) this.say('Hiệu quả không tốt lắm...');
            if (dealt > 0) this.onDamagingHit(user, realTarget, move, dealt, crit, est.eff, beforeHp);
            if (move.drain && !user.fainted && user.hp > 0) this.heal(user, Math.max(1, Math.ceil(dealt * move.drain[0] / move.drain[1])), 'hút hồi HP');
          }
        } else if (realTarget !== user && specialDamageInfo(user, realTarget, move)) {
          // v1.3.5：固定伤害 / 特殊威力 / 一击必杀
          const sp = specialDamageInfo(user, realTarget, move, this.rng());
          if (sp && sp.label) this.say(sp.label);
          const probe = sp && sp.counterHit ? { eff: 1 } : estimateDamage(user, realTarget, { ...move, basePower: sp.basePower || 1, type: sp.type || move.type }, 1);
          if (probe.eff === 0) { this.say(`Không có tác dụng lên ${realTarget.name}...`); connected = false; }
          else if (sp.kind === 'fixed' && sp.damage <= 0) { this.say('Nhưng thất bại!'); connected = false; }
          else {
            anyHit = true;
            const beforeHp = realTarget.hp;
            let dmg, eff = 1;
            if (sp.kind === 'ohko') dmg = realTarget.hp;
            else if (sp.kind === 'fixed') dmg = sp.damage;
            else { const est = estimateDamage(user, realTarget, { ...move, basePower: sp.basePower, type: sp.type || move.type }, 0.85 + this.rng() * 0.15); dmg = est.damage; eff = est.eff; }
            const dealt = this.applyMoveDamage(realTarget, dmg, user, move); lastDealt = dealt; hitSubstitute = !!this._lastMoveDamage?.substitute;
            if (sp.kind === 'ohko' && realTarget.hp <= 0) this.say('Một kích tất sát!');
            if (eff > 1) this.say('Hiệu quả tuyệt vời!'); else if (eff < 1 && eff > 0) this.say('Hiệu quả không tốt lắm...');
            if (dealt > 0) this.onDamagingHit(user, realTarget, move, dealt, false, eff, beforeHp);
          }
        } else anyHit = true;
        if (connected) landedHits++;
        // Guaranteed move effects (on target / self)
        if (connected && !hitSubstitute && !realTarget.fainted) this.applyEffects(user, realTarget, move, move, opts);
        if (connected && S) S.onHit(this, user, realTarget, move, { damage: lastDealt, substitute: hitSubstitute, ko: realTarget.hp <= 0 || realTarget.fainted });
        // Showdown rolls every entry of `secondaries` independently (Fire Fang: burn 10% and flinch 10%).
        const secList = move.secondaries?.length ? move.secondaries : (move.secondary ? [move.secondary] : []);
        const sheer = sheerForceApplies(user, move);
        if (connected && !sheer) for (const sec of secList) {
          if ((hitSubstitute || realTarget.fainted || realTarget.hp <= 0) && !sec.self) continue;
          if (hasAbility(realTarget, 'shielddust') && !sec.self) continue;
          let chance = sec.chance ?? 100;
          if (hasAbility(user, 'serenegrace')) chance *= 2;
          if (this.field.sides[user._side]?.rainbow > 0) chance *= 2;
          if (this.rng() * 100 < chance) { this.applyEffects(user, sec.self && !sec.boosts && !sec.status && !sec.volatileStatus ? user : realTarget, move, sec, opts); S?.onSecondary(this, user, realTarget, move); }
        }
        if (move.self && firstAction && !sheer && !user.fainted && user.hp > 0) this.applyEffects(user, user, move, move.self, opts);
        if (user.fainted || user.hp <= 0) break;
      }
      if (hits > 1 && landedHits) this.say(`Đánh trúng ${landedHits} lần!`);
      if (shared && anyHit) shared.anyHit = true;
      const lastTarget = !shared || (opts._doubleIndex ?? 0) >= (opts._doubleCount || 1) - 1;
      const moveHit = shared ? !!shared.anyHit : anyHit;
      if (lastTarget && moveHit && move._isMax && !user.fainted) this.applyMaxMoveEffect(user, realTarget, move);
      if (lastTarget && moveHit && ['rapidspin', 'mortalspin'].includes(move.id) && !user.fainted) {
        if (this.clearHazards(this.sideOf(user))) this.say(`${user.name} đã dọn sạch bẫy trên sân phe mình!`);
      }
      if (anyHit && move.heal && !realTarget.fainted && realTarget.hp > 0) {
        const recipient = opts._snatched ? realTarget : (move.target === 'self' ? user : realTarget);
        this.heal(recipient, Math.floor(recipient.maxHp * move.heal[0] / move.heal[1]), 'hồi phục HP');
      }
      if (firstAction) { if (user.volatile?.destinybond && baseMove.id !== 'destinybond') delete user.volatile.destinybond; user._lastMoveId = baseMove.id; user._lastMoveType = baseMove.type; this._lastExecutedMove = baseMove.id; }
      // 自我替换：伏特替换 / 急速折返 / 快速折返 / 抛下狠话 / 接力棒 …
      if (lastTarget && moveHit && move.selfSwitch && !user.fainted && user.hp > 0 && this.winner === null) shared.selfSwitch = move;
      // 强制替换：吼叫 / 吹飞 / 龙尾 / 巴投
      if (lastTarget && moveHit && move.forceSwitch && !realTarget.fainted && realTarget.hp > 0 && this.winner === null && this.outcome !== 'escaped') shared.forceSwitch = { target: realTarget, move };
      if (lastTarget) this.checkItemTrigger(user, 'pp');
    }

    applyEffects(user, target, move, eff, context = {}) {
      if (!eff) return;
      // For a reflected gender-dependent move the reflector is the effective
      // source; the actual recipient can be the original user.
      const effectSource=context._reflectedBy&&['attract','captivate'].includes(move.id)?context._reflectedBy:user;
      // v1.3.54：戏法防守 —— 对手的变化招式无效（不影响自己一方的自我招式与场地类）
      if (eff === move && move.category === 'Status' && target && target._side !== effectSource._side
        && !move.sideCondition && !move.pseudoWeather && (this.field.sides[this.sideOf(target)]?.craftyshield > 0)) {
        this.say(`Phe của ${target.name} đang được Crafty Shield bảo vệ!`); return;
      }
      if (eff.self && eff !== move) this.applyEffects(user, user, move, eff.self);
      if (eff === move && (context._doubleIndex == null || context._doubleIndex === 0)) {
        if (move._zStatus && move.zMove && !move._zApplied) {
          move._zApplied = true;
          const z = move.zMove;
          if (z.boost) this.changeStages(user, z.boost, user);
          if (z.effect === 'clearnegativeboost') { for (const k of Object.keys(user.stages)) if (user.stages[k] < 0) user.stages[k] = 0; this.say(`Sức mạnh Z-Move đã xóa bỏ các chỉ số bị giảm của ${user.name}!`); }
          if (z.effect === 'crit2') { user.volatile.critBoost = 2; this.say(`Sức mạnh Z-Move giúp ${user.name} dễ đánh chí mạng hơn!`); }
          if (z.effect === 'heal') this.heal(user, user.maxHp, 'hồi đầy HP nhờ sức mạnh Z-Move');
        }
        if (move.weather) this.setWeather(move.weather, 5, user, { failIfSame: true });
        if (move.terrain) this.setTerrain(move.terrain, 5, user, { failIfSame: true });
        if (move.pseudoWeather === 'trickroom') {
          if (this.field.trickRoom > 0) { this.field.trickRoom = 0; this.say('Không gian méo mó đã trở lại bình thường!'); }
          else { this.field.trickRoom = 5; this.say('Không gian bị bóp méo (Trick Room: đảo ngược thứ tự tốc độ)!'); }
        }
        if (move.pseudoWeather === 'gravity') { this.field.gravity = 5; this.say('Trọng lực trở nên mạnh hơn!'); }
        if (move.pseudoWeather === 'magicroom') { this.field.magicRoom = 5; this.say('Magic Room kích hoạt: mọi Pokémon không thể dùng vật phẩm (5 lượt)!'); }
        else if (move.pseudoWeather === 'wonderroom') { this.field.wonderRoom = 5; this.say('Wonder Room kích hoạt: hoán đổi Phòng thủ và Thủ ĐB (5 lượt)!'); }
        else if (['watersport', 'mudsport', 'iondeluge', 'fairylock'].includes(move.pseudoWeather)) {
          this.field.pseudoWeather = this.field.pseudoWeather || {};
          this.field.pseudoWeather[move.pseudoWeather] = move.pseudoWeather === 'fairylock' ? 2 : 5;
          const PW_MSG = { watersport: 'Nước phủ đầy sân (giảm nửa uy lực chiêu hệ Lửa)!', mudsport: 'Bùn phủ đầy sân (giảm nửa uy lực chiêu hệ Điện)!', iondeluge: 'Ion Deluge: chiêu hệ Thường biến thành hệ Điện!', fairylock: 'Fairy Lock: cả hai bên không thể đổi Pokémon!' };
          this.say(PW_MSG[move.pseudoWeather]);
        }
        if (move.sideCondition) {
          const userSide = this.sideOf(user), foeSide = this.other(userSide);
          const scSide = move.target === 'foeSide' ? foeSide : userSide;
          const sc = this.field.sides[scSide];
          if (move.sideCondition === 'stealthrock' && !sc.stealthrock) { sc.stealthrock = true; this.say(`Đá nhọn Stealth Rock rải khắp sân ${scSide === 0 ? 'phe ta' : 'đối thủ'}!`); }
          if (move.sideCondition === 'spikes' && sc.spikes < 3) { sc.spikes++; this.say(`Spikes được rải khắp sân ${scSide === 0 ? 'phe ta' : 'đối thủ'} (${sc.spikes} lớp)!`); }
          if (move.sideCondition === 'toxicspikes' && sc.toxicspikes < 2) { sc.toxicspikes++; this.say(`Toxic Spikes được rải khắp sân ${scSide === 0 ? 'phe ta' : 'đối thủ'} (${sc.toxicspikes} lớp)!`); }
          if (move.sideCondition === 'stickyweb' && !sc.stickyweb) { sc.stickyweb = true; this.say(`Sticky Web giăng kín sân ${scSide === 0 ? 'phe ta' : 'đối thủ'}!`); }
          const screenTurns = itemId(user) === 'lightclay' ? 8 : 5;
          if (move.sideCondition === 'reflect') { sc.reflect = screenTurns; this.say(`${scSide === 0 ? 'Phe ta' : 'Đối thủ'} được Reflect bảo vệ!`); }
          if (move.sideCondition === 'lightscreen') { sc.lightscreen = screenTurns; this.say(`${scSide === 0 ? 'Phe ta' : 'Đối thủ'} được Light Screen bảo vệ!`); }
          if (move.sideCondition === 'auroraveil') {
            if (this.weather === 'snow') { sc.auroraveil = screenTurns; this.say(`${scSide === 0 ? 'Phe ta' : 'Đối thủ'} được Aurora Veil bảo vệ!`); }
            else this.say('Nhưng thất bại (Aurora Veil cần trời tuyết)!');
          }
          if (move.sideCondition === 'tailwind') { sc.tailwind = 4; this.say(`Tailwind nổi lên phía ${scSide === 0 ? 'phe ta' : 'đối thủ'}!`); }
          if (move.sideCondition === 'safeguard') { sc.safeguard = 5; this.say(`${scSide === 0 ? 'Phe ta' : 'Đối thủ'} được Safeguard bảo vệ (miễn trạng thái bất lợi)!`); }
          if (move.sideCondition === 'mist') { sc.mist = 5; this.say(`${scSide === 0 ? 'Phe ta' : 'Đối thủ'} được Mist bao phủ (không bị đối thủ giảm chỉ số)!`); }
          if (move.sideCondition === 'luckychant') { sc.luckychant = 5; this.say(`${scSide === 0 ? 'Phe ta' : 'Đối thủ'} được Lucky Chant bảo vệ (không bị đánh chí mạng)!`); }
          if (move.sideCondition === 'craftyshield') { sc.craftyshield = 5; this.say(`${scSide === 0 ? 'Phe ta' : 'Đối thủ'} dựng lên Crafty Shield!`); }
          if (['wideguard', 'quickguard', 'matblock'].includes(move.sideCondition)) { sc[move.sideCondition] = true; this.say(`${scSide === 0 ? 'Phe ta' : 'Đối thủ'} dựng lên phòng hộ!`); }
        }
        if (move.id === 'defog') {
          this.changeStages(target, { evasion: -1 }, user);
          let removed = false;
          for (const sd of [0, 1]) { removed = this.clearHazards(sd) || removed; const sc = this.field.sides[sd]; if (sc.reflect || sc.lightscreen || sc.auroraveil) { sc.reflect = 0; sc.lightscreen = 0; sc.auroraveil = 0; removed = true; } }
          if (this.field.terrain) { this.field.terrain = null; this.field.terrainTurns = 0; removed = true; }
          if (removed) this.say('Bẫy, lá chắn và địa hình trên sân đã bị dọn sạch!');
        }
        if (move.id === 'tidyup') {
          for (const sd of [0, 1]) this.clearHazards(sd);
          this.say('Các bẫy trên sân đã được quét sạch!');
          this.changeStages(user, { atk: 1, spe: 1 }, user);
        }
        // v1.3.5：几个常见的变化招式
        if (move.id === 'rest') {
          if (user.hp >= user.maxHp) this.say('Nhưng thất bại! (HP đã đầy)');
          else if (statusImmunityReason(user, 'slp', this)) this.say(`${user.name} không thể ngủ, nhưng thất bại!`);
          else { user.status = 'slp'; user.sleepTurns = 3; delete user.toxicCounter; const real = user.maxHp - user.hp; user.hp = user.maxHp; this.say(`${user.name} chìm vào giấc ngủ và hồi đầy HP (+${real})!`); }
        }
        if (move.id === 'haze') {
          for (const sd of [0, 1]) for (let slot = 0; slot < (this.double ? 2 : 1); slot++) { const p = this.cur(sd, slot); if (p) for (const k of Object.keys(p.stages)) p.stages[k] = 0; }
          this.say('Mọi biến đổi chỉ số của tất cả Pokémon đã trở về ban đầu!');
        }
        if (move.id === 'focusenergy') {
          if ((user.volatile.critBoost || 0) >= 2) this.say('Nhưng thất bại!');
          else { user.volatile.critBoost = 2; this.say(`${user.name} tập trung tinh thần (dễ đánh chí mạng hơn)!`); }
        }
        if (move.id === 'splash') this.say('Nhưng chẳng có chuyện gì xảy ra cả!');
        // —— v1.3.55：B 组 + C 组 ——
        // 反制类
        if (move.id === 'snatch') { user.volatile.snatch = true; this.say(`${user.name} chuẩn bị cướp chiêu (Snatch)!`); }
        if (move.id === 'magiccoat') { user.volatile.magiccoat = true; this.say(`${user.name} bao phủ lớp màng Magic Coat!`); }
        if (move.id === 'imprison') { user.volatile.imprison = true; this.say(`${user.name} phong ấn các chiêu trùng với mình của đối thủ!`); }
        if (move.id === 'grudge') { user.volatile.grudge = true; this.say(`${user.name} âm thầm nuôi ý định Grudge!`); }
        // 复制/交换类
        if (move.id === 'psychup') { user.stages = { ...target.stages }; this.say(`${user.name} sao chép các biến đổi chỉ số của ${target.name} bằng Psych Up!`); }
        if (move.id === 'topsyturvy') { for (const k of Object.keys(target.stages)) target.stages[k] = -target.stages[k]; this.say(`Các biến đổi chỉ số của ${target.name} bị đảo ngược!`); }
        if (move.id === 'psychoshift') {
          if (!user.status) this.say('Nhưng thất bại! (Bản thân không có trạng thái bất lợi)');
          else if (target.status) this.say('Nhưng thất bại! (Đối thủ đã có trạng thái bất lợi)');
          else { const st = user.status; user.status = null; this.tryStatus(target, st, user, { fromStatusMove: true }); }
        }
        const _bkS = q => { if (!q._statBackup) q._statBackup = { ...q.stats }; };
        if (move.id === 'powertrick') { _bkS(user); [user.stats.atk, user.stats.def] = [user.stats.def, user.stats.atk]; [user.stages.atk, user.stages.def] = [user.stages.def, user.stages.atk]; this.say(`Tấn công và Phòng thủ của ${user.name} đã hoán đổi!`); }
        if (move.id === 'powershift') { _bkS(user); [user.stats.atk, user.stats.spa] = [user.stats.spa, user.stats.atk]; [user.stages.atk, user.stages.spa] = [user.stages.spa, user.stages.atk]; this.say(`Tấn công và Công ĐB của ${user.name} đã hoán đổi!`); }
        if (move.id === 'speedswap') { _bkS(user); _bkS(target); [user.stats.spe, target.stats.spe] = [target.stats.spe, user.stats.spe]; this.say(`${user.name} và ${target.name} đã hoán đổi Tốc độ!`); }
        if (move.id === 'powersplit') { _bkS(user); _bkS(target); for (const k of ['atk', 'spa']) { const v = Math.floor((user.stats[k] + target.stats[k]) / 2); user.stats[k] = v; target.stats[k] = v; } this.say(`${user.name} và ${target.name} chia đều Tấn công và Công ĐB!`); }
        if (move.id === 'guardsplit') { _bkS(user); _bkS(target); for (const k of ['def', 'spd']) { const v = Math.floor((user.stats[k] + target.stats[k]) / 2); user.stats[k] = v; target.stats[k] = v; } this.say(`${user.name} và ${target.name} chia đều Phòng thủ và Thủ ĐB!`); }
        if (move.id === 'powerswap') { [user.stages.atk, target.stages.atk] = [target.stages.atk, user.stages.atk]; [user.stages.spa, target.stages.spa] = [target.stages.spa, user.stages.spa]; this.say(`${user.name} và ${target.name} hoán đổi biến đổi Tấn công và Công ĐB!`); }
        if (move.id === 'guardswap') { [user.stages.def, target.stages.def] = [target.stages.def, user.stages.def]; [user.stages.spd, target.stages.spd] = [target.stages.spd, user.stages.spd]; this.say(`${user.name} và ${target.name} hoán đổi biến đổi Phòng thủ và Thủ ĐB!`); }
        if (move.id === 'heartswap') { const us = { ...user.stages }; user.stages = { ...target.stages }; target.stages = us; this.say(`${user.name} và ${target.name} đã hoán đổi toàn bộ biến đổi chỉ số!`); }
        // 特性类
        const _bkA = q => { if (!q._abilityBackup) q._abilityBackup = q.ability; };
        if (move.id === 'roleplay') { _bkA(user); user.ability = abilityId(target); this.say(`${user.name} đã sao chép Đặc tính của ${target.name}!`); }
        if (move.id === 'skillswap') { _bkA(user); _bkA(target); const a1 = user.ability, a2 = target.ability; user.ability = normId(a2); target.ability = normId(a1); this.say(`${user.name} và ${target.name} đã hoán đổi Đặc tính!`); }
        if (move.id === 'entrainment') { _bkA(target); target.ability = abilityId(user); this.say(`${target.name} nhận được Đặc tính của ${user.name}!`); }
        if (move.id === 'simplebeam') { _bkA(target); target.ability = 'simple'; this.say(`Đặc tính của ${target.name} biến thành Simple!`); }
        if (move.id === 'worryseed') { _bkA(target); target.ability = 'insomnia'; this.say(`Đặc tính của ${target.name} biến thành Insomnia!`); }
        if (move.id === 'gastroacid') { target._abilitySuppressed = true; this.say(`Đặc tính của ${target.name} bị Gastro Acid vô hiệu hóa!`); }
        if (move.id === 'doodle') { _bkA(user); const ta = abilityId(target); user.ability = ta; for (const i of this.activeSlots[this.sideOf(user)]) { const a2 = this.teams[this.sideOf(user)][i]; if (a2 && a2 !== user) { _bkA(a2); a2.ability = ta; } } this.say(`${user.name} sao chép Đặc tính của ${target.name} cho bản thân và đồng đội!`); }
        // 变身
        if (move.id === 'transform') {
          if (user._transformed) this.say('Nhưng thất bại! (Đã biến thân rồi)');
          else {
            user._transformBackup = { speciesId: user.speciesId, stats: { ...user.stats }, types: [...user.types], ability: user.ability, moves: user.moves };
            user.speciesId = target.speciesId; user.stats = { ...target.stats }; user.types = [...target.types];
            user.ability = abilityId(target); user.moves = (target.moves || []).map(m => ({ ...m, ppLeft: 5 }));
            user.stages = { ...target.stages }; user._transformed = true;
            this.say(`${user.name} đã biến thân thành ${target.name}!`);
          }
        }
        // 模仿 / 写生
        if (move.id === 'mimic' || move.id === 'sketch') {
          const lastId = target._lastMoveId;
          if (!lastId || !MOVES[lastId] || (move.id === 'mimic' && ['sketch', 'mimic', 'struggle'].includes(lastId))) this.say('Nhưng thất bại!');
          else {
            const slot = user.moves.findIndex(m => m.id === move.id);
            if (slot >= 0) { user.moves[slot] = { ...MOVES[lastId], id: lastId, ppLeft: 5 }; this.say(`${user.name} đã học được ${MOVES[lastId].name}!`); }
            else this.say('Nhưng thất bại!');
          }
        }
        // 道具类
        if (move.id === 'bestow') { if (!user.item || target.item) this.say('Nhưng thất bại!'); else { const it2 = user.item; user.item = null; target.item = it2; user._itemTransferOccurred = target._itemTransferOccurred = true; this.say(`${user.name} đã tặng vật phẩm cho ${target.name}!`); } }
        if (move.id === 'recycle') { if (user.item || !user._lastConsumed) this.say('Nhưng thất bại!'); else { user.item = user._lastConsumed; this.say(`${user.name} đã thu hồi ${user.item}!`); } }
        if (move.id === 'embargo') { target.volatile.embargo = true; this.say(`${target.name} bị Embargo, không thể dùng vật phẩm!`); }
        if (move.id === 'corrosivegas') { if (!target.item || target._side === user._side) this.say('Nhưng thất bại!'); else { const it2 = target.item; target.item = null; this.say(`Vật phẩm của ${target.name} bị Corrosive Gas làm tan chảy!`); } }
        // 吞下（喷出的伤害在可变威力里算）
        if (move.id === 'swallow') {
          const n2 = user.volatile.stockpile || 0;
          if (n2 <= 0) this.say('Nhưng thất bại!');
          else { const frac = [0, 1 / 4, 1 / 2, 1][n2] || 1; this.heal(user, Math.floor(user.maxHp * frac), 'nuốt năng lượng tích trữ để hồi HP'); delete user.volatile.stockpile; }
        }
        if (move.id === 'spitup') delete user.volatile.stockpile;
        // 投掷的道具效果 / 自然之恩消耗树果
        if (move.id === 'fling' && user.item) {
          const it2 = this.consumeItem(user);
          if (it2 === 'toxicorb') this.tryStatus(target, 'tox', user, { fromStatusMove: false });
          else if (it2 === 'flameorb') this.tryStatus(target, 'brn', user, { fromStatusMove: false });
          else if (it2 === 'lightball') this.tryStatus(target, 'par', user, { fromStatusMove: false });
        }
        if (move.id === 'naturalgift' && user.item && itemId(user).endsWith('berry')) this.consumeItem(user);
        // 位置交换
        if (move.id === 'allyswitch') {
          if (this.double && this.activeSlots[this.sideOf(user)].length === 2) {
            const sl = this.activeSlots[this.sideOf(user)];
            this.activeSlots[this.sideOf(user)] = [sl[1], sl[0]];
            this.say(`${user.name} đã đổi vị trí với đồng đội!`);
          } else this.say('Nhưng thất bại!');
        }
        // 号令 / 请客（简化：号令=目标本回合末自动重复上一招；请客=目标下一回合优先行动）
        if (move.id === 'instruct') { if (target._lastMoveId && MOVES[target._lastMoveId] && target._lastMoveId !== 'instruct') { target.volatile.instructMove = target._lastMoveId; this.say(`${target.name} nhận hiệu lệnh, sẽ lặp lại chiêu ${MOVES[target._lastMoveId].name}!`); } else this.say('Nhưng thất bại!'); }
        if (move.id === 'afteryou') { target.volatile.afteryou = true; this.say(`${target.name} được After You nhường lượt, sẽ hành động trước ở lượt tới!`); }
        // —— v1.3.54：A 组 51 招 ——
        if (move.id === 'leechseed') {
          if (target.types.includes('Grass')) this.say(`Không có tác dụng lên ${target.name}...`);
          else if (target.volatile?.leechseed) this.say(`${target.name} đã bị gieo hạt sẵn rồi!`);
          else { target.volatile.leechseed = user; this.say(`${target.name} bị gieo Leech Seed!`); }
        }
        if (move.id === 'nightmare') {
          if (target.status !== 'slp') this.say('Nhưng thất bại! (Mục tiêu không đang ngủ)');
          else { target.volatile.nightmare = true; this.say(`${target.name} bị Nightmare ám ảnh!`); }
        }
        if (move.id === 'octolock') { target.volatile.octolock = user; this.say(`${target.name} bị Octolock siết chặt!`); }
        if (move.id === 'spite') {
          const mv = (target.moves || []).find(m => m.id === target._lastMoveId);
          if (mv && mv.ppLeft > 0) { const cut = Math.min(4, mv.ppLeft); mv.ppLeft -= cut; this.say(`Làm giảm PP chiêu ${mv.name} của ${target.name} (-${cut})!`); }
          else this.say('Nhưng thất bại!');
        }
        if (move.id === 'disable') {
          const mv = (target.moves || []).find(m => m.id === target._lastMoveId);
          if (!mv) this.say('Nhưng thất bại!');
          else { target.volatile.disableMove = mv.id; target.volatile.disableTurns = 2; this.say(`Chiêu ${mv.name} của ${target.name} bị Disable khóa lại!`); }
        }
        if (move.id === 'venomdrench') {
          if (!['psn', 'tox'].includes(target.status)) this.say('Nhưng thất bại!');
          else this.changeStages(target, { atk: -1, spa: -1, spe: -1 }, user);
        }
        if (move.id === 'takeheart') {
          if (user.status || user.volatile?.confusion) { user.status = null; delete user.volatile.confusion; this.say(`Trạng thái bất lợi của ${user.name} đã được chữa khỏi!`); }
          this.changeStages(user, { spa: 2, spd: 2 }, user);
        }
        if (move.id === 'dragoncheer') { target.volatile.critBoost = Math.max(target.volatile.critBoost || 0, target.types.includes('Dragon') ? 2 : 1); this.say(`${target.name} được Dragon Cheer cổ vũ (dễ đánh chí mạng hơn)!`); }
        if (move.id === 'purify') {
          if (!['psn', 'tox'].includes(target.status || '')) this.say('Nhưng thất bại!');
          else { target.status = null; this.say(`Chất độc của ${target.name} đã được thanh tẩy!`); this.heal(user, Math.floor(user.maxHp / 2), ''); }
        }
        if (move.id === 'healpulse') this.heal(target, Math.floor(target.maxHp / 2), 'được hồi HP nhờ Heal Pulse');
        if (move.id === 'floralhealing') this.heal(target, Math.floor(target.maxHp / 2), 'được hồi HP nhờ Floral Healing');
        if (move.id === 'junglehealing' || move.id === 'lunarblessing') {
          const side = this.sideOf(user);
          const healMsg = move.id === 'junglehealing' ? 'được hồi HP nhờ Jungle Healing' : 'được hồi HP nhờ Lunar Blessing';
          let did2 = false;
          for (const i of this.activeSlots[side]) { const p2 = this.teams[side][i]; if (p2 && !p2.fainted && (p2.status || p2.hp < p2.maxHp)) { p2.status = null; delete p2.volatile.confusion; this.heal(p2, Math.floor(p2.maxHp / 4), healMsg); did2 = true; } }
          if (!did2) this.say('Nhưng thất bại!');
        }
        if (move.id === 'stuffcheeks') {
          const it = itemId(user);
          if (!it || !it.endsWith('berry')) this.say('Nhưng thất bại! (Cần mang theo quả Berry)');
          else { this.consumeItem(user); if (it === 'sitrusberry') this.heal(user, Math.floor(user.maxHp / 4), 'ăn quả Berry'); else if (it === 'oranberry') this.heal(user, 10, 'ăn quả Berry'); else this.say(`${user.name} đã ăn quả Berry.`); this.changeStages(user, { def: 2 }, user); }
        }
        if (move.id === 'teatime') {
          let ate = false;
          for (const side of [0, 1]) for (const i of this.activeSlots[side]) {
            const p2 = this.teams[side][i]; if (!p2 || p2.fainted) continue;
            const it = itemId(p2);
            if (it && it.endsWith('berry')) { ate = true; this.consumeItem(p2); if (it === 'sitrusberry') this.heal(p2, Math.floor(p2.maxHp / 4), 'tham gia tiệc trà'); else if (it === 'oranberry') this.heal(p2, 10, 'tham gia tiệc trà'); else this.say(`${p2.name} tham gia tiệc trà và ăn quả Berry.`); }
          }
          if (!ate) this.say('Nhưng thất bại!');
        }
        if (move.id === 'spotlight') { target.volatile.spotlight = true; this.say(`${target.name} trở thành tâm điểm của cả sân đấu!`); }
        if (move.id === 'electrify') { target.volatile.electrify = true; this.say(`${target.name} bị Electrify, chiêu kế tiếp sẽ biến thành hệ Điện!`); }
        if (move.id === 'powder') {
          if (target.types.includes('Grass') || hasAbility(target, 'overcoat') || itemId(target) === 'safetygoggles') this.say(`Không có tác dụng lên ${target.name}...`);
          else { target.volatile.powder = true; this.say(`Người ${target.name} phủ đầy bột dễ cháy!`); }
        }
        if (move.id === 'foresight' || move.id === 'odorsleuth') { target.volatile.foresight = true; this.say(`${target.name} bị nhìn thấu (chiêu Thường/Giác Đấu đánh trúng được hệ Ma)!`); }
        if (move.id === 'miracleeye') { target.volatile.miracleeye = true; this.say(`${target.name} bị Miracle Eye nhìn thấu (chiêu Bóng Tối đánh trúng được hệ Tâm Linh)!`); }
        if (move.id === 'lockon' || move.id === 'mindreader') { target.volatile.lockon = { by: user, turns: 2 }; this.say(`${target.name} bị khóa mục tiêu, đòn kế tiếp chắc chắn trúng!`); }
        if (move.id === 'soak') { target.types = ['Water']; this.say(`${target.name} bị ngấm nước và biến thành hệ Nước!`); }
        if (move.id === 'magicpowder') { if (target.types.includes('Psychic')) this.say('Nhưng thất bại!'); else { target.types = ['Psychic']; this.say(`${target.name} biến thành hệ Tâm Linh!`); } }
        if (move.id === 'camouflage') { user.types = ['Normal']; this.say(`${user.name} ngụy trang và biến thành hệ Thường!`); }
        if (move.id === 'reflecttype') { user.types = [...target.types]; this.say(`${user.name} sao chép hệ của ${target.name}!`); }
        if (move.id === 'conversion') {
          const ts = [...new Set((user.moves || []).map(m => m.type).filter(Boolean))].slice(0, 2);
          if (ts.length) { user.types = ts; this.say(`${user.name} đổi hệ thành (${ts.join('/')})!`); }
        }
        if (move.id === 'conversion2') {
          const last = target._lastMoveType;
          if (!last) this.say('Nhưng thất bại!');
          else {
            const cand = ['Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'].find(ty => effectiveness(last, [ty]) < 1 && !user.types.includes(ty));
            if (!cand) this.say('Nhưng thất bại!'); else { user.types = [cand]; this.say(`${user.name} đổi hệ thành ${cand} (kháng ${last})!`); }
          }
        }
        if (move.id === 'forestscurse') { if (!target.types.includes('Grass')) { target.types = [...target.types, 'Grass']; this.say(`${target.name} được thêm hệ Cỏ!`); } else this.say('Nhưng thất bại!'); }
        if (move.id === 'trickortreat') { if (!target.types.includes('Ghost')) { target.types = [...target.types, 'Ghost']; this.say(`${target.name} được thêm hệ Ma!`); } else this.say('Nhưng thất bại!'); }
        if (move.id === 'flowershield') {
          let any2 = false;
          for (const side of [0, 1]) for (const i of this.activeSlots[side]) { const p2 = this.teams[side][i]; if (p2 && !p2.fainted && p2.types.includes('Grass')) { this.changeStages(p2, { def: 1 }, user); any2 = true; } }
          if (!any2) this.say('Nhưng thất bại!');
        }
        if (move.id === 'rototiller') {
          let any2 = false;
          for (const side of [0, 1]) for (const i of this.activeSlots[side]) { const p2 = this.teams[side][i]; if (p2 && !p2.fainted && p2.types.includes('Grass') && isGrounded(p2)) { this.changeStages(p2, { atk: 1, spa: 1 }, user); any2 = true; } }
          if (!any2) this.say('Nhưng thất bại!');
        }
        if (move.id === 'gearup' || move.id === 'magneticflux') {
          const boost = move.id === 'gearup' ? { atk: 1, spa: 1 } : { def: 1, spd: 1 };
          const side = this.sideOf(user);
          let any2 = false;
          for (const i of this.activeSlots[side]) { const p2 = this.teams[side][i]; if (p2 && !p2.fainted && hasAbility(p2, 'plus', 'minus')) { this.changeStages(p2, boost, user); any2 = true; } }
          if (!any2) this.say('Nhưng thất bại!');
        }
        if (move.id === 'quash') { target.volatile.quash = true; this.say(`${target.name} bị đẩy xuống hành động cuối lượt này!`); }
        if (move.id === 'meanlook' || move.id === 'block' || move.id === 'spiderweb') { target.volatile.cannotEscape = user; this.say(`${target.name} bị khóa chân, không thể trốn thoát!`); }
        if (move.id === 'destinybond') { user.volatile.destinybond = true; this.say(`${user.name} âm thầm kích hoạt Destiny Bond!`); }
        if (move.id === 'perishsong') {
          let applied = 0;
          for (const side of [0, 1]) for (const i of this.activeSlots[side]) { const p2 = this.teams[side][i]; if (p2 && !p2.fainted && !hasAbility(p2, 'soundproof') && p2.volatile?.perishcount == null) { p2.volatile.perishcount = 4; applied++; } }
          if (applied) this.say('Perish Song: mọi Pokémon trên sân sẽ gục sau 3 lượt!'); else this.say('Nhưng thất bại!');
        }
        if (move.id === 'healingwish' || move.id === 'lunardance') {
          const side = this.sideOf(user), slot = this.activeSlots[side].indexOf(this.teams[side].indexOf(user));
          this._slotEffect = this._slotEffect || {}; this._slotEffect[side] = this._slotEffect[side] || {};
          this._slotEffect[side][slot >= 0 ? slot : 0] = move.id;
          user.hp = 0;
          this.say(`${user.name} dồn hết sinh lực (${move.id === 'healingwish' ? 'Healing Wish' : 'Lunar Dance'})!`);
        }
        if (move.id === 'revivalblessing') {
          const side = this.sideOf(user);
          const dead = (this.teams[side] || []).map((p2, i) => ({ p2, i })).filter(x => x.p2.fainted && !this.activeSlots[side].includes(x.i));
          if (!dead.length) this.say('Nhưng thất bại!');
          else {
            const pick = dead[Math.floor(this.rng() * dead.length)];
            pick.p2.fainted = false; pick.p2.hp = Math.floor(pick.p2.maxHp / 2); pick.p2.status = null; delete pick.p2.toxicCounter;
            this.say(`${pick.p2.name} đã hồi sinh (hồi một nửa HP)!`);
            this.requestSelfSwitch(user, move);
          }
        }
        // —— 回复类（按天气调整）——
        if (['synthesis', 'moonlight', 'morningsun', 'shoreup'].includes(move.id)) {
          let frac = 0.5;
          if (this.weather === 'sun') frac = 2 / 3;
          else if (this.weather) frac = 0.25;
          if (move.id === 'shoreup' && this.weather === 'sand') frac = 2 / 3;
          this.heal(user, Math.max(1, Math.floor(user.maxHp * frac)), 'hồi phục HP');
        }
        // —— 解除异常状态 ——
        if (['healbell', 'aromatherapy'].includes(move.id)) {
          const sd = this.sideOf(user);
          let cured = 0;
          for (const p of this.teams[sd]) if (p && p.status) { p.status = null; delete p.toxicCounter; delete p.sleepTurns; cured++; }
          this.say(cured ? 'Trạng thái bất lợi của cả đội đã được chữa khỏi!' : 'Nhưng không có trạng thái bất lợi nào cần chữa.');
        }
        if (move.id === 'refresh') {
          if (['psn', 'tox', 'par', 'brn'].includes(user.status)) { user.status = null; delete user.toxicCounter; this.say(`Trạng thái bất lợi của ${user.name} đã được chữa khỏi!`); }
          else this.say('Nhưng không có trạng thái nào cần chữa.');
        }
        // —— 体力操作 ——
        if (move.id === 'painsplit') {
          if (target && !target.fainted && target !== user) {
            const avg = Math.floor((user.hp + target.hp) / 2);
            this.say(`Hai bên chia đều HP (mỗi bên ${avg})!`); user.hp = Math.min(user.maxHp, avg); target.hp = Math.min(target.maxHp, avg);
          } else this.say('Nhưng thất bại!');
        }
        if (move.id === 'strengthsap') {
          if (target && target !== user && !target.fainted) {
            this.heal(user, Math.max(1, effStat(target, 'atk')), 'hút hồi HP');
            this.changeStages(target, { atk: -1 }, user);
          } else this.say('Nhưng thất bại!');
        }
        if (move.id === 'bellydrum') {
          const cost = Math.floor(user.maxHp / 2);
          if (user.hp <= cost) this.say('Nhưng thất bại! (Không đủ HP)');
          else if (user.stages.atk >= 6) this.say('Nhưng thất bại! (Tấn công đã đạt tối đa)');
          else { user.hp -= cost; user.stages.atk = 6; this.say(`${user.name} dùng Belly Drum nâng Tấn công lên tối đa (-${cost})!`); }
        }
        if (move.id === 'acupressure') {
          const pool = ['atk', 'def', 'spa', 'spd', 'spe', 'accuracy', 'evasion'].filter(k => (user.stages[k] || 0) < 6);
          if (!pool.length) this.say('Nhưng thất bại!');
          else { const k = pool[Math.floor(this.rng() * pool.length)]; this.changeStages(user, { [k]: 2 }, user); this.say(`${STAT_LABELS[k]} của ${user.name} tăng mạnh!`); }
        }
        if (move.id === 'wish') { user.volatile.wish = 2; this.say(`${user.name} đã gửi điều ước (Wish)!`); }
        // —— 道具交换 ——
        if (['trick', 'switcheroo'].includes(move.id)) {
          if (!target || target === user || target.fainted) this.say('Nhưng thất bại!');
          else { const a = user.item, b = target.item; user.item = b || null; target.item = a || null; user._itemTransferOccurred = target._itemTransferOccurred = true; this.say(`${move.name}: hai bên hoán đổi vật phẩm mang theo!`); }
        }
        if (move.id === 'courtchange') { const tmp = this.field.sides[0]; this.field.sides[0] = this.field.sides[1]; this.field.sides[1] = tmp; this.say('Hai bên đã hoán đổi hiệu ứng sân đấu!'); }
      }
      // Apply the check after Z-status self effects, but before target effects.
      // Spread moves are evaluated separately for each actual target.
      if(eff===move&&['attract','captivate'].includes(move.id)&&!oppositeGenders(effectSource,target)){
        this.say('Nhưng thất bại! (Chỉ có hiệu lực khi cả hai đã xác định giới tính và khác giới.)');return;
      }
      if ((eff.volatileStatus === 'protect' || eff.volatileStatus === 'maxguard') && target === user) {
        user.volatile.protect = true; this.say(`${user.name} vào tư thế phòng thủ!`);
      }
      // 守护系变体（王者盾牌 / 尖刺防守 / 碉堡 / 拦堵 / 线阱 / 火焰守护）
      if (['kingsshield', 'spikyshield', 'banefulbunker', 'obstruct', 'silktrap', 'burningbulwark'].includes(eff.volatileStatus) && target === user) {
        user.volatile.protect = true;
        user.volatile[eff.volatileStatus] = true;
        this.say(`${user.name} vào tư thế ${eff.name || 'phòng thủ'}!`);
      }
      if (['followme', 'ragepowder'].includes(eff.volatileStatus) && target === user) {
        user.volatile[eff.volatileStatus] = true; this.say(`${user.name} đang thu hút sự chú ý của đối thủ!`);
      }
      if (eff.volatileStatus === 'helpinghand' && target !== user) {
        target.volatile.helpinghand = true; this.say(`${user.name} hỗ trợ cho ${target.name}!`);
      }
      if (eff.status) {
        const who = eff.target === 'self' ? user : target;
        this.tryStatus(who, eff.status, user, { fromStatusMove: move.category === 'Status' && eff === move });
      }
      if (eff.volatileStatus === 'confusion' && !target.fainted && target !== user) {
        if (hasAbility(target, 'owntempo')) this.say(`Own Tempo giúp ${target.name} không bị hỗn loạn!`);
        else if (target.volatile.confusion) { if (move.category === 'Status') this.say(`${target.name} đã bị hỗn loạn sẵn rồi!`); }
        else if (this.confusionBlocked(target, user)) { /* blocked */ }
        else { target.volatile.confusion = 2 + Math.floor(this.rng() * 4); this.say(`${target.name} rơi vào trạng thái hỗn loạn!`); this.checkItemTrigger(target, 'confusion'); }
      }
      if (eff.volatileStatus === 'flinch' && !target.fainted && target !== user && !target.dynamaxed) {
        // Use the remaining action queue, not raw Speed or _actedTurn (which
        // excludes actions stopped by sleep, paralysis, Disable, etc.). Direct
        // useMove callers have no queue and retain the one-turn volatile API.
        const state = this._turnState;
        const pending = !state || state.movers.slice(state.index).some(m => m.actor === target && this.cur(m.side, m.slot) === target);
        if (pending) {
          if (hasAbility(target, 'innerfocus')) this.say(`Inner Focus giúp ${target.name} không bị chùn bước!`);
          else target.volatile.flinch = true;
        }
      }
      if (eff.volatileStatus === 'substitute' && target === user && !user.volatile.substitute) {
        const cost = Math.max(1, Math.floor(user.maxHp / 4));
        if (user.hp <= cost) this.say('Nhưng thất bại! (Không đủ HP để tạo thế thân)');
        else { user.hp -= cost; user.volatile.substitute = cost; this.say(`${user.name} đã tạo ra Thế thân (-${cost})!`); }
      }
      if (eff.volatileStatus === 'endure' && target === user) {
        user.volatile.endure = true; this.say(`${user.name} vào tư thế chịu đựng (Endure)!`);
      }
      if (eff.volatileStatus === 'minimize' && target === user) {
        user.volatile.minimize = true; this.changeStages(user, { evasion: 2 }, user); this.say(`${user.name} thu nhỏ cơ thể, khó bị đánh trúng hơn!`);
      }
      if (eff.volatileStatus === 'stockpile' && target === user) {
        const n = Math.min(3, (user.volatile.stockpile || 0) + 1);
        user.volatile.stockpile = n; this.changeStages(user, { def: 1, spd: 1 }, user);
        this.say(`${user.name} tích trữ năng lượng (${n} tầng)!`);
      }
      const vs = eff.volatileStatus;
      if (vs && target && !target.fainted) {
        const self = eff === move && (eff.target === 'self' || eff.target === 'allySide' || eff.target === 'allyTeam');
        const who = self ? user : target;
        const tag = who === user ? 'user' : 'target';
        switch (vs) {
          case 'smackdown':
            who.volatile.smackdown = true;
            this.say(`${who.name} bị đánh rơi xuống mặt đất!`);
            break;
          case 'taunt':
            if (!who.volatile.taunt) this.say(`${who.name} bị Taunt, tạm thời không thể dùng chiêu biến hóa!`);
            who.volatile.taunt = 3;
            break;
          case 'encore':
            if (!who._lastMoveId) { this.say('Nhưng thất bại!'); break; }
            who.volatile.encore = { moveId: who._lastMoveId, turns: 3 };
            this.say(`${who.name} bị Encore ép lặp lại cùng một chiêu!`);
            break;
          case 'yawn':
            if (who.status || who.volatile.yawn || statusImmunityReason(who, 'slp', this) || ((this.field.sides[who._side]?.safeguard || 0) > 0 && who._side !== user._side)) { this.say('Nhưng thất bại!'); break; }
            who.volatile.yawn = 2;
            this.say(`${who.name} bắt đầu ngáp ngủ!`);
            break;
          case 'attract': {
            if (who.volatile.attract) { this.say('Nhưng thất bại!'); break; }
            if (hasAbility(who,'oblivious')) { this.say(`Oblivious giúp ${who.name} không bị mê hoặc!`); break; }
            const sourceSide=this.sideOf(effectSource),sourceIndex=this.teams[sourceSide]?.indexOf(effectSource);
            if(sourceIndex==null||sourceIndex<0){this.say('Nhưng thất bại!');break;}
            who.volatile.attract = { sourceSide,sourceIndex };
            this.say(`${who.name} rơi vào trạng thái mê hoặc!`);
            break;
          }
          case 'aquaring':
            who.volatile.aquaring = true; this.say(`${who.name} được bao bọc bởi Aqua Ring, hồi HP mỗi lượt!`); break;
          case 'ingrain':
            who.volatile.ingrain = true; this.say(`${who.name} cắm rễ xuống đất, hồi HP mỗi lượt!`); break;
          case 'magnetrise':
            who.volatile.magnetrise = 5; this.say(`${who.name} lơ lửng trên không, miễn nhiễm chiêu hệ Đất!`); break;
          case 'telekinesis':
            who.volatile.telekinesis = 3; this.say(`${who.name} bị Telekinesis nhấc bổng lên không!`); break;
          case 'healblock':
            who.volatile.healblock = 5; this.say(`${who.name} bị Heal Block khóa khả năng hồi phục!`); break;
          case 'torment':
            who.volatile.torment = true; this.say(`${who.name} bị Torment, không thể dùng liên tiếp cùng một chiêu!`); break;
          case 'laserfocus':
            who.volatile.laserFocusUntil = this.turnCount + 1;
            this.say(`${who.name} tập trung tinh thần, đòn kế tiếp chắc chắn chí mạng!`);
            break;
          case 'charge':
            who.volatile.charge = true;
            this.say(`${who.name} bắt đầu sạc điện, chiêu hệ Điện kế tiếp tăng uy lực!`);
            break;
          case 'defensecurl':
            who.volatile.defensecurl = true;
            this.say(`${who.name} cuộn tròn cơ thể!`);
            break;
          default: S?.addVolatile(this, who, vs, user, move); break;
        }
      }
      if (eff.boosts) {
        const who = context?._snatched ? target : (eff === move.self || eff.target === 'self' ? user : target);
        this.changeStages(who, eff.boosts, effectSource);
      }
    }

    heal(p, amount, why = '') {
      if (!p || amount <= 0 || p.fainted || p.hp <= 0) return 0;
      const real = Math.min(amount, p.maxHp - p.hp);
      p.hp += real;
      if (real > 0) this.say(`${p.name} ${why || 'hồi phục HP'}（+${real}）。`);
      return real;
    }
    // Indirect damage uses Magic Guard's Damage hook. Direct HP costs,
    // confusion, Struggle and Perish Song deliberately bypass that hook.
    applyDamage(p, amount, why = '', opts = {}) {
      if (!p || p.fainted || p.hp <= 0 || !Number.isFinite(Number(amount)) || amount <= 0) return 0;
      if (!opts.direct && hasAbility(p, 'magicguard')) return 0;
      const before = p.hp;
      p.hp = Math.max(0, p.hp - Math.max(1, Math.floor(Number(amount))));
      if (why && p.hp < before) this.say(why);
      return before - p.hp;
    }
    checkFaints({ deferReplacement = false } = {}) {
      const count = this.double ? 2 : 1;
      for (const side of [0, 1]) for (let slot = 0; slot < count; slot++) {
        const p = this.cur(side, slot);
        if (p && !p.fainted && p.hp <= 0) { this.aiObserver?.see(p); p.fainted = true; this.say(`${p.name} đã mất khả năng chiến đấu!`); this.clearInfatuationFrom(p); (this._faintTurn ||= [null, null])[side] = this.turnCount; }
      }
      if (deferReplacement) return;
      // Marking and replacement are separate: previously marked fainted slots remain eligible.
      for (const side of [0, 1]) for (let slot = 0; slot < count; slot++) {
        let p = this.cur(side, slot);
        if (!p || !p.fainted) continue;
        if (side === 1) {
          // Entry hazards may KO more than one replacement. Never steal the ally's slot.
          while (p && p.fainted) {
            const idx = this.bestSwitch(1, slot); if (idx < 0) break;
            this.setActive(1, slot, idx); p = this.cur(1, slot);
            this.say(`Đối thủ tung ${p.name} ra sân!`); this.onEnter(1, false, slot);
            if (p.hp <= 0 && !p.fainted) { p.fainted = true; this.say(`${p.name} đã mất khả năng chiến đấu!`); }
          }
        } else if (this.pendingSwitch !== slot && !this.pendingSwitches.includes(slot)) {
          const alreadyQueued = this.pendingSwitches.length + (this.pendingSwitch === null ? 0 : 1);
          if (this.benchOf(0).length > alreadyQueued) this.pendingSwitches.push(slot);
        }
      }
      if (this.pendingSwitch === null && this.pendingSwitches.length) this.pendingSwitch = this.pendingSwitches.shift();
    }
    /** Player forced switch after a faint; in doubles the pending value is the active slot. */
    /** 备用宝可梦（同侧、未倒下、不在场） */
    benchOf(side) {
      const team = this.teams[side] || [];
      return team.map((p, i) => ({ p, i })).filter(x => !x.p.fainted && x.p.hp > 0 && !this.activeSlots[side].includes(x.i));
    }
    /** 自我替换（伏特替换等）：我方交给 UI 选择，敌方自动换人 */
    requestSelfSwitch(user, move) {
      const side = this.sideOf(user);
      const bench = this.benchOf(side);
      if (!bench.length) { this.say(`${user.name} muốn rút về nhưng không có Pokémon để thay!`); return; }
      const baton = move.selfSwitch === 'copyvolatile';
      if (side === 1) {
        const slot = Math.max(0, this.activeSlots[1].indexOf(this.teams[1].indexOf(user)));
        const idx = this.bestSwitch(1, slot);
        if (idx >= 0) this.doSwitch(1, idx, { forced: true, slot });   // doSwitch 自带“换上”日志
        return;
      }
      const slot = this.activeSlots[0].indexOf(this.teams[0].indexOf(user));
      const s = slot >= 0 ? slot : 0;
      if (baton) this._batonPass = { side, slot: s, stages: { ...user.stages }, volatile: { ...user.volatile } };
      this.say(`Hiệu ứng của ${user.name} kích hoạt: hãy chọn Pokémon thay thế ra sân!`);
      // 交给对战 UI（app.js 读到 pendingSwitch 会切成替换面板，选人后调用 forceSwitch）
      if (this.pendingSwitch === null) this.pendingSwitch = s;
      else if (!this.pendingSwitches.includes(s)) this.pendingSwitches.push(s);
    }
    /** 强制退场（吼叫 / 吹飞 / 龙尾 / 巴投） */
    forceTargetOut(target, user = null, move = null) {
      const side = this.sideOf(target);
      const bench = this.benchOf(side);
      const label = side === 1 ? 'của đối thủ' : 'của phe ta';
      if (hasAbility(target, 'suctioncups')) { this.say(`${target.name} bám chặt mặt đất nhờ Suction Cups, không bị thổi bay!`); return; }
      if (target.volatile?.ingrain) { this.say(`${target.name} đã cắm rễ, không bị thổi bay!`); return; }
      if (target.dynamaxed) { this.say(`${target.name} đang ở trạng thái Dynamax, không bị thổi bay!`); return; }
      if (side === 0 && this.encounterType === 'wild' && user && this.sideOf(user) === 1 && ['roar', 'whirlwind'].includes(move?.id)) {
        this.outcome = 'escaped'; this.escapeReason = 'blownAway'; this.winner = 0;
        this.pendingSwitch = null; this.pendingSwitches = [];
        this.say(`${target.name} bị ${move.id === 'roar' ? 'tiếng gầm dọa chạy' : 'thổi bay'}! Trận đấu kết thúc.`);
        return;
      }
      if (side === 1) {
        if (this.encounterType === 'wild') {
          // 野生对战被吼叫/吹飞赶走：直接结束战斗，不判胜利
          this.outcome = 'escaped';
          this.escapeReason = 'forceSwitch';
          this.winner = 0;
          this.pendingSwitch = null; this.pendingSwitches = [];
          this.say(`${target.name} hoang dã đã bị đuổi đi! Trận đấu kết thúc.`);
          return;
        }
        if (!bench.length) { this.say(`${target.name} (${label}) bị đẩy về, nhưng không có Pokémon để thay!`); return; }
        const pick = bench[Math.floor(this.rng() * bench.length)].i;
        const slot = Math.max(0, this.activeSlots[1].indexOf(this.teams[1].indexOf(target)));
        this._animDrag = true;
        try { this.doSwitch(1, pick, { forced: true, slot }); } finally { this._animDrag = false; }
        return;
      }
      if (!bench.length) { this.say(`${target.name} (${label}) bị đẩy về, nhưng không có Pokémon để thay!`); return; }
      const slot = this.activeSlots[0].indexOf(this.teams[0].indexOf(target));
      const s = slot >= 0 ? slot : 0;
      this.say(`${target.name} bị đẩy về đội, hãy chọn Pokémon thay thế ra sân!`);
      if (this.pendingSwitch === null) this.pendingSwitch = s; else if (!this.pendingSwitches.includes(s)) this.pendingSwitches.push(s);
    }

    forceSwitch(index) {
      if (this.pendingSwitch === null || this.pendingSwitch !== 0 && this.pendingSwitch !== 1) return false;
      const slot = this.pendingSwitch;
      if (!this.doSwitch(0, index, { forced: true, slot })) return false;
      this.pendingSwitch = this.pendingSwitches.shift() ?? null;
      // A replacement that faints on entry must itself be replaced without adding a turn.
      this.checkFaints({ deferReplacement: !!this._turnState });
      if (this._turnState && this.cur(0, slot)?.fainted && this.benchOf(0).length && this.pendingSwitch === null) this.pendingSwitch = slot;
      this.updateWinner();
      if (this.winner !== null) this._turnState = null;
      else if (this._turnState && this.pendingSwitch === null) this._continueTurn();
      return true;
    }
    endOfTurn() {
      S?.fieldResidual(this);
      for (const side of [0, 1]) for (let slot = 0; slot < (this.double ? 2 : 1); slot++) {
        const p = this.cur(side, slot);
        if (!p || p.fainted) continue;
        const ab = abilityId(p);
        // —— 计时类持续效果 ——
        for (const key of ['taunt', 'healblock', 'magnetrise', 'telekinesis', 'yawn']) {
          const v = p.volatile?.[key];
          if (v == null) continue;
          if (key === 'yawn') {
            const left = Number(v) - 1;
            if (left <= 0) {
              delete p.volatile.yawn;
              if (!p.status && !statusImmunityReason(p, 'slp', this)) { p.status = 'slp'; p.sleepTurns = 2 + Math.floor(this.rng() * 3); this.say(`Do Yawn, ${p.name} đã ngủ thiếp đi!`); }
            } else p.volatile.yawn = left;
            continue;
          }
          const left = Number(v) - 1;
          if (left <= 0) { delete p.volatile[key]; if (key === 'taunt') this.say(`Hiệu ứng Taunt trên ${p.name} đã hết.`); }
          else p.volatile[key] = left;
        }
        if (p.volatile?.encore) { const e = p.volatile.encore; e.turns -= 1; if (e.turns <= 0) { delete p.volatile.encore; this.say(`Hiệu ứng Encore trên ${p.name} đã hết.`); } }
        if (p.volatile?.wish != null) {
          const left = Number(p.volatile.wish) - 1;
          if (left <= 0) { delete p.volatile.wish; this.heal(p, Math.max(1, Math.floor(p.maxHp / 2)), 'hồi HP nhờ Wish'); }
          else p.volatile.wish = left;
        }
        if (p.volatile?.aquaring) this.heal(p, Math.max(1, Math.floor(p.maxHp / 16)), 'hồi HP nhờ Aqua Ring');
        if (p.volatile?.ingrain) this.heal(p, Math.max(1, Math.floor(p.maxHp / 16)), 'hồi HP nhờ Ingrain');
        if (p.volatile?.curse) this.applyDamage(p, Math.max(1, Math.floor(p.maxHp / 4)), `${p.name} chịu sát thương từ lời nguyền!`);
        if (this.field.terrain === 'grassy' && isGrounded(p)) this.heal(p, Math.floor(p.maxHp / 16), 'hồi HP nhờ Grassy Terrain');
        if (this.weather === 'rain' && ab === 'raindish') this.heal(p, Math.floor(p.maxHp / 16), 'hồi HP nhờ Rain Dish');
        if (this.weather === 'snow' && ab === 'icebody') this.heal(p, Math.floor(p.maxHp / 16), 'hồi HP nhờ Ice Body');
        if (ab === 'dryskin') {
          if (this.weather === 'rain') this.heal(p, Math.floor(p.maxHp / 8), 'hồi HP nhờ Dry Skin');
          if (this.weather === 'sun') this.applyDamage(p, Math.max(1, Math.floor(p.maxHp / 8)), `${p.name} chịu sát thương do Dry Skin dưới trời nắng!`);
        }
        if (this.weather === 'sand' && !['Rock', 'Ground', 'Steel'].some(t => p.types.includes(t)) && !hasAbility(p, 'sandveil', 'sandrush', 'sandforce', 'overcoat') && itemId(p) !== 'safetygoggles') {
          this.applyDamage(p, Math.max(1, Math.floor(p.maxHp / 16)), `${p.name} chịu sát thương từ Bão Cát!`);
        }
        if (this.weather === 'sun' && ab === 'solarpower') this.applyDamage(p, Math.max(1, Math.floor(p.maxHp / 8)), `${p.name} mất HP do Solar Power!`);
        if (p.status === 'brn') this.applyDamage(p, Math.max(1, Math.floor(p.maxHp / (hasAbility(p, 'heatproof') ? 32 : 16))), `${p.name} chịu sát thương do bỏng!`);
        if (p.status === 'psn' || p.status === 'tox') {
          if (ab === 'poisonheal') this.heal(p, Math.floor(p.maxHp / 8), 'hồi HP nhờ Poison Heal');
          else if (p.status === 'psn') this.applyDamage(p, Math.max(1, Math.floor(p.maxHp / 8)), `${p.name} chịu sát thương do trúng độc!`);
          else { this.applyDamage(p, Math.max(1, Math.floor(p.maxHp * p.toxicCounter / 16)), `${p.name} chịu sát thương do độc nặng!`); p.toxicCounter++; }
        }
        if (p.status && ab === 'shedskin' && this.rng() < 0.3) { p.status = null; this.say(`${p.name} lột xác (Shed Skin) chữa khỏi trạng thái bất lợi!`); }
        if (p.status && ab === 'hydration' && this.weather === 'rain') { p.status = null; this.say(`Hydration của ${p.name} chữa khỏi trạng thái bất lợi!`); }
        if (!p.fainted && ab === 'speedboost' && !p._enteredThisTurn) this.changeStages(p, { spe: 1 }, p);
        if (!p.fainted && itemId(p) === 'leftovers') { const healed = this.heal(p, Math.floor(p.maxHp / 16), 'hồi HP nhờ Leftovers'); if (healed > 0) { p._aiPublicItem = 'leftovers'; p._aiPublicItemKnown = true; } }
        if (!p.fainted && itemId(p) === 'blacksludge') {
          if (p.types.includes('Poison')) this.heal(p, Math.floor(p.maxHp / 16), 'hồi HP nhờ Black Sludge');
          else this.applyDamage(p, Math.max(1, Math.floor(p.maxHp / 8)), `${p.name} chịu sát thương từ Black Sludge!`);
        }
        if (!p.fainted && !p.status && itemId(p) === 'flameorb') this.tryStatus(p, 'brn', p, { fromStatusMove: false });
        if (!p.fainted && !p.status && itemId(p) === 'toxicorb') this.tryStatus(p, 'tox', p, { fromStatusMove: false });
        this.checkItemTrigger(p, 'end');
        // —— v1.3.54：持续类效果 ——
        if (!p.fainted && p.volatile?.leechseed) {
          const src = p.volatile.leechseed;
          if (!src.fainted && src.hp > 0) { const d2 = Math.max(1, Math.floor(p.maxHp / 8)); const taken = this.applyDamage(p, d2, `HP của ${p.name} bị Leech Seed hút mất!`); this.heal(src, taken, ''); }
        }
        if (!p.fainted && p.volatile?.nightmare && p.status === 'slp') this.applyDamage(p, Math.max(1, Math.floor(p.maxHp / 4)), `${p.name} bị Nightmare hành hạ!`);
        if (!p.fainted && p.volatile?.octolock) { this.applyDamage(p, Math.max(1, Math.floor(p.maxHp / 8)), `${p.name} bị Octolock siết chặt!`); if (!p.fainted) this.changeStages(p, { def: -1, spe: -1 }, p.volatile.octolock); }
        if (p.volatile?.perishcount != null) {
          if (--p.volatile.perishcount <= 0) { this.applyDamage(p, p.hp, `${p.name} gục ngã do Perish Song!`, { direct: true }); delete p.volatile.perishcount; }
          else this.say(`Đếm ngược Perish Song của ${p.name}: ${p.volatile.perishcount}!`);
        }
        if (p.volatile?.lockon && --p.volatile.lockon.turns <= 0) delete p.volatile.lockon;
        delete p.volatile.quash; delete p.volatile.electrify; delete p.volatile.spotlight;
        delete p.volatile.magiccoat; delete p.volatile.snatch;
        S?.residual(this, p);
        L?.endTurn(this, p);
      }
      for (const side of [0, 1]) for (let slot = 0; slot < (this.double ? 2 : 1); slot++) { const p = this.cur(side, slot); if (p?.volatile.disableTurns > 0 && --p.volatile.disableTurns === 0) delete p.volatile.disableMove; if (p) { delete p.volatile.followme; delete p.volatile.ragepowder; delete p.volatile.helpinghand; } }
      // Field duration ticks.
      if (this.field.terrain && this.field.terrainTurns > 0 && --this.field.terrainTurns === 0) { this.field.terrain = null; this.field.terrainTurns = 0; this.say('Địa hình đã trở lại bình thường.'); }
      if (this.field.trickRoom > 0 && --this.field.trickRoom === 0) this.say('Không gian méo mó đã trở lại bình thường.');
      if (this.field.gravity > 0) this.field.gravity--;
      if (this.field.magicRoom > 0 && --this.field.magicRoom === 0) this.say('Hiệu ứng Magic Room đã biến mất.');
      if (this.field.wonderRoom > 0 && --this.field.wonderRoom === 0) this.say('Hiệu ứng Wonder Room đã biến mất.');
      // v1.3.54：玩水/玩泥巴/等离子浴/妖精之锁 倒计时
      if (this.field.pseudoWeather) for (const k of Object.keys(this.field.pseudoWeather)) {
        if (this.field.pseudoWeather[k] > 0 && --this.field.pseudoWeather[k] === 0) {
          delete this.field.pseudoWeather[k];
          this.say({ watersport: 'Nước đã rút khô.', mudsport: 'Bùn đã khô.', iondeluge: 'Hiệu ứng Ion Deluge đã hết.', fairylock: 'Hiệu ứng Fairy Lock đã hết.' }[k] || `Hiệu ứng ${k} đã hết.`);
        }
      }
      for (const sc of this.field.sides) {
        sc.wideguard = false; sc.quickguard = false; sc.matblock = false;
        if (sc.reflect > 0 && --sc.reflect === 0) this.say('Reflect đã biến mất.');
        if (sc.lightscreen > 0 && --sc.lightscreen === 0) this.say('Light Screen đã biến mất.');
        if (sc.auroraveil > 0 && --sc.auroraveil === 0) this.say('Aurora Veil đã biến mất.');
        if (sc.tailwind > 0 && --sc.tailwind === 0) this.say('Tailwind đã ngừng thổi.');
        if (sc.seaoffire > 0 && --sc.seaoffire === 0) this.say('Biển lửa đã tắt.');
        if (sc.rainbow > 0 && --sc.rainbow === 0) this.say('Cầu vồng đã tan.');
        if (sc.swamp > 0 && --sc.swamp === 0) this.say('Đầm lầy đã biến mất.');
        if (sc.safeguard > 0 && --sc.safeguard === 0) this.say('Hiệu ứng Guard Spec. / Safeguard đã hết.');
        if (sc.mist > 0 && --sc.mist === 0) this.say('Lớp sương mù Mist đã tan.');
        if (sc.luckychant > 0 && --sc.luckychant === 0) this.say('Hiệu ứng Lucky Chant đã hết.');
        if (sc.craftyshield > 0 && --sc.craftyshield === 0) this.say('Hiệu ứng Crafty Shield đã hết.');
      }
      if (this.weatherTurns > 0 && --this.weatherTurns === 0) { this.say('Thời tiết đã trở lại bình thường.'); this.weather = null; }
      for (const side of [0, 1]) for (let slot = 0; slot < (this.double ? 2 : 1); slot++) { const p = this.cur(side, slot); if (p?.dynamaxed && --p.dynamaxTurns <= 0) this.endDynamax(p); }
      this._clearTurnFlinch();
    }

    updateWinner() {
      if (this.winner !== null || this.outcome === 'captured') return;
      if (this.firstFaintLoses) {
        const down = [0, 1].map(side => this.activeSlots[side].some(index => {
          const p = this.teams[side][index]; return p && (p.fainted || p.hp <= 0);
        }));
        if (down[0] || down[1]) {
          this.pendingSwitch = null; this.pendingSwitches = [];
          if (down[0] && down[1]) {
            // 原文没有给出双方同一结算步骤同时倒下的裁决：不替裁判决定胜负。
            this.winner = 2; this.outcome = 'draw';
            this.say('Cả hai bên cùng có Pokémon gục ngã trong cùng bước; luật gốc chưa quy định phán quyết đồng gục, vui lòng tự phân định.');
          } else if (down[1]) {
            this.winner = 0; this.say('Đối thủ có một Pokémon gục ngã, theo luật Gym Kumquat cả đội thua; phe ta chiến thắng!');
          } else {
            this.winner = 1; this.say('Phe ta có một Pokémon gục ngã, theo luật Gym Kumquat cả đội thua.');
          }
          return;
        }
      }
      if (this.alive(1).length === 0) { this.winner = 0; this.pendingSwitch = null; this.pendingSwitches = []; this.say('Chiến thắng trận đấu!'); }
      else if (this.alive(0).length === 0) { this.winner = 1; this.pendingSwitch = null; this.pendingSwitches = []; this.say('Trước mắt tối sầm lại...'); }
    }
    result() {
      return {
        ...(this.aiInfo ? { ai: { ...this.aiInfo, profile: this.aiProfile } } : {}),
        winner: this.winner === null ? null : (this.winner === 0 ? 'player' : this.winner === 1 ? 'enemy' : 'draw'),
        outcome: this.outcome || (this.winner === null ? null : this.winner === 0 ? 'victory' : 'defeat'),
        escapeReason: this.escapeReason || null,
        encounterType: this.encounterType,
        ballStock: { ...this.ballStock },
        itemStock: { ...this.itemStock },
        capture: this.capture ? JSON.parse(JSON.stringify(this.capture)) : null,
        turns: this.turnCount,
        format: this.double ? 'doubles' : 'singles',
        activeSlots: JSON.parse(JSON.stringify(this.activeSlots)),
        weather: this.weather,
        field: JSON.parse(JSON.stringify(this.field)),
        mechanicUsed: JSON.parse(JSON.stringify(this.mechanicUsed)),
        playerTeam: this.teams[0].map(p => ({ species: p.speciesId, baseSpecies: p.originalSpeciesId, hp: p.hp, maxHp: p.maxHp, fainted: p.fainted, status: p.status, gender: p.gender, ability: p.ability, item: p.item, initialItem: p._initialHeldItem, consumedItems: [...p._consumedItems], itemTransferOccurred: !!p._itemTransferOccurred, mechanic: p.mechanic, isMega: p.isMega, terastallized: p.terastallized, teraType: p.teraType, dynamaxed: p.dynamaxed })),
        enemyTeam: this.teams[1].map(p => ({ species: p.speciesId, baseSpecies: p.originalSpeciesId, hp: p.hp, maxHp: p.maxHp, fainted: p.fainted, status: p.status, gender: p.gender, ability: p.ability, item: p.item, initialItem: p._initialHeldItem, consumedItems: [...p._consumedItems], itemTransferOccurred: !!p._itemTransferOccurred, mechanic: p.mechanic, isMega: p.isMega, terastallized: p.terastallized, teraType: p.teraType, dynamaxed: p.dynamaxed })),
        log: this.log.slice(),
        turnMarks: (this.turnMarks || []).slice(),
      };
    }
  }

  const api = { flinchPatchVersion:'20261118-flinch-expiry-v1', aiVersion:'20261118-ai-elite-v3', rulesPatchVersion:'20261118-hit-lifecycle-v1', effectiveBasePower, prepareMove, moveScripts: S, moveLifecycle: L, version:'20261116-ps-move-scripts-v1', setData, specialDamageInfo, FIXED_DAMAGE_IDS, VARIABLE_POWER_IDS, createPokemon, calcStats, effStat, estimateDamage, Battle, normId, STATUS_NAMES, abilityId, itemId, isGrounded, transformMove, makeZMove, makeMaxMove, stabMultiplier };
  root.PKMBattle = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
