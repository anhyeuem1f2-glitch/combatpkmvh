/*
Runtime-only repackaging: license embedded here instead of a separate file.
No executable logic changed.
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
// Scene-local difficulty policy. No roster/stat/HP/item mutation.
import {tierOf,npcTierForConfig,resolveNpcTier,TIER_WIRING_BUILD} from './npc-tiers.mjs?v=npc-tier-wiring-v1';
export {tierOf,resolveNpcTier,TIER_WIRING_BUILD};
export const AI_BUILD='20261118-ai-elite-v3';
export const NATIVE_BUILD='20261118-foulplay-browser-ai-v1';
// `elite` has ALWAYS meant Elite Four in saved configurations. Do not rename it
// to Ace Trainer: the new, separate, backwards-compatible identifier is `ace`.
export const TIERS=Object.freeze(Object.assign(Object.create(null),{
 wild:Object.freeze({label:'Bản năng hoang dã',milliseconds:35,worlds:1,mistake:.32,window:.12,nativeDepth:1}),
 novice:Object.freeze({label:'Tân Thủ',milliseconds:45,worlds:1,mistake:.24,window:.3,nativeDepth:1}),
 regular:Object.freeze({label:'Thường',milliseconds:100,worlds:2,mistake:.10,window:.55,nativeDepth:1}),
 veteran:Object.freeze({label:'Lão Luyện',milliseconds:220,worlds:3,mistake:.035,window:.7,nativeDepth:2}),
 leader:Object.freeze({label:'Thủ Lĩnh Gym',milliseconds:1200,worlds:6,mistake:.01,window:.75,nativeDepth:2,canonical:true,lookahead:2}),
 ace:Object.freeze({label:'Tinh Anh',milliseconds:5000,worlds:12,mistake:0,window:.75,nativeDepth:2,canonical:true,lookahead:3}),
 elite:Object.freeze({label:'Tứ Thiên Vương',milliseconds:7000,worlds:16,mistake:0,window:.75,nativeDepth:2,canonical:true,lookahead:4}),
 champion:Object.freeze({label:'Quán Quân',milliseconds:9000,worlds:20,mistake:0,window:.75,nativeDepth:2,canonical:true,lookahead:4}),
 // 宝可梦大师: the champion search with the player's COMPLETE configuration (moves, item, ability, nature/EVs/IVs/stats,
 // Tera type, unrevealed bench, exact HP/status). Never the player's pending command, never battle RNG.
 master:Object.freeze({label:'Bậc Thầy Pokémon',milliseconds:9000,worlds:20,mistake:0,window:.75,nativeDepth:2,canonical:true,lookahead:4,omniscient:true,base:'champion'}),
}));
export const searchTier=t=>TIERS[t]?.base||t;
const clean=x=>typeof x==='string'||typeof x==='number'?String(x).trim().slice(0,240):'';
const norm=x=>clean(x).toLowerCase().replace(/[\s_\-·•]/g,'');
const order=Object.keys(TIERS),higher=(a,b)=>order.indexOf(a)>=order.indexOf(b)?a:b;
const styles=new Set(['balanced','aggressive','defensive','setup','disruptive']);
const denied=s=>/(?:不是|并非|尚未|未曾|目标是|梦想是|想成为|争取|力争|冲击|未进入|止步十六强).{0,12}(?:冠军|天王|馆主|精英|八强|四强|决赛)/.test(s);
function tournamentRank(s){
 if(denied(s))return null;
 // A tournament winner/quarterfinalist is not automatically the regional
 // Champion. Stronger, explicitly established titles are handled separately.
 return /(?:联盟|大会|大赛|锦标赛).{0,16}(?:八强|四强|决赛|冠亚军|亚军|季军|冠军|前[248]名)|(?:八强|四强|决赛).{0,8}(?:选手|参赛者)|(?:league|tournament).{0,16}(?:quarterfinal|semifinal|finalist|winner|top\s*[248])|(?:大会|大赛)(?:总)?冠军/i.test(s)?'ace':null;
}
function roleTier(text){const s=clean(text);if(!s||denied(s))return null;
 // References to somebody else's title, fan names and rumours are not an
 // established rank. In particular, challenging a Champion grants no title.
 if(/(?:挑战(?:过)?|击败(?:过)?|战胜(?:过)?|见过|听说|传闻|据说|自称|号称).{0,8}(?:冠军|天王|馆主)|(?:冠军|天王|馆主)(?:的)?(?:粉丝|迷|崇拜者|挑战者|追随者)|冠军之路/i.test(s))return null;
 if(/地区冠军|区域冠军|regional\s*champion|world\s*champion/i.test(s))return'champion';
 if(/四天王|天王|elite\s*four/i.test(s))return'elite';
 if(tournamentRank(s))return'ace';
 if(/现任.{0,8}冠军/i.test(s))return'champion';
 if(/冠军|champion/i.test(s))return'champion';
 if(/精英训练家|ace\s*trainer|elite\s*trainer/i.test(s))return'ace';
 if(/馆主|gym\s*leader/i.test(s))return'leader';
 if(/资深|老练|veteran/i.test(s))return'veteran';
 if(/新手|新人|初学|刚出发|novice|rookie/i.test(s))return'novice';
 // 宝可梦大师只认人物档案的“当前实力档位”或本场显式 ai.tier；头衔/职业/愿望（如“立志成为宝可梦大师”）不授予。
 const t=tierOf(s);return t==='master'?null:t;
}
const stageAliases=new Map([
 ['quarterfinal','quarterfinal'],['quarterfinals','quarterfinal'],['roundof8','quarterfinal'],['top8','quarterfinal'],['八强','quarterfinal'],['八强赛','quarterfinal'],['四分之一决赛','quarterfinal'],['1/4决赛','quarterfinal'],
 ['semifinal','semifinal'],['semifinals','semifinal'],['roundof4','semifinal'],['top4','semifinal'],['四强','semifinal'],['四强赛','semifinal'],['半决赛','semifinal'],['1/2决赛','semifinal'],
 ['final','final'],['finals','final'],['决赛','final'],['总决赛','final'],['冠军赛','final'],['冠亚军决赛','final'],['thirdplace','third-place'],['季军赛','third-place'],
]);
export function leagueStageOf(cfg={}){
 const type=norm(cfg.type||cfg.encounter?.type),tour=cfg.tournament&&typeof cfg.tournament==='object'?cfg.tournament:{},league=cfg.league&&typeof cfg.league==='object'?cfg.league:{};
 const context=[cfg.title,cfg.eventName,cfg.competition,cfg.tournamentName,tour.name,league.name].map(clean).join(' ');
 const formal=type==='league'||type==='tournament'||norm(tour.type)==='league'||/联盟|大会|锦标赛|league|tournament/i.test(context);
 if(!formal||cfg.exhibition===true||cfg.rules?.exhibition===true||tour.exhibition===true)return null;
 const values=[cfg.leagueStage,cfg.tournamentStage,league.stage,tour.stage,tour.round,cfg.rules?.leagueStage,cfg.rules?.stage,cfg.stage,cfg.round];
 for(const value of values){const s=clean(value);if(!s||denied(s))continue;const exact=stageAliases.get(norm(s));if(exact)return exact;
  if(/八强赛|八强对决|四分之一决赛|quarter[- ]?final|round\s*of\s*8/i.test(s))return'quarterfinal';
  if(/四强赛|半决赛|semi[- ]?final|round\s*of\s*4/i.test(s))return'semifinal';
  if(/^(?:联盟|大会|大赛)?.{0,12}(?:总决赛|冠亚军决赛|决赛阶段)$/.test(s))return'final';
 }
 // A round NUMBER (e.g. round:8 = the eighth round) or teamSize:8 never
 // establishes a quarterfinal. Entrant count is explicit and separately named.
 const size=Number(tour.remainingEntrants??league.remainingEntrants??cfg.remainingEntrants);
 if(Number.isInteger(size)&&size>=2&&size<=8)return size<=2?'final':size<=4?'semifinal':'quarterfinal';
 if(!denied(context)){
  if(/八强赛|四分之一决赛/.test(context))return'quarterfinal';
  if(/四强赛|半决赛/.test(context))return'semifinal';
  if(/(?:总决赛|冠亚军决赛)|(?:大会|联盟|大赛).{0,8}决赛/.test(context))return'final';
 }
 return null;
}
export function resolveTrainerAI(cfg={},pkm={}){
 cfg=cfg&&typeof cfg==='object'?cfg:{};pkm=pkm&&typeof pkm==='object'?pkm:{};
 const ai=cfg.ai&&typeof cfg.ai==='object'?cfg.ai:{};
 const records=pkm.npcs?.records||{};const who=clean(cfg.opponent);
 const record=Object.values(records).find(r=>r&&clean(r.name)&&norm(who)===norm(r.name))||{};
 const character=cfg.type==='wild'?null:npcTierForConfig(cfg),tierWarnings=[...(character?.warnings||[])];
 let tier=tierOf(ai.tier),source=tier?'scene-explicit':'';
 if(ai.tier!=null&&!tier)tierWarnings.push('ai.tier không hợp lệ hoặc xung đột; đã phân tích theo hồ sơ nhân vật.');
 if(tier&&character?.tier&&tier!==character.tier)tierWarnings.push(`Bậc hiển thị ${tier} khác với bậc hiện tại của ${character.name} (${character.tier}); giữ cấu hình chỉ định.`);
 if(!tier&&character?.tier){tier=character.tier;source='character-worldbook:'+character.source;}
 if(!tier){tier=roleTier(ai.rank||cfg.trainerRank||cfg.trainerClass);if(tier)source='scene-rank';}
 if(!tier){tier=tierOf(record.battleTier)||roleTier(record.trainerRank||record.trainerClass||record.role||record.title);if(tier)source='character-record';}
 if(!tier){tier=roleTier(who);if(tier)source='opponent-title';}
 if(!tier&&cfg.difficulty){tier=new Map([['easy','novice'],['normal','regular'],['hard','leader'],['expert','elite']]).get(cfg.difficulty)||null;if(tier)source='legacy-difficulty';}
 if(!tier){tier=cfg.type==='champion'?'champion':cfg.type==='elite'?'elite':cfg.type==='ace'?'ace':cfg.type==='gym'?'leader':cfg.type==='league'?'veteran':cfg.type==='boss'?'veteran':'regular';source='encounter-default';}
 const leagueStage=leagueStageOf(cfg),competitive=!!leagueStage&&cfg.type!=='wild';
 if(competitive){
  // A stale explicit low tier must not erase an independently established
  // Elite Four / regional Champion title in this formal competitive scene.
  const ranks=[character?.tier,roleTier(ai.rank),roleTier(cfg.trainerRank),roleTier(cfg.trainerClass),tierOf(record.battleTier),roleTier(record.trainerRank||record.trainerClass||record.role||record.title),roleTier(who)];
  for(const rank of ranks)if(rank==='elite'||rank==='champion')tier=higher(tier,rank);
  const raised=higher(tier,'ace');if(raised!==tier)source+=' + league-quarterfinal-floor';tier=raised;
 }
 if(cfg.type==='wild'){tier='wild';source='wild';}
 const storyTier=tier;
 const rawIntent=clean(ai.intent).toLowerCase();
 const requestedIntent=['teaching','restrained','casual','serious'].includes(rawIntent)?rawIntent:'serious';
 const intentReason=clean(ai.intentReason||ai.reason);
 // A copied/default casual/teaching flag must not silently erase the author's
 // assigned tier. A deliberate per-scene reduction needs an explicit switch
 // AND a stated story reason. This changes tier selection, not battle policy.
 const reductionConfirmed=ai.allowTierReduction===true&&!!intentReason;
 const intent=requestedIntent!=='serious'&&!reductionConfirmed?'serious':requestedIntent;
 if(intent!==requestedIntent)tierWarnings.push('Chế độ không nghiêm túc thiếu allowTierReduction:true và lý do; giữ nguyên bậc nhân vật.');
 if(competitive&&requestedIntent!=='serious')tierWarnings.push('Từ Tứ kết Liên minh chính thức trở lên mặc định đấu nghiêm túc, không hạ bậc.');
 const cap=intent==='teaching'?'regular':intent==='restrained'?'veteran':intent==='casual'?'leader':null;
 if(cap&&order.indexOf(tier)>order.indexOf(cap))tier=cap;
 // Official quarterfinals onward are competitive: a stale low tier / casual
 // hint may not silently reduce the contestant below Ace. Higher established
 // Elite Four/Champion ranks are never downgraded by tournament inference.
 if(competitive)tier=higher(storyTier,'ace');
 return{version:AI_BUILD,wiringVersion:TIER_WIRING_BUILD,tier,storyTier,characterTier:character?.tier||null,characterName:character?.name||null,characterTierSource:character?.source||null,characterTierStatus:character?.status||null,tierWarnings,requestedIntent,intentReason,label:TIERS[tier].label,style:styles.has(ai.style)?ai.style:'balanced',intent:competitive?'serious':intent,source,reason:clean(ai.reason),opponent:who||'Đối thủ',leagueStage:competitive?leagueStage:null,minimumTier:competitive?'ace':null,settings:{...TIERS[tier]}};
}
export const STORY_AI_PROMPT='【AI Đối thủ · Đọc bậc thực lực hiện tại và ghi cấu hình】Với Huấn luyện viên đã có bậc thực lực rõ ràng, khối <pkm_battle> bắt buộc ghi ai:{"tier":"novice|regular|veteran|leader|ace|elite|champion|master","style":"balanced|aggressive|defensive|setup|disruptive","intent":"serious","reason":"Căn cứ thực lực hiện tại của trận này"}. Quy đổi: Tân thủ=novice, Huấn luyện viên thường=regular, Lão luyện=veteran, Thủ lĩnh Gym=leader, Tinh anh=ace, Tứ Thiên Vương=elite, Quán quân=champion, Bậc thầy Pokémon=master; lưu ý elite chỉ Tứ Thiên Vương, không phải ace. master là bậc cao nhất, chỉ dùng cho nhân vật có hồ sơ ghi rõ Bậc thầy Pokémon; ước mơ “muốn trở thành Bậc thầy Pokémon”, danh hiệu hay tiếng tăm không được tính. Không điền cả đoạn giới thiệu hay bậc tương lai vào tier. Đọc bậc hiện tại của nhân vật trước khi tạo; bậc sau EPxxx chỉ áp dụng khi sự kiện đó đã hoàn thành, không bị bỏ qua và không ở chế độ Sandbox. Chức vụ không đồng nghĩa bậc thực lực (ví dụ bậc Thiên Vương của Pryce hay Giáo sư Oak không bị hạ thấp vì chức Gym Leader/Giáo sư). Mặc định intent là serious; chỉ khi cốt truyện nói rõ là chỉ dạy/nhường sức/đấu vui và cho phép hạ bậc trận này mới ghi intent:"teaching|restrained|casual", allowTierReduction:true và intentReason:"Lý do cốt truyện rõ ràng". Các trận Tứ kết/Bán kết/Chung kết Liên Minh chính thức ghi type:"league" và leagueStage:"quarterfinal|semifinal|final", tối thiểu bậc ace. difficulty chỉ để tương thích bản cũ, không ghi đè bậc thực lực. Không tự ý tăng/giảm bậc theo cấp người chơi hay nhu cầu thắng thua, không đổi chỉ số, không định đoạt sẵn thắng thua, không đọc lệnh lượt hiện tại của người chơi. Không để lộ thuật ngữ nội bộ trong chính văn.';
export const STORY_MECHANIC_PROMPT='【Cơ chế của đối thủ phải ghi vào cấu hình】Chỉ khi cốt truyện đã xác lập đối thủ có đủ tư cách/trang bị tương ứng, mới ghi cấu hình thực tế vào đối tượng Pokémon tương ứng trong team của <pkm_battle>, không chỉ nhắc miệng trong chính văn. Ví dụ: Tiến hóa Mega: mechanic:"mega",megaForm:"steelixmega",item:"steelixite"; Z-Move: mechanic:"z",zType:"Electric",item:"electriumz"; Dynamax: mechanic:"dynamax" (Gigantamax ghi thêm dynamaxForm:"gmax"); Terastal: mechanic:"tera",teraType:"Fire". megaForm phải là dạng hợp lệ của loài đó, Z-Crystal phải khớp với chiêu thức thực có; không tự ý ban trang bị hay cơ chế cho đối thủ không đủ tư cách. Thứ được ghi là quyền sử dụng trong trận, AI sẽ tự chọn thời điểm hợp lệ và có lợi; khi chưa có kết quả trả về thì chính văn không viết trước cơ chế, chiêu thức hay thắng thua như thể đã xảy ra.';
