/* Date-keyed worldbook scene scheduling plus non-blocking chronology helpers. */
(function(root){'use strict';
  const _viPlotSt=s=>{const x=String(s||'').trim().toLowerCase();if(['hoàn thành','xong','completed','done'].includes(x))return '完成';if(['bỏ qua','skip','skipped'].includes(x))return '跳过';if(['hoàn thành nút','xong nút','xong mốc','node done'].includes(x))return '节点完成';if(['đang tiến hành','đang diễn ra','in progress'].includes(x))return '进行中';return s;};
  const PLOT_RE = /([A-Z]{2,3}\d{2,3})\s*[｜|]\s*(?:节点|Nút|Mốc|Node)?\s*(\d+)\s*[｜|]\s*(进行中|节点完成|完成|跳过|Đang tiến hành|Đang diễn ra|Hoàn thành nút|Xong nút|Xong mốc|Hoàn thành|Bỏ qua)/i;
  const FREE_RE = /自由\s*[｜|]\s*节点\s*0\s*[｜|]\s*进行中/;
  // The story has numbered fictional years, not a real-world epoch. To retain
  // the existing day arithmetic, numbered year 3 is the first leap year
  // (year N ≡ N+1 under 4/100/400). The compressed 1997–1998 chain has no Feb 29.
  // This is an explicit clock convention, not a claim about real history.
  const CALENDAR='story-calendar-year3-leap-v1';
  const leap=y=>{const n=y+1;return n%4===0&&(n%100!==0||n%400===0);};
  // 故事第1年 = 1997年。旧存档的“第N年”继续可读，新文本统一写公历年份。
  const BASE_YEAR=1996;
  const DATE_RE=/(?:第\s*(\d+)\s*年|((?:19|20)\d{2})\s*年)\s*(\d+)\s*月\s*(\d+)\s*日(?:\s*(\d{1,2})[:：](\d{2}))?/;
  const DATE_RE_G=new RegExp(DATE_RE.source,'g');
  const finiteMinute=v=>v!==null&&v!==undefined&&v!==''&&Number.isSafeInteger(Number(v))?Number(v):null;
  function date(text) {
    const m=String(text||'').match(DATE_RE);
    if(!m)return null;
    const y=m[1]!==undefined?Number(m[1]):Number(m[2])-BASE_YEAR,[mo,d]=m.slice(3,5).map(Number),hasTime=m[5]!==undefined,h=hasTime?Number(m[5]):0,mi=hasTime?Number(m[6]):0;
    if(!Number.isSafeInteger(y)||y<1||y>1000000||mo<1||mo>12||d<1||h>23||mi>59)return null;
    const lengths=[31,leap(y)?29:28,31,30,31,30,31,31,30,31,30,31];
    if(d>lengths[mo-1])return null;
    const priorYears=(y-1)*365+Math.floor(y/4)-Math.floor(y/100)+Math.floor(y/400);
    const day=priorYears+lengths.slice(0,mo-1).reduce((a,b)=>a+b,0)+d,minute=day*1440+h*60+mi;
    return {y,year:BASE_YEAR+y,mo,d,h,mi,day,minute,hasTime,text:`${BASE_YEAR+y}年 ${mo}月${d}日${hasTime?` ${String(h).padStart(2,'0')}:${String(mi).padStart(2,'0')}`:''}`};
  }
  // v5 persisted a synthetic 31-day-per-month minute count. Decode its
  // calendar labels first; never treat that number as the new clock directly.
  // A fictitious/invalid legacy day cannot safely be inferred and returns null.
  function legacyMinute(value){
    const n=finiteMinute(value);if(n===null||n<1440)return null;
    const day=Math.floor(n/1440),tod=n-day*1440,z=day-1;
    const y=Math.floor(z/372)+1,mo=Math.floor((z%372)/31)+1,d=z%31+1;
    return date(`第${y}年 ${mo}月${d}日 ${String(Math.floor(tod/60)).padStart(2,'0')}:${String(tod%60).padStart(2,'0')}`)?.minute??null;
  }
  function repelDeadline(repel){
    if(!repel||typeof repel!=='object')return null;
    const end=finiteMinute(repel.expiresAtGameMinute);if(end===null)return null;
    if(repel.gameClock===CALENDAR)return {start:finiteMinute(repel.startedAtGameMinute),expires:end};
    if(repel.gameClock)return null; // unknown or explicitly unresolved version
    const rawStart=finiteMinute(repel.startedAtGameMinute),start=rawStart===null?end-1440:rawStart,duration=end-start;
    if(!Number.isSafeInteger(duration)||duration<=0||duration>7*1440)return null;
    const converted=legacyMinute(start);if(converted===null)return null;
    return {start:converted,expires:converted+duration};
  }
  function makeEvents(entries){
    const list=[], stages={}, seen=new Set();
    for(const e of entries||[]){
      const keys=e.keys||e.key||[], secondary=e.secondary_keys||e.keysecondary||[];
      const legacyEvent=keys.find(k=>/^EVT_/.test(String(k)));
      const commentId=(String(e.comment||'').match(/(?:事件详情|特别事件)·([A-Z]{2,3}\d{2,3})/)||[])[1];
      const keyedId=secondary.find(k=>/^(?:EP|SP|MOV)\d{2,3}$/.test(String(k)));
      const eventId=commentId||keyedId||(legacyEvent?String(legacyEvent).slice(4):'');
      const stg=keys.find(k=>/^STAGE_\d+/.test(String(k)));
      if(eventId){
        if(seen.has(eventId))continue;seen.add(eventId);
        const content=String(e.content||''),dateKeys=[...new Set(keys.map(k=>date(String(k))?.text).filter(Boolean))],line=(content.match(/(?:^|\n)-\s*时间[:：]\s*([^\n]+)/)||[])[1]||'';
        const dates=[...line.matchAll(DATE_RE_G)].map(m=>date(m[0])).filter(Boolean);
        const start=dates[0]||null, end=dates.length>1?dates[1]:null;
        const block=(content.split(/\n- 节点[:：]\s*\n/)[1]||'').split(/\n\s*介入点[：:]|\n- 对战机会|\n- 收尾|\n- 涉及角色|\n<\/Plot_Event>/)[0];
        const nodes=block?block.split(/\n(?=\s{2}\d+\.\s)/).map(t=>t.trim()).filter(Boolean):[];
        // SP03 is a flexible preparation window; its uploaded start/end dates do not force a first-day launch.
        const flexibleStart=eventId==='SP03' && !!end;
        const lastStart=flexibleStart?(end.hasTime?end.minute:end.day*1440+1439):(start?(start.hasTime?start.minute:start.day*1440+1439):Infinity);
        const finish=end?(end.hasTime?end.minute:end.day*1440+1439):Infinity;
        list.push({id:eventId,title:String(e.comment||'').split('｜').slice(1).join('｜')||eventId,content,sourceComment:String(e.comment||''),dateKeys,
          stage:(content.match(/阶段[:：]\s*(S\d+[^\n]*)/)||[])[1]||'', date:start, endDate:end,
          startMinute:start?.minute??-Infinity, lastStartMinute:lastStart, endMinute:finish, flexibleStart,
          dateLabel:line, nodes:nodes.length?nodes:['（全事件）'],
          hook:(content.match(/介入点[：:]\s*([^\n]+)/)||[])[1]||'',battle:(content.match(/对战机会[:：]\s*([^\n]+)/)||[])[1]||'',ord:list.length});
      }else if(stg){const n='S'+Number(stg.slice(6));(stages[n]||=[]).push({comment:e.comment,content:String(e.content||'')});}
    }
    list.sort((a,b)=>((a.date?.day??Infinity)-(b.date?.day??Infinity))||(a.ord-b.ord));
    return {list,stages};
  }
  // 主线调度（参考“待推进事件”队首机制）：事件按时间线首尾相接成一条链。
  // - 上一个事件完成（或玩家明确放弃=跳过）后，下一个事件立即成为队首；
  // - 队首未到预定时间：交给正文在场景空闲时快进到该时刻开演；已到/已过：照常开演，不跳过、不倒填；
  // - 进行中的事件按节点推进；节点有跨日开放时间且未到时，同样由正文快进。
  // 只生成提示，不拦截、不改写回复。
  function schedule(book,states,timeText,world={}){
    const list=Array.isArray(book)?book:(book?.list||[]);if(!list.length)return null;
    // 沙盒模式：关闭全部主线事件，不排队首、不快进。
    if(isSandbox(states,world))return {kind:'sandbox',mode:'沙盒模式',clock:date(timeText)?.text||''};
    const now=date(timeText),index=Object.fromEntries(list.map((e,i)=>[e.id,i]));
    let last=null;
    for(const st of states||[]){
      const m=String(st?.剧情||'').match(PLOT_RE);
      if(m&&index[m[1]]!==undefined)last={id:m[1],node:Number(m[2]),status:m[3]};
    }
    if(!last&&world?.event&&index[String(world.event)]!==undefined)
      last={id:String(world.event),node:Number(world.node)||1,status:(s=>{const x=String(s||'').trim().toLowerCase();if(['hoàn thành','xong','completed','done'].includes(x))return '完成';if(['bỏ qua','skip','skipped'].includes(x))return '跳过';if(['hoàn thành nút','xong nút','xong mốc','node done'].includes(x))return '节点完成';if(['đang tiến hành','đang diễn ra','in progress'].includes(x))return '进行中';return s||'进行中';})(world.nodeStatus)};
    const totalOf=e=>Math.max(1,Array.isArray(e?.nodes)&&e.nodes.length?e.nodes.length:1);
    const sceneOf=(e,n)=>{const t=e.nodes?.[n-1];return t&&t!=='（全事件）'?t:e.content;};
    let i=0,node=1,active=false;
    if(last){
      const cur=list[index[last.id]],total=totalOf(cur);
      const done=last.status==='完成'||last.status==='跳过'||(last.status==='节点完成'&&last.node>=total);
      if(done)i=index[last.id]+1;
      else{i=index[last.id];active=true;node=Math.max(1,Math.min(total,(Number(last.node)||1)+(last.status==='节点完成'?1:0)));}
    }
    const clock=now?.text||'';
    if(i>=list.length)return {kind:'finished',clock,previous:last?list[index[last.id]]:null};
    const event=list[i],total=totalOf(event),next=list[i+1]||null;
    const location=((event.content.match(/主要地点[:：]\s*([^\n]+)/)||[])[1]||'').trim();
    const base={event,node,total,location,stage:event.stage,clock,next,previous:last&&!active?list[index[last.id]]:null};
    if(active){
      const open=nodeMinimum(NODE_OPEN,event.id,node);
      const wait=now&&open&&now.minute<open.minute?open:null;
      return {...base,kind:'active',scene:sceneOf(event,node),nextScene:node<total?sceneOf(event,node+1):'',wait,waitMinutes:wait?wait.minute-now.minute:0,reason:wait?'node-wait':'continue-active'};
    }
    const target=event.date;
    const upcoming=!!(now&&target&&now.minute<event.startMinute);
    return {...base,kind:upcoming?'upcoming':'start',scene:sceneOf(event,1),nextScene:total>1?sceneOf(event,2):'',
      target,waitMinutes:upcoming?event.startMinute-now.minute:0,late:!!(now&&now.minute>event.lastStartMinute),
      reason:upcoming?'fast-forward':(now?'due':'no-clock')};
  }
  function isSandbox(states,world){
    if(/沙盒/.test(String(world?.mode||'')))return true;
    for(let k=(states||[]).length-1;k>=0;k--){const m=String(states[k]?.模式||'');if(m)return /沙盒/.test(m);}
    return false;
  }
  // 兼容旧接口名：桥接器早期版本调用 dateActivation。
  function dateActivation(book,states,timeText,world={}){
    const plan=schedule(book,states,timeText,world);
    return plan&&plan.kind!=='finished'&&plan.kind!=='sandbox'?plan:null;
  }
  // The old EP013 bundled its farewell into node 4. A recorded whole-event
  // completion remains complete after the five-node text revision; interpret only,
  // never rewrite chat messages, timestamps or saved progress.
  function progressNode(event,node,status){
    const n=Number(node);
    return event?.id==='EP013'&&event.nodes?.length===5&&n===4&&status==='完成'?5:n;
  }
  function position(book,states,world={},timeText='',opts={}){
    const list=book?.list||[];if(!list.length)return null;
    const index=Object.fromEntries(list.map((e,i)=>[e.id,i]));
    let last=null,freeTail=false,latest=null,sequenceConflict=opts.strictHistory?inspectHistory(list,states,opts.initialWorld||{}):'',sequenceWarning='';
    for(const st of states||[]){
      if(!st)continue; latest=st;
      const g=String(st.剧情||''),m=g.match(PLOT_RE);
      if(m&&index[m[1]]!==undefined){
        const skip=_viPlotSt(m[3])==='跳过',cur={id:m[1],node:skip?list[index[m[1]]].nodes.length:progressNode(list[index[m[1]]],m[2],_viPlotSt(m[3])),status:skip?'完成':_viPlotSt(m[3]),bodyPresent:skip?true:st.__plotBodyPresent};
        if(last&&!sequenceConflict){
          const a=index[last.id],b=index[cur.id],total=list[a].nodes.length;
          if(last.status==='跳过')sequenceConflict=`Bản ghi cũ đánh dấu ${last.id} là đã bỏ qua, không thể coi là đã xảy ra.`;
          else if(['完成','节点完成'].includes(last.status)&&last.bodyPresent===false)sequenceConflict=`Bản ghi cũ thiếu nội dung chính văn để đối chiếu, không thể chỉ dựa vào nhãn hoàn thành của ${last.id} để đẩy tiến độ.`;
          else if(b===a){
            const expected=last.status==='节点完成'&&last.node<total?last.node+1:last.node;
            if(last.status==='完成'||cur.node<expected)sequenceConflict=`Bản ghi cũ nhảy từ ${last.id} mốc ${last.node} (${last.status}) sang mốc ${cur.node}, vui lòng kiểm tra lại.`;
            else if(cur.node>expected)sequenceWarning=`Bản ghi cốt truyện tiến từ ${last.id} mốc ${last.node} lên mốc ${cur.node}; tiếp nối theo mốc sau, các mốc giữa không ghi bù hoàn thành riêng.`;
          }else if(b!==a+1||last.status!=='完成'||last.node!==total)
            sequenceConflict=`Bản ghi cũ nhảy từ ${last.id} mốc ${last.node} sang ${cur.id} mốc ${cur.node}, chưa chứng minh các mốc trước đã hoàn thành đúng thứ tự.`;
          else if(cur.node!==1)sequenceConflict=`${cur.id} không thể bắt đầu từ mốc ${cur.node}, vui lòng kiểm tra bản ghi cũ.`;
        }
        last=cur;freeTail=false;
      }
      else if(FREE_RE.test(g)||/自由/.test(g))freeTail=true;
    }
    // A legacy snapshot is only used if the selected chat contains no explicit plot progress.
    if(!last&&world.event&&index[world.event]!==undefined){
      last={id:world.event,node:progressNode(list[index[world.event]],Number(world.node)||1,(s=>{const x=String(s||'').trim().toLowerCase();if(['hoàn thành','xong','completed','done'].includes(x))return '完成';if(['bỏ qua','skip','skipped'].includes(x))return '跳过';if(['hoàn thành nút','xong nút','xong mốc','node done'].includes(x))return '节点完成';if(['đang tiến hành','đang diễn ra','in progress'].includes(x))return '进行中';return s||'进行中';})(world.nodeStatus)),status:(s=>{const x=String(s||'').trim().toLowerCase();if(['hoàn thành','xong','completed','done'].includes(x))return '完成';if(['bỏ qua','skip','skipped'].includes(x))return '跳过';if(['hoàn thành nút','xong nút','xong mốc','node done'].includes(x))return '节点完成';if(['đang tiến hành','đang diễn ra','in progress'].includes(x))return '进行中';return s||'进行中';})(world.nodeStatus)};
      // The world snapshot is the save's authoritative record. Use it as the anchor
      // without requiring the visible chat to contain the full history from EP001;
      // old/compressed chats legitimately start mid-story.
    }
    let i=last?index[last.id]:index.EP001??0,node=1,note='',started=false,historyConflict=sequenceConflict;
    if(last){
      started=true;node=last.node;
      const priorTotal=list[i].nodes.length;
      if(!Number.isInteger(node)||node<1||node>priorTotal)
        historyConflict ||= `Mốc ${node} của ${last.id} trong bản ghi cũ vượt quá phạm vi (1—${priorTotal}), chưa tự động đẩy tiến độ.`;
      else if(last.status==='跳过')
        historyConflict ||= `Bản ghi cũ đánh dấu ${last.id} là đã bỏ qua; hệ thống dự phòng không thể suy đoán chắc chắn đội hình kế tiếp.`;
      else if(['完成','节点完成'].includes(last.status)&&last.bodyPresent===false)
        historyConflict ||= `Bản ghi cũ chỉ đánh dấu ${last.id} mốc ${node} hoàn thành nhưng không có chính văn đối chiếu; chưa tự động đẩy tiến độ.`;
      else if(last.status==='完成'&&node!==priorTotal)
        historyConflict ||= `Bản ghi cũ đánh dấu hoàn thành cả sự kiện ngay tại ${last.id} mốc ${node}/${priorTotal}; chưa tự động đẩy tiến độ.`;
      else if(last.status==='完成'&&!historyConflict){i++;node=1;started=false;}
      else if(last.status==='节点完成'&&!historyConflict){
        if(node<priorTotal)node++;
        else note='Mốc cuối mới chỉ ghi “Hoàn thành mốc”, chưa ghi hoàn thành toàn sự kiện; hãy khép lại thực tế rồi đánh dấu “Hoàn thành”.';
      }
    }
    const mode=latest?.模式||world.mode||'同行模式';
    if(i>=list.length)return{finished:true,mode};
    let curI=i,curNode=node;
    const curEvent=list[curI],curTotal=curEvent.nodes.length;
    if(!Number.isInteger(curNode)||curNode<1||curNode>curTotal){note=`Mốc ${curNode} trong lịch sử vượt quá phạm vi của ${curEvent.id} (1—${curTotal}); giữ nguyên bản ghi cũ, vui lòng tự kiểm tra.`;curNode=Math.max(1,Math.min(curTotal,Number(curNode)||1));}
    const now=date(timeText||latest?.时间||world.time);
    // Compute the original event's boundary first; the advancement check below uses it.
    const nextOrig=list[curI+1]||null;
    const limitOrig=Math.min(curEvent.endMinute,nextOrig?.lastStartMinute??Infinity);
    // If the recorded time has moved into a later event's window while the current
    // event is still marked in-progress, advance the anchor to that later event. The
    // timeline itself is the evidence; this follows the clock and does not fabricate
    // unseen story or claim the skipped event was completed in detail.
    if(!historyConflict&&now&&started&&now.minute>limitOrig){
      let adv=null;
      for(let k=curI+1;k<list.length;k++){
        const e2=list[k];
        if(now.minute>=e2.startMinute&&now.minute<=Math.min(e2.endMinute,list[k+1]?.lastStartMinute??Infinity)){adv=k;break;}
        if(now.minute<e2.startMinute)break;
      }
      if(adv!==null){
        const old=curEvent;
        curI=adv;curNode=1;
        // The recorded time sits inside the new event's window, which is itself the
        // evidence that the event has begun; do not demand a separate onset record.
        started=true;
        note=`Thời gian bản ghi cũ đã bước vào khung của ${list[adv].id}, tiếp tục theo dòng thời gian từ ${list[adv].id} mốc 1; không viết bù chính văn trước đó của ${old.id}.`;
      }
    }
    i=curI;node=curNode;
    const event=list[i],total=event.nodes.length,next=list[i+1]||null;
    if(!note&&sequenceWarning&&last?.id===event.id)note=sequenceWarning;
    // If no end time was supplied, do not invent one. The next event's start window is the latest safe boundary.
    const limit=Math.min(event.endMinute,next?.lastStartMinute??Infinity);
    const notBefore=!!now&&now.minute<event.startMinute&&!started;
    const nodeOpen=nodeMinimum(NODE_OPEN,event.id,node);
    const nodeNotBefore=!!now&&!!nodeOpen&&now.minute<nodeOpen.minute;
    let conflict=historyConflict;
    if(!conflict&&now&&!started&&now.minute>event.lastStartMinute)
      conflict=`Khung thời gian bắt đầu cố định của ${event.id} (${event.dateLabel}) đã qua, nhưng bản ghi hiện tại chưa chứng minh sự kiện đã bắt đầu.`;
    else if(!conflict&&now&&started&&now.minute<event.startMinute)
      conflict=`Bản ghi hiện tại cho biết ${event.id} đã bắt đầu, nhưng thời gian chính văn sớm hơn ngày cố định ${event.dateLabel}.`;
    else if(!conflict&&now&&started&&now.minute>limit)
      conflict=`${event.id} chưa hoàn thành, nhưng thời gian chính văn đã vượt quá phạm vi sự kiện này hoặc khung bắt đầu của sự kiện kế tiếp.`;
    return {event,node,total,nodeText:event.nodes[node-1]||'',note,started,notBefore,nodeNotBefore,nodeOpen,free:freeTail&&(notBefore||nodeNotBefore),mode,now,next,limit,conflict,index:i};
  }
  // Only directly stated, unambiguous cross-day facts are machine checked.
  // Other prose chronology remains a prompt constraint and cannot be semantically proven by this module.
  // Dates below follow the user-confirmed 2026-11-18 adjusted story timeline.
  // EP013 now has five nodes: the next-morning departure is node 5, not node 4.
  // These are earliest planned-day hints only; late scenes still follow actual narrative cross-days.
  const NODE_OPEN={
    EP005:{4:"1997年 5月28日 00:00"},
    EP013:{5:"1997年 6月12日 00:00"},
    EP033:{4:"1997年 7月22日 00:00"},
    EP084:{2:"1997年 10月21日 00:00"},
    EP109:{2:"1997年 11月19日 00:00"},
    EP112:{2:"1997年 11月22日 10:00"},
    EP113:{1:"1997年 11月22日 10:00"},
    EP128:{2:"1997年 12月6日 00:00"},
    EP165:{2:"1998年 1月11日 00:00"},
    EP199:{2:"1998年 2月13日 00:00"},
    EP273:{2:"1998年 5月6日 00:00"},
    EP275:{2:"1998年 5月11日 00:00"},
    MOV04:{3:"1998年 2月21日 00:00"}
  };
  const NODE_FINISH={
    EP002:{4:"1997年 5月23日 00:00"},
    EP003:{2:"1997年 5月24日 00:00"},
    EP004:{4:"1997年 5月26日 00:00"},
    EP011:{2:"1997年 6月8日 00:00"},
    EP013:{5:"1997年 6月12日 00:00"},
    EP014:{2:"1997年 6月14日 00:00"},
    EP020:{2:"1997年 6月26日 00:00",4:"1997年 6月28日 00:00"},
    EP023:{3:"1997年 7月3日 00:00"},
    EP033:{3:"1997年 7月22日 00:00"},
    SP02:{3:"1997年 8月4日 00:00"},
    EP050:{2:"1997年 8月27日 00:00"},
    EP075:{2:"1997年 10月8日 00:00"},
    EP077:{4:"1997年 10月10日 00:00"},
    EP079:{3:"1997年 10月13日 00:00"},
    EP084:{1:"1997年 10月21日 00:00"},
    EP096:{1:"1997年 11月3日 00:00"},
    EP097:{1:"1997年 11月4日 00:00"},
    EP099:{2:"1997年 11月6日 00:00"},
    EP101:{2:"1997年 11月8日 00:00"},
    EP102:{1:"1997年 11月9日 00:00"},
    EP104:{2:"1997年 11月12日 00:00"},
    EP105:{2:"1997年 11月13日 00:00"},
    EP106:{2:"1997年 11月14日 00:00"},
    EP112:{1:"1997年 11月22日 10:00"},
    EP117:{2:"1997年 11月25日 00:00"},
    EP123:{1:"1997年 12月1日 00:00"},
    EP124:{1:"1997年 12月2日 00:00"},
    EP125:{1:"1997年 12月3日 00:00"},
    EP126:{1:"1997年 12月4日 00:00"},
    EP127:{1:"1997年 12月5日 00:00"},
    EP130:{1:"1997年 12月8日 00:00"},
    EP135:{1:"1997年 12月12日 00:00"},
    EP136:{1:"1997年 12月13日 00:00"},
    EP137:{1:"1997年 12月14日 00:00"},
    EP140:{1:"1997年 12月17日 00:00"},
    EP151:{1:"1997年 12月26日 00:00"},
    EP153:{1:"1997年 12月28日 00:00"},
    EP154:{1:"1997年 12月29日 00:00"},
    EP156:{1:"1998年 1月2日 00:00"},
    EP160:{1:"1998年 1月6日 00:00"},
    EP167:{1:"1998年 1月13日 00:00"},
    EP172:{2:"1998年 1月18日 00:00"},
    EP176:{1:"1998年 1月22日 00:00"},
    EP177:{2:"1998年 1月23日 00:00"},
    EP179:{1:"1998年 1月25日 00:00"},
    EP187:{1:"1998年 2月1日 00:00"},
    EP194:{2:"1998年 2月8日 00:00"},
    EP199:{1:"1998年 2月13日 00:00"},
    EP205:{1:"1998年 2月20日 00:00"},
    EP212:{1:"1998年 3月1日 00:00"},
    EP213:{1:"1998年 3月2日 00:00"},
    EP216:{1:"1998年 3月5日 00:00"},
    EP217:{1:"1998年 3月6日 00:00"},
    EP218:{1:"1998年 3月7日 00:00"},
    EP219:{1:"1998年 3月8日 00:00"},
    EP220:{1:"1998年 3月9日 00:00"},
    EP222:{1:"1998年 3月10日 00:00"},
    EP223:{2:"1998年 3月11日 00:00"},
    EP225:{1:"1998年 3月13日 00:00"},
    EP226:{1:"1998年 3月14日 00:00"},
    EP229:{1:"1998年 3月17日 00:00"},
    EP230:{1:"1998年 3月18日 00:00"},
    EP231:{1:"1998年 3月19日 00:00"},
    EP246:{1:"1998年 4月2日 00:00"},
    EP252:{2:"1998年 4月8日 00:00"},
    EP258:{2:"1998年 4月15日 00:00"},
    EP259:{1:"1998年 4月16日 00:00"},
    EP264:{1:"1998年 4月21日 00:00"},
    EP267:{1:"1998年 5月1日 00:00"},
    EP268:{1:"1998年 5月2日 00:00"},
    EP269:{1:"1998年 5月3日 00:00"},
    EP270:{1:"1998年 5月4日 00:00"},
    EP273:{1:"1998年 5月6日 00:00"},
    EP274:{2:"1998年 5月8日 00:00"},
    MOV04:{2:"1998年 2月21日 00:00"},
    MOV05:{5:"1998年 4月13日 00:00"}
  };
  function nodeMinimum(table,event,node){const v=table[event]?.[node];return v?date(v):null;}
  function onsetFailure(event,previous,nextState,end){
    const declared=String(nextState?.开始||nextState?.事件开始||'');
    const who=(declared.match(/(?:EP|SP|MOV)\d{2,3}/)||[])[0],start=date(declared),anchor=event.date;
    if(event.flexibleStart){
      if(who!==event.id||!start||!anchor||start.minute<event.startMinute||start.minute>event.lastStartMinute)
        return `Bản ghi bắt đầu của ${event.id} cần ghi rõ ID sự kiện và ngày thực tế diễn ra trong phạm vi chuẩn bị, không được chỉ định ngày ngoài phạm vi hoặc ép ngày đầu tiên.`;
    } else if(who!==event.id||!start||!anchor||(anchor.hasTime?(!start.hasTime||start.minute!==anchor.minute):(start.hasTime||start.day!==anchor.day)))
      return `Thời gian kết thúc cảnh này của ${event.id} đã muộn hơn khung bắt đầu; hãy ghi kèm “Bắt đầu: ${event.id}｜${anchor?.text||event.dateLabel}” và diễn tả trong chính văn từ khung đó; không tự bịa giờ chưa chỉ định.`;
    if(start.minute>end.minute)return 'Thời gian bắt đầu sự kiện không thể muộn hơn thời gian kết thúc cảnh hiện tại.';
    if(previous&&(start.hasTime?start.minute<previous.minute:start.day<previous.day))return 'Thời gian bắt đầu sự kiện sớm hơn lượt chính văn trước, không thể ghi lùi thời gian.';
    return '';
  }
  // Recheck the visible history, but never infer unseen story from a late snapshot.
  // This verifies structured timestamps and labels only; it cannot understand the prose.
  function inspectHistory(list,states,initialWorld){
    const indexes=Object.fromEntries(list.map((e,i)=>[e.id,i]));
    let last=null,previousTime=null,seenPlot=false,firstIsStart=true;
    const baseline=date(initialWorld?.time);
    for(const st of states||[]){
      if(!st)continue;
      const text=String(st.剧情||''),free=FREE_RE.test(text),m=text.match(PLOT_RE),t=date(st.时间);
      if(!t||!t.hasTime)return 'Thanh trạng thái của bản ghi cũ thiếu ngày giờ đầy đủ, không thể suy đoán thứ tự thời gian.';
      if(previousTime&&t.minute<previousTime.minute)return 'Thời gian chính văn trong bản ghi cũ bị lùi lại, không thể tự động bổ sung hoặc ghi đè.';
      if(free){
        let allowed=false;
        if(!last)allowed=!!list[0]&&t.minute<list[0].startMinute;
        else if(last.status==='完成'){
          const next=list[indexes[last.id]+1];allowed=!next||t.minute<next.startMinute||(next.flexibleStart&&t.minute<=next.lastStartMinute);
        }else if(last.status==='节点完成'){
          const e=list[indexes[last.id]],nextNode=last.node<e.nodes.length?last.node+1:null;
          const open=nextNode&&nodeMinimum(NODE_OPEN,last.id,nextNode);
          allowed=!!open&&t.minute<open.minute;
        }
        if(!allowed)return 'Bản ghi cũ đánh dấu Tự do trong lúc sự kiện hoặc mốc cố định đang diễn ra, không thể suy ra mốc đã hoàn thành.';
        previousTime=t;continue;
      }
      if(!m||indexes[m[1]]===undefined)return 'Trạng thái cốt truyện của bản ghi cũ bị thiếu, sai định dạng hoặc sự kiện không có trong Worldbook hiện tại; không thể đối chiếu thứ tự mốc.';
      const id=m[1],i=indexes[id],e=list[i],skip=_viPlotSt(m[3])==='跳过',node=skip?e.nodes.length:progressNode(e,m[2],_viPlotSt(m[3])),status=skip?'完成':_viPlotSt(m[3]);
      const wrongStage=stageFailure(st,e);if(wrongStage)return 'Bản ghi cũ: '+wrongStage;
      if(!seenPlot){
        // An old or compressed chat may legitimately start mid-story. The first visible
        // plot state is the anchor; the world snapshot and this visible sequence together
        // determine the current position. Do not require the visible chat to begin at EP001.
        seenPlot=true;
        // If the first visible state is not the true story start, its onset happened in
        // unseen history; do not demand a declared onset record for it.
        firstIsStart=(i===0&&node===1);
      }
      if(node<1||node>e.nodes.length)return `Mốc ${node} của ${id} trong bản ghi cũ vượt quá phạm vi.`;
      if(status==='完成'&&node!==e.nodes.length)return `Bản ghi cũ đánh dấu hoàn thành cả sự kiện trước mốc cuối của ${id}.`;
      if(!skip&&['完成','节点完成'].includes(status)&&st.__plotBodyPresent===false)return `Bản ghi cũ chỉ đánh dấu ${id} mốc ${node} hoàn thành nhưng không có chính văn đối chiếu.`;
      if(t.minute<e.startMinute)return `Thời gian của ${id} trong bản ghi cũ sớm hơn khung bắt đầu cố định.`;
      const limit=Math.min(e.endMinute,list[i+1]?.lastStartMinute??Infinity);
      // The first visible state of an old chat is a snapshot of where the story already
      // was; its time may legitimately sit past its own event's window because the story
      // continued. That is the signal to advance the anchor in position(), not a conflict.
      if(firstIsStart&&t.minute>limit)return `Thời gian của ${id} trong bản ghi cũ vượt quá phạm vi sự kiện hoặc khung bắt đầu của sự kiện kế tiếp.`;
      const open=nodeMinimum(NODE_OPEN,id,node),finish=nodeMinimum(NODE_FINISH,id,node);
      if(open&&t.minute<open.minute)return `Mốc ${node} của ${id} trong bản ghi cũ sớm hơn thời gian mở khóa qua ngày.`;
      if(finish&&['完成','节点完成'].includes(status)&&t.minute<finish.minute)return `Mốc ${node} của ${id} trong bản ghi cũ sớm hơn thời gian hoàn thành qua ngày.`;
      if(!last||last.id!==id){
        const anchoredFirst=!last&&initialWorld?.event===id&&Number(initialWorld?.node||1)===1&&baseline&&baseline.minute===e.startMinute;
        const declared=String(st.开始||st.事件开始||'').trim();
        // For an old chat whose first visible state is mid-story, the onset is in unseen
        // history; the visible state itself is the evidence, so skip the onset demand.
        if(firstIsStart&&((e.flexibleStart&&declared)||(t.minute>e.lastStartMinute&&!anchoredFirst))){
          const reason=onsetFailure(e,previousTime||baseline,st,t);if(reason)return 'Bản ghi cũ thiếu mốc bắt đầu có thể đối chiếu: '+reason;
        }
      }
      last={id,node,status};previousTime=t;
    }
    return '';
  }
  function stageFailure(state,event){
    const raw=String(state?.阶段||'').trim(),expected=String(event?.stage||'').trim();
    if(!raw||!expected)return '';
    const a=raw.match(/^S\s*(\d+)(?:\s+(.+))?$/i),b=expected.match(/^S\s*(\d+)(?:\s+(.+))?$/i);
    if(!a||!b||Number(a[1])!==Number(b[1]))return `Giai đoạn không khớp với sự kiện hiện tại, lẽ ra phải là ${expected}.`;
    const clean=x=>String(x||'').replace(/[\s·・:：()（）]/g,'');
    if(a[2]&&b[2]&&clean(a[2])!==clean(b[2]))return `Tên giai đoạn không khớp với sự kiện hiện tại, lẽ ra phải là ${expected}.`;
    return '';
  }
  // Runtime only schedules date-keyed worldbook scenes; this compatibility validator never gates a reply.
  // Never block, rewrite, or classify a reply as invalid.
  function validate(book,pos,previousState,nextState,world={}){
    return {ok:true,policy:'queue-chain-fastforward-v1'};
  }
  const api={version:'20261113-comprehensive-fix-v6',storyVersion:'20261118-adjusted-story-v2',worldbookStoryPolicy:'queue-chain-fastforward-v1',BASE_YEAR,PLOT_RE,FREE_RE,CALENDAR,leap,date,legacyMinute,repelDeadline,makeEvents,schedule,isSandbox,dateActivation,position,validate,NODE_OPEN,NODE_FINISH};root.PKMPlotGuard=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
