/* Read-only badge records. Art indices are NOT save IDs or acquisition rules.
 * Only fields explicitly containing earned records are inspected. No story,
 * location, inventory, totals, league qualification or writes are involved.
 */
export const BADGE_CATALOGUE = Object.freeze([
  ['Boulder Badge','kanto','Kanto','indigo',1], ['Cascade Badge','kanto','Kanto','indigo',2],
  ['Thunder Badge','kanto','Kanto','indigo',3], ['Rainbow Badge','kanto','Kanto','indigo',4],
  ['Soul Badge','kanto','Kanto','indigo',5], ['Marsh Badge','kanto','Kanto','indigo',6],
  ['Volcano Badge','kanto','Kanto','indigo',7], ['Earth Badge','kanto','Kanto','indigo',8],
  ['Zephyr Badge','johto','Johto','silver',9], ['Hive Badge','johto','Johto','silver',10],
  ['Plain Badge','johto','Johto','silver',11], ['Fog Badge','johto','Johto','silver',12],
  ['Storm Badge','johto','Johto','silver',13], ['Mineral Badge','johto','Johto','silver',14],
  ['Glacier Badge','johto','Johto','silver',15], ['Rising Badge','johto','Johto','silver',16],
  ['Coral-Eye Badge','kanto','Orange Islands','orange',17], ['Sea Ruby Badge','kanto','Orange Islands','orange',18],
  ['Spike Shell Badge','kanto','Orange Islands','orange',19], ['Jade Star Badge','kanto','Orange Islands','orange',20],
  ['Stone Badge','hoenn','Hoenn','hoenn',21], ['Knuckle Badge','hoenn','Hoenn','hoenn',22],
  ['Dynamo Badge','hoenn','Hoenn','hoenn',23], ['Heat Badge','hoenn','Hoenn','hoenn',24],
  ['Balance Badge','hoenn','Hoenn','hoenn',25], ['Feather Badge','hoenn','Hoenn','hoenn',26],
  ['Mind Badge','hoenn','Hoenn','hoenn',27], ['Rain Badge','hoenn','Hoenn','hoenn',28],
].map(([name,region,origin,leagueGroup,artId,label]) => Object.freeze(label ? {name,region,origin,leagueGroup,artId,label} : {name,region,origin,leagueGroup,artId})));
const byName = new Map(BADGE_CATALOGUE.map(b => [b.name,b]));
const token = x => String(x).trim().toLowerCase().replace(/[\s\u3000_\-·・:：()（）【】\[\]「」『』]/g,'');
const aliases = new Map();
const aliasGroups = [
 ['Boulder Badge','boulder','huy hiệu đá','huy hieu da','灰色徽章','灰色','灰','灰徽章','岩石','岩石徽章','岩石系徽章','深灰徽章'],
 ['Cascade Badge','cascade','huy hiệu thác nước','huy hieu thac nuoc','蓝色徽章','蓝色','蓝徽章','华蓝徽章','水之徽章'],
 ['Thunder Badge','thunder','huy hiệu sấm sét','huy hieu sam set','橙色徽章','橙色','橘色徽章','橙徽章','雷电徽章','枯叶徽章'],
 ['Rainbow Badge','rainbow','huy hiệu cầu vồng','huy hieu cau vong','彩虹徽章','彩虹','彩虹色徽章','玉虹徽章'],
 ['Soul Badge','soul','huy hiệu linh hồn','huy hieu linh hon','粉红徽章','粉红','粉色','粉色徽章','粉红色徽章','浅红徽章','灵魂徽章'],
 ['Marsh Badge','marsh','huy hiệu đầm lầy','huy hieu dam lay','金色徽章','金色','金黄','金黄徽章','金徽章','金黄市徽章'],
 ['Volcano Badge','volcano','huy hiệu núi lửa','huy hieu nui lua','深红徽章','深红','红色徽章','火山徽章','红莲徽章'],
 ['Earth Badge','earth','huy hiệu đất','huy hieu dat','绿色徽章','绿色','绿','绿徽章','大地徽章','常磐徽章'],
 ['Zephyr Badge','zephyr','huy hiệu gió nhẹ','huy hiệu cánh gió','huy hieu gio nhe','飞翼徽章','飞翼','飞行徽章'],
 ['Hive Badge','hive','huy hiệu tổ ong','huy hiệu côn trùng','huy hieu to ong','昆虫徽章','昆虫','虫系徽章'],
 ['Plain Badge','plain','huy hiệu đồng bằng','huy hiệu thường','huy hieu dong bang','常规徽章','常规','标准徽章','平原徽章'],
 ['Fog Badge','fog','huy hiệu sương mù','huy hiệu ảo ảnh','huy hieu suong mu','幻影徽章','幻影','幽灵徽章'],
 ['Storm Badge','storm','huy hiệu bão tố','huy hieu bao to','打击徽章','打击','格斗徽章'],
 ['Mineral Badge','mineral','huy hiệu khoáng thạch','huy hiệu sắt thép','huy hieu khoang thach','钢铁徽章','钢铁','钢系徽章'],
 ['Glacier Badge','glacier','huy hiệu băng hà','huy hieu bang ha','冰雪徽章','冰雪','冰冻徽章','冰之徽章'],
 ['Rising Badge','rising','huy hiệu thăng long','huy hieu thang long','升龙徽章','升龙','龙之徽章'],
 ['Coral-Eye Badge','coral-eye','coraleye','huy hiệu mắt san hô','huy hieu mat san ho','樱花徽章','樱花','櫻花徽章','珊瑚眼徽章','珊瑚之眼徽章'],
 ['Sea Ruby Badge','searuby','huy hiệu hồng ngọc biển','huy hieu hong ngoc bien','白浪徽章','白浪','海红宝石徽章','海洋红宝石徽章'],
 ['Spike Shell Badge','spikeshell','huy hiệu vỏ gai','huy hieu vo gai','轮宝徽章','轮宝','輪寶徽章','钉贝徽章','尖贝徽章'],
 ['Jade Star Badge','jadestar','huy hiệu sao ngọc','huy hieu sao ngoc','琉璃徽章','琉璃','翡翠星徽章','翡翠之星徽章'],
 ['Stone Badge','stone','huy hiệu thạch','huy hieu thach','丰缘岩石徽章','石之徽章','石头徽章','卡那兹徽章','丰缘岩石'],
 ['Knuckle Badge','knuckle','huy hiệu nắm đấm','huy hieu nam dam','拳击徽章','拳击','拳斗徽章','拳头徽章','武斗徽章'],
 ['Dynamo Badge','dynamo','huy hiệu điện năng','huy hieu dien nang','电力徽章','电力','发电徽章','发电机徽章','紫堇徽章'],
 ['Heat Badge','heat','huy hiệu ngọn lửa','huy hieu ngon lua','烈焰徽章','烈焰','火热徽章','热焰徽章','炎热徽章','釜炎徽章'],
 ['Balance Badge','balance','huy hiệu cân bằng','huy hieu can bang','天秤徽章','天秤','平衡徽章','橙华徽章'],
 ['Feather Badge','feather','huy hiệu lông vũ','huy hieu long vu','白羽徽章','白羽','羽毛徽章','羽翼徽章','茵郁徽章'],
 ['Mind Badge','mind','huy hiệu tâm linh','huy hieu tam linh','心灵徽章','心灵','精神徽章','意念徽章','绿岭徽章'],
 ['Rain Badge','rain','huy hiệu giọt mưa','huy hieu giot mua','雨滴徽章','雨滴','雨之徽章','琉璃市徽章'],
];
for (const [name,...names] of aliasGroups) for (const a of [name,...names]) aliases.set(token(a),name);
// Legacy Chinese "岩石徽章" can refer to either Kanto Boulder Badge or Hoenn Stone Badge.
const HOENN_STONE = 'Stone Badge', KANTO_BOULDER = 'Boulder Badge', SHARED_STONE = '岩石徽章';
const sharedStone = value => typeof value === 'string' && (token(value) === token(SHARED_STONE) || token(value) === '岩石');
const hoennRegion = raw => raw && (String(raw.region || '').toLowerCase() === 'hoenn' || raw.region === '丰缘' || String(raw.origin || '').toLowerCase() === 'hoenn' || raw.origin === '丰缘');
const fields = ['earned','obtained','acquired','owned','unlocked','status','has','获得','獲得'];
const negative = v => v === false || v === 0 || (typeof v === 'string' && /^(?:false|0|no|off|locked|unearned|pending|未获得|未獲得|尚未获得|尚未獲得|未取得|未解锁|待获得|chưa đạt)$/i.test(v.trim()));
const positive = v => v === true || (typeof v === 'number' && Number.isFinite(v) && v > 0) || (typeof v === 'string' && /^(?:true|[1-9]\d*|yes|on|earned|obtained|已获得|已獲得|已取得|đã đạt)$/i.test(v.trim()));
const rejected = v => v.locked === true || fields.some(k => Object.hasOwn(v,k) && negative(v[k]));
function canonicalName(value,{legacyId=false}={}) {
  // Preserve explicit legacy identifiers ONLY in lists / id records. Never
  // extend 1–16 to art IDs 17–20, and never turn a scalar count into awards.
  if (legacyId && (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value.trim())))) {
    const id = Number(value);
    return Number.isInteger(id) && id >= 0 && id <= 16 ? BADGE_CATALOGUE[id === 0 ? 0 : id-1].name : null;
  }
  if (typeof value !== 'string') return null;
  const name = value.trim();
  if (!name || name.length > 80 || /[<>\r\n]/.test(name) || /未获得|未獲得|未取得|未解锁|待获得|待挑战|准备获得|想获得|尚未|pending|unearned|locked|chưa đạt/i.test(name)) return null;
  const known = aliases.get(token(name)); if (known) return known;
  // Unknown commemorative records may be kept, but never fill a fixed slot.
  return (/^[\p{L}\p{N}·・\s_-]+(?:Badge|徽章)$/iu.test(name) || /^(?:Huy\s*hiệu)\s+[\p{L}\p{N}·・\s_-]+$/iu.test(name)) ? name : null;
}
export function normalizeEarnedRecords(input,{defaultRegion='kanto',prefer=null}={}) {
  const found = new Map(), visited = new WeakSet(); let shared = 0;
  const add = (value,raw={},legacyId=false) => {
    if (sharedStone(value)) { if (hoennRegion(raw)) value = HOENN_STONE; else { shared++; return; } }
    const name = canonicalName(value,{legacyId}); if (!name || found.has(name)) return;
    const known = byName.get(name), region = hoennRegion(raw) ? 'hoenn' : String(raw.region || '').toLowerCase() === 'johto' || raw.region === '城都' ? 'johto' : defaultRegion === 'johto' ? 'johto' : 'kanto';
    found.set(name,known ? {...known} : {name,region,origin:region === 'hoenn' ? 'Hoenn' : region === 'johto' ? 'Johto' : 'Kanto',leagueGroup:null,artId:null});
  };
  const visit = (v,legacyId=false,depth=0) => {
    if (depth > 24) return;
    if (typeof v === 'string') { v.split(/[、,，;；|\n]+/).forEach(n => add(n,{},legacyId)); return; }
    if (typeof v === 'number') { if (legacyId) add(v,{},true); return; }
    if (!v || typeof v !== 'object' || visited.has(v)) return; visited.add(v);
    if (Array.isArray(v)) { v.forEach(x => visit(x,true,depth+1)); return; }
    if (rejected(v)) return;
    const name = v.name ?? v.badge ?? v.title ?? v.key ?? v.id;
    if (name != null) { add(name,v,legacyId || Object.hasOwn(v,'id')); return; }
    for (const [name,flag] of Object.entries(v)) {
      if (positive(flag)) add(name,{},true);
      else if (flag && typeof flag === 'object' && !Array.isArray(flag) && !rejected(flag) && fields.some(k => positive(flag[k]))) add(name,flag,true);
    }
  };
  visit(input);
  if (shared) {
    const has = n => found.has(n), put = n => { if (!found.has(n)) found.set(n,{...byName.get(n)}); };
    const others = g => [...found.values()].some(b => b.leagueGroup === g && b.name !== HOENN_STONE && b.name !== KANTO_BOULDER);
    const kanto = others('indigo'), hoenn = others('hoenn');
    if (shared > 1) { put(KANTO_BOULDER); put(HOENN_STONE); }
    else if (has(KANTO_BOULDER) && has(HOENN_STONE)) {}
    else if (has(KANTO_BOULDER)) put(HOENN_STONE);
    else if (has(HOENN_STONE)) put(KANTO_BOULDER);
    else if (kanto !== hoenn) put(hoenn ? HOENN_STONE : KANTO_BOULDER);
    else if (prefer) put(prefer === 'hoenn' ? HOENN_STONE : KANTO_BOULDER);
    else found.set(KANTO_BOULDER,{...byName.get(KANTO_BOULDER)});
  }
  const records = [...found.values()];
  return [...BADGE_CATALOGUE.filter(b => found.has(b.name)).map(b => found.get(b.name)),...records.filter(b => !byName.has(b.name))];
}
export function normalizeBadges(pk) {
  // Only earned-record fields; world/location/stage/total are never read.
  const sources = [pk?.player?.badges,pk?.player?.badge,pk?.badges,pk?.gym?.badges];
  // Do not wrap sources in an array before parsing: an isolated numeric
  // total must not gain the legacy-list-ID interpretation.
  const records = sources.flatMap(s => normalizeEarnedRecords(s));
  return [...new Set(records.map(b => b.name))];
}
export function summarizeEarnedRecords(input) {
  const r = normalizeEarnedRecords(input);
  return {total:r.length,kanto:r.filter(b => b.region === 'kanto').length,johto:r.filter(b => b.region === 'johto').length,kantoGym:r.filter(b => b.leagueGroup === 'indigo').length,orangeGym:r.filter(b => b.leagueGroup === 'orange').length,johtoGym:r.filter(b => b.leagueGroup === 'silver').length,hoenn:r.filter(b => b.region === 'hoenn').length,hoennGym:r.filter(b => b.leagueGroup === 'hoenn').length};
}
export function planBadgeDisplay(input,{activeDex='kanto'}={}) {
  const records = normalizeEarnedRecords(input,{prefer:activeDex === 'hoenn' ? 'hoenn' : 'kanto'}), owned = new Set(records.map(b => b.name));
  const group = (id,title,leagueGroup) => {
    const slots = BADGE_CATALOGUE.filter(b => b.leagueGroup === leagueGroup).map(b => ({...b,earned:owned.has(b.name)}));
    return {id,title,total:slots.length,earnedCount:slots.filter(b => b.earned).length,slots};
  };
  if (activeDex === 'johto') return {activeDex,groups:[group('johto','Huy hiệu Liên minh Johto','silver')]};
  if (activeDex === 'hoenn') return {activeDex,groups:[group('hoenn','Huy hiệu Liên minh Hoenn','hoenn')]};
  if (activeDex !== 'kanto') return {activeDex,groups:[]};
  const groups = [group('kanto','Huy hiệu Liên minh Kanto','indigo')];
  if (records.some(b => b.leagueGroup === 'orange')) groups.push(group('orange','Huy hiệu Quần đảo Orange','orange'));
  return {activeDex,groups};
}
