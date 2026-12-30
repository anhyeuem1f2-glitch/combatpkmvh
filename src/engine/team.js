/* Team building, learnset legality and automatic move selection. */
(function (root) {
  'use strict';
  let DEX = {}, MOVES = {}, LEARNSETS = {}, LEVELUP = {};
  function setLevelup(table) { LEVELUP = table && typeof table === 'object' ? table : {}; }
  const normId = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function setData(dex, moves, learnsets) { DEX = dex || {}; MOVES = moves || {}; LEARNSETS = learnsets || {}; }

  function legalInfo(speciesId, moveId) {
    const sid = normId(speciesId), mid = normId(moveId);
    const raw = LEARNSETS[sid]?.[mid];
    if (!raw) return null;
    const [level, viaRaw] = raw;
    const via = viaRaw || '';
    const labels = [];
    if (level) labels.push(`Cấp ${level}`);
    if (via.includes('M')) labels.push('TM/HM');
    if (via.includes('T')) labels.push('Chiêu sư phụ');
    if (via.includes('E')) labels.push('Chiêu trứng');
    if (via.includes('R')) labels.push('Nhớ lại chiêu');
    if (via.includes('S')) labels.push('Sự kiện');
    return { species: sid, move: mid, level: level || 0, via, viaLabel: labels.join('+') || 'Nguồn đặc biệt', flexibleSource: /[METR]/.test(via) };
  }
  function hasLearnset(speciesId) { return !!LEARNSETS[normId(speciesId)]; }
  function isLegalMove(speciesId, moveId, level = 100) {
    const info = legalInfo(speciesId, moveId);
    if (!info) return false;
    // Event-only moves are recorded for completeness, but are not treated as
    // normally learnable when building or validating an ordinary team.
    if (!info.level && !info.flexibleSource) return false;
    if (info.level && info.level > level && !info.flexibleSource) return false;
    return true;
  }
  function legalMoves(speciesId, level = 100) {
    const table = LEARNSETS[normId(speciesId)] || {};
    return Object.keys(table)
      .filter(mid => MOVES[mid] && isLegalMove(speciesId, mid, level))
      .map(mid => ({ id: mid, ...MOVES[mid], learn: legalInfo(speciesId, mid) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  function megaForms(speciesId) {
    const sid = normId(speciesId);
    return Object.entries(DEX)
      .filter(([id, sp]) => id.includes('mega') && (!root.PKMOfficialNames||root.PKMOfficialNames.resolve('species',id)) && normId(sp.baseSpecies || '') === sid)
      .map(([id, sp]) => ({ id, ...sp }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  function gmaxForm(speciesId) {
    const id = normId(speciesId) + 'gmax';
    return DEX[id] && (!root.PKMOfficialNames||root.PKMOfficialNames.resolve('species',id)) ? { id, ...DEX[id] } : null;
  }
  function mechanicOf(entry) {
    const mech = root.PKMMechanics;
    let kind = normId(entry?.mechanic || '');
    if (!kind && entry?.megaForm) kind = 'mega';
    if (!kind && entry?.teraType) kind = 'tera';
    if (!kind && mech?.typeForZCrystal(entry?.item)) kind = 'z';
    return ['mega', 'z', 'dynamax', 'tera'].includes(kind) ? kind : '';
  }

  function damageScore(species, move) {
    if (!move.basePower) return 0;
    const phys = species.baseStats.atk >= species.baseStats.spa;
    let s = move.basePower * ((move.accuracy === true || move.accuracy == null ? 100 : move.accuracy) / 100);
    if (species.types.includes(move.type)) s *= 1.5;
    if ((move.category === 'Physical') === phys) s *= 1.2;
    if ((move.priority || 0) > 0) s *= 1.08;
    return s;
  }
  function utilityScore(species, move) {
    let s = 0;
    if (move.heal) s = Math.max(s, 46);
    if (move.status) s = Math.max(s, 44);
    if (move.volatileStatus === 'confusion') s = Math.max(s, 36);
    if (move.boosts) {
      const atk = Math.max(move.boosts.atk || 0, move.boosts.spa || 0);
      if (atk > 0) s = Math.max(s, 34 + atk * 8);
      if ((move.boosts.spe || 0) > 0) s = Math.max(s, 34);
    }
    if (move.self?.boosts) s = Math.max(s, 36);
    return s;
  }

  function chooseAutoMoves(speciesId, level = 50) {
    const sid = normId(speciesId), species = DEX[sid];
    if (!species) return [];
    let pool = legalMoves(sid, level).map(m => m.id);
    if (!pool.length) {
      // Species has no current-generation learnset data in the dataset; use the
      // old heuristic so the Pokemon remains playable, and let validation warn.
      // auto-moves-fallback-v2: the old fallback offered EVERY move in the game, so such species were
      // handed Z-Moves, Max/G-Max Moves and other species' signature moves (which then fail or are
      // rejected in battle). Prefer real level-up data when the page provided it; otherwise only
      // ordinary moves of the species' own types plus Normal.
      const table = LEVELUP[sid];
      if (Array.isArray(table)) pool = [...new Set(table.filter(([lv, id]) => lv <= level && MOVES[id]).map(([, id]) => id))];
      if (!pool.length) {
        const types = new Set([...(species.types || []), 'Normal']);
        pool = Object.keys(MOVES).filter(id => {
          const m = MOVES[id];
          return m && !m.isZ && !m.isMax && !/^(max|gmax)/.test(id) && types.has(m.type) && !m.ohko && !m.selfdestruct
            && !m.flags?.recharge && !m.flags?.charge && (m.basePower || 0) <= 95 && (m.pp || 0) >= 10 && (m.num || 0) > 0 && (m.num || 0) <= 742;
        });
      }
      if (!pool.length) pool = Object.keys(MOVES).filter(id => !MOVES[id].isZ && !MOVES[id].isMax && !/^(max|gmax)/.test(id));
    }
    const scored = pool.map(id => ({ id, move: MOVES[id] })).filter(x => x.move);
    const damage = scored.filter(x => x.move.basePower > 0)
      .map(x => ({ ...x, score: damageScore(species, x.move) * (0.92 + ((sid.length + x.id.length) % 7) / 100) }))
      .sort((a, b) => b.score - a.score);
    const picked = [], usedTypes = new Set();
    for (const c of damage) {
      if (picked.length >= 3) break;
      if (usedTypes.has(c.move.type) && picked.length < 2) continue;
      usedTypes.add(c.move.type); picked.push(c.id);
    }
    const utility = scored.map(x => ({ ...x, score: utilityScore(species, x.move) })).filter(x => x.score > 0).sort((a, b) => b.score - a.score)[0];
    if (utility && !picked.includes(utility.id)) picked.push(utility.id);
    for (const c of damage) { if (picked.length >= 4) break; if (!picked.includes(c.id)) picked.push(c.id); }
    return picked.slice(0, 4);
  }

  function validateTeam(team) {
    const errors = [], warnings = [];
    if (!Array.isArray(team) || !team.length) errors.push('Đội hình đang trống');
    if (Array.isArray(team) && team.length > 6) errors.push('Đội hình tối đa 6 Pokémon');
    (team || []).forEach((entry, idx) => {
      const at = `Vị trí #${idx + 1}`;
      const sid = normId(entry?.species || entry?.name);
      if (!DEX[sid]) { errors.push(`${at}: Loài không tồn tại (${entry?.species || entry?.name || 'chưa điền'})`); return; }
      const level = entry.level ?? entry.lv ?? 50;
      if (!(level >= 1 && level <= 100)) errors.push(`${at} ${sid}: Cấp độ phải từ 1–100`);
      const mv = entry.moves || [];
      if (!mv.length || mv.length > 4) errors.push(`${at} ${sid}: Số chiêu phải từ 1–4`);
      if (new Set(mv.map(normId)).size !== mv.length) errors.push(`${at} ${sid}: Có chiêu bị trùng lặp`);
      const knownLearnset = hasLearnset(sid);
      if (!knownLearnset && mv.length) warnings.push(`${at} ${sid}: Chưa có bảng chiêu hiện hành, bỏ qua kiểm tra chiêu`);
      for (const midRaw of mv) {
        const mid = normId(midRaw);
        if (!MOVES[mid]) { errors.push(`${at} ${sid}: Chiêu không tồn tại (${midRaw})`); continue; }
        if (knownLearnset && !isLegalMove(sid, mid, level)) errors.push(`${at} ${sid}: ${MOVES[mid].name} không hợp lệ ở cấp ${level}`);
      }
      const mechKind = mechanicOf(entry);
      if (entry.mechanic && !mechKind) errors.push(`${at} ${sid}: Cơ chế chiến đấu không hợp lệ (${entry.mechanic})`);
      if (mechKind === 'mega') {
        const forms = megaForms(sid);
        if (!forms.length) errors.push(`${at} ${sid}: Pokémon này không có dạng Tiến hóa Mega`);
        else if (!entry.megaForm || !forms.some(f => f.id === normId(entry.megaForm))) errors.push(`${at} ${sid}: Vui lòng chọn dạng Mega hợp lệ`);
      }
      if (mechKind === 'z') {
        const zType = root.PKMMechanics?.canonType(entry.zType) || root.PKMMechanics?.typeForZCrystal(entry.item);
        if (!zType) errors.push(`${at} ${sid}: Chiêu Z cần chọn hệ Z hoặc mang Tinh thể Z tương ứng`);
        else if (!mv.some(mid => MOVES[normId(mid)]?.type === zType)) errors.push(`${at} ${sid}: Không có chiêu hệ ${zType} để kích hoạt Tinh thể Z này`);
      }
      if (mechKind === 'tera' && !root.PKMMechanics?.canonType(entry.teraType)) errors.push(`${at} ${sid}: Terastal cần chọn hệ Tera hợp lệ`);
      if (mechKind === 'dynamax' && entry.dynamaxForm === 'gmax' && !gmaxForm(sid)) warnings.push(`${at} ${sid}: Không có dạng Gigantamax, sẽ xử lý như Dynamax thường`);
      if (entry.ability && DEX[sid].abilities?.length && !DEX[sid].abilities.some(a => normId(a) === normId(entry.ability))) {
        errors.push(`${at} ${sid}: Đặc tính ${entry.ability} không thuộc loài này`);
      } else if (entry.ability && root.PKMOfficialNames && !root.PKMOfficialNames.resolve('abilities',entry.ability)) {
        warnings.push(`${at} ${sid}: Đặc tính ${entry.ability} chưa có trong danh mục chính thức`);
      }
      if (entry.item && root.PKMOfficialNames && !root.PKMOfficialNames.resolve('items',entry.item)) {
        warnings.push(`${at} ${sid}: Vật phẩm ${entry.item} chưa có trong danh mục chính thức`);
      }
    });
    return { ok: errors.length === 0, errors, warnings };
  }

  const api = { setData, setLevelup, legalInfo, legalMoves, hasLearnset, isLegalMove, chooseAutoMoves, validateTeam, normId, megaForms, gmaxForm, mechanicOf };
  root.PKMTeam = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
