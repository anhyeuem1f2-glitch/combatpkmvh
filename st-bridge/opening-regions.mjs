// 开局：出发地区（关都 / 城都 / 丰缘）· 御三家开局 / 任选开局（蛋孵化）。
// 这里只有数据和纯函数：不读写酒馆变量、不碰页面。bridge.js 的开局界面和登记流程从这里取数。
export const OPENING_BUILD = 'opening-region-v1';
// opening-fix-v2：城都 / 丰缘的同行开局在研究所、时间是小智到达研究所的时刻；第一条回复的开局核对。
export const OPENING_FIX = 'opening-fix-v2';

export const TYPE_COLOR = {草: '#3fa65a', 毒: '#9b4fc0', 火: '#ef6a2a', 水: '#3a86e8', 电: '#e6b400', 一般: '#9a9a7c', 飞行: '#7f8ff0', 冰: '#4fb8c8', 格斗: '#c2452f', 地面: '#c79a45', 超能力: '#e8558a', 虫: '#8fa81f', 岩石: '#a8923a', 幽灵: '#6b56a0', 龙: '#5a45e0', 恶: '#5a4a44', 钢: '#8e8ea8', 妖精: '#e58fc0'};
export const TYPE_SOFT = {草: '#5fbf7f', 毒: '#b48ad6', 火: '#ff8a4c', 水: '#4aa8ff', 电: '#ffcc33', 一般: '#c9a36b', 飞行: '#8fa7ff', 冰: '#7fd3e0', 格斗: '#e07a5f', 地面: '#d9b36a', 超能力: '#f58fb0', 虫: '#a8c84a', 岩石: '#c4ad5a', 幽灵: '#8f7ac4', 龙: '#7f6cf0', 恶: '#8a7a74', 钢: '#a9a9c4', 妖精: '#f0a8d0'};
export const GEN_ZH = ['', 'Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Unova', 'Kalos', 'Alola', 'Galar', 'Paldea'];
export const BAN_LABEL = {传说: 'Pokémon Huyền Thoại', 幻: 'Pokémon Huyễn Ảo', 究极异兽: 'Ultra Beast', 悖谬: 'Pokémon Paradox', 'Huyền Thoại': 'Pokémon Huyền Thoại', 'Huyễn Ảo': 'Pokémon Huyễn Ảo', 'Ultra Beast': 'Ultra Beast', 'Paradox': 'Pokémon Paradox'};

/* ---------- 地区 ---------- */
export const REGIONS = {
  关都: {key: 'kanto', en: 'KANTO', tag: 'Khởi nguồn', img: 'oak-lab', pos: 'center 30%', gen: 1, town: '真新镇', prof: '大木博士', lab: '大木研究所', date: '1997年 5月22日', event: 'EP001', ep: 'EP001 起', stage: 'S1 出发篇', league: '石英联盟', arc: '动画关都篇', dex: null,
    desc: 'Buổi sáng tập 1 anime. Xuất phát từ Thị trấn Pallet, chinh phục 8 Gym Kanto, hướng tới Liên minh Indigo.', with: 'Ash · Misty · Brock', trio: ['妙蛙种子', '小火龙', '杰尼龟'], yard: ['小拉达', '波波', '尼多兰', '伊布'],
    towns: ['真新镇', '常青市', '深灰市', '华蓝市', '枯叶市', '玉虹市', '金黄市', '紫苑镇', '浅红市', '红莲镇']},
  城都: {key: 'johto', en: 'JOHTO', tag: 'Vàng & Bạc', img: 'region-johto', pos: 'center 55%', gen: 2, town: '若叶镇', prof: '空木博士', lab: '空木博士研究所', date: '1997年 11月25日', event: 'EP118', ep: 'EP118 起', stage: 'S11 若叶—桔梗篇', league: '城都联盟 · 白银大会', arc: '动画城都篇', dex: '城都图鉴', meet: '15:40', meetZh: '下午三点四十分', part: '下午',
    desc: 'Ngày nhóm Ash đặt chân tới Thị trấn New Bark. Gặp họ tại phòng thí nghiệm Giáo sư Elm, khởi hành tới Violet City, hướng tới Đại hội Silver.', with: 'Ash · Misty · Brock', trio: ['菊草叶', '火球鼠', '小锯鳄'], yard: ['尾立', '咕咕', '芭瓢虫', '咩利羊'],
    towns: ['若叶镇', '吉花市', '桔梗市', '桧皮镇', '满金市', '缘朱市', '浅葱市', '湛蓝市', '卡吉镇', '烟墨市']},
  丰缘: {key: 'hoenn', en: 'HOENN', tag: 'Thế hệ mới', img: 'region-hoenn', pos: 'center 55%', gen: 3, town: '未白镇', prof: '小田卷博士', lab: '小田卷博士研究所', date: '1998年 5月15日', event: 'EP276', ep: 'EP276（AG001）起', stage: 'S19 未白—橙华—卡那兹篇', league: '丰缘联盟 · 彩幽大会', arc: '动画丰缘篇', dex: '丰缘图鉴', meet: '10:30', meetZh: '上午十点半', part: '上午',
    desc: 'Ngày Ash chỉ mang theo Pikachu đến Thị trấn Littleroot, cũng là ngày May nhận đồng hành đầu tiên. Gặp họ tại phòng thí nghiệm Giáo sư Birch, hướng tới 8 Gym và Đại hội Ever Grande.', with: 'Ash · May · Max · Brock', trio: ['木守宫', '火稚鸡', '水跃鱼'], yard: ['蛇纹熊', '傲骨燕', '拉鲁拉丝', '土狼犬'],
    towns: ['未白镇', '古玫镇', '橙华市', '卡那兹市', '武斗岛', '凯那市', '紫堇市', '釜炎镇', '茵郁市', '水静市']},
};
export const REGION_NAMES = Object.keys(REGIONS);
export const OPEN_MODES = {
  同行模式: {img: 'mode-companion', en: 'TRAVEL TOGETHER', tag: 'Khuyên dùng', pos: 'center 40%', icon: '🤝'},
  小智模式: {img: 'mode-ash', en: 'BE ASH KETCHUM', tag: 'Nguyên tác', pos: 'center 30%', icon: '🧢'},
  沙盒模式: {img: 'mode-sandbox', en: 'FREE SANDBOX', tag: 'Tự do', pos: 'center 60%', icon: '🗺️'},
};
/* 有专门立绘的伙伴（文件名 st-bridge/img/<值>.webp） */
export const ART = {妙蛙种子: 'starter-bulbasaur', 小火龙: 'starter-charmander', 杰尼龟: 'starter-squirtle', 皮卡丘: 'starter-pikachu', 小拉达: 'starter-rattata', 波波: 'starter-pidgey', 尼多兰: 'starter-nidoranf', 伊布: 'starter-eevee',
  菊草叶: 'starter-chikorita', 火球鼠: 'starter-cyndaquil', 小锯鳄: 'starter-totodile', 木守宫: 'starter-treecko', 火稚鸡: 'starter-torchic', 水跃鱼: 'starter-mudkip',
  尾立: 'starter-sentret', 咕咕: 'starter-hoothoot', 芭瓢虫: 'starter-ledyba', 咩利羊: 'starter-mareep', 蛇纹熊: 'starter-zigzagoon', 傲骨燕: 'starter-taillow', 拉鲁拉丝: 'starter-ralts', 土狼犬: 'starter-poochyena'};
/* 这 22 只的图鉴编号和属性：御三家页面不依赖任选名单文件 */
export const STARTER_INFO = {妙蛙种子: {no: 1, t: ['草', '毒']}, 小火龙: {no: 4, t: ['火']}, 杰尼龟: {no: 7, t: ['水']}, 皮卡丘: {no: 25, t: ['电']}, 小拉达: {no: 19, t: ['一般']}, 波波: {no: 16, t: ['一般', '飞行']}, 尼多兰: {no: 29, t: ['毒']}, 伊布: {no: 133, t: ['一般']}, 菊草叶: {no: 152, t: ['草']}, 火球鼠: {no: 155, t: ['火']}, 小锯鳄: {no: 158, t: ['水']}, 木守宫: {no: 252, t: ['草']}, 火稚鸡: {no: 255, t: ['火']}, 水跃鱼: {no: 258, t: ['水']}, 尾立: {no: 161, t: ['一般']}, 咕咕: {no: 163, t: ['一般', '飞行']}, 芭瓢虫: {no: 165, t: ['虫', '飞行']}, 咩利羊: {no: 179, t: ['电']}, 蛇纹熊: {no: 263, t: ['一般']}, 傲骨燕: {no: 276, t: ['一般', '飞行']}, 拉鲁拉丝: {no: 280, t: ['超能力', '妖精']}, 土狼犬: {no: 261, t: ['恶']}};
/* 城都、丰缘的御三家与沙盒伙伴（Lv5；格式与 kanto-data.js 的 STARTERS 相同，由 kanto-data.js 并入） */
export const REGION_STARTERS = {
  菊草叶: {ability: '茂盛', moves: ['撞击', '叫声', null, null], gender: 'F', desc: 'Cỏ · Hiền lành, thích phơi nắng, chiếc lá trên đầu tỏa hương ngọt.'},
  火球鼠: {ability: '猛火', moves: ['撞击', '瞪眼', null, null], gender: 'M', desc: 'Lửa · Khá nhút nhát, hễ giật mình là lưng lại phụt lửa.'},
  小锯鳄: {ability: '激流', moves: ['抓', '瞪眼', null, null], gender: 'M', desc: 'Nước · Hiếu động, thấy gì cũng muốn cắn thử một miếng.'},
  木守宫: {ability: '茂盛', moves: ['拍击', '瞪眼', null, null], gender: 'M', desc: 'Cỏ · Bình tĩnh điềm đạm, móc nhỏ dưới chân bám được tường thẳng đứng.'},
  火稚鸡: {ability: '猛火', moves: ['抓', '叫声', null, null], gender: 'M', desc: 'Lửa · Quấn chủ, ôm vào lòng ấm áp.'},
  水跃鱼: {ability: '激流', moves: ['撞击', '叫声', null, null], gender: 'M', desc: 'Nước · Vây trên đầu cảm nhận dòng nước, sức lực lớn bất ngờ.'},
  尾立: {ability: '逃跑', moves: ['抓', '变圆', null, null], gender: 'M', desc: 'Thường · Cảnh giác cao, hay đứng bằng đuôi để quan sát.'},
  咕咕: {ability: '不眠', moves: ['撞击', '叫声', null, null], gender: 'M', desc: 'Thường/Bay · Sinh hoạt chuẩn giờ, ngày nào cũng gáy đúng một mốc.'},
  芭瓢虫: {ability: '虫之预感', moves: ['撞击', '超音波', null, null], gender: 'F', desc: 'Côn Trùng/Bay · Sợ cô đơn, thích tụ tập cùng đồng loại.'},
  咩利羊: {ability: '静电', moves: ['撞击', '叫声', null, null], gender: 'F', desc: 'Điện · Bộ lông bông xù tích tụ tĩnh điện.'},
  蛇纹熊: {ability: '捡拾', moves: ['撞击', '叫声', null, null], gender: 'M', desc: 'Thường · Rất tò mò, đi đứng hay ngoằn ngoèo.'},
  傲骨燕: {ability: '毅力', moves: ['啄', '叫声', null, null], gender: 'M', desc: 'Thường/Bay · Nhỏ con nhưng gan lì, dám thách đấu kẻ mạnh.'},
  拉鲁拉丝: {ability: '同步', moves: ['魅惑之声', '叫声', null, null], gender: 'F', desc: 'Tâm Linh/Tiên · Cảm nhận được cảm xúc con người, hơi nhút nhát.'},
  土狼犬: {ability: '逃跑', moves: ['撞击', '长嚎', null, null], gender: 'M', desc: 'Bóng Tối · Đã nhắm mục tiêu là bám đuổi tới cùng.'},
};
/* 小智模式在城都 / 丰缘「原作开局」时写进存档的原作队伍。等级是按卡内小茂同期阵容估的参考值，可以直接改这张表。 */
export const ASH_ROSTER = {
  城都: {party: [['皮卡丘', 42, 'M'], ['妙蛙种子', 38], ['喷火龙', 45], ['杰尼龟', 38]], box: [['巨钳蟹', 36], ['臭臭泥', 36], ['肯泰罗', 36, 'M'], ['卡比兽', 42]]},
  丰缘: {party: [['皮卡丘', 52, 'M']], box: [['妙蛙种子', 45], ['巨钳蟹', 40], ['臭臭泥', 40], ['肯泰罗', 42, 'M'], ['卡比兽', 48], ['赫拉克罗斯', 44], ['月桂叶', 44, 'F'], ['火球鼠', 42], ['小锯鳄', 42], ['猫头夜鹰', 42], ['小小象', 30]]},
};

/* ---------- 取值规则 ---------- */
export const normalizeRegion = v => (Object.hasOwn(REGIONS, v) ? v : '关都');
export const hasWay = mode => mode !== '沙盒模式';
export const normalizeWay = (mode, v) => (hasWay(mode) && v === '任选' ? '任选' : '御三家');
export const isEggStart = (mode, way) => normalizeWay(mode, way) === '任选';
export function starterList(region, mode) { const r = REGIONS[normalizeRegion(region)]; return mode === '同行模式' ? r.trio.slice() : mode === '小智模式' ? ['皮卡丘'] : r.yard.slice(); }
export function homeOf({region, mode, hometown}) { const r = REGIONS[normalizeRegion(region)]; return mode === '沙盒模式' ? (r.towns.includes(hometown) ? hometown : r.town) : mode === '小智模式' ? '真新镇' : r.town; }
const shortDate = r => r.date.replace(/^\d+年 /, '');
// 同行模式的开局时刻：关都是清晨七点；城都 / 丰缘是小智到达研究所的时候（EP118 下午三点半之后、EP276 博士开车把他接回研究所）。
const meetTime = r => r.date + ' ' + (r.meet || '07:00');
/* 任选开局的蛋是在哪里孵化的（清晨）。同行模式在城都 / 丰缘的开场在研究所，孵化地点仍是家里。 */
export function eggPlace({region, mode, hometown}) {
  const k = normalizeRegion(region);
  if (mode === '小智模式' && k === '丰缘') return 'Khoang tàu phà tới Thị trấn Littleroot';
  return `${homeOf({region: k, mode, hometown})} · Phòng ngủ tại nhà`;
}

/* 每种“地区 × 模式”在模式卡上显示的时间、地点、说明 */
export function modeInfo(region, mode) {
  const k = normalizeRegion(region), r = REGIONS[k], time = r.date + ' 07:00';
  if (mode === '同行模式') return {time: meetTime(r), loc: `${r.town}·${r.lab}`, desc: k === '关都' ? 'Bạn là Huấn Luyện Viên tân thủ xuất phát từ Thị trấn Pallet trong cùng ngày. Ash, Misty và Brock là NPC — bạn có thể đồng hành hoặc tự đi con đường riêng.'
    : k === '城都' ? 'Bạn là Huấn Luyện Viên tân thủ nhận đồng hành tại Viện Nghiên Cứu Giáo sư Elm hôm nay. Mở màn đúng buổi chiều Ash, Misty và Brock chạy tới viện; bạn có thể đồng hành hoặc tự đi con đường riêng.'
    : 'Bạn là Huấn Luyện Viên tân thủ nhận đồng hành tại Viện Nghiên Cứu Giáo sư Birch hôm nay. Mở màn đúng buổi sáng Giáo sư Birch đưa Ash và Pikachu đang sốt về viện, May cũng nhận đồng hành trong ngày này; bạn có thể đồng hành hoặc tự đi riêng.'};
  if (mode === '小智模式') return k === '关都' ? {time, loc: 'Thị trấn Pallet · Tại nhà', desc: 'Bạn vào vai Ash, bắt đầu từ buổi sáng tại nhà. Pikachu được đăng ký trước và chỉ chính thức vào đội khi bạn tới Viện Nghiên Cứu xác nhận nhận.'}
    : k === '城都' ? {time, loc: 'Ngoại ô Thị trấn New Bark · Rừng Sương Mù', desc: 'Bạn vào vai Ash, tiếp nối hành trình từ ngày tiến vào Thị trấn New Bark. Pikachu và các đồng hành nguyên tác thời điểm này được ghi sẵn vào đội theo tiến độ cốt truyện.'}
    : {time, loc: 'Thị trấn Littleroot · Bến cảng', desc: 'Bạn vào vai Ash, chỉ mang theo Pikachu đặt chân tới vùng Hoenn; các đồng hành khác gửi lại Viện Nghiên Cứu Giáo sư Oak.'};
  return {time, loc: `${r.town} · Sân sau ${r.lab}`, desc: `Bạn là Huấn Luyện Viên tự do chu du vùng ${r.en}. Toàn bộ cốt truyện chính anime đều tắt, không tự kích hoạt sự kiện chính; nhân vật nguyên tác chỉ xuất hiện khi bạn chủ động gặp.`};
}

// 城都 / 丰缘同行开场里遇到小智的那一句（不写“少年”：同行的小智可以设成智子）
const JOHTO_MEET = 'Cánh cửa bật mở, một Huấn Luyện Viên có Pikachu nằm trên vai cùng hai người bạn bước vào. Nghe Giáo sư Elm kể xong sự việc, người đó lập tức lên tiếng: "Giáo sư cứ giao cho bọn cháu, bọn cháu sẽ giúp Cảnh sát Jenny giành lại Totodile!"';
const HOENN_MEET = '"Nhanh lên, đặt nó lên chiếc máy này!" Giáo sư vừa khởi động thiết bị vừa hô lớn. Người Huấn Luyện Viên kia ngẩng đầu nhìn thấy bạn, rồi lại vội cúi xuống dỗ dành chú Pikachu trong lòng.';
/* 开场：时间、地点、一段开场白（确认页的预告；第一条回复从这里写起） */
export function openingScene({region, mode, way, partner, hometown}) {
  const k = normalizeRegion(region), r = REGIONS[k], p = partner || 'Pokémon', d = shortDate(r), info = modeInfo(k, mode), time = r.date + ' 07:00';
  if (isEggStart(mode, way)) {
    const ash = mode === '小智模式', h = homeOf({region: k, mode, hometown});
    // opening-fix-v2：城都 / 丰缘的同行模式——蛋在清晨孵化，开场接在研究所、小智到达的时候
    if (!ash && k !== '关都') return {art: r.img, title: 'Ngày Trứng Nở', time: meetTime(r), loc: `${r.town}·${r.lab}`,
      text: k === '城都' ? [`${d}. Sáng sớm hôm nay, quả trứng bạn chăm sóc bấy lâu đã nở trong phòng ngủ tại ${h} — người đầu tiên ${p} nhìn thấy chính là bạn.`,
          `Buổi chiều bạn đưa ${p} tới Viện Nghiên Cứu Giáo sư Elm làm thủ tục xuất phát, nhưng cả viện đang rối tung lên: trong ba Pokémon tân thủ để dành cho ngày mai trong lồng ấp, Totodile đã biến mất. Y tá Joy đang phụ kiểm đếm, còn Cảnh sát Jenny đứng canh ngoài cửa.`,
          JOHTO_MEET]
        : [`${d}. Sáng sớm hôm nay, quả trứng bạn chăm sóc bấy lâu đã nở trong phòng ngủ tại ${h} — người đầu tiên ${p} nhìn thấy chính là bạn.`,
          `Bạn đưa ${p} tới Viện Nghiên Cứu Giáo sư Birch làm thủ tục xuất phát, trợ lý nói giáo sư đã ra ngoài khảo sát thực địa từ sớm. Vừa dứt lời, bên ngoài vang lên tiếng phanh gấp của xe địa hình: Giáo sư Birch lao vào viện, theo sau là một Huấn Luyện Viên vừa chạy từ bến cảng tới, ôm trong lòng chú Pikachu đang sốt cao và bắn ra tia điện khắp người.`,
          HOENN_MEET]};
    if (ash && k === '丰缘') return {art: 'start-egg', title: 'Buổi Sáng Trứng Nở', time, loc: 'Khoang tàu phà tới Thị trấn Littleroot',
      text: [`${d}, 7 giờ sáng. Ngoài ô cửa sổ khoang phà, đường bờ biển Thị trấn Littleroot đã hiện ra phía xa.`,
        'Trong máy ấp đầu giường, quả trứng Pokémon bạn mang lên tàu chợt phát sáng — "rắc", vết nứt đầu tiên xuất hiện trên vỏ trứng.',
        `Khi ánh sáng tan đi, một chú ${p} ngồi giữa những mảnh vỏ trứng vỡ, chớp chớp mắt — người đầu tiên nó nhìn thấy chính là bạn.`,
        'Pikachu cuộn tròn trong chăn, hai má nóng rực. Con tàu sắp cập bến rồi, bước tiếp theo làm gì đều do bạn quyết định.']};
    const mom = ash ? 'Mẹ Delia' : 'Mẹ';
    const tail = ash ? (k === '关都' ? 'Hôm nay là ngày tới Viện Nghiên Cứu Giáo sư Oak nhận Pokémon — còn bạn thì đã có người đồng hành đầu tiên rồi.' : `Hôm nay là ngày lên đường tới vùng ${r.en}.`) : `Hôm nay là ngày các tân thủ ở ${r.town} xuất phát — còn bạn thì đã có người đồng hành đầu tiên rồi.`;
    return {art: 'start-egg', title: 'Buổi Sáng Trứng Nở', time, loc: `${h} · Phòng ngủ tại nhà`,
      text: [`${d}, 7 giờ sáng. Ánh nắng sớm của ${h} len qua khe rèm chiếu vào phòng ngủ.`,
        'Trong máy ấp trên bàn học, quả trứng Pokémon bạn chăm sóc bấy lâu chợt phát sáng — "rắc", vết nứt đầu tiên xuất hiện trên vỏ trứng.',
        `Khi ánh sáng tan đi, một chú ${p} ngồi giữa những mảnh vỏ trứng vỡ, chớp chớp mắt — người đầu tiên nó nhìn thấy chính là bạn.`,
        `Dưới nhà vang lên tiếng gọi của ${mom}. ${tail} Bước tiếp theo làm gì đều do bạn quyết định.`]};
  }
  if (mode === '同行模式') return {art: r.img, title: `Khởi hành tại ${r.lab}`, time: info.time, loc: info.loc,
    text: k === '关都' ? [`${d}, 7 giờ sáng. Bạn đeo chiếc ba lô soạn cả đêm, đứng trước cổng Viện Nghiên Cứu Giáo sư Oak sớm hơn giờ hẹn nửa tiếng.`, `Giáo sư xem qua hồ sơ Huấn Luyện Viên rồi trao ${p} vào tay bạn. Trên con dốc đậu sẵn một chiếc xe mui trần màu đỏ — Gary đã tới từ trước khi trời sáng.`, 'Phía xa thoang thoảng vang lên một tiếng hét thảm thiết: "Đồng hồ báo thức của tôi——!"']
      : k === '城都' ? [`${d}. Những cánh quạt gió ở Thị trấn New Bark quay không ngừng trong gió; tại Viện Nghiên Cứu Giáo sư Elm, bạn vừa nhận ${p} từ tay giáo sư — chú Pokémon được chuẩn bị riêng cho bạn.`,
          'Nhưng cả viện đang rối tung lên: trong ba Pokémon tân thủ để dành cho ngày mai trong lồng ấp, Totodile đã biến mất. Y tá Joy đang phụ kiểm đếm, còn Cảnh sát Jenny đứng canh ngoài cửa.',
          JOHTO_MEET]
      : [`${d}. Thị trấn Littleroot ngập tràn hương gió biển và lá cây; bạn đang ở Viện Nghiên Cứu Giáo sư Birch. Trợ lý vừa trao cho bạn quả Poké Ball mà giáo sư để lại trước khi ra ngoài — bên trong là ${p}.`,
          'Bên ngoài vang lên tiếng phanh gấp của xe địa hình. Giáo sư Birch lao vào viện, theo sau là một Huấn Luyện Viên vừa chạy từ bến cảng tới, ôm trong lòng chú Pikachu đang sốt cao và bắn tia điện khắp người.',
          HOENN_MEET]};
  if (mode === '小智模式') return {art: k === '关都' ? 'mode-ash' : r.img, title: k === '关都' ? 'Buổi Sáng Ngủ Quên' : k === '城都' ? 'Tiến Vào Thị Trấn New Bark' : `Đặt Chân Tới ${r.town}`, time: info.time, loc: info.loc,
    text: k === '关都' ? [`${d}, 7 giờ sáng. Nắng sớm Thị trấn Pallet chiếu vào phòng mà bạn vẫn đang nằm trên giường — chiếc đồng hồ báo thức đầu giường đã bị ném vỡ từ tối qua.`, 'Dưới nhà vang lên tiếng gọi của mẹ Delia. Pikachu đã được đăng ký trước, khi tới Viện Nghiên Cứu bạn sẽ xác nhận nhận nó.']
      : k === '城都' ? [`${d}. Bạn cùng Misty và Brock đang bước đi trong khu rừng biên giới dẫn tới Thị trấn New Bark, màn sương trắng giữa rừng ngày một dày đặc.`, 'Pikachu nằm trên vai bạn; Bulbasaur, Charizard và Squirtle ở trong Poké Ball bên hông, các đồng hành còn lại đang gửi tại Viện Nghiên Cứu Giáo sư Oak.']
      : [`${d}. Chuyến phà cập bến Thị trấn Littleroot, bạn ôm chú Pikachu đang sốt cao lao xuống cầu cảng.`, 'Các đồng hành khác đều đã gửi lại Viện Nghiên Cứu Giáo sư Oak — lần này bắt đầu lại từ đầu.']};
  return {art: r.img, title: 'Hành Trình Tự Do', time: info.time, loc: info.loc, text: [`${d}, 7 giờ sáng. ${r.prof} đang đợi bạn trên bãi cỏ sân sau viện nghiên cứu, dưới chân vài chú Pokémon đang tắm nắng.`, `Bạn mang theo ${p}. Vùng ${r.en} rộng lớn lắm — từ đây xuất phát, đi đâu cũng được.`]};
}

/* 登记时要写进存档的内容（只描述，不写入） */
export function openingPlan({region, mode, way, hometown}) {
  const k = normalizeRegion(region), r = REGIONS[k], w = normalizeWay(mode, way), egg = w === '任选', ash = mode === '小智模式', sandbox = mode === '沙盒模式';
  const scene = openingScene({region: k, mode, way: w, partner: '', hometown}), home = homeOf({region: k, mode, hometown});
  const kantoAsh = ash && k === '关都';
  return {
    region: k, key: r.key, way: w, egg, hometown: home, time: scene.time, location: scene.loc, date: r.date,
    event: r.event, node: 1, nodeStatus: '进行中', free: false, stage: sandbox ? '自由旅行' : r.stage,
    // 关都小智：皮卡丘预登记、到研究所再领（原有流程）。城都 / 丰缘小智：皮卡丘和原作队伍直接在队伍里。
    pendingPikachu: kantoAsh, ashRoster: ash && !kantoAsh ? ASH_ROSTER[k] : null,
    // 伙伴是否在登记时直接入队：任选的蛋总是入队；关都小智的原作开局只预登记。
    partnerJoins: egg || !ash,
    partnerSpecies: egg ? null : ash ? '皮卡丘' : null,
    met: egg ? `${r.date} · ${eggPlace({region: k, mode, hometown})}, nở từ quả trứng tự tay chăm sóc` : sandbox ? `${r.date} · Sân sau ${r.lab} (${r.town}), do ${r.prof} gửi gắm` : `${r.date} · ${r.lab} (${r.town}), do ${r.prof} trao tặng`,
    notes: egg ? 'Người đồng hành đầu tiên nở từ trứng vào buổi sáng ngày xuất phát' : ash ? 'Chú Pokémon cuối cùng Giáo sư Oak trao, không chịu vào Poké Ball' : `Pokémon đầu tiên do ${r.prof} trao tặng`,
    metProfessor: !egg && !ash && k === '关都',
    knownNpcs: ash ? (k === '关都' ? ['delia'] : ['delia', 'oak', 'misty', 'brock', 'gary', 'jessie', 'james', 'meowth']) : [],
    dexItems: r.dex ? ['关都图鉴', r.dex] : [], activeDex: r.dex ? r.key : null,
  };
}

/* 第一条回复的开场参考。关都的御三家 / 原作 / 沙盒开局沿用角色卡里原有的开场白，这里返回 null。 */
export function openingReference(profile) {
  if (!profile || !profile.region) return null;
  const k = normalizeRegion(profile.region), w = normalizeWay(profile.mode, profile.way);
  if (k === '关都' && w !== '任选') return null;
  const s = openingScene({region: k, mode: profile.mode, way: w, partner: profile.nickname || profile.starter, hometown: profile.hometown});
  return `${s.time} · ${s.loc}\n${s.text.join('\n')}`;
}

/* 开局与原作事件的衔接说明：只在对应事件期间、对应开局的存档里注入，防止 AI 把玩家的伙伴和原作里的那一只当成同一只，或者让原作人物提前出场。 */
// opening-fix-v2：城都 / 丰缘的同行开局就在小智到达研究所的时刻，节点 1 的前半段已经发生，从碰面接着演。
function meetLines(k, r) {
  const at = `${shortDate(r)} ${r.meet} 前后`;
  return k === '城都' ? [
    `- Thời điểm mở màn (${at}) đúng lúc Ash, Misty và Brock chạy tới Viện Nghiên Cứu; {{user}} gặp họ vào đúng lúc này và trước đó chưa từng quen biết. Nửa đầu Nút 1 (lạc trong rừng sương mù, gặp Suicune trên mặt hồ, chờ Y tá Joy tại Trung tâm Pokémon) đã diễn ra khi {{user}} không có mặt — không quay ngược diễn lại và không kéo thời gian về buổi sáng.`,
    '- Sau khi chạm mặt thì diễn tiếp nửa sau Nút 1: Ash đề nghị giúp Cảnh sát Jenny giành lại Totodile, Growlithe đánh hơi truy dấu, đụng độ Đội Rocket ở công viên ngoại ô, đưa Totodile về viện, Ash hoàn tất đăng ký Liên Minh Johto.',
    '- Có cùng truy tìm hay đồng hành sau đó không là do người chơi tự quyết định, không viết thay. Mục này chỉ điều chỉnh mạch nối mở màn, không đổi nội dung và thứ tự nút cốt truyện.',
  ] : [
    `- Thời điểm mở màn (${at}) đúng lúc Giáo sư Birch lái xe đưa Ash và Pikachu đang sốt về Viện Nghiên Cứu; {{user}} gặp Ash vào đúng lúc này và trước đó chưa từng quen biết. Nửa đầu Nút 1 (phà cập bến, cảng không có Trung tâm Pokémon, gọi điện cầu cứu, giáo sư lái xe ra bến) đã diễn ra khi {{user}} không có mặt — không quay ngược diễn lại và không kéo thời gian về sáng sớm.`,
    '- Sau khi chạm mặt thì diễn tiếp nửa sau Nút 1: thiết bị quá tải phát nổ, Pikachu lao vào rừng ngoại ô, Ash và giáo sư chia nhau đi tìm, May chạy tới dùng Mudkip giải vây cho giáo sư, giáp pin của Đội Rocket, tối đó May chọn Torchic. Lúc này May vẫn đang đạp xe tới, không cho cô xuất hiện sớm tại viện.',
    '- Lúc này Ash chỉ mang theo Pikachu, Misty và Brock không ở vùng Hoenn. Có phụ tìm Pikachu hay đồng hành sau đó không do người chơi quyết định, không viết thay. Mục này chỉ điều chỉnh mạch nối mở màn, không đổi nội dung và thứ tự nút.',
  ];
}
export function continuityPrompt(profile, eventId) {
  if (!profile || !profile.region || profile.mode === '沙盒模式') return '';
  const k = normalizeRegion(profile.region), r = REGIONS[k], w = normalizeWay(profile.mode, profile.way), egg = w === '任选', ash = profile.mode === '小智模式';
  if (String(eventId || '') !== r.event) return '';
  const p = profile.starter || '伙伴', out = [];
  if (egg) {
    const where = eggPlace({region: k, mode: profile.mode, hometown: profile.hometown});
    out.push(`[Mở màn tự chọn · Trứng nở] ${p} của {{user}} nở sáng nay (${where}) từ quả trứng do chính {{user}} chăm sóc và đã có sẵn trong đội; đây không phải Pokémon tân thủ do giáo sư phát, không để ai "trao" nó cho {{user}} hay viết thành một trong các Pokémon ở viện.`);
    if (ash && k === '关都') out.push('Pikachu trong Chế độ Ash vẫn xuất hiện tại Viện Nghiên Cứu Giáo sư Oak theo nguyên tác để người chơi xác nhận nhận; đồng hành nở từ trứng cùng tồn tại song song.');
    else if (ash) out.push(k === '城都' ? 'Trứng nở tại nhà trước lúc xuất phát; sau đó cùng Misty và Brock lên đường tới Thị trấn New Bark, các nút sự kiện diễn ra bình thường.' : 'Trứng nở trong khoang tàu trước khi cập bến; các nút Pikachu bị sốt và xuống tàu cầu cứu diễn ra bình thường.');
    else if (k === '关都') out.push('{{user}} là tân thủ xuất phát hôm nay: vẫn có thể tới Viện Nghiên Cứu Giáo sư Oak làm thủ tục, gặp Gary và Ash đến muộn, nhưng việc 3 Pokémon khởi đầu ở viện đã được nhận hết không thay đổi. Có đồng hành hay không do người chơi quyết định.');
    else out.push(`{{user}} là tân thủ xuất phát hôm nay, đưa ${p} tới ${r.lab} làm thủ tục xuất phát. ${k === '城都' ? 'Trong lồng ấp để dành cho tân thủ ngày mai có Chikorita, Cyndaquil, Totodile, trong đó Totodile vừa bị đánh cắp và diễn biến nhóm Ash giúp giành lại xảy ra bình thường.' : 'Giáo sư vẫn mang đủ Treecko, Mudkip, Torchic bên mình; diễn biến May dùng Mudkip giải vây và tối đó chọn Torchic xảy ra bình thường.'}`, ...meetLines(k, r));
    return out.join('\n');
  }
  if (ash) return '';
  if (k === '关都') return p === '杰尼龟' ? '[Chế độ Đồng hành · Squirtle] Đợt Squirtle tại Viện Nghiên Cứu Giáo sư Oak có nhiều hơn một con: Squirtle của {{user}} và Squirtle của Gary là hai cá thể khác nhau. Đội hình và lộ trình của Gary không đổi; khi Ash tới thì 3 Pokémon khởi đầu đã được nhận hết chỉ còn Pikachu cũng không đổi.' : '';
  const head = k === '城都'
    ? `[Chế độ Đồng hành · Nối mở màn EP118] {{user}} nhận đồng hành chiều nay tại Viện Nghiên Cứu Giáo sư Elm, sớm hơn nhóm tân thủ ngày mai một ngày; ${p} của {{user}} là con được giáo sư chuẩn bị riêng, không thuộc 3 con trong lồng ấp (Chikorita, Cyndaquil, Totodile), nên sự kiện Totodile bị trộm ở Nút 1 vẫn diễn ra bình thường.`
    : `[Chế độ Đồng hành · Nối mở màn EP276] {{user}} nhận đồng hành sáng nay tại Viện Nghiên Cứu Giáo sư Birch; ${p} của {{user}} là con giáo sư để lại riêng trước khi ra ngoài, 3 con mang theo người (Treecko, Mudkip, Torchic) vẫn đủ, nên diễn biến May dùng Mudkip giải vây và tối đó chọn Torchic vẫn xảy ra bình thường.`;
  return [head, ...meetLines(k, r)].join('\n');
}

/* ---------- opening-fix-v2：登记的开局是什么、第一条回复有没有按它来写 ---------- */
// 登记时定下的起点。旧档案（没有 region）返回 null，由调用方沿用存档里的值。
export function startOf(profile) {
  if (!profile || !profile.region) return null;
  const plan = openingPlan({region: profile.region, mode: profile.mode, way: profile.way, hometown: profile.hometown}), sandbox = profile.mode === '沙盒模式';
  return {region: plan.region, time: plan.time, location: plan.location, date: plan.date, event: sandbox ? '' : plan.event, stage: plan.stage, town: REGIONS[plan.region].town, lab: REGIONS[plan.region].lab};
}
// 第一条回复的状态栏应当是什么样（写进注入，给模型照着填）
export function firstStateLine(start, mode) {
  if (!start) return '';
  return `模式：${mode || '同行模式'}｜阶段：${start.stage}｜时间：从 ${start.time} 写起（状态栏写本幕结束的时刻，不能早于它）｜地点：${start.location}（本幕里走动了就写实际所在的${start.region}地点）｜剧情：${start.event ? start.event + '｜节点1｜进行中' : '自由｜节点0｜进行中'}`;
}
const dayNum = s => { const m = String(s || '').match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/); return m ? +m[1] * 10000 + +m[2] * 100 + +m[3] : 0; };
const placeWords = r => [...r.towns, r.lab, r.prof.replace(/博士$/, '')];
/* 第一条回复的状态栏与登记的开局不符的地方（没有就是空数组）。只查三件确定是写错的事：
   日期比开局还早；地点落在别的地区的城镇；剧情行写了比开局事件更早的事件。 */
export function openingMismatch(profile, st) {
  const start = startOf(profile); if (!start || !st) return [];
  const out = [], t = dayNum(st.time), t0 = dayNum(start.time);
  if (t && t0 && t < t0) out.push(`Thời gian ghi là "${String(st.time).trim()}", sớm hơn mốc mở màn đã đăng ký (${start.time})`);
  const loc = String(st.location || ''), own = placeWords(REGIONS[start.region]);
  if (loc && !own.some(n => loc.includes(n))) {
    let hit = '';
    for (const [name, r] of Object.entries(REGIONS)) { if (name === start.region || hit) continue; hit = placeWords(r).find(n => loc.includes(n) && !start.location.includes(n)) ? name : ''; }
    if (hit) out.push(`Địa điểm ghi là "${loc.trim()}" thuộc ${hit}, trong khi vùng xuất phát đã đăng ký là ${start.region}`);
  }
  const m = String(st.plot || '').match(/EP(\d{3})/), n0 = start.event ? +start.event.slice(2) : 0;
  if (m && n0 && +m[1] < n0) out.push(`Dòng cốt truyện ghi là EP${m[1]}, trong khi sự kiện mở màn đã đăng ký là ${start.event}`);
  return out;
}

/* ---------- opening-fix-v2：原作人物此时带着的宝可梦（关都篇以后脚本的阵容表不再适用） ---------- */
// 丰缘篇的事件详情自带“角色与宝可梦状态锁”（同行者、小智同行宝可梦、小遥持有……）：摘出来给模型。
export function castFromLock(content, mode) {
  const m = String(content || '').match(/时间线定位\/角色与宝可梦状态锁[:：]\s*\n?([\s\S]*?)(?:\n- 简介|\n- 节点|$)/);
  if (!m || !/同行者[:：]/.test(m[1])) return '';
  let t = m[1].replace(/\s+/g, ' ').trim().replace(/\s*本集登场人物[:：][\s\S]*$/, '').trim();
  if (/小智/.test(String(mode || ''))) t = t.replace(/小智同行宝可梦[:：][^。]*。\s*/g, '').trim();
  return t;
}
// 城都篇的事件详情没有逐集名单：只在开局那一集（EP118）给出原作此时的阵容；EP276 作为状态锁缺失时的后备。
export function originalCast(eventId, mode) {
  const ash = /小智/.test(String(mode || ''));
  if (eventId === 'EP118') return (ash ? '' : 'Ash: Pikachu (Chủ lực), Bulbasaur, Charizard, Squirtle, số còn lại gửi tại Viện Giáo sư Oak; ') + 'Misty: Staryu, Goldeen, Psyduck, Poliwag và Togepi ôm trong lòng; Brock: Geodude, Onix (Chủ lực), Zubat, Vulpix';
  if (eventId === 'EP276') return (ash ? '' : 'Ash: chỉ mang theo Pikachu đang sốt, các đồng hành khác gửi tại Viện Giáo sư Oak; ') + 'Misty và Brock lúc này không ở Hoenn; May hôm nay mới tới nhận Pokémon đầu tiên nên trước khi chọn cô chưa có Pokémon nào';
  return '';
}

/* ---------- 任选名单 ---------- */
// 数据文件 opening-species.json：{v, ok:[[名字,id,全国编号,[属性],世代,小图序号,是否未进化]], banned:[[名字,类别]]}
export function pickIndex(data) {
  const list = (data?.ok || []).map(a => ({n: a[0], id: a[1], no: a[2], t: a[3], g: a[4], i: a[5], b: a[6]}));
  return {list, byName: Object.fromEntries(list.map(x => [x.n, x])), banned: Object.fromEntries(data?.banned || [])};
}
export function filterPick(index, {q = '', gen = 0, type = '', baseOnly = false} = {}) {
  const s = String(q).trim().toLowerCase(), num = /^\d+$/.test(s) ? +s : null;
  return index.list.filter(x => (!gen || x.g === gen) && (!type || x.t.includes(type)) && (!baseOnly || x.b) && (!s || (num !== null ? x.no === num : x.n.toLowerCase().includes(s) || x.id.includes(s))));
}
export function banHit(index, q) { const s = String(q || '').trim(); return s ? Object.keys(index.banned).find(n => n === s || (s.length >= 2 && n.includes(s))) || '' : ''; }
// 登记时再核对一次：只认名单里有的；名单外一律拒绝（传说 / 幻 / 究极异兽 / 悖谬给出原因）。
export function pickCheck(index, name) {
  if (!index || !index.list.length) return {ok: false, reason: 'Danh sách Pokémon tự chọn chưa tải xong, vui lòng kiểm tra mạng rồi thử lại.'};
  if (index.banned[name]) return {ok: false, reason: `${name} là ${BAN_LABEL[index.banned[name]] || 'Pokémon không được chọn'}, không thể chọn làm đồng hành khởi đầu nở từ trứng.`};
  if (!index.byName[name]) return {ok: false, reason: name ? `${name} không nằm trong danh sách được chọn, vui lòng chọn lại.` : 'Bạn chưa chọn Pokémon nở từ trứng.'};
  return {ok: true, reason: ''};
}
// 按等级取招式：rows = [{level, move, name}]（站点的升级招式表）；取到该等级为止最后学会的 4 招，
// 四招里没有攻击招式而之前学过攻击招式时，换进最近学会的那一招。isDamaging(moveId) 可不传。
export function movesAtLevel(rows, level, isDamaging = null) {
  const seen = new Map();
  (rows || []).map((r, i) => ({lv: Number(r?.level) || 0, id: String(r?.move || ''), name: String(r?.name || ''), i}))
    .filter(r => r.id && r.name && r.lv <= level).sort((a, b) => a.lv - b.lv || a.i - b.i).forEach(r => { seen.delete(r.id); seen.set(r.id, r); });
  const all = [...seen.values()], pick = all.slice(-4);
  if (isDamaging && pick.length && !pick.some(r => isDamaging(r.id))) { const hit = all.slice(0, -4).reverse().find(r => isDamaging(r.id)); if (hit) pick[0] = hit; }
  return pick.map(r => r.name);
}
