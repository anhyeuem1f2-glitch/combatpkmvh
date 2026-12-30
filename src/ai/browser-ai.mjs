/*
Replacement wiring revision: public-reserves-v71.
Original integration license retained below; revision changes are documented.
Browser AI integration helpers - MIT notice

MIT License

Copyright (c) 2026 Contributors to the browser AI integration

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// SPDX-License-Identifier: MIT
// Main-thread coordinator. The worker is a separate message endpoint. Only
// observation() is sent, never a Battle, roster save, RNG, or player command.
import {AI_BUILD,TIERS,searchTier,resolveTrainerAI,TIER_WIRING_BUILD} from './profile.mjs?v=npc-tier-wiring-v1&cmd=kanto-crown-v72';
import {observation,rememberPublic,legalActions,quickChoice,actionKey,hash,seeded,replacementObservation,publicAppearance} from './battle-view.mjs?v=20261118-ai-elite-v3&cmd=kanto-crown-v72';
import {COMMAND_BUILD} from './entry-command.mjs?v=kanto-crown-v72';
import {settleFoeRead,armFoeRead} from './expert/foe-reads.mjs?v=foe-reads-v1';
// The league remembers how YOU play: public reads carry over between battles on this device
// (Elite Four -> Champion). Only model candidates/logits and which public action you took; no team data.
const FOE_READS_KEY='pkm-ai-foe-reads-v1';
function loadFoeReads(){try{const x=JSON.parse(globalThis.localStorage?.getItem(FOE_READS_KEY)||'null');return Array.isArray(x?.reads)?x.reads.filter(r=>r&&typeof r.k==='string'&&Array.isArray(r.cands)).slice(-16):[];}catch(_){return [];}}
function saveFoeReads(reads){try{globalThis.localStorage?.setItem(FOE_READS_KEY,JSON.stringify({v:1,reads:reads.slice(-24)}));}catch(_){}}
import {chooseReserve} from './circuit/council.mjs?v=crown-72&expert=human-prior-v2';
import {laneCount,fuse} from './circuit/lanes.mjs?v=crown-72';
export {AI_BUILD,resolveTrainerAI,TIER_WIRING_BUILD,COMMAND_BUILD};
import {REPLACEMENT_BUILD,rankReplacementPlans,chooseReplacementPlan} from './replacement-policy.mjs?v=public-reserves-v71&expert=human-prior-v2';
export {REPLACEMENT_BUILD};
// tactician-v1 高手战术层：后台搜索超时／出错时，前台不再退回“只看属性”的应急策略，而是直接用战术层（算伤害、看速度、推演对攻）决定。
import {tacticianPolicy,setTacticianData,TACTICIAN_BUILD} from './expert/tactician.mjs?v=tactician-v2';
export {TACTICIAN_BUILD};
try{if(typeof document!=='undefined'&&typeof fetch==='function')fetch(new URL('../data/levelup.json?v=seven-tier-v71',import.meta.url)).then(r=>r.ok?r.json():null).then(x=>{if(x)setTacticianData({levelup:x});}).catch(()=>{});}catch(_){}
function tacticalQuick(b,slot,reserved,s){
 try{
  if(b.double||slot!==0||b.firstFaintLoses||globalThis.__PKM_NO_TACTICIAN)return null;
  const B=globalThis.PKMBattle;if(!B?._dex||!B?._moves)return null;
  const profile=s?.profile||b.aiProfile||resolveTrainerAI({}),view=observation(b,profile,s?.memory||{}),tier=view.profile?.master?'master':searchTier(profile.tier);
  const tac=tacticianPolicy(view,{dex:B._dex,moves:B._moves,learnsets:B._circuitLearnsets},{tier:TIERS[tier]||tier==='master'?tier:'regular',seed:hash(JSON.stringify(view)),actionKey});if(!tac?.policy?.length)return null;
  const legal=legalActions(b,1,slot,reserved),rng=seeded(hash(JSON.stringify(view))^0x2f6b1d);let roll=rng()*tac.policy.reduce((n,p)=>n+p.weight,0),key=tac.policy[0].key;
  for(const p of tac.policy){roll-=p.weight;if(roll<=0){key=p.key;break;}}
  const pick=legal.find(a=>actionKey(a)===key)||legal.find(a=>actionKey(a)===tac.policy[0].key);
  return pick?{...pick}:null;
 }catch(_){return null;}
}
export function profileForBattle(cfg,difficulty,enemyKey){
 if(cfg?.aiProfile?.version===AI_BUILD&&cfg.aiProfile.wiringVersion===TIER_WIRING_BUILD&&TIERS[cfg.aiProfile.tier]){
  // Import only supported scene profile fields; unrelated old-card metadata must not
  // leak into the observation (or change the hash used for the search seed).
  const p=cfg.aiProfile,keys=['version','wiringVersion','tier','storyTier','characterTier','characterName','characterTierSource','characterTierStatus','tierWarnings','requestedIntent','intentReason','style','intent','source','reason','opponent','leagueStage','minimumTier'];return {...Object.fromEntries(keys.filter(k=>Object.hasOwn(p,k)).map(k=>[k,p[k]])),label:TIERS[p.tier].label,settings:{...TIERS[p.tier]}};
 }
 const context={...(cfg||{}),...(cfg?.aiContext||{})};
 const owner=cfg?.p2?.entrants?.length===1?cfg.p2.entrants[0]:null;const type=context.type||cfg?.encounter?.type||'trainer';
 return resolveTrainerAI({...context,type,opponent:context.opponent||cfg?.rules?.opponent||owner?.name||(cfg?'Đối thủ':enemyKey)||'Đối thủ',trainerRank:context.trainerRank??owner?.trainerRank,ai:context.ai||cfg?.ai||owner?.ai,difficulty:cfg?.aiContext?cfg.aiContext.difficulty:context.difficulty??difficulty});
}
// story-mega-v1: a trainer whose Pokémon carries a matching Mega Stone and was
// declared mechanic:"mega" always Mega Evolves on the first turn it attacks.
// Mega Evolution is free and permanent, and the battle config promised it, but the
// search can rank the plain move higher on short horizons. Example: Mega Dragonite
// has lower Atk (124) than Dragonite (134), so physical sets lose a few points of
// immediate damage while its Spe/Def/SpD gains fall outside the horizon. Wild
// encounters are untouched. Only one Mega per side, including in doubles.
export const MEGA_POLICY='story-mega-v1';
function storyMega(b,slot,legal,action,s){
 try{
  if(!action||action.kind!=='move'||action.struggle)return action;
  const same=t=>(!action.target&&!t)||(action.target&&t&&action.target.side===t.side&&action.target.slot===t.slot);
  let partnerMega=false;for(const [other,p]of s?.planned||[])if(other!==slot&&p.turn===b.turnCount&&p.action?.mechanic==='mega')partnerMega=true;
  if(action.mechanic==='mega'&&partnerMega){const plain=legal.find(a=>a.kind==='move'&&a.index===action.index&&!a.mechanic&&same(a.target));return plain?{...plain,...(plain.target?{target:{...plain.target}}:{})}:action;}
  if(action.mechanic||partnerMega)return action;
  if(b.encounterType==='wild'||s?.profile?.tier==='wild')return action;
  const used=b.mechanicUsed?.[1];if(used?.mega)return action;
  const me=b.cur?.(1,slot);if(!me||me.mechanic!=='mega'||me.isMega||!me.megaForm)return action;
  const mega=legal.find(a=>a.kind==='move'&&a.index===action.index&&a.mechanic==='mega'&&same(a.target));
  return mega?{...mega,...(mega.target?{target:{...mega.target}}:{})}:action;
 }catch(_){return action;}
}
export class BrowserBattleAI{
 constructor({workerFactory=()=>new Worker(new URL('./search-worker.mjs?v='+AI_BUILD+'&cmd='+COMMAND_BUILD+'&replacement='+REPLACEMENT_BUILD+'&expert=human-prior-v2',import.meta.url),{type:'module',name:'Pokémon AI'}),timeout=3000,bootTimeout=20000}={}){
  this.aux=[];this.workerFactory=workerFactory;this.timeout=timeout;this.bootTimeout=bootTimeout;this.worker=null;this.pending=new Map();this.serial=0;this.readyPromise=null;this.states=new WeakMap();
  const buffer=new Uint32Array(1);globalThis.crypto?.getRandomValues?.(buffer);this.salt=buffer[0]||hash(String(Date.now()));
 }
 _reset(error){const worker=this.worker;this.worker=null;this.readyPromise=null;worker?.terminate();for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(error)}this.pending.clear()}
 _ensure(){
  if(this.readyPromise)return this.readyPromise;
  try{
   const worker=this.workerFactory();this.worker=worker;
   worker.onmessage=e=>{const d=e.data||{},p=this.pending.get(d.requestId);if(!p)return;this.pending.delete(d.requestId);clearTimeout(p.timer);if(d.build!==AI_BUILD||d.commandVersion!==COMMAND_BUILD||d.replacementBuild!==REPLACEMENT_BUILD)p.reject(Error('Phiên bản AI không khớp, vui lòng ghi đè đầy đủ tệp và tải lại trang'));else if(d.error)p.reject(Error(d.error));else p.resolve(d)};
   worker.onerror=e=>{if(this.worker!==worker)return;e.preventDefault?.();this._reset(Error('Tải luồng AI nền thất bại'))};
   this.readyPromise=this._rpc('init',{},this.bootTimeout).catch(error=>{if(this.worker===worker)this._reset(error);throw error});
  }catch(error){return Promise.reject(error)}
  return this.readyPromise;
 }
 _rpc(type,data,timeout=this.timeout){
  return new Promise((resolve,reject)=>{if(!this.worker){reject(Error('Trình duyệt không hỗ trợ Web Worker nền'));return}const requestId=++this.serial;
   const timer=setTimeout(()=>this._reset(Error('Quá thời gian tìm kiếm trên thiết bị, đã dừng tính toán nền')),timeout);this.pending.set(requestId,{resolve,reject,timer});
   try{this.worker.postMessage({type,requestId,...data,build:AI_BUILD,commandVersion:COMMAND_BUILD,replacementBuild:REPLACEMENT_BUILD})}catch(error){clearTimeout(timer);this.pending.delete(requestId);reject(error)}
  });
 }
 warm(){return this._ensure().catch(()=>null)}
 _configureLanes(tier){for(const x of this.aux)x.dispose();this.aux=[];if(typeof document==='undefined'||typeof Worker==='undefined')return;let setting='auto';try{setting=localStorage.getItem('kanto-circuit-workers')||'auto';}catch{}const n=laneCount(tier,{cpus:navigator.hardwareConcurrency||1,gb:navigator.deviceMemory||0,mobile:globalThis.matchMedia?.('(pointer: coarse)').matches||false,setting});for(let i=1;i<n;i++){const peer=new BrowserBattleAI({workerFactory:this.workerFactory,timeout:this.timeout,bootTimeout:this.bootTimeout});this.aux.push(peer);void peer.warm();}}
 async _pool(view,seed,ms){const start=performance.now(),limit=Math.max(this.timeout,ms+1500);const ok=[];const errors=[];const primary=this._rpc('decide',{observation:view,seed},limit);if(!this.aux.length){const r=await primary;r.info.lanes=1;return r;}
  const work=[primary,...this.aux.map((p,i)=>(async()=>{await p._ensure();if(p.pending.size||performance.now()-start>Math.min(180,ms*.15))return null;return await p._rpc('decide',{observation:view,expert:i===0?'native':'rules',seed:(seed^Math.imul(i+1,0x85ebca6b))>>>0},limit);})())].map((task,i)=>task.then(r=>{if(r)ok.push([i,r]);},e=>errors.push(e.message)));
  let timer;try{await Promise.race([Promise.all(work),new Promise(done=>{timer=setTimeout(done,ms+480);})]);}finally{clearTimeout(timer);}if(!ok.length){await work[0];if(!ok.length)throw Error('Các luồng song song đều không trả kết quả: '+errors.join('; '));}return fuse(view,ok.sort((a,b)=>a[0]-b[0]).map(x=>x[1]),seed,performance.now()-start);
 }
 attach(b,profile,{onStatus=()=>{}}={}){
  if(b.rulesEngine?.id==='pokemon-showdown'&&(globalThis.PKMBattle?.replacementVersion!==REPLACEMENT_BUILD||globalThis.PKMBattle?.commandVersion!==COMMAND_BUILD))throw Error('Phiên bản AI dự bị và bộ điều hợp trận đấu không khớp, vui lòng ghi đè đầy đủ tệp và tải lại trang.');
  if(!TIERS[profile?.tier])profile=resolveTrainerAI({});profile={...profile,settings:{...TIERS[profile.tier]}};
  if(this.activeBattle&&this.activeBattle!==b)this._reset(Error('Đã chuyển sang trận đấu mới'));this.activeBattle=b;
  const state={profile,onStatus,key:null,promise:null,result:null,turn:-1,active:null,memory:{at:b.turnCount,switchRuns:[0,0],recent:[],foeReads:[]},foeMem:{pending:null,reads:loadFoeReads()},planned:new Map()};state.memory.foeReads=state.foeMem.reads.slice(-24);this.states.set(b,state);
  b.aiProfile=profile;b.aiInfo={mode:'ready',tier:profile.tier,label:profile.label,build:AI_BUILD};
  b.aiController={consume:(slot,reserved)=>this.consume(b,slot,reserved),replacement:()=>this.replacement(b),replacements:request=>this.replacements(b,request),replacementFailure:reason=>this.replacementFailure(b,reason)};
  b.aiObserver={see:p=>{if(p?._side===0)rememberPublic(p)}};
  for(const p of b.activeMons(0))rememberPublic(p);
  onStatus(b.aiInfo,profile);this._configureLanes(searchTier(profile.tier));void this.warm();return state;
 }
 _syncMemory(b,s){
  if(!s||b.turnCount<=s.memory.at)return;
  const switched=[false,false],recent=[],consecutive=b.turnCount===s.memory.at+1;
  // Resolved turn -> public record of what the player chose (for the elite/champion in-battle read).
  try{if(consecutive&&!b.double){if(settleFoeRead(s.foeMem,b._ps,0))saveFoeReads(s.foeMem.reads);}else s.foeMem.pending=null;}catch(_){s.foeMem.pending=null;}
  for(const [slot,p]of s.planned){
   if(p.turn!==s.memory.at||!consecutive)continue;
   if(p.action.kind==='switch'&&b.activeSlots[1][slot]===p.action.index&&p.from!==p.action.index&&b.teams[1][p.from]?.hp>0){switched[slot]=true;recent.push({turn:p.turn,slot,kind:'switch',from:p.from,to:p.action.index});}
   else if(p.action.kind==='move')recent.push({turn:p.turn,slot,kind:'move',index:p.action.index});
  }
  const switchRuns=switched.map((yes,slot)=>yes?(s.memory.switchRuns[slot]||0)+1:0);
  s.memory={at:b.turnCount,switchRuns,recent:[...s.memory.recent,...recent].filter(r=>b.turnCount-r.turn<=4).slice(-12),foeReads:s.foeMem.reads.slice(-24)};s.planned.clear();
 }
 async prepare(b){
  const s=this.states.get(b);if(!s||b.winner!==null||b.pendingSwitch!==null||b._turnState)return null;
  this._syncMemory(b,s);
  const view=observation(b,s.profile,s.memory),key=JSON.stringify(view);
  if(s.key===key&&s.promise)return s.promise;
  s.key=key;s.result=null;s.turn=b.turnCount;s.active=b.activeSlots[1].join(',');
  const emit=info=>{if(s.key!==key)return;b.aiInfo={tier:s.profile.tier,label:s.profile.label,...info,build:AI_BUILD};s.onStatus(b.aiInfo,s.profile)};
  emit({mode:'thinking',tier:s.profile.tier,label:s.profile.label});
  const promise=(async()=>{
   let result;
   try{await this._ensure();result=await this._pool(view,hash(key)^this.salt,s.profile.settings.milliseconds);if(!Array.isArray(result.actions)||result.actions.length!==(b.double?2:1))throw Error('AI không trả về hành động đầy đủ');}
   catch(error){let tactical=false;const reserved=new Set(),actions=Array.from({length:b.double?2:1},(_,slot)=>{const t=tacticalQuick(b,slot,reserved,s),a=t||quickChoice(b,slot,reserved,s.memory);if(t)tactical=true;if(a.kind==='switch')reserved.add(a.index);return a});result={build:AI_BUILD,mode:'emergency',actions,info:{mode:'emergency',tier:s.profile.tier,label:s.profile.label,worlds:0,visits:0,reasons:[String(error.message||error),...(tactical?['Tầng chiến thuật tiếp quản: quyết định theo tính toán sát thương / tốc độ / đổi đòn']:[])]}};}
   if(s.key===key&&b.turnCount===s.turn&&b.activeSlots[1].join(',')===s.active){s.result=result;emit(result.info)}
   return result;
  })();s.promise=promise;return promise;
 }
 consume(b,slot=0,reserved=new Set()){
  const s=this.states.get(b);this._syncMemory(b,s);
  const legal=legalActions(b,1,slot,reserved);let action;
  if(s?.result&&s.turn===b.turnCount&&s.active===b.activeSlots[1].join(',')){
   const candidate=s.result.actions[slot];if(candidate)action=legal.find(a=>actionKey(a)===actionKey(candidate));
   if(action&&slot===0&&s.result.info?.foePredict)try{armFoeRead(s.foeMem,s.result.info.foePredict,b._ps);}catch(_){}
  }
  if(!action){const t=tacticalQuick(b,slot,reserved,s);action=t||quickChoice(b,slot,reserved,s?.memory);b.aiInfo={mode:'emergency',tier:s?.profile.tier,label:s?.profile.label,reasons:['Chiến lược an toàn đồng bộ: không có kết quả tìm kiếm khả dụng cho lượt này',...(t?['Tầng chiến thuật tiếp quản: quyết định theo tính toán sát thương / tốc độ / đổi đòn']:[])],build:AI_BUILD};s?.onStatus(b.aiInfo,s.profile)}
  action=storyMega(b,slot,legal,action,s);
  if(s)s.planned.set(slot,{turn:b.turnCount,from:b.activeSlots[1][slot],action:{kind:action.kind,index:action.index,mechanic:action.mechanic||null}});
  return{...action,...(action.target?{target:{...action.target}}:{})};
 }
 replacements(b,request){
  const s=this.states.get(b),profile=s?.profile||resolveTrainerAI({}),view=replacementObservation(b,profile),B=globalThis.PKMBattle;
  if(!B?._dex||!B?._moves)throw Error('Dữ liệu loài / chiêu thức công khai của AI dự bị chưa sẵn sàng');
  const db={dex:B._dex,moves:B._moves,learnsets:B._circuitLearnsets};
  const plans=rankReplacementPlans(view,request,db),seed=hash(JSON.stringify({view,request})),slot=request.slots[0];let review=null;
  // A reserve adviser may break a close SINGLES tie only among complete, legal,
  // non-lethal native plans. Doubles, passes and revives keep their joint planner.
  if(!view.double&&!view.firstFaintLoses&&request.totalSlots===1&&slot.kind==='switch'&&db.learnsets&&!['novice','wild'].includes(profile.tier)&&view.opponent[view.active[1][0]]?.hpPercent>0){
   const safe=plans.filter(x=>x.actions[0]?.kind==='switch'&&!x.details[0]?.entryDeath),near=safe.filter(x=>x.score>=safe[0].score-22);
   if(near.length>1){const ids=near.map(x=>x.actions[0].index),base=ids[0],move=slot.phase==='pivot'?(slot.relayMove||'pivot'):null;
    try{const pick=chooseReserve(view,db,ids,move,seed,base),row=near.find(x=>x.actions[0].index===pick);if(row&&pick!==base){row.score=safe[0].score+.01;plans.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key));row.details[0].reasons.push('Đối soát giải đấu: dựa trên giả định trang bị công khai, đổi sang lựa chọn dự bị cận tối ưu hợp lệ');}review={candidates:ids.length,changed:!!row&&pick!==base};}catch{review={candidates:ids.length,unavailable:true};}
   }
  }
  const plan=chooseReplacementPlan(plans,view.profile,{rng:seeded(seed^this.salt)});
  // A pending ordinary-turn result must never be reused across an interrupted
  // switch/revive phase. No player replacement choice is accepted here.
  if(s){s.key=null;s.result=null;s.promise=null;}
  b.aiReplacementInfo={build:REPLACEMENT_BUILD,mode:'public-replacement',tier:profile.tier,review,actions:plan.actions.map(a=>({...a})),reasons:[...new Set(plan.details.flatMap(x=>x?.reasons||[]))],candidates:plans.length};
  return plan.actions.map(a=>({...a}));
 }
 replacement(b){
  const candidates=b.teams[1].map((p,i)=>({p,i})).filter(({p,i})=>p.hp>0&&!p.fainted&&!b.activeSlots[1].includes(i)).map(({i})=>i);
  if(!candidates.length)return -1;
  const request={totalSlots:1,switchesLeft:1,passesLeft:0,slots:[{slot:0,kind:'switch',phase:'faint',candidates}]};
  return this.replacements(b,request).find(a=>a.kind==='switch')?.index??-1;
 }
 replacementFailure(b,reason){
  const s=this.states.get(b);b.aiReplacementInfo={build:REPLACEMENT_BUILD,mode:'fallback',reason:String(reason).slice(0,200)};
  b.aiInfo={...b.aiInfo,mode:'emergency',replacementBuild:REPLACEMENT_BUILD,reasons:['AI dự bị dự phòng an toàn: '+String(reason).slice(0,160)]};s?.onStatus(b.aiInfo,s.profile);
 }
 dispose(){for(const x of this.aux)x.dispose();this.aux=[];this._reset(Error('Luồng AI đã đóng'))}
}
export function showAIStatus(element,info,profile){
 if(!element)return;const mode=info.mode||'ready',labels={ready:'AI Cốt truyện · Sẵn sàng',thinking:'AI Cốt truyện · Đang tính toán', 'poke-engine':'Chiến lược Foul Play · poke-engine','hybrid-search':'WASM + Showdown · Dự phóng kết hợp','showdown-search':'Luật Showdown · Dự phóng đa giả định',compatibility:'AI Tương thích · Dự phóng gần đúng',emergency:'AI An toàn · Hạ cấp tạm thời'};
 // tactician-v2 快速通道：这回合由战术层主导、搜索只做短时参考，状态栏如实写明（否则会显示成“兼容AI／近似前瞻”之类容易误会的字样）。
 const fast=info.tactician?.fast&&mode!=='emergency'&&mode!=='thinking'&&mode!=='ready';
 element.dataset.mode=mode;element.textContent=`${profile.label} · Chỉ huy Giải đấu v7.2${info.lanes>1?' ×'+info.lanes:''} · ${fast?'Chiến thuật chủ đạo · Phản ứng nhanh':labels[mode]||mode}`;
 const intent={teaching:'Trận chỉ dạy',restrained:'Giấu sức',casual:'Đấu giao hữu',serious:'Đấu nghiêm túc'}[profile.intent]||'';
 element.title=[fast?`Luồng nhanh: Trong đấu đơn, tầng chiến thuật (tính sát thương / tốc độ / đổi đòn) đã chốt phương án, ngân sách tìm kiếm ${info.tactician.fast.full} → ${info.tactician.fast.budget} ms, chỉ tham khảo khi nhiều lựa chọn ngang nhau`:'',info.master?.oracle?`Bậc thầy Pokémon: Đã đọc cấu hình đầy đủ của bạn (${info.master.team} Pokémon gồm chiêu, vật phẩm, Đặc tính, Tính cách/EV/IV, hệ Tera, dự bị và trạng thái hiện tại); biết nhận diện khi bạn đọc bài nó để tính sâu thêm một lớp; không đọc lệnh lượt hiện tại hay số ngẫu nhiên`:'Chiến lược chỉ huy: Chỉ huy Giải đấu v7.2 (thông tin công khai)',info.lanes?`Lượt này chạy ${info.lanes} luồng tìm kiếm độc lập; gộp phiếu theo tổ hợp hành động`:'' ,info.crown?`Chỉ huy cấp cao: ${info.crown.fused?'Hợp nhất đa chiến lược':info.crown.worlds+' ma trận luật'}; ${info.crown.guarded||0} rủi ro công khai; không đọc lệnh đối thủ`:'',info.humanPrior?`Tiên nghiệm bậc cao: Mô hình ra chiêu học từ bậc ≥1800 Showdown, λ=${info.humanPrior.lambda}${info.humanPrior.top?`; xu hướng cao thủ: ${String(info.humanPrior.top.key).replace(/^move:(\d+).*/,(_,i)=>`Chiêu số ${+i+1}`).replace(/^switch:(\d+)/,(_,i)=>`Đổi sang thành viên #${+i+1}`)} (${Math.round(info.humanPrior.top.p*100)}%)`:''}`:info.canonical?.humanModel?`Đọc chiêu bậc cao: Khắc chế tối ưu theo thói quen người chơi ≥1800, độ trộn α=${info.canonical.humanModel.alpha}`:'',info.canonical?.valueBlend?`Đánh giá cục diện: ${info.canonical.valueBlend>=1?"Áp dụng":`Trộn ${Math.round(info.canonical.valueBlend*100)}%`} hàm lượng giá học từ 12.800 trận Showdown ≥1800`:'',info.foeRead?.discipline?`Bậc thầy đọc tâm: Xu hướng phản đọc κ=${info.foeRead.kappa??0} (càng cao chứng tỏ bạn đang bắt bài nó, AI sẽ tính thêm một lớp), hiệu chỉnh dự đoán ×${info.foeRead.discipline.factor}`:'',info.foeRead?.n?`Đọc thói quen đối thủ: Đã quan sát ${info.foeRead.n} lựa chọn công khai (xu hướng đổi người ${info.foeRead.beta>0?'+':''}${info.foeRead.beta}, ép sát thương ${info.foeRead.gamma>0?'+':''}${info.foeRead.gamma}, lặp chiêu ${info.foeRead.rho>0?'+':''}${info.foeRead.rho}), cường độ đọc ×${info.foeRead.alphaScale}`:'',info.circuit?`Đối soát giải đấu: ${info.circuit.worlds} giả định / ${info.circuit.calcCalls} lượt tính sát thương; nguồn build: ${Object.keys(info.circuit.sources).join(', ')} (F=Battle Factory, R=Random Singles, D=Random Doubles, local=Dự phòng)`:'',info.circuit?.verdict||'',`Bậc nhân vật: ${TIERS[profile.storyTier]?.label||profile.label} → Trận này: ${profile.label} (${intent})`,`Nguồn bậc: ${profile.source||'Mặc định'}`,profile.reason?`Lý do cấu hình: ${profile.reason}`:'',profile.characterName?`Hồ sơ nhân vật: ${profile.characterName} / ${profile.characterTier||profile.characterTierStatus||'Chưa chỉ định'} / ${profile.characterTierSource||'—'}`:'',...(profile.tierWarnings||[]),info.worlds?`${info.worlds} giả định công khai; ${info.visits||0} lượt MCTS; ${info.nodes||0} nút mô phỏng; ${info.elapsed||0} ms`:'',...(info.reasons||[]),'EV mặc định của đối thủ được sinh lúc khai chiến; không đổi chỉ số giữa lượt, không đọc lệnh chưa công khai của người chơi. Đấu đôi và cơ chế đặc biệt khác với Foul Play gốc.'].filter(Boolean).join('\n');
}
