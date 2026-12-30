/* 野生捕获与精灵球效果。概率底模是本项目原型规则，并非完整卡带捕获公式；
 * 各球倍率/条件按神奇宝贝百科对应道具说明。 */
(function (root) {
  'use strict';
  const BALLS = Object.freeze({
    pokeball: { id:'pokeball',name:'Poké Ball',multiplier:1,description:'Tỷ lệ bắt cơ bản',color:'#fb5f87' },
    greatball: { id:'greatball',name:'Great Ball',multiplier:1.5,description:'Tỷ lệ bắt ×1.5',color:'#579bff' },
    ultraball: { id:'ultraball',name:'Ultra Ball',multiplier:2,description:'Tỷ lệ bắt ×2',color:'#f4c946' },
    masterball: { id:'masterball',name:'Master Ball',multiplier:255,description:'Chắc chắn bắt được',color:'#a66cff' },
    safariball: { id:'safariball',name:'Safari Ball',multiplier:1,description:'Tỷ lệ bắt ×1',color:'#85bd78' },
    quickball: { id:'quickball',name:'Quick Ball',multiplier:1,description:'Tỷ lệ bắt ×3 khi hai bên chưa dùng chiêu',color:'#67bde8' },
    duskball: { id:'duskball',name:'Dusk Ball',multiplier:1,description:'Tỷ lệ bắt ×3 vào ban đêm hoặc trong hang động',color:'#66548b' },
    timerball: { id:'timerball',name:'Timer Ball',multiplier:1,description:'Tăng theo tổng số chiêu đã dùng, tối đa ×4',color:'#e77754' },
    repeatball: { id:'repeatball',name:'Repeat Ball',multiplier:1,description:'Tỷ lệ bắt ×3.5 với loài đã từng thu phục',color:'#e28c65' },
    netball: { id:'netball',name:'Net Ball',multiplier:1,description:'Tỷ lệ bắt ×3.5 với hệ Nước hoặc Côn Trùng',color:'#53b4a2' },
    nestball: { id:'nestball',name:'Nest Ball',multiplier:1,description:'Tăng tỷ lệ bắt với mục tiêu cấp 1–29',color:'#a1bd64' },
    diveball: { id:'diveball',name:'Dive Ball',multiplier:1,description:'Tỷ lệ bắt ×3.5 khi chạm trán dưới nước',color:'#58a6dd' },
    luxuryball: { id:'luxuryball',name:'Luxury Ball',multiplier:1,description:'Tỷ lệ bắt ×1; tăng thêm +1 độ thân thiết',color:'#a9954d' },
    healball: { id:'healball',name:'Heal Ball',multiplier:1,description:'Hồi đầy HP, PP và chữa trạng thái sau khi bắt',color:'#e68cae' },
    premierball: { id:'premierball',name:'Premier Ball',multiplier:1,description:'Tỷ lệ bắt ×1 (giống Poké Ball)',color:'#f4f4f4' },
  });
  function multiplierFor(p,ball,context={}) {
    const level=Math.max(1,Number(p?.level)||1),types=Array.isArray(p?.types)?p.types:[];
    switch(ball){
      case 'masterball': return 255;
      case 'quickball': return Number(context.moveCount)===0?3:1;
      case 'duskball': return context.darkArea?3:1;
      case 'timerball': {const moves=Math.max(0,Number(context.moveCount)||0);return moves<=10?1:moves<=20?2:moves<=30?3:4;}
      case 'repeatball': return (context.caughtSpecies||[]).includes(String(p?.speciesId||''))?3.5:1;
      case 'netball': return types.some(t=>t==='Water'||t==='Bug')?3.5:1;
      case 'nestball': return level>=1&&level<=29?Math.max(1,(41-level)/10):1;
      case 'diveball': return context.waterArea?3.5:1;
      default:return BALLS[ball]?.multiplier||1;
    }
  }
  function chance(p, ball, context={}) {
    if (!Object.hasOwn(BALLS, ball) || !p || p.fainted || p.hp <= 0 || p.maxHp <= 0) return 0;
    if(ball==='masterball')return 1;
    const health = Math.max(0, Math.min(1, p.hp / p.maxHp));
    const status = ['slp', 'frz'].includes(p.status) ? 1.8 : p.status ? 1.35 : 1;
    return Math.min(.95, Math.max(.05, (.2 + .55 * (1 - health)) * multiplierFor(p,ball,context) * status));
  }
  function toSpec(p) {
    if (typeof p?._battle?.captureSpec === 'function') return p._battle.captureSpec(p);
    return { species: p.speciesId, level: Number(p.level), nature: p.nature || '', ability: p.ability || '',
      item: p.item || '', moves: p.moves.map(m => m.id), pp: p.moves.map(m => Number(m.ppLeft)), ivs: { ...p.ivs },
      nickname: p.hasNickname ? p.name : '', shiny: !!p.shiny, gender: p.gender || null,
      mechanic: '', megaForm: '', dynamaxForm: '', zType: '', teraType: '' };
  }
  function install(E) {
    E.Battle.prototype.captureReason = function (ball) {
      if (this.winner !== null) return 'Trận đấu này đã kết thúc.';
      if (this.encounterType !== 'wild' || this.teams[1].length !== 1) return 'Không thể bắt Pokémon của Huấn luyện viên; chỉ bắt được trong trận hoang dã.';
      if (this.pendingSwitch !== null || this.cur(0).fainted) return 'Hãy tung Pokémon còn khả năng chiến đấu ra trước.';
      const locked = this.actionReason?.(this.cur(0), { kind: 'capture' }); if (locked) return locked;
      const target = this.cur(1);
      if (!target || target.fainted || target.hp <= 0) return 'Không thể bắt Pokémon đã mất khả năng chiến đấu.';
      if (!Number.isInteger(Number(target.level)) || Number(target.level) < 1 || Number(target.level) > 100) return 'Chưa hỗ trợ bắt Pokémon ở cấp độ này.';
      if (target.isMega || target.dynamaxed || target.terastallized) return 'Chưa thể bắt Pokémon đang biến hình, hãy đợi nó trở lại dạng thường.';
      if (ball && !Object.hasOwn(BALLS, ball)) return 'Không có loại bóng này.';
      if (ball && !(Number.isInteger(this.ballStock?.[ball]) && this.ballStock[ball] > 0)) return 'Đã hết loại bóng này.';
      return '';
    };
    E.Battle.prototype.captureTurn = function (action) {
      const start = this.log.length, ball = action.ball;
      const reason = this.captureReason(ball);
      if (!Object.hasOwn(BALLS, ball) || reason) {
        this.lastCapture = { allowed: false, reason: reason || 'Vui lòng chọn bóng Pokémon.' };
        return [];
      }
      const target = this.cur(1), context={...(this.captureContext||{}),moveCount:Number(this.moveCount)||0};
      const probability = chance(target, ball, context);
      this.ballStock[ball]--;
      const success = ball==='masterball'||this.rng() < probability;
      const attempt = { allowed: true, ball, success, chance: probability, shakes: success ? 3 : Math.floor(this.rng() * 3),
        species: target.speciesId, name: target.name };
      this.say(`Đã ném ${BALLS[ball].name} về phía ${target.name}!`);
      if (success) {
        this.turnCount++;
        const healed=ball==='healball',spec=toSpec(target);
        if(healed)spec.pp=(this.persistentPokemon?this.persistentPokemon(target).moves:target.moves).map(m=>Number(m.pp)||0);
        this.capture = { ...attempt, spec, hpAtCapture: healed?target.maxHp:target.hp, statusAtCapture: healed?null:target.status, sleepTurnsAtCapture:!healed&&target.status==='slp'?(target.sleepTurns||0):0 };
        this.outcome = 'captured'; this.winner = 0; this.pendingSwitch = null;
        target.captured = true;
        this.completeCapture?.(); // Close the local rule queue without running an extra opponent action.
        this.say(`Đã thu phục được ${target.name}!`);
      } else {
        this.say(`${target.name} đã thoát khỏi bóng!`);
        // A failed throw replaces the player's move. Enemy action, weather/status,
        // fainting, PP and field/Dynamax durations use the ordinary engine turn.
        this.turn({ kind: 'wait' });
      }
      this.lastCapture = attempt;
      return this.log.slice(start);
    };
  }
  root.PKMCapture = { BALLS, multiplierFor, chance, toSpec, install };
  if (root.PKMBattle) install(root.PKMBattle);
})(typeof globalThis !== 'undefined' ? globalThis : this);
