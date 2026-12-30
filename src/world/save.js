/* Local prototype world save: a finite ball bag and captured Pokemon records. */
(function (root) {
  'use strict';
  const KEY = 'pkm-world-save-v1';
  const INITIAL_BALLS = { pokeball:20,greatball:10,ultraball:5,masterball:0,safariball:0,quickball:0,duskball:0,timerball:0,repeatball:0,netball:0,nestball:0,diveball:0,luxuryball:0,healball:0,premierball:0 };
  const clone = value => JSON.parse(JSON.stringify(value));
  const newSave = () => ({ version: 1, balls: { ...INITIAL_BALLS }, box: [] });
  function validate(raw) {
    if (!raw || raw.version !== 1 || !raw.balls || !Array.isArray(raw.box) || raw.box.length > 1000) throw new Error('File lưu thế giới không hợp lệ (phiên bản 1, kho tối đa 1000 Pokémon).');
    const balls = {};
    for (const key of Object.keys(INITIAL_BALLS)) {
      // Version-1 saves created before extra ball types existed omit those keys;
      // preserve their existing stock and migrate only the new entries to zero.
      const n = Object.hasOwn(raw.balls,key) ? raw.balls[key] : 0;
      if (!Number.isInteger(n) || n < 0 || n > 9999) throw new Error('Số lượng Poké Ball không hợp lệ.');
      balls[key] = n;
    }
    const ids = new Set();
    const box = raw.box.map(record => {
      const spec = record?.spec;
      if (!record || typeof record.id !== 'string' || record.id.length > 160 || ids.has(record.id)
        || !spec || typeof spec.species !== 'string' || !/^[a-z0-9]+$/.test(spec.species)
        || !Number.isInteger(spec.level) || spec.level < 1 || spec.level > 100
        || !Array.isArray(spec.moves) || spec.moves.length < 1 || spec.moves.length > 4
        || !spec.moves.every(x => typeof x === 'string' && /^[a-z0-9]+$/.test(x))) throw new Error('Dữ liệu kho PC không hợp lệ hoặc chứa mã trùng lặp.');
      ids.add(record.id);
      return clone(record);
    });
    return { version: 1, balls, box };
  }
  class Store {
    constructor(storage) {
      this.storage = storage; this.state = newSave(); this.error = ''; this.blocked = false;
      try {
        const text = storage?.getItem(KEY);
        if (text) this.state = validate(JSON.parse(text));
        else if (!storage) this.error = 'Bộ nhớ trình duyệt không khả dụng, dữ liệu chỉ lưu tạm trong phiên này, hãy xuất sao lưu sớm.';
      } catch (e) {
        this.blocked = true;
        this.error = 'Không thể đọc file lưu cũ, dữ liệu gốc đã được giữ nguyên. Hãy xuất bản sao lưu gốc trước khi nhập file mới.';
      }
    }
    write(next) {
      if (this.blocked) throw new Error(this.error);
      const valid = validate(next);
      this.state = valid;
      try {
        if (!this.storage) throw new Error('Storage unavailable');
        this.storage.setItem(KEY, JSON.stringify(valid)); this.error = '';
      } catch (e) { this.error = 'Ghi file lưu cục bộ thất bại, dữ liệu chỉ giữ tạm thời, hãy xuất sao lưu ngay.'; }
      return !this.error;
    }
    recordAttempt(stock, record) {
      const next = clone(this.state); next.balls = { ...stock };
      if (record && !next.box.some(x => x.id === record.id)) {
        if (next.box.length >= 1000) throw new Error('Kho PC đã đầy, vui lòng dọn bớt trước.');
        next.box.push(clone(record));
      }
      return this.write(next);
    }
    import(raw) {
      const valid = validate(raw);
      this.blocked = false;
      return this.write(valid);
    }
    supply() {
      return this.write({ ...this.state, balls: { ...INITIAL_BALLS } });
    }
  }
  root.PKMWorldSave = { KEY, INITIAL_BALLS, newSave, validate, Store };
})(typeof globalThis !== 'undefined' ? globalThis : this);
