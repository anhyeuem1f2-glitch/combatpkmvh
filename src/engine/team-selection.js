/* Ordered choose-N-from-up-to-six selection. Never renumber hostSlot/UID metadata. */
(function (root) {
  'use strict';
  const limitOf = value => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 6 ? Number(value) : 6;
  const healthy = team => (team || []).map((p, index) => ({ p, index })).filter(x => x.p && !x.p.fainted && x.p.hp > 0);
  function required(team, limit) { return Math.min(limitOf(limit), healthy(team).length); }
  function validate(team, indices, limit) {
    const want = required(team, limit), allowed = new Set(healthy(team).map(x => x.index));
    if (!Array.isArray(indices) || indices.length !== want) throw new Error(`Vui lòng chọn đúng ${want} Pokémon tham chiến.`);
    if (indices.some(i => !Number.isInteger(i) || !allowed.has(i))) throw new Error('Danh sách tham chiến có Pokémon không hợp lệ hoặc đã ngất.');
    if (new Set(indices).size !== indices.length) throw new Error('Không thể chọn trùng cùng một Pokémon.');
    return indices.slice();
  }
  function select(team, indices, limit) { return validate(team, indices, limit).map(i => team[i]); }
  const api = { version: '20261116-bond-npc-moves-team-v1', limitOf, healthy, required, validate, select };
  root.PKMTeamSelection = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
