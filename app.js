(function(){
"use strict";
var D=null, tab="all", monthIdx=0, months=[], todayIdx=0, view="cal", occSel=0.7, offline=false;
var simIdx=0, simRem=20, simPickup="normal";
function $(s){return document.querySelector(s)}
function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e}
function won(n){return typeof n==="number"?Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,",")+"원":"–"}
function man(n){return typeof n==="number"?(Math.round(n/1000)/10).toFixed(1):"–"}
function manw(n){return typeof n==="number"?Math.round(n/10000).toString().replace(/\B(?=(\d{3})+(?!\d))/g,",")+"만원":"–"}
function pct(m){var v=Math.round((m-1)*1000)/10;if(v===0)return "±0%";return (v>0?"+":"")+v+"%"}
function r1000(v){return Math.round(v/1000)*1000}
function c1000(v){return Math.ceil(v/1000)*1000}
function kstToday(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())}
function dowOf(ds){var a=ds.split("-");return new Date(Date.UTC(+a[0],+a[1]-1,+a[2])).getUTCDay()}
function esc(s){return String(s||"").replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function totalRooms(){return D.types.reduce(function(s,x){return s+(x.rooms||0)},0)}
function typeById(id){for(var i=0;i<D.types.length;i++)if(D.types[i].id===id)return D.types[i];return D.types[0]}
function hasLocalEv(f){
  var items=f.event_items||[];
  for(var i=0;i<items.length;i++)if(items[i].venue==="고척스카이돔"||items[i].venue==="여의도")return items[i];
  return null;
}
function remMult(rem,tot){
  var occ=(tot-rem)/tot;
  if(rem<=5||occ>=0.90)return 1.20;
  if(rem<=10||occ>=0.80)return 1.12;
  if(rem<=18||occ>=0.65)return 1.05;
  if(rem<=32)return 1.00;
  if(rem<=42)return 0.92;
  return 0.85;
}
var PICKUP={slow:{m:0.95,l:"느림 (-5%)"},normal:{m:1.00,l:"보통 (±0%)"},fast:{m:1.07,l:"빠름 (+7%)"}};

function load(){
  return fetch("data.json?t="+Date.now(),{cache:"no-store"})
    .then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})
    .then(function(j){offline=false;try{localStorage.setItem("munrae_pricing_data",JSON.stringify(j))}catch(e){}return j})
    .catch(function(){offline=true;var s=localStorage.getItem("munrae_pricing_data");if(s)return JSON.parse(s);return fetch("data.json").then(function(r){return r.json()})});
}

function init(j){
  D=j;
  var t=kstToday();
  todayIdx=D.dates.indexOf(t);
  var stale=false,past=false;
  if(todayIdx<0){if(t<D.dates[0])todayIdx=0;else{todayIdx=D.dates.length-1;past=true}}
  simIdx=todayIdx;
  var genDay=(D.generated_at||"").slice(0,10);
  if(genDay&&genDay<t)stale=true;
  $("#upd").textContent="업데이트: "+D.generated_label+(offline?" · 오프라인":"");
  $("#pill-total").textContent="판매 "+totalRooms()+"실";
  var w=$("#warn"),msgs=[];
  if(stale)msgs.push("오늘 자료 갱신 전입니다. 매일 아침 6시 자동 갱신됩니다 ("+genDay+" 기준).");
  if(past)msgs.push("저장된 데이터가 지난 날짜입니다.");
  if(offline)msgs.push("오프라인 상태라 마지막 저장 데이터를 표시합니다.");
  if(msgs.length){w.hidden=false;w.textContent=msgs.join(" ")}else w.hidden=true;

  var ms={};D.dates.forEach(function(d){ms[d.slice(0,7)]=1});months=Object.keys(ms).sort();
  monthIdx=Math.max(0,months.indexOf(D.dates[todayIdx].slice(0,7)));

  buildTabs();renderToday();renderCal();renderLegend();renderSim();renderPlan();
  $("#prev").onclick=function(){if(monthIdx>0){monthIdx--;renderCal()}};
  $("#next").onclick=function(){if(monthIdx<months.length-1){monthIdx++;renderCal()}};
  $("#sheetbg").onclick=closeSheet;
  document.querySelectorAll(".bottom button").forEach(function(b){
    b.onclick=function(){setView(b.getAttribute("data-v"))};
  });
}

function setView(v){
  view=v;
  $("#view-cal").hidden=(v!=="cal");
  $("#view-sim").hidden=(v!=="sim");
  $("#view-plan").hidden=(v!=="plan");
  document.querySelectorAll(".bottom button").forEach(function(b){
    b.classList.toggle("on",b.getAttribute("data-v")===v);
  });
  window.scrollTo(0,0);
}

function buildTabs(){
  var n=$("#typetabs");n.innerHTML="";
  var list=[{id:"all",label:"전체(요약)"}].concat(D.types.map(function(x){return {id:x.id,label:(x.short||x.id)+" ("+x.rooms+")"}}));
  list.forEach(function(a){
    var b=el("button",a.id===tab?"on":"",esc(a.label));
    b.onclick=function(){tab=a.id;buildTabs();renderCal()};
    n.appendChild(b);
  });
}

function renderToday(){
  var i=todayIdx,ds=D.dates[i],f=D.factors[i],s=$("#today"),d=ds.split("-");
  var ev=hasLocalEv(f);
  var picks=[D.types[0],typeById("B"),typeById("C"),typeById("D1"),typeById("R303")].filter(Boolean);
  var h='<div class="card-h"><div><div class="card-title">오늘 '+(+d[1])+'/'+(+d[2])+' ('+D.dows[i]+') 추천가</div><div class="card-sub">탭하면 9개 전 타입·OTA 입력가 확인</div></div>'
    +(ev?'<span class="badge ok">고척돔 '+pct(f.m_event)+'</span>':(D.types[0].lm[i]?'<span class="badge warn">막판 할인</span>':'<span class="badge blue">정상</span>'))
    +'</div><div class="row">';
  picks.slice(0,6).forEach(function(rt){
    h+='<div class="box"><div class="k">'+esc(rt.short||rt.id)+' ('+rt.rooms+'실)</div><div class="v">'+man(rt.prices[i])+'만</div><div class="m">OTA '+man(rt.ota_list?rt.ota_list[i]:c1000(rt.prices[i]/0.9))+'만</div></div>';
  });
  h+='</div>';
  s.innerHTML=h;
  s.onclick=function(){openDetail(i)};
}

function renderCal(){
  var ym=months[monthIdx],a=ym.split("-"),y=+a[0],m=+a[1];
  $("#monthlabel").textContent=y+"년 "+m+"월";
  $("#prev").disabled=(monthIdx===0);
  $("#next").disabled=(monthIdx===months.length-1);
  var g=$("#grid");g.innerHTML="";
  var firstDow=new Date(Date.UTC(y,m-1,1)).getUTCDay();
  var daysInMonth=new Date(Date.UTC(y,m,0)).getUTCDate();
  for(var k=0;k<firstDow;k++)g.appendChild(el("div","cell blank"));
  var selT=tab==="all"?D.types[0]:typeById(tab);
  var bT=typeById("B"),cT=typeById("C");
  for(var day=1;day<=daysInMonth;day++){
    var ds=y+"-"+(m<10?"0"+m:m)+"-"+(day<10?"0"+day:day);
    var idx=D.dates.indexOf(ds);
    var dw=dowOf(ds);
    var dc=dw===0?"sun":(dw===6?"sat":"");
    if(idx<0){
      g.appendChild(el("div","cell blank",'<div class="dnum '+dc+'" style="opacity:.35">'+day+'</div>'));
      continue;
    }
    var f=D.factors[idx],ev=hasLocalEv(f),hol=f.holiday&&f.holiday.indexOf("전날:")!==0;
    var cls="cell"+(idx===todayIdx?" today-c":"")+(ev?" ev-c":"");
    var dot=ev?'<span class="dot"></span>':(hol?'<span class="dot hol"></span>':'');
    var inner='<div class="dnum '+dc+'"><span>'+day+'</span>'+dot+'</div>';
    if(tab==="all"){
      inner+='<div><div class="price">'+man(selT.prices[idx])+'</div><div class="subp">B '+man(bT.prices[idx])+'·C '+man(cT.prices[idx])+'</div></div>';
    }else{
      inner+='<div><div class="price">'+man(selT.prices[idx])+'만</div><div class="subp">'+(selT.lm[idx]?'막판':pct(f.demand_mult))+'</div></div>';
    }
    if(ev)inner+='<div class="evtag">고척 '+pct(f.m_event)+'</div>';
    var cell=el("div",cls,inner);
    (function(ii){cell.onclick=function(){openDetail(ii)}})(idx);
    g.appendChild(cell);
  }
}

function renderLegend(){
  $("#legend").innerHTML='<span>단위: 만원 (전체 탭은 A1 기준 / B·C 보조)</span><span>🟢 고척돔·여의도 행사 자동 할증</span><span>🔴 공휴일</span>';
}

function openDetail(i){
  var ds=D.dates[i],f=D.factors[i],ev=hasLocalEv(f);
  var promo=(D.ota_rule&&D.ota_rule.promo_pct)||0.10;
  var h='<div class="sheet-h"><div><div class="card-title">'+ds+' ('+D.dows[i]+') 전 타입 추천가</div>'
    +'<div class="card-sub">시장 앵커 '+won(f.anchor)+' · 수요계수 '+pct(f.demand_mult)+(f.holiday?' · '+esc(f.holiday):'')+'</div></div>'
    +'<button class="sheet-close" id="sclose">✕</button></div>';
  if(ev){
    h+='<div style="margin-bottom:10px;padding:9px 11px;border-radius:10px;background:var(--emerald-soft);color:#065f46;font-size:12px;font-weight:600">'
      +'🏟️ '+esc(ev.label)+' · 할증 '+pct(f.m_event)+' (제안) · 출처 '+esc(ev.source||"KOPIS")+'</div>';
  }
  h+='<table class="tbl"><thead><tr><th>객실 타입</th><th class="r">실수</th><th class="r">추천가</th><th class="r">OTA(10%↓)</th></tr></thead><tbody>';
  D.types.forEach(function(rt){
    var ota=rt.ota_list?rt.ota_list[i]:c1000(rt.prices[i]/(1-promo));
    h+='<tr><td>'+esc(rt.label)+'</td><td class="r">'+rt.rooms+'실</td><td class="r"><b>'+won(rt.prices[i])+'</b>'+(rt.lm[i]?' <span class="badge warn">막판</span>':'')+'</td><td class="r">'+won(ota)+'</td></tr>';
  });
  h+='</tbody></table>'
    +'<div style="margin-top:12px"><button id="gosim" style="width:100%;padding:11px;border:none;border-radius:12px;background:var(--accent);color:#fff;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer">이 날짜로 잔여 객실 보정 시뮬레이션 →</button></div>';
  $("#sheet").innerHTML=h;
  $("#sheetbg").hidden=false;
  $("#sheet").hidden=false;
  $("#sclose").onclick=closeSheet;
  $("#gosim").onclick=function(){closeSheet();simIdx=i;renderSim();setView("sim")};
}
function closeSheet(){$("#sheetbg").hidden=true;$("#sheet").hidden=true}

function renderSim(){
  var tot=totalRooms(),f=D.factors[simIdx],ds=D.dates[simIdx];
  var rm=remMult(simRem,tot),pk=PICKUP[simPickup]||PICKUP.normal,mult=rm*pk.m;
  var sold=tot-simRem,promo=(D.ota_rule&&D.ota_rule.promo_pct)||0.10;
  var rowsHtml="",totRev=0,baseRev=0;
  D.types.forEach(function(rt){
    var bp=rt.prices[simIdx];
    var adj=Math.max(rt.floor_variable,Math.min(rt.ceiling,r1000(bp*mult)));
    var ota=c1000(adj/(1-promo));
    var diff=adj-bp;
    var sShare=rt.rooms*(sold/tot),rShare=rt.rooms-sShare;
    var rev=Math.round(sShare*bp+rShare*adj);
    totRev+=rev;baseRev+=rt.rooms*bp;
    var cls=diff>0?"pos":(diff<0?"neg":"");
    rowsHtml+='<tr><td>'+esc(rt.short||rt.id)+' <span style="color:var(--muted)">('+rt.rooms+')</span></td>'
      +'<td class="r">'+won(bp)+'</td>'
      +'<td class="r '+cls+'">'+won(adj)+'</td>'
      +'<td class="r">'+won(ota)+'</td></tr>';
  });
  var revpar=Math.round(totRev/tot);

  var opts="";
  D.dates.forEach(function(dstr,k){
    var ev=hasLocalEv(D.factors[k]);
    var lbl=dstr.slice(5).replace("-","/")+" ("+D.dows[k]+")"+(ev?" · 고척돔":"")+(D.factors[k].holiday?" · "+D.factors[k].holiday:"");
    opts+='<option value="'+k+'"'+(k===simIdx?' selected':'')+'>'+esc(lbl)+'</option>';
  });

  var h='<div class="card"><div class="card-h"><div><div class="card-title">잔여 객실 · 예약 속도 보정 (제안)</div><div class="card-sub">남은 방 수와 예약 속도를 넣으면 52실 전 타입 보정가가 즉시 계산됩니다</div></div><span class="badge blue">'+pct(mult)+'</span></div>'
    +'<div class="ctrl"><label><span>날짜 선택 (60일)</span></label><select id="sim-date">'+opts+'</select></div>'
    +'<div class="ctrl"><label><span>남은 객실 수</span><b>잔여 '+simRem+'실 · 판매 '+sold+'실 ('+Math.round(sold/tot*100)+'%)</b></label>'
    +'<input type="range" id="sim-rem" min="0" max="'+tot+'" step="1" value="'+simRem+'">'
    +'<div class="range-labels"><span>0실 (만실 +20%)</span><span>26실 (±0%)</span><span>'+tot+'실 (공실 -15%)</span></div></div>'
    +'<div class="ctrl"><label><span>최근 예약 속도 (픽업)</span><span>'+pk.l+'</span></label><div class="seg" id="sim-pk">'
    +'<button data-p="slow" class="'+(simPickup==="slow"?"on":"")+'">느림 -5%</button>'
    +'<button data-p="normal" class="'+(simPickup==="normal"?"on":"")+'">보통 ±0%</button>'
    +'<button data-p="fast" class="'+(simPickup==="fast"?"on":"")+'">빠름 +7%</button></div></div>'
    +'<div class="kpi-grid">'
    +'<div class="kpi"><div class="k">예상 일 매출 (전실 판매 가정)</div><div class="v">'+manw(totRev)+'</div><div class="d">기본 대비 '+(totRev>=baseRev?'+':'')+manw(totRev-baseRev)+'</div></div>'
    +'<div class="kpi"><div class="k">예상 RevPAR (52실 기준)</div><div class="v">'+won(revpar)+'</div><div class="d">잔여 '+pct(rm)+' × 속도 '+pct(pk.m)+'</div></div>'
    +'</div></div>'
    +'<div class="card"><div class="card-h"><div class="card-title">9개 타입별 실시간 보정가</div><span class="card-sub">'+ds+' ('+D.dows[simIdx]+')</span></div>'
    +'<table class="tbl"><thead><tr><th>타입(실수)</th><th class="r">기본가</th><th class="r">보정가</th><th class="r">OTA(10%↓)</th></tr></thead><tbody>'+rowsHtml+'</tbody></table></div>';

  $("#view-sim").innerHTML=h;
  $("#sim-date").onchange=function(e){simIdx=+e.target.value;renderSim()};
  $("#sim-rem").oninput=function(e){simRem=+e.target.value;renderSim()};
  $("#sim-pk").querySelectorAll("button").forEach(function(b){
    b.onclick=function(){simPickup=b.getAttribute("data-p");renderSim()};
  });
}

function renderPlan(){
  var dom=D.domestic||{},ov=dom.overall||{};
  var h="";

  // 1. Domestic OTA comparison
  h+='<div class="card"><div class="card-h"><div><div class="card-title">국내 OTA 비교가 (여기어때 vs Booking)</div><div class="card-sub">'+(ov.n?'동일일 '+ov.n+'건 실측 · 중앙 괴리 '+(ov.median_gap_pct>0?'+':'')+ov.median_gap_pct+'%':'수집 대기')+'</div></div><span class="badge ok">실측</span></div>';
  if(dom.channels&&dom.channels.length){
    h+='<div class="ch-list">';
    dom.channels.forEach(function(ch){
      h+='<div class="ch-item"><div><div class="ch-name">'+esc(ch.name)+'</div><div class="ch-det">'+esc(ch.detail)+'</div></div>'
        +'<span class="badge '+(ch.status==="ok"?"ok":"gray")+'">'+esc(ch.badge)+'</span></div>';
    });
    h+='</div>';
  }
  if(dom.per_comp&&dom.per_comp.length){
    h+='<table class="tbl"><thead><tr><th>경쟁사</th><th class="r">Booking</th><th class="r">여기어때</th><th class="r">괴리율</th></tr></thead><tbody>';
    dom.per_comp.forEach(function(c){
      var ya=c.domestic_avg!=null?c.domestic_avg:c.yanolja_avg;
      var g=c.median_gap_pct;
      var gStr=typeof g==="number"?(g>0?"+":"")+g+"%":"마감";
      var gCls=typeof g==="number"?(g<-10?"neg":(g>10?"pos":"")):"";
      h+='<tr><td>'+esc(c.name)+'</td><td class="r">'+won(c.booking_avg)+'</td><td class="r">'+won(ya)+'</td><td class="r '+gCls+'">'+gStr+'</td></tr>';
    });
    h+='</tbody></table>';
  }
  h+='</div>';

  // 2. Upcoming Gocheok / Yeouido events
  var evs=[];
  D.dates.forEach(function(ds,k){
    var ev=hasLocalEv(D.factors[k]);
    if(ev)evs.push({ds:ds,dow:D.dows[k],ev:ev,m:D.factors[k].m_event,p:D.types[0].prices[k]});
  });
  h+='<div class="card"><div class="card-h"><div><div class="card-title">고척돔 · 여의도 대형 행사 할증 (향후 60일)</div><div class="card-sub">고척돔 콘서트 +18% · 일반 +8% · 여의도 불꽃축제 +40% (제안)</div></div><span class="badge ok">'+evs.length+'일</span></div>';
  if(evs.length){
    h+='<table class="tbl"><thead><tr><th>날짜</th><th>행사명 (실측)</th><th class="r">할증</th><th class="r">A1 추천</th></tr></thead><tbody>';
    evs.forEach(function(x){
      h+='<tr><td>'+x.ds.slice(5).replace("-","/")+'('+x.dow+')</td><td>'+esc(x.ev.label.replace(/^[^:]+:\s*/,""))+'</td><td class="r pos">'+pct(x.m)+'</td><td class="r">'+won(x.p)+'</td></tr>';
    });
    h+='</tbody></table>';
  }else{
    h+='<div class="card-sub">향후 60일 내 감지된 고척돔·여의도 대형 행사가 없습니다.</div>';
  }
  h+='</div>';

  // 3. Staffing simulation
  var st=D.staffing;
  if(st&&st.results&&st.results.length){
    var occs=[];st.results.forEach(function(r){if(occs.indexOf(r.occupancy)<0)occs.push(r.occupancy)});
    if(occs.indexOf(occSel)<0)occSel=occs[0];
    var rows=st.results.filter(function(r){return r.occupancy===occSel});
    h+='<div class="card"><div class="card-h"><div class="card-title">청소 인력 전략 월간 시뮬레이션 (52실 · 가정)</div></div>'
      +'<div class="seg" id="occ-seg" style="margin-bottom:10px;grid-template-columns:repeat('+occs.length+',1fr)">'
      +occs.map(function(o){return '<button data-o="'+o+'" class="'+(o===occSel?'on':'')+'">점유율 '+Math.round(o*100)+'%</button>'}).join("")
      +'</div><table class="tbl"><thead><tr><th>시나리오</th><th class="r">월 매출</th><th class="r">청소비</th><th class="r">기여이익</th></tr></thead><tbody>';
    rows.forEach(function(r){
      h+='<tr><td>'+esc(r.label)+'</td><td class="r">'+manw(r.revenue)+'</td><td class="r">'+manw(r.cleaning_cost)+'</td><td class="r '+(r.scenario==="c"?"pos":"")+'">'+manw(r.contribution)+'</td></tr>';
    });
    h+='</tbody></table></div>';
  }

  $("#view-plan").innerHTML=h;
  var os=$("#occ-seg");
  if(os)os.querySelectorAll("button").forEach(function(b){
    b.onclick=function(){occSel=+b.getAttribute("data-o");renderPlan()};
  });
}

load().then(init).catch(function(e){$("#upd").textContent="데이터 불러오기 실패: "+e});
})();
