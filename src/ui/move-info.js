// 招式详细说明：沿用原来的中文介绍和「效果」版式。
// 本文件只生成说明文字；伤害来自独立只读预览，不执行招式、不修改对战或存档。
(function (global) {
  'use strict';
  let DESC = {};
  const VERSION = 'move-info-zh-preview-v3';
  const TYPE_ZH = { Normal: 'Thường', Fire: 'Lửa', Water: 'Nước', Electric: 'Điện', Grass: 'Cỏ', Ice: 'Băng', Fighting: 'Giác Đấu', Poison: 'Độc', Ground: 'Đất', Flying: 'Bay', Psychic: 'Tâm Linh', Bug: 'Côn Trùng', Rock: 'Đá', Ghost: 'Ma', Dragon: 'Rồng', Dark: 'Bóng Tối', Steel: 'Thép', Fairy: 'Tiên', Stellar: 'Tinh Tú', '???': '???' };
  const CAT_ZH = { Physical: 'Vật Lý', Special: 'Đặc Biệt', Status: 'Biến Hóa' };
  const STAT_ZH = { atk: 'Công', def: 'Thủ', spa: 'Công ĐB', spd: 'Thủ ĐB', spe: 'Tốc Độ', accuracy: 'Chính Xác', evasion: 'Né Tránh' };
  const STATUS_ZH = { par: 'Tê Liệt', brn: 'Bỏng', psn: 'Trúng Độc', tox: 'Kịch Độc', slp: 'Ngủ', frz: 'Đóng Băng' };
  const TARGET_ZH = {
    normal: 'Chọn 1 mục tiêu', any: 'Chọn 1 mục tiêu', randomNormal: '1 đối thủ ngẫu nhiên', adjacentFoe: '1 đối thủ kề bên',
    allAdjacentFoes: 'Toàn bộ đối thủ', allAdjacent: 'Mọi Pokémon xung quanh (gồm đồng đội)', self: 'Bản thân',
    adjacentAllyOrSelf: 'Bản thân hoặc đồng đội kề bên', adjacentAlly: 'Đồng đội kề bên', allies: 'Toàn bộ phe mình', allyTeam: 'Toàn đội phe mình',
    allySide: 'Sân phe mình', foeSide: 'Sân đối thủ', all: 'Toàn sân đấu', scripted: 'Tùy theo hiệu ứng chiêu',
  };
  const WEATHER_ZH = { sunnyday: 'Nắng Gắt', raindance: 'Mưa', sandstorm: 'Bão Cát', snow: 'Tuyết Rơi', snowscape: 'Tuyết Rơi', hail: 'Mưa Đá', desolateland: 'Nắng Chói Chang', primordialsea: 'Mưa Xối Xả' };
  const TERRAIN_ZH = { electricterrain: 'Sân Điện', grassyterrain: 'Sân Cỏ', psychicterrain: 'Sân Tâm Linh', mistyterrain: 'Sân Sương Mù' };
  const SIDE_ZH = {
    reflect: 'Giảm sát thương chiêu Vật Lý phe mình phải chịu trong 5 lượt.', lightscreen: 'Giảm sát thương chiêu Đặc Biệt phe mình phải chịu trong 5 lượt.',
    auroraveil: 'Chỉ dùng khi trời Tuyết. Giảm sát thương cả Vật Lý và Đặc Biệt cho phe mình trong 5 lượt.', tailwind: 'Nhân đôi Tốc Độ của phe mình trong 4 lượt.',
    spikes: 'Rải chông lên sân đối thủ, gây sát thương khi đối thủ đổi vào sân; tối đa 3 lớp.',
    toxicspikes: 'Rải chông độc lên sân đối thủ, gây Trúng Độc khi đổi vào (2 lớp gây Kịch Độc).',
    stealthrock: 'Bố trí Đá Ẩn lên sân đối thủ, gây sát thương hệ Đá khi đối thủ đổi vào sân.',
    stickyweb: 'Giăng Tơ Dính lên sân đối thủ, giảm Tốc Độ của đối thủ khi đổi vào sân.',
    safeguard: 'Bảo vệ phe mình khỏi trạng thái bất lợi trong 5 lượt.', mist: 'Bảo vệ phe mình không bị đối thủ hạ chỉ số trong 5 lượt.',
  };

  // 原有中文说明缺少的招式，补充同样面向玩家的中文简介。
  // 已有的介绍仍由原来的 move-desc-zh.json 提供；不引用外语规则原文。
  const EXTRA_DESC = {
    alluringvoice: 'Tấn công bằng giọng nói mê hoặc. Nếu đối thủ đã tăng chỉ số trong lượt này sẽ khiến nó bị Hỗn Loạn.',
    aquacutter: 'Chém đối thủ bằng lưỡi đao nước. Tỷ lệ chí mạng cao.',
    aquastep: 'Tấn công bằng điệu nhảy uyển chuyển và tăng 1 bậc Tốc Độ của bản thân.',
    armorcannon: 'Bắn lớp giáp như đạn pháo vào đối thủ. Sau khi dùng, Thủ và Thủ ĐB của bản thân giảm 1 bậc.',
    barbbarrage: 'Tấn công bằng gai độc, 50% gây Trúng Độc. Nhân đôi uy lực với mục tiêu đã Trúng Độc.',
    bitterblade: 'Chém đối thủ bằng lưỡi kiếm oán hận, hồi HP bằng 50% sát thương gây ra.',
    bittermalice: 'Tấn công bằng oán niệm lạnh gáy và giảm 1 bậc Công của đối thủ.',
    blazingtorque: 'Húc mạnh vào đối thủ, 30% gây Bỏng.',
    bleakwindstorm: 'Quét gió lạnh lên toàn bộ đối thủ, 30% giảm 1 bậc Tốc Độ. Tất trúng khi trời Mưa.',
    bloodmoon: 'Phóng ánh trăng đỏ rực tấn công đối thủ. Không thể dùng 2 lượt liên tiếp.',
    burningbulwark: 'Chặn hầu hết chiêu gây sát thương lượt này; khiến kẻ đánh tiếp xúc bị Bỏng. Dùng liên tiếp dễ thất bại.',
    ceaselessedge: 'Chém đối thủ bằng lưỡi vỏ sò và rải 1 lớp Chông lên sân đối thủ.',
    chillingwater: 'Tạt nước lạnh buốt vào đối thủ và giảm 1 bậc Công của nó.',
    chloroblast: 'Tụ năng lượng diệp lục tấn công đối thủ. Bản thân mất 50% HP tối đa sau khi dùng.',
    collisioncourse: 'Lao hết tốc lực đâm đối thủ. Khi Siêu hiệu quả, sát thương tăng thêm khoảng 1/3.',
    combattorque: 'Lao vào húc đối thủ, 30% gây Tê Liệt.',
    direclaw: 'Cào đối thủ bằng vuốt sắc, 50% gây ngẫu nhiên Trúng Độc, Tê Liệt hoặc Ngủ.',
    doodle: 'Đổi đặc tính của bản thân và đồng đội giống với mục tiêu (một số đặc tính đặc biệt không thể sao chép).',
    doubleshock: 'Xả toàn bộ điện năng tấn công đối thủ rồi mất hệ Điện của bản thân. Không dùng được nếu không có hệ Điện.',
    dragoncheer: 'Cổ vũ đồng đội kề bên giúp tăng tỷ lệ chí mạng (mạnh hơn với đồng đội hệ Rồng).',
    electrodrift: 'Lao đi như tia chớp tấn công đối thủ. Khi Siêu hiệu quả, sát thương tăng thêm khoảng 1/3.',
    electroshot: 'Lượt 1 tích điện và tăng 1 bậc Công ĐB, lượt 2 bắn. Trời Mưa sẽ bắn ngay trong 1 lượt.',
    esperwing: 'Tấn công bằng đôi cánh khí trường, tăng 1 bậc Tốc Độ và dễ chí mạng.',
    ficklebeam: 'Bắn chùm tia tấn công đối thủ, 30% nhân đôi uy lực đòn này.',
    filletaway: 'Giảm 50% HP tối đa để tăng 2 bậc Công, Công ĐB và Tốc Độ. Thất bại nếu không đủ HP.',
    flowertrick: 'Ném bó hoa vào đối thủ. Tất trúng và luôn đánh chí mạng.',
    gigatonhammer: 'Vung chiếc búa khổng lồ đập đối thủ. Không thể dùng 2 lượt liên tiếp.',
    glaiverush: 'Lao tới chém đối thủ. Trước lượt kế tiếp của bản thân, mọi đòn đánh vào mình đều tất trúng và nhân đôi sát thương.',
    gmaxbefuddle: 'Chiêu hệ Côn Trùng Gigantamax. Gây ngẫu nhiên Trúng Độc, Tê Liệt hoặc Ngủ cho đối thủ.',
    gmaxcannonade: 'Chiêu hệ Nước Gigantamax. Trong 4 lượt tiếp theo, đối thủ không thuộc hệ Nước mất 1/6 HP tối đa mỗi lượt.',
    gmaxcentiferno: 'Chiêu hệ Lửa Gigantamax. Trói đối thủ bằng vòng lửa gây sát thương liên tục 4–5 lượt.',
    gmaxchistrike: 'Chiêu hệ Giác Đấu Gigantamax. Tăng tỷ lệ chí mạng cho bản thân và đồng đội.',
    gmaxcuddle: 'Chiêu hệ Thường Gigantamax. Khiến đối thủ khác giới bị Mê Hoặc.',
    gmaxdepletion: 'Chiêu hệ Rồng Gigantamax. Trừ thêm 2 PP của chiêu đối thủ dùng gần nhất.',
    gmaxdrumsolo: 'Chiêu hệ Cỏ Gigantamax. Uy lực cố định 160 và bỏ qua đặc tính phòng thủ của đối thủ.',
    gmaxfinale: 'Chiêu hệ Tiên Gigantamax. Hồi 1/6 HP tối đa cho bản thân và đồng đội.',
    gmaxfireball: 'Chiêu hệ Lửa Gigantamax. Uy lực cố định 160 và bỏ qua đặc tính phòng thủ của đối thủ.',
    gmaxfoamburst: 'Chiêu hệ Nước Gigantamax. Giảm 2 bậc Tốc Độ của đối thủ.',
    gmaxgoldrush: 'Chiêu hệ Thường Gigantamax. Khiến đối thủ bị Hỗn Loạn.',
    gmaxgravitas: 'Chiêu hệ Tâm Linh Gigantamax. Kích hoạt Trọng Lực trên toàn sân.',
    gmaxhydrosnipe: 'Chiêu hệ Nước Gigantamax. Uy lực cố định 160 và bỏ qua đặc tính phòng thủ của đối thủ.',
    gmaxmalodor: 'Chiêu hệ Độc Gigantamax. Khiến đối thủ bị Trúng Độc.',
    gmaxmeltdown: 'Chiêu hệ Thép Gigantamax. Khiến đối thủ không thể dùng cùng 1 chiêu 2 lượt liên tiếp.',
    gmaxoneblow: 'Chiêu hệ Bóng Tối Gigantamax. Xuyên qua Protect và Max Guard.',
    gmaxrapidflow: 'Chiêu hệ Nước Gigantamax. Xuyên qua Protect và Max Guard.',
    gmaxreplenish: 'Chiêu hệ Thường Gigantamax. 50% khôi phục quả Berry đã ăn cho phe mình.',
    gmaxresonance: 'Chiêu hệ Băng Gigantamax. Mở Màn Cực Quang giảm sát thương Vật Lý & Đặc Biệt cho phe mình.',
    gmaxsandblast: 'Chiêu hệ Đất Gigantamax. Trói đối thủ bằng xoáy cát gây sát thương 4–5 lượt.',
    gmaxsmite: 'Chiêu hệ Tiên Gigantamax. Khiến đối thủ bị Hỗn Loạn.',
    gmaxsnooze: 'Chiêu hệ Bóng Tối Gigantamax. 50% gây buồn ngủ và khiến mục tiêu Ngủ cuối lượt sau.',
    gmaxsteelsurge: 'Chiêu hệ Thép Gigantamax. Rải gai thép lên sân đối thủ gây sát thương hệ Thép khi đổi vào.',
    gmaxstonesurge: 'Chiêu hệ Nước Gigantamax. Bố trí Đá Ẩn lên sân đối thủ.',
    gmaxstunshock: 'Chiêu hệ Điện Gigantamax. Gây ngẫu nhiên Trúng Độc hoặc Tê Liệt cho đối thủ.',
    gmaxsweetness: 'Chiêu hệ Cỏ Gigantamax. Chữa trạng thái bất lợi cho bản thân và đồng đội.',
    gmaxtartness: 'Chiêu hệ Cỏ Gigantamax. Giảm 1 bậc Né Tránh của đối thủ.',
    gmaxterror: 'Chiêu hệ Ma Gigantamax. Ngăn đối thủ rút lui hoặc đổi Pokémon.',
    gmaxvinelash: 'Chiêu hệ Cỏ Gigantamax. Trong 4 lượt tiếp theo, đối thủ không thuộc hệ Cỏ mất 1/6 HP tối đa mỗi lượt.',
    gmaxvolcalith: 'Chiêu hệ Đá Gigantamax. Trong 4 lượt tiếp theo, đối thủ không thuộc hệ Đá mất 1/6 HP tối đa mỗi lượt.',
    gmaxvoltcrash: 'Chiêu hệ Điện Gigantamax. Khiến đối thủ bị Tê Liệt.',
    gmaxwildfire: 'Chiêu hệ Lửa Gigantamax. Trong 4 lượt tiếp theo, đối thủ không thuộc hệ Lửa mất 1/6 HP tối đa mỗi lượt.',
    gmaxwindrage: 'Chiêu hệ Bay Gigantamax. Xóa Địa hình, bẫy sân hai bên và các màn chắn của đối thủ.',
    hardpress: 'Ép mạnh đối thủ. Mục tiêu còn càng nhiều HP thì uy lực càng lớn.',
    headlongrush: 'Lao vào húc đối thủ bất chấp. Sau khi dùng, Thủ và Thủ ĐB của bản thân giảm 1 bậc.',
    hydrosteam: 'Phun hơi nước nóng rực. Khi trời Nắng không bị giảm mà còn tăng sát thương ×1.5.',
    icespinner: 'Xoay người bọc băng tấn công đối thủ và phá hủy Địa hình hiện tại.',
    infernalparade: 'Tấn công bằng lửa ma, 30% gây Bỏng. Nhân đôi uy lực với mục tiêu đang dính trạng thái bất lợi.',
    ivycudgel: 'Vung gậy dây gai đánh đối thủ, dễ chí mạng. Hệ thay đổi theo mặt nạ của Ogerpon.',
    jetpunch: 'Tung cú đấm tốc độ cực cao, luôn ưu tiên ra đòn trước.',
    kowtowcleave: 'Giả vờ cúi đầu rồi bất ngờ chém tới. Luôn tất trúng.',
    lastrespects: 'Trả thù cho đồng đội đã ngã xuống. Số lần đồng đội ngất càng nhiều thì uy lực càng lớn.',
    luminacrash: 'Phóng ánh sáng kỳ dị tấn công và giảm 2 bậc Thủ ĐB của đối thủ.',
    lunarblessing: 'Cầu nguyện trăng non, hồi 1/4 HP tối đa và chữa trạng thái bất lợi cho phe mình.',
    magicaltorque: 'Húc đối thủ bằng sức mạnh kỳ diệu, 30% gây Hỗn Loạn.',
    makeitrain: 'Tung mưa tiền xu tấn công toàn bộ đối thủ. Sau khi dùng, Công ĐB bản thân giảm 1 bậc.',
    malignantchain: 'Quật xích kịch độc vào đối thủ, 50% gây Kịch Độc.',
    matchagotcha: 'Tạt trà nóng lên toàn bộ đối thủ, hồi 50% sát thương gây ra và 20% gây Bỏng.',
    mightycleave: 'Chém mạnh xuyên qua các chiêu phòng thủ thông thường như Protect.',
    mortalspin: 'Xoay người gây Trúng Độc cho đối thủ, đồng thời xóa bẫy sân phe mình, trói buộc và Hạt Ký Sinh.',
    mountaingale: 'Thổi luồng gió lạnh như núi băng, 30% khiến đối thủ chùn bước.',
    mysticalpower: 'Tấn công bằng sức mạnh huyền bí và tăng 1 bậc Công ĐB của bản thân.',
    nihillight: 'Phóng ánh sáng hư vô hệ Rồng tấn công toàn bộ đối thủ.',
    noxioustorque: 'Húc đối thủ cùng khí độc, 30% gây Trúng Độc.',
    orderup: 'Tấn công đối thủ. Nếu có Tatsugiri trong miệng sẽ tăng 1 bậc Công, Thủ hoặc Tốc Độ tùy dạng.',
    populationbomb: 'Tấn công liên hoàn tối đa 10 lần. Mỗi đòn tính chính xác riêng và dừng nếu trượt.',
    pounce: 'Vồ tới tấn công và giảm 1 bậc Tốc Độ của đối thủ.',
    powershift: 'Hoán đổi chỉ số Công và Thủ của bản thân.',
    psyblade: 'Chém bằng lưỡi đao tâm linh. Tăng uy lực ×1.5 trên Sân Điện.',
    psychicnoise: 'Tấn công bằng sóng âm khó chịu và khóa hồi HP của mục tiêu trong 2 lượt.',
    psyshieldbash: 'Dùng khiên tâm linh húc đối thủ và tăng 1 bậc Thủ của bản thân.',
    ragingfury: 'Tấn công bằng lửa liên tiếp 2–3 lượt, sau đó bản thân bị Hỗn Loạn.',
    revivalblessing: 'Hồi sinh 1 đồng đội đã ngất với 50% HP. Thất bại nếu không có đồng đội nào ngất.',
    ruination: 'Tấn công bằng sức mạnh tai ương, cắt giảm 50% HP hiện tại của mục tiêu.',
    saltcure: 'Ướp muối đối thủ, gây mất 1/8 HP tối đa mỗi lượt (1/4 nếu mục tiêu hệ Nước hoặc Thép). Hết khi đổi sân.',
    sandsearstorm: 'Quét bão cát nóng bỏng lên toàn bộ đối thủ, 20% gây Bỏng. Tất trúng khi trời Mưa.',
    shedtail: 'Mất 50% HP tối đa để tạo Thế Thân rồi đổi Pokémon khác vào nhận Thế Thân đó.',
    shelter: 'Thu mình phòng ngự, tăng 2 bậc Thủ của bản thân.',
    silktrap: 'Chặn hầu hết chiêu sát thương lượt này; giảm 1 bậc Tốc Độ của kẻ đánh tiếp xúc. Dùng liên tiếp dễ thất bại.',
    spicyextract: 'Xịt tinh chất cay nồng làm mục tiêu tăng 2 bậc Công và giảm 2 bậc Thủ.',
    spinout: 'Xoay mạnh cơ thể tấn công đối thủ. Sau khi dùng, Tốc Độ bản thân giảm 2 bậc.',
    springtidestorm: 'Quét cơn bão yêu hận lên toàn bộ đối thủ, 30% giảm 1 bậc Công.',
    stoneaxe: 'Chém đối thủ bằng rìu đá và bố trí Đá Ẩn lên sân đối thủ.',
    supercellslam: 'Lao tới với luồng điện dữ dội. Nếu đánh trượt, bản thân mất 50% HP tối đa.',
    syrupbomb: 'Bắn bom si-rô dính vào đối thủ, giảm 1 bậc Tốc Độ của nó cuối mỗi lượt trong 3 lượt.',
    tachyoncutter: 'Chém bằng lưỡi năng lượng 2 lần liên tiếp. Luôn tất trúng.',
    takeheart: 'Tăng 1 bậc Công ĐB, Thủ ĐB và chữa trạng thái bất lợi cho bản thân.',
    temperflare: 'Biến cơn giận thành đòn đánh. Nhân đôi uy lực nếu chiêu lượt trước của bản thân thất bại.',
    terablast: 'Bắn năng lượng Terastal. Khi đã Terastal sẽ đổi sang hệ Tera và chọn Vật Lý hoặc Đặc Biệt theo chỉ số cao hơn.',
    terastarstorm: 'Phóng sức mạnh tinh thể. Ở dạng Stellar của Terapagos sẽ chuyển sang hệ Tinh Tú và đánh toàn bộ đối thủ.',
    thunderclap: 'Đánh phủ đầu bằng tia sét. Thất bại nếu mục tiêu không chọn chiêu tấn công hoặc đã hành động.',
    tidyup: 'Xóa sạch bẫy sân hai bên và mọi Thế Thân, đồng thời tăng 1 bậc Công và Tốc Độ.',
    torchsong: 'Tấn công bằng tiếng hát rực lửa và tăng 1 bậc Công ĐB của bản thân.',
    trailblaze: 'Lao tới tấn công nhanh nhẹn và tăng 1 bậc Tốc Độ của bản thân.',
    triplearrows: 'Đòn đánh dễ chí mạng, 50% giảm 1 bậc Thủ và 30% khiến mục tiêu chùn bước.',
    tripledive: 'Lao xuống tấn công đối thủ 3 lần liên tiếp.',
    upperhand: 'Đánh chặn mục tiêu sắp dùng chiêu ưu tiên và khiến nó chùn bước. Thất bại nếu không đúng điều kiện.',
    victorydance: 'Nhảy điệu chiến thắng, tăng 1 bậc Công, Thủ và Tốc Độ.',
    wickedtorque: 'Húc đối thủ bằng sức mạnh bóng tối, 10% gây Ngủ.',
    wildboltstorm: 'Quét bão sấm sét lên toàn bộ đối thủ, 20% gây Tê Liệt. Tất trúng khi trời Mưa.',
    paleowave: 'Tấn công bằng sóng cổ đại, 20% giảm 1 bậc Công đối thủ.',
    shadowstrike: 'Tấn công bằng bóng tối, 50% giảm 1 bậc Thủ đối thủ.',
    polarflare: 'Phóng ngọn lửa băng giá lên toàn bộ đối thủ, 10% gây Đóng Băng.',
    hiddenpower: 'Hệ của chiêu thay đổi tùy theo chỉ số cá thể của Pokémon sử dụng.',
  };
  const Z_IDS = new Set(['aciddownpour', 'alloutpummeling', 'blackholeeclipse', 'bloomdoom', 'breakneckblitz', 'continentalcrush', 'corkscrewcrash', 'devastatingdrake', 'gigavolthavoc', 'hydrovortex', 'infernooverdrive', 'neverendingnightmare', 'savagespinout', 'shatteredpsyche', 'subzeroslammer', 'supersonicskystrike', 'tectonicrage', 'twinkletackle']);
  for (const id of Z_IDS) EXTRA_DESC[id] = 'Chuyển hóa chiêu gốc thành Chiêu Z cực mạnh. Uy lực phụ thuộc chiêu gốc, mỗi đội dùng 1 lần/trận.';

  // 用玩家能直接理解的词语补充常见的特殊效果，不显示开发或实现说明。
  const DETAIL = {
    earthquake: 'Tấn công mọi Pokémon xung quanh (kể cả đồng đội trong Đấu Đôi). Nhân đôi sát thương nếu mục tiêu đang Đào Hang.',
    earthpower: 'Gây sát thương, 10% giảm 1 bậc Thủ ĐB của mục tiêu.',
    icepunch: 'Gây sát thương, 10% gây Đóng Băng.',
    flatter: 'Tăng 1 bậc Công ĐB của mục tiêu nhưng khiến nó bị Hỗn Loạn.',
    swagger: 'Tăng 2 bậc Công của mục tiêu nhưng khiến nó bị Hỗn Loạn.',
    transform: 'Sao chép tạm thời ngoại hình, hệ, đặc tính, chỉ số và chiêu của mục tiêu (giữ nguyên HP). Hết khi đổi sân.',
    mimic: 'Tạm thời biến chiêu này thành chiêu cuối cùng mục tiêu vừa dùng. Phục hồi khi đổi sân.',
    sketch: 'Học vĩnh viễn chiêu cuối cùng mục tiêu vừa dùng, thay thế Sketch.',
    rest: 'Hồi đầy HP, chữa mọi trạng thái bất lợi rồi Ngủ trong 2 lượt. Thất bại nếu đang Ngủ hoặc đầy HP.',
    sleeptalk: 'Chỉ dùng được khi đang Ngủ; tung ngẫu nhiên 1 chiêu khác của bản thân mà chỉ tốn PP của Sleep Talk.',
    hyperbeam: 'Sau khi đánh trúng, lượt tiếp theo phải nghỉ ngơi, không thể hành động hay đổi Pokémon.',
    gigaimpact: 'Sau khi đánh trúng, lượt tiếp theo phải nghỉ ngơi, không thể hành động hay đổi Pokémon.',
    blastburn: 'Sau khi đánh trúng, lượt tiếp theo phải nghỉ ngơi, không thể hành động hay đổi Pokémon.',
    frenzyplant: 'Sau khi đánh trúng, lượt tiếp theo phải nghỉ ngơi, không thể hành động hay đổi Pokémon.',
    hydrocannon: 'Sau khi đánh trúng, lượt tiếp theo phải nghỉ ngơi, không thể hành động hay đổi Pokémon.',
    rockwrecker: 'Sau khi đánh trúng, lượt tiếp theo phải nghỉ ngơi, không thể hành động hay đổi Pokémon.',
    roar: 'Ép mục tiêu rời sân (hoặc đuổi Pokémon hoang dã chạy trốn).',
    whirlwind: 'Ép mục tiêu rời sân (hoặc đuổi Pokémon hoang dã chạy trốn).',
    teleport: 'Đổi Pokémon dự bị vào sân với độ ưu tiên thấp (Pokémon hoang dã dùng để bỏ chạy).',
    octolock: 'Trói mục tiêu không thể đổi sân và giảm 1 bậc Thủ & Thủ ĐB cuối mỗi lượt.',
    purify: 'Chữa trạng thái bất lợi của mục tiêu để hồi 50% HP tối đa cho bản thân. Thất bại nếu mục tiêu không có trạng thái bất lợi.',
    psychoshift: 'Chuyển trạng thái bất lợi của bản thân sang mục tiêu.',
    wish: 'Cuối lượt kế tiếp, hồi 50% HP tối đa của người ước cho Pokémon đang ở vị trí này (vẫn hiệu lực khi đổi sân).',
    substitute: 'Tiêu hao 1/4 HP tối đa để tạo Thế Thân đỡ hầu hết đòn đánh thay bản thân.',
    protect: 'Chặn hầu hết chiêu thức lượt này. Dùng liên tiếp dễ thất bại.',
    detect: 'Chặn hầu hết chiêu thức lượt này. Dùng liên tiếp dễ thất bại.',
    maxguard: 'Chặn hầu hết chiêu thức lượt này khi đang Dynamax. Dùng liên tiếp dễ thất bại.',
    endure: 'Giữ lại ít nhất 1 HP trước đòn đánh trực tiếp lượt này. Dùng liên tiếp dễ thất bại.',
    yawn: 'Khiến mục tiêu buồn ngủ và rơi vào trạng thái Ngủ cuối lượt sau.',
    toxic: 'Gây Kịch Độc, sát thương tăng dần mỗi lượt và đặt lại khi đổi sân.',
    struggle: 'Dùng khi không còn chiêu khả dụng. Bản thân chịu phản lực bằng 1/4 HP tối đa.',
    haze: 'Xóa sạch mọi biến đổi chỉ số của tất cả Pokémon trên sân.',
    focusenergy: 'Tập trung tinh thần tăng mạnh tỷ lệ chí mạng cho đến khi đổi sân.',
    splash: 'Không có gì xảy ra cả.',
    defog: 'Giảm 1 bậc Né Tránh của mục tiêu; xóa bẫy sân hai bên, Địa hình và màn chắn của đối thủ.',
    rapidspin: 'Tăng 1 bậc Tốc Độ sau khi đánh; xóa bẫy sân phe mình, trói buộc và Hạt Ký Sinh.',
    brickbreak: 'Phá hủy Tường Phản Xạ, Màn Ánh Sáng và Màn Cực Quang của đối thủ trước khi gây sát thương.',
    psychicfangs: 'Phá hủy Tường Phản Xạ, Màn Ánh Sáng và Màn Cực Quang của đối thủ trước khi gây sát thương.',
    return: 'Độ thân thiết càng cao, uy lực càng lớn.', frustration: 'Độ thân thiết càng thấp, uy lực càng lớn.',
    lowkick: 'Mục tiêu càng nặng, uy lực càng lớn (20–120).', grassknot: 'Mục tiêu càng nặng, uy lực càng lớn (20–120).',
    heavyslam: 'Bản thân nặng hơn mục tiêu càng nhiều, uy lực càng lớn (40–120).', heatcrash: 'Bản thân nặng hơn mục tiêu càng nhiều, uy lực càng lớn (40–120).',
    gyroball: 'Tốc Độ chậm hơn mục tiêu càng nhiều, uy lực càng lớn (tối đa 150).', electroball: 'Tốc Độ nhanh hơn mục tiêu càng nhiều, uy lực càng lớn (40–150).',
    flail: 'Tỷ lệ HP còn lại càng thấp, uy lực càng lớn (20–200).', reversal: 'Tỷ lệ HP còn lại càng thấp, uy lực càng lớn (20–200).',
    present: 'Đánh ngẫu nhiên uy lực 40, 80 hoặc 120; đôi khi lại hồi HP cho mục tiêu.',
    seismictoss: user => `Gây sát thương cố định bằng cấp độ bản thân${user?.level ? ` (${user.level} HP)` : ''}.`,
    nightshade: user => `Gây sát thương cố định bằng cấp độ bản thân${user?.level ? ` (${user.level} HP)` : ''}.`,
    sonicboom: 'Gây cố định 20 sát thương.', dragonrage: 'Gây cố định 40 sát thương.',
    superfang: 'Cắt giảm 50% HP hiện tại của mục tiêu.', naturesmadness: 'Cắt giảm 50% HP hiện tại của mục tiêu.',
    endeavor: 'Nếu HP mục tiêu cao hơn bản thân, giảm HP mục tiêu xuống bằng HP mình.',
    finalgambit: 'Gây sát thương bằng HP hiện tại của bản thân rồi tự ngất.',
    psywave: 'Gây sát thương ngẫu nhiên từ 0.5 đến 1.5 lần cấp độ bản thân.',
    trickroom: 'Trong 5 lượt, Pokémon chậm hơn sẽ hành động trước. Dùng lại để hủy.',
    gravity: 'Tăng Trọng Lực trong 5 lượt: chiêu dễ trúng hơn, Pokémon hệ Bay/Lơ Lửng bị kéo xuống đất.',
    naturepower: 'Mượn sức mạnh môi trường để biến thành chiêu khác nhau tùy Địa hình.',
  };

  function setDesc(d) { DESC = d && typeof d === 'object' ? d : {}; }
  function descOf(move, baseId) {
    const ids = [move?.id, baseId || move?._baseId, String(move?.id || '').startsWith('hiddenpower') ? 'hiddenpower' : ''].filter(Boolean);
    for (const id of ids) {
      if (Object.prototype.hasOwnProperty.call(DESC, id) && typeof DESC[id] === 'string' && DESC[id]) return DESC[id];
      if (EXTRA_DESC[id]) return EXTRA_DESC[id];
    }
    return '';
  }
  const frac = value => {
    if (!Array.isArray(value) || !value[1]) return '';
    const [a, b] = value;
    return a === b ? 'toàn bộ' : `${a}/${b}`;
  };
  function boostText(boosts, who) {
    const groups = {};
    for (const [stat, amount] of Object.entries(boosts || {})) {
      if (!amount || !STAT_ZH[stat]) continue;
      (groups[amount] ||= []).push(STAT_ZH[stat]);
    }
    return Object.entries(groups).map(([amount, names]) => `${+amount > 0 ? 'Tăng' : 'Giảm'} ${names.join(', ')} của ${who} ${Math.abs(+amount)} bậc`).join('; ');
  }
  function statusText(status) { return status === 'slp' ? 'Ngủ' : STATUS_ZH[status] || ''; }
  function effectLines(move, user) {
    const lines = [], notes = [], warns = [];
    const id = move.id || '', detail = DETAIL[id] || EXTRA_DESC[id];
    if (detail) {
      lines.push(typeof detail === 'function' ? detail(user) : detail);
    } else {
      if (move.priority > 0) lines.push('Chiêu ưu tiên, thường ra đòn trước chiêu thông thường.');
      if (move.priority < 0) lines.push('Thường ra đòn sau chiêu thông thường.');
      if (move.willCrit) lines.push('Luôn đánh trúng chí mạng.');
      else if (move.critRatio >= 2) lines.push('Tỷ lệ chí mạng cao.');
      if (move.multihit) {
        if (Array.isArray(move.multihit)) lines.push(`Đánh liên tiếp ${move.multihit[0]}–${move.multihit[1]} lần trong 1 lượt.`);
        else if (move.multiaccuracy) lines.push(`Đánh liên tiếp tối đa ${move.multihit} lần, mỗi đòn đều tính chính xác riêng.`);
        else lines.push(`Đánh liên tiếp ${move.multihit} lần trong 1 lượt.`);
      }
      if (move.drain) lines.push(`Hồi HP bằng ${frac(move.drain)} sát thương gây ra.`);
      if (move.recoil) lines.push(`Bản thân chịu sát thương phản lực bằng ${frac(move.recoil)} sát thương gây ra.`);
      if (move.heal) lines.push(`Hồi ${frac(move.heal)} HP tối đa của bản thân.`);
      if (move.ohko) lines.push('Nhất kích tất sát: đánh gục mục tiêu ngay khi trúng; vô hiệu với mục tiêu cấp cao hơn.');
      if (move.selfdestruct === 'always' || move.selfdestruct === 'ifHit') lines.push(move.selfdestruct === 'always' ? 'Bản thân sẽ ngất sau khi dùng.' : 'Bản thân sẽ ngất sau khi đánh trúng.');
      const who = ['self', 'allies', 'allySide', 'allyTeam'].includes(move.target) ? 'bản thân' : 'mục tiêu';
      if (move.status && statusText(move.status)) lines.push(`Khiến ${who} rơi vào trạng thái ${statusText(move.status)}.`);
      if (move.boosts) { const s = boostText(move.boosts, who); if (s) lines.push(s + '.'); }
      if (move.self?.boosts) { const s = boostText(move.self.boosts, 'bản thân'); if (s) lines.push('Sau khi dùng: ' + s + '.'); }
      for (const secondary of move.secondaries || (move.secondary ? [move.secondary] : [])) {
        if (!secondary) continue;
        const pre = (secondary.chance ?? 100) >= 100 ? 'Khi trúng, ' : `Khi trúng có ${secondary.chance}% tỷ lệ `;
        if (secondary.status && statusText(secondary.status)) lines.push(`${pre}khiến mục tiêu bị ${statusText(secondary.status)}.`);
        if (secondary.volatileStatus === 'flinch') lines.push(`${pre}khiến mục tiêu chùn bước (mất lượt nếu chưa hành động).`);
        if (secondary.volatileStatus === 'confusion') lines.push(`${pre}khiến mục tiêu bị Hỗn Loạn.`);
        if (secondary.boosts) { const s = boostText(secondary.boosts, 'mục tiêu'); if (s) lines.push(pre + s + '.'); }
        if (secondary.self?.boosts) { const s = boostText(secondary.self.boosts, 'bản thân'); if (s) lines.push(pre + s + '.'); }
      }
      if (move.volatileStatus === 'confusion') lines.push('Khiến mục tiêu Hỗn Loạn; khi hỗn loạn có tỷ lệ tự đánh bản thân.');
      if (move.weather && WEATHER_ZH[String(move.weather).toLowerCase()]) lines.push(`Đổi thời tiết sang ${WEATHER_ZH[String(move.weather).toLowerCase()]}.`);
      if (move.terrain && TERRAIN_ZH[String(move.terrain).toLowerCase()]) lines.push(`Đổi địa hình sang ${TERRAIN_ZH[String(move.terrain).toLowerCase()]}.`);
      if (SIDE_ZH[move.sideCondition]) lines.push(SIDE_ZH[move.sideCondition]);
    }
    if (move._isZ && !Z_IDS.has(id)) notes.push('Chiêu Z: mỗi đội chỉ kích hoạt 1 lần mỗi trận.');
    if (move._isMax) notes.push('Chiêu Dynamax: tiêu hao PP của chiêu gốc.');
    if (!lines.length && !descOf(move)) lines.push(move.category === 'Status' ? 'Tạo hiệu ứng hỗ trợ khi sử dụng.' : 'Gây sát thương lên mục tiêu.');
    return { lines: [...new Set(lines.filter(Boolean))], notes, warns };
  }

  // 只展示调用方提供的只读预览；不接回旧的近似伤害算法。
  function matchup(_move, ctx = {}) { return Array.isArray(ctx.damagePreviews) ? ctx.damagePreviews : null; }
  function describe(move, ctx = {}) {
    const { user = null, baseMove = null } = ctx;
    const zhType = ctx.zhType || (t => TYPE_ZH[t] || 'Chưa rõ');
    const zhCat = ctx.zhCat || (c => CAT_ZH[c] || 'Biến Hóa');
    const ppm = baseMove || move;
    const genericPower = (Z_IDS.has(move.id) && move.basePower === 1) || ((move.isMax || String(move.id).startsWith('gmax') || String(move.id).startsWith('max')) && move.basePower === 10);
    const rows = [
      ['Hệ', zhType(move.type)], ['Loại', zhCat(move.category)],
      ['Uy lực', genericPower ? 'Theo chiêu gốc' : move.basePower ? String(move.basePower) : move.category === 'Status' ? '—' : 'Theo hiệu ứng'],
      ['Chính xác', move.accuracy === true || move.accuracy == null ? move.category === 'Status' ? '—' : 'Tất trúng' : move.accuracy + '%'],
      ['PP', ppm.id === 'struggle' ? '—' : `${ppm.ppLeft ?? ppm.pp}/${ppm.pp}`],
      ['Ưu tiên', move.priority ? (move.priority > 0 ? '+' : '') + move.priority : '0'],
      ['Mục tiêu', TARGET_ZH[move.target] || 'Tùy hiệu ứng chiêu'],
    ];
    const fx = effectLines(move, user), desc = descOf(move, baseMove?.id);
    return {
      name: ctx.name || global.PKMShowdownText?.moves?.[move.id]?.name || move.name || 'Chiêu chưa đặt tên',
      type: move.type, category: move.category, rows, desc,
      effects: fx.lines.filter(line => line !== desc), notes: fx.notes, warns: fx.warns,
      matchup: matchup(move, ctx), foeName: ctx.foeName || ctx.foe?.name || '',
    };
  }
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function damageHtml(previews) {
    const P = global.PKMDamagePreview;
    if (!P || !previews?.length) return '';
    return `<section class="mi-sec mi-matchup"><h4>Ước tính sát thương · Tham khảo giữ máu</h4>` + previews.map(({label,info}) => {
      const n = info.normal, c = info.critical;
      const row = (key,value) => `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`;
      return `<div class="mi-damage-target" data-risk="${esc(info.risk)}"><h5>${esc(label)}${n ? ` <small>Hiện tại ${esc(info.hp)} / ${esc(info.maxHp)}</small>` : ''}</h5>`
        + (n ? `<dl class="mi-damage-rows">${row(n.critical ? 'Sát thương (có chí mạng)' : 'Sát thương dự kiến', P.span(n.min,n.max) + ' HP')}${row('HP còn lại sau đòn', P.span(n.remainingMin,n.remainingMax) + ' / ' + info.maxHp)}${c ? row('Sát thương chí mạng',P.span(c.min,c.max) + ' HP') + row('HP còn lại nếu chí mạng', P.span(c.remainingMin,c.remainingMax) + ' / ' + info.maxHp) : ''}</dl><p class="mi-damage-verdict">${esc(P.caution(info))}</p>` : `<p>${esc(info.text)}</p>`)
        + (info.notes?.length ? `<ul>${info.notes.map(note=>`<li>${esc(note)}</li>`).join('')}</ul>` : '') + '</div>';
    }).join('') + `<p class="mi-damage-assumptions">${esc(previews.find(p=>p.info.assumptions)?.info.assumptions || 'Các chiêu không thể ước tính cố định sẽ không hiển thị là 0 sát thương.')}</p></section>`;
  }
  function html(info) {
    const li = arr => arr.map(x => `<li>${esc(x)}</li>`).join('');
    return `<header class="mi-head"><span class="mi-name">${esc(info.name)}</span><span class="mi-type">${esc(info.rows[0][1])}</span><span class="mi-cat cat-${esc(String(info.category).toLowerCase())}">${esc(info.rows[1][1])}</span></header>`
      + `<dl class="mi-rows">${info.rows.slice(2).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`
      + damageHtml(info.matchup)
      + (info.desc ? `<p class="mi-desc">${esc(info.desc)}</p>` : '')
      + (info.effects.length ? `<section class="mi-sec"><h4>Hiệu ứng</h4><ul>${li(info.effects)}</ul></section>` : '')
      + (info.notes.length ? `<section class="mi-sec mi-notes"><h4>Lưu ý sử dụng</h4><ul>${li(info.notes)}</ul></section>` : '');
  }
  function tooltip(info) {
    return [`${info.name}（${info.rows[0][1]}·${info.rows[1][1]}）`, info.desc || info.effects.join('；'), ...(info.matchup || []).map(p => `${p.label}：${global.PKMDamagePreview?.summary(p.info) || p.info.text} ${global.PKMDamagePreview?.caution(p.info) || ''}`), 'Nhấn giữ hoặc bấm ⓘ để xem chi tiết'].filter(Boolean).join('\n');
  }
  global.PKMMoveInfo = { version: VERSION, setDesc, describe, html, tooltip, effectLines, matchup, _desc: () => DESC };
})(typeof window !== 'undefined' ? window : globalThis);
