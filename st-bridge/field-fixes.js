// field-fixes-20261026-1: pure habitat / completed-treatment rules. No storage or DOM access.
export const WATER_POOLS = Object.freeze({
 river: [['Poliwag',8,22,4],['Goldeen',8,24,3],['Magikarp',5,20,4],['Psyduck',10,24,2],['Slowpoke',12,25,1]],
 lake: [['Goldeen',10,26,3],['Magikarp',5,22,4],['Poliwag',8,24,3],['Psyduck',10,25,2],['Slowpoke',12,26,2],['Seaking',25,32,1]],
 sea: [['Tentacool',10,25,5],['Tentacruel',25,35,1],['Staryu',12,28,3],['Horsea',10,28,3],['Shellder',12,28,2],['Krabby',12,28,2]],
 estuary: [['Krabby',10,26,4],['Tentacool',12,25,3],['Horsea',12,26,2],['Shellder',12,26,2]],
 coast: [['Krabby',10,26,4],['Shellder',10,26,3],['Staryu',12,28,3],['Horsea',12,28,2],['Tentacool',10,25,2]],
});
export const HABITAT_LABELS = {river:'Sông nước ngọt',lake:'Hồ nước ngọt',sea:'Vùng biển',estuary:'Cửa sông nước lợ',coast:'Bờ biển thủy triều',fresh:'Vùng nước ngọt',unknownWater:'Vùng nước chưa xác định',land:'Đất liền'};
export function isCenterLocation(value) {
 const s=String(value||'');
 if(!/(?:宝可梦|神奇宝贝|精灵)(?:中心|医疗中心)|Pok[eé]mon\s*Center|Trung tâm\s*(?:y tế\s*)?Pok[eé]mon/i.test(s))return false;
 if(/(?:中心|Center)(?:外|附近|门外|门口|旁|对面|前(?!台|厅))|(?:前往|去往|赶往).*(?:中心|Center)|中心.*(?:途中|路上)|(?:bên ngoài|ngoài cửa|trước cửa|gần|đối diện|trên đường tới|đang tới).*(?:Trung tâm|Center)/i.test(s))return false;
 return !/(?:中心|Center|Trung tâm).*[·>→\/](?:森林|草地|河畔|湖边|海滩|道路|野外|山洞|rừng|bãi cỏ|bờ sông|bờ hồ|bãi biển|tuyến đường|hoang dã|hang động)/i.test(s);
}
export function habitatAt(value) {
 const s=String(value||'').normalize('NFKC').replace(/皮卡丘森林/g,'皮卡丘的森林');
 // The rightmost local feature wins: e.g. 枯叶港·河流 is fresh, 湖边·港口 is marine.
 const hits=[];
 const add=(kind,re)=>{for(const m of s.matchAll(re))hits.push({kind,index:m.index+m[0].length});};
 add('river',/河流|河畔|河边|河岸|溪流|溪边|溪畔|江边|江畔|瀑布|(?<![海星])河(?!口)|dòng sông|bờ sông|ven sông|con suối|bờ suối|thác nước|river|stream|waterfall/gi);
 add('lake',/湖泊|湖畔|湖边|湖岸|池塘|水塘|水库|湖|池(?!袋|田)|mặt hồ|bờ hồ|ven hồ|ao hồ|hồ nước|đầm nước|lake|pond/gi);
 add('sea',/海洋|大海|海面|海上|海路|近海|外海|远海|海域|海底|深海|海中|海水|沿海|远洋|海港|港湾|港口|码头|枯叶港|鸠羽港|mặt biển|ngoài khơi|đại dương|vùng biển|hải cảng|bến cảng|bến tàu|cảng Vermilion|sea|ocean|harbor|port|dock/gi);
 add('sea',/(?:^|[·>→\/\s])海(?=$|[·>→\/\s])/g);
 add('coast',/海岸|海边|海滨|海滩|沙滩|潮间带|礁石滩|海湾|海崖|bờ biển|bãi biển|bãi cát|vịnh biển|vách biển|coast|beach|shore|bay/gi);
 add('estuary',/入海口|河口|咸淡水|河海交汇|cửa sông|nước lợ|estuary/gi);
 hits.sort((a,b)=>b.index-a.index);
 if(hits.length) return hits[0].kind;
 // Don't infer water from an island or a coastal town name alone.
 if(/(?:^|[^\d])(?:19|20|21|40|41|十九|二十|二十一|四十|四十一)\s*号?\s*(?:道路|水路|航路)|(?:12|13|十二|十三)\s*号?\s*(?:道路|水路)|(?:Tuyến đường|Đường thủy|Route)\s*(?:19|20|21|40|41|12|13)(?!\d)/i.test(s))return 'sea';
 if(/淡水|nước ngọt/i.test(s))return 'fresh';
 if(/水边|水岸|岸边|岸畔|水域|水路|bờ nước|mặt nước|vùng nước|đường thủy/i.test(s))return 'unknownWater';
 return 'land';
}
export function habitatPool(kind) {
 if(kind==='fresh')return WATER_POOLS.river;
 return WATER_POOLS[kind] || null;
}
export function indoorAt(value) {
 const s=String(value||'');
 // Explicit outside locations should not be blocked by a facility name earlier in the string.
 if(/(?:中心|研究所|道馆|商店|旅馆|船舱)(?:外|门外|旁|对面)|[·>→\/](?:海面|海边|河畔|河边|湖边|沙滩|森林|草地|野外|\d+号道路)$/.test(s))return false;
 return /宝可梦中心|精灵中心|神奇宝贝中心|研究所|道馆|商店|酒店|旅馆|餐厅|船舱|会场|医院|教室|电视台|大楼|家中|屋内|(?:家|屋|店)(?:$|[·>→\/])|Trung tâm Pok[eé]mon|Pok[eé]mon Center|Viện nghiên cứu|Phòng Gym|Cửa hàng|Siêu thị|Khách sạn|Nhà trọ|Nhà hàng|Khoang tàu|Bệnh viện|Lớp học|Tòa nhà|Trong nhà|Phòng ngủ/i.test(s);
}
export function narrativeBody(text) {
 const raw=String(text||'');
 const content=[...raw.matchAll(/<content>([\s\S]*?)<\/content>/gi)].map(m=>m[1]);
 let s=content.length?content.join('\n'):raw;
 return s.replace(/<(think|thinking|analysis|UpdateVariable|pkm_state|pkm_result|pkm_profile)\b[^>]*>[\s\S]*?(?:<\/\1>|$)/gi,'').replace(/<[^>]+>/g,'').trim();
}
export function completedTreatment({text,location,party,playerName=''}) {
 if(!isCenterLocation(location))return null;
 const body=narrativeBody(text);if(!body)return null;
 const completion=/(?:治疗|医治|疗愈|恢复)(?:已经|已|全部|全都|都|了|工作|过程|程序|顺利|彻底|完全|全面|\s)*(?:完成|完毕|结束)|(?:已|已经|全部|全都|都|完全|彻底).{0,8}恢复(?:了)?(?:全部|所有|全部的|满)?(?:体力|健康|精神|HP|生命值)|恢复(?:了)?(?:全部|所有|满)(?:体力|HP|生命值)|恢复了(?:健康|体力)|恢复(?:到|至|了)?(?:最佳|完好|满血)(?:的)?状态|(?:治疗|医治)好(?:了|的)|(?:完成|结束)了?(?:全部|全队|所有)?(?:治疗|医治)|(?:đã|vừa)\s*(?:hồi phục|khôi phục|chữa trị|điều trị).{0,18}(?:hoàn toàn|xong|hoàn tất|đầy đủ|khỏe mạnh|đầy HP|trạng thái tốt nhất)|(?:chữa trị|điều trị|hồi phục)\s*(?:đã\s*)?(?:hoàn tất|hoàn thành|xong xuôi)/i;
 const statements=body.split(/[。！？!?；;\n]+/).map(x=>x.trim()).filter(Boolean);
 const targets=new Set(),names=(party||[]).filter(m=>m&&(m.species||m.name));let all=false,found=false;
 const otherNames=['小智','小霞','小刚','小茂','武藏','小次郎','其他训练家','别人的','对方','她的','他的'].filter(x=>x!==playerName);
 for(const sentence of statements){
  if(!completion.test(sentence))continue;
  if(/(?:使用|用了|喝下|服用|吃下).{0,10}(?:伤药|药水|树果|橙橙果)|(?:伤药|药水|树果|橙橙果).{0,8}(?:恢复|治疗)/.test(sentence))continue;
  if(/尚未|未能|没有|还没|并未|无法|不能|准备|打算|计划|需要|将要|即将|稍后|等会|待会|治疗前|治疗中|正在治疗|如果|假如|只要|的话|预计|将会|就会|会恢复|能恢复|可恢复|是否|还在/.test(sentence))continue;
  if(otherNames.some(n=>sentence.includes(n))&&!/(?:你的|你所有|你全部|你的全|自己(?:的)?队伍|你的队伍)/.test(sentence))continue;
  if(!/(?:乔伊|吉利蛋|护士|医护|治疗|医治|治疗机|恢复仪|Y tá Joy|Joy|Chansey|máy hồi phục|chữa trị|điều trị)/i.test(body)&&!/(?:你|全体|全员|全部|所有|toàn đội|cả đội|của bạn).*(?:恢复|体力|健康|hồi phục|khôi phục|thể lực|khỏe mạnh)/i.test(sentence))continue;
  const at=body.indexOf(sentence),after=body.slice(at+sentence.length);
  if(/(?:遭到|受到|再次).{0,12}(?:攻击|伤害)|受伤|陷入(?:中毒|麻痹|灼伤|濒死)/.test(after))continue;
  found=true;
  const matched=names.filter(m=>[m.nickname,m.species,m.name].filter(Boolean).some(n=>sentence.includes(n)));
  if(/全体|全员|全部|所有|整支队伍|整个队伍|宝可梦们|精灵们|宝可梦都|宝可梦已经|精灵球.*(?:归还|还给)|toàn đội|cả đội|tất cả|mọi Pok[eé]mon|các Pok[eé]mon|trả lại.*Pok[eé] Ball/i.test(sentence)||!matched.length)all=true;
  else matched.forEach(m=>targets.add(m.uid||m.slot||m.species||m.name));
 }
 if(!found)return null;
 return {all,targets:[...targets]};
}
