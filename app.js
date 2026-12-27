(function(){
"use strict";
var D=null, todayIdx=0, selIdx=0, calMode="4w", monthIdx=0, months=[], view="home", occSel=0.7, offline=false;
var simRem=20, simPickup="normal";

function $(s){return document.querySelector(s)}
function won(n){return typeof n==="number"?Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,",")+"원":"–"}
function man(n){return typeof n==="number"?(Math.round(n/1000)/10).toFixed(1):"–"}
function manw(n){return typeof n==="number"?Math.round(n/10000).toString().replace(/\B(?=(\d{3})+(?!\d))/g,",")+"만원":"–"}
function pct(m){var v=Math.round((m-1)*1000)/10;return v===0?"±0%":(v>0?"+":"")+v+"%"}
function r1000(v){return Math.round(v/1000)*1000}
function c1000(v){return Math.ceil(v/1000)*1000}
function esc(s){return String(s||"").replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function kstToday(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())}
function dowOf(ds){var a=ds.split("-");return new Date(Date.UTC(+a[0],+a[1]-1,+a[2])).getUTCDay()}
function totalRooms(){return D.types.reduce(function(s,x){return s+(x.rooms||0)},0)}
function typeById(id){for(var i=0;i<D.types.length;i++)if(D.types[i].id===id)return D.types[i];return D.types[0]}
function localEv(f){
  var items=(f&&f.event_items)||[];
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
var PICKUP={slow:0.95,normal:1.00,fast:1.07};
function simMult(){return remMult(simRem,totalRooms())*(PICKUP[simPickup]||1)}
function adjPrice(rt,idx){
  var bp=rt.prices[idx], m=simMult();
  if(Math.abs(m-1)<0.0005)return bp;
  return Math.max(rt.floor_variable,Math.min(rt.ceiling,r1000(bp*m)));
}
function fmtShortDate(idx){
  var a=D.dates[idx].split("-");
  return (+a[1])+"월 "+(+a[2])+"일 ("+D.dows[idx]+")";
}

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
  if(todayIdx<0)todayIdx=(t<D.dates[0])?0:D.dates.length-1;
  selIdx=todayIdx;

  var ms={};D.dates.forEach(function(d){ms[d.slice(0,7)]=1});months=Object.keys(ms).sort();
  monthIdx=Math.max(0,months.indexOf(D.dates[selIdx].slice(0,7)));

  var genDay=(D.generated_at||"").slice(0,10);
  var w=$("#warn"),msgs=[];
  if(genDay&&genDay<t)msgs.push("오늘 자료 갱신 전입니다 ("+genDay+" 기준 · 매일 오전 6시 자동 갱신)");
  if(offline)msgs.push("오프라인 모드 · 마지막 저장 데이터 표시 중");
  if(msgs.length){w.hidden=false;w.textContent=msgs.join(" · ")}else w.hidden=true;

  $("#date-chip").onclick=function(){selIdx=todayIdx;monthIdx=Math.max(0,months.indexOf(D.dates[todayIdx].slice(0,7)));renderHome()};
  document.querySelectorAll(".bottom button").forEach(function(b){
    b.onclick=function(){setView(b.getAttribute("data-v"))};
  });

  renderHome();
  renderMarket();
  renderPlan();
}

function setView(v){
  view=v;
  $("#view-home").hidden=(v!=="home");
  $("#view-market").hidden=(v!=="market");
  $("#view-plan").hidden=(v!=="plan");
  document.querySelectorAll(".bottom button").forEach(function(b){
    b.classList.toggle("on",b.getAttribute("data-v")===v);
  });
  window.scrollTo(0,0);
}

function nextGocheok(){
  for(var k=todayIdx;k<D.dates.length;k++){
    var ev=localEv(D.factors[k]);
    if(ev)return {idx:k,ds:D.dates[k],ev:ev,m:D.factors[k].m_event};
  }
  return null;
}

function renderHome(){
  $("#date-chip").textContent=(selIdx===todayIdx?"오늘 · ":"")+fmtShortDate(selIdx);
  renderHero();
  renderSim();
  renderCal();
  renderRooms();
  renderMeta();
}

function renderHero(){
  var a1=typeById("A1"), f=D.factors[selIdx], ev=localEv(f);
  var promo=(D.ota_rule&&D.ota_rule.promo_pct)||0.10;
  var p=adjPrice(a1,selIdx);
  var ota=c1000(p/(1-promo));
  var m=simMult();

  var pillHtml="";
  if(Math.abs(m-1)>=0.0005){
    pillHtml='<span class="pill blue">보정 '+pct(m)+'</span>';
  }else if(ev){
    pillHtml='<span class="pill rose">고척돔 '+pct(f.m_event)+'</span>';
  }else if(a1.lm[selIdx]){
    pillHtml='<span class="pill amber">막판 할인</span>';
  }else{
    pillHtml='<span class="pill gray">정상 추천가</span>';
  }

  var ng=nextGocheok();
  var ngStr=ng?(+ng.ds.slice(5,7))+"/"+(+ng.ds.slice(8,10))+" · "+pct(ng.m):"예정 없음";
  var ngSub=ng?ng.ev.label.replace(/^[^:]+:\s*/,"").split(":")[0].replace(/\s+World Tour.*/i,"").slice(0,16).trim():"향후 60일";

  var domGap=D.domestic&&D.domestic.overall&&D.domestic.overall.median_gap_pct;
  var domStr=typeof domGap==="number"?(domGap>0?"+":"")+domGap+"%":"–";

  var h='<div class="card">'
    +'<div class="hero-top"><span class="hero-label">기준 추천가 · A1/A2 퀸</span>'+pillHtml+'</div>'
    +'<div class="hero-price-row"><span class="hero-price">'+won(p)+'</span><span class="hero-ota">OTA 입력 '+won(ota)+'</span></div>';

  if(ev){
    h+='<div class="hero-ev"><span>🏟️ '+esc(ev.label.replace(/^[^:]+:\s*/,"").slice(0,34))+'</span><span>'+pct(f.m_event)+'</span></div>';
  }else if(f.holiday){
    h+='<div class="hero-ev" style="background:var(--amber-soft);color:var(--amber)"><span>📅 '+esc(f.holiday)+'</span><span>공휴일 반영</span></div>';
  }

  h+='<div class="hero-stats">'
    +'<div><div class="stat-k">금·토 평균</div><div class="stat-v blue">'+man(a1.frisat_avg)+'만</div><div class="stat-d">평일 '+man(a1.weekday_avg)+'만</div></div>'
    +'<div><div class="stat-k">다음 고척돔</div><div class="stat-v rose">'+esc(ngStr)+'</div><div class="stat-d">'+esc(ngSub)+'</div></div>'
    +'<div><div class="stat-k">여기어때 시세</div><div class="stat-v">'+esc(domStr)+'</div><div class="stat-d">부킹 대비 중앙</div></div>'
    +'</div></div>';

  $("#hero-wrap").innerHTML=h;
}

function renderSim(){
  var tot=totalRooms(), m=simMult(), sold=tot-simRem;
  var totRev=0;
  D.types.forEach(function(rt){
    var bp=rt.prices[selIdx], ap=adjPrice(rt,selIdx);
    var sShare=rt.rooms*(sold/tot), rShare=rt.rooms-sShare;
    totRev+=Math.round(sShare*bp+rShare*ap);
  });
  var revpar=Math.round(totRev/tot);
  var isMod=(simRem!==20||simPickup!=="normal");

  var h='<div class="card">'
    +'<div class="sim-head"><div class="sim-head-l"><span class="sec-title">잔여 객실 보정</span>'
    +'<span class="pill '+(m>1.001?"ok":(m<0.999?"amber":"gray"))+'">'+pct(m)+'</span></div>'
    +(isMod?'<button class="reset-btn" id="sim-reset" type="button">초기화</button>':'<span class="sec-sub">슬라이더로 즉시 조정</span>')
    +'</div>'
    +'<div class="sim-row"><span>남은 방</span><b>'+simRem+'실 / '+tot+'실 <span style="color:var(--muted);font-weight:600">(점유 '+Math.round(sold/tot*100)+'%)</span></b></div>'
    +'<input type="range" class="slider" id="sim-rem" min="0" max="'+tot+'" step="1" value="'+simRem+'">'
    +'<div class="seg" id="sim-pk">'
    +'<button type="button" data-p="slow" class="'+(simPickup==="slow"?"on":"")+'">느림 -5%</button>'
    +'<button type="button" data-p="normal" class="'+(simPickup==="normal"?"on":"")+'">보통 ±0%</button>'
    +'<button type="button" data-p="fast" class="'+(simPickup==="fast"?"on":"")+'">빠름 +7%</button>'
    +'</div>'
    +'<div class="sim-foot"><span>예상 일 매출 <strong>'+manw(totRev)+'</strong></span><span>RevPAR <strong>'+won(revpar)+'</strong></span></div>'
    +'</div>';

  $("#sim-wrap").innerHTML=h;
  $("#sim-rem").oninput=function(e){simRem=+e.target.value;renderHero();renderSim();renderRooms()};
  $("#sim-pk").querySelectorAll("button").forEach(function(b){
    b.onclick=function(){simPickup=b.getAttribute("data-p");renderHero();renderSim();renderRooms()};
  });
  var rb=$("#sim-reset");
  if(rb)rb.onclick=function(){simRem=20;simPickup="normal";renderHero();renderSim();renderRooms()};
}

function renderCal(){
  var a1=typeById("A1");
  var pills='<button type="button" data-cm="4w" class="'+(calMode==="4w"?"on":"")+'">4주</button>'
    +months.map(function(mo,idx){
      var mm=+mo.split("-")[1];
      return '<button type="button" data-cm="m" data-m="'+idx+'" class="'+(calMode==="m"&&idx===monthIdx?"on":"")+'">'+mm+'월</button>';
    }).join("");

  var cells="";
  function cellHtml(ds, showMonth){
    var idx=D.dates.indexOf(ds), dw=dowOf(ds), dc=dw===0?"sun":(dw===6?"sat":"");
    var a=ds.split("-"), day=+a[2], mon=+a[1];
    var dLbl=(showMonth&&day===1)?(mon+"/1"):String(day);
    if(idx<0){
      return '<div class="cal-cell blank"><span class="cd '+dc+'" style="opacity:.28">'+dLbl+'</span></div>';
    }
    var f=D.factors[idx], ev=localEv(f), isWknd=(dw===5||dw===6);
    var cls="cal-cell"+(ev?" ev":(isWknd?" wknd":""))+(idx===selIdx?" sel":"")+(idx===todayIdx?" today-mark":"");
    return '<div class="'+cls+'" data-i="'+idx+'">'
      +'<span class="cd '+dc+'">'+dLbl+(ev?'<span class="dot"></span>':'')+'</span>'
      +'<span class="cp">'+man(a1.prices[idx])+'만</span>'
      +'</div>';
  }

  if(calMode==="4w"){
    var tParts=D.dates[todayIdx].split("-");
    var tDate=new Date(Date.UTC(+tParts[0],+tParts[1]-1,+tParts[2]));
    var startSun=new Date(tDate.getTime()-tDate.getUTCDay()*86400000);
    for(var k=0;k<35;k++){
      var cur=new Date(startSun.getTime()+k*86400000);
      var ds=cur.toISOString().slice(0,10);
      cells+=cellHtml(ds, true);
    }
  }else{
    var ym=months[monthIdx], parts=ym.split("-"), y=+parts[0], m=+parts[1];
    var firstDow=new Date(Date.UTC(y,m-1,1)).getUTCDay();
    var daysInMonth=new Date(Date.UTC(y,m,0)).getUTCDate();
    var grid=[];
    for(var b=0;b<firstDow;b++)grid.push(null);
    for(var d=1;d<=daysInMonth;d++)grid.push(y+"-"+(m<10?"0"+m:m)+"-"+(d<10?"0"+d:d));
    while(grid.length%7!==0)grid.push(null);
    for(var w=0;w<grid.length;w+=7){
      var wk=grid.slice(w,w+7);
      var hasActive=wk.some(function(x){return x&&D.dates.indexOf(x)>=0});
      if(!hasActive)continue;
      wk.forEach(function(x){
        cells+=x?cellHtml(x,false):'<div class="cal-cell blank"></div>';
      });
    }
  }

  var h='<div class="card">'
    +'<div class="sec-head"><span class="sec-title">한눈에 보는 추천가 달력</span><div class="month-pills" id="m-pills">'+pills+'</div></div>'
    +'<div class="dow"><span class="sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="sat">토</span></div>'
    +'<div class="cal-grid" id="cal-grid">'+cells+'</div>'
    +'<div class="cal-legend"><span><i class="sw wk"></i>평일</span><span><i class="sw we"></i>금·토 주말</span><span><i class="sw ev"></i>● 고척돔 행사</span></div>'
    +'</div>';

  $("#cal-wrap").innerHTML=h;
  $("#m-pills").querySelectorAll("button").forEach(function(b){
    b.onclick=function(){
      if(b.getAttribute("data-cm")==="4w"){calMode="4w"}
      else{calMode="m";monthIdx=+b.getAttribute("data-m")}
      renderCal();
    };
  });
  $("#cal-grid").querySelectorAll(".cal-cell[data-i]").forEach(function(c){
    c.onclick=function(){selIdx=+c.getAttribute("data-i");renderHome()};
  });
}

function renderRooms(){
  var promo=(D.ota_rule&&D.ota_rule.promo_pct)||0.10;
  var a1=typeById("A1"), a2=typeById("A2"), a3=typeById("A3"), acc=typeById("ACC");
  var b=typeById("B"), c=typeById("C"), d1=typeById("D1"), d2=typeById("D2"), r303=typeById("R303");

  var mainCards=[
    {name:"A1·A2 퀸",cnt:(a1.rooms+a2.rooms)+"실",rt:a1,feat:true},
    {name:"A3 컴팩트 퀸",cnt:a3.rooms+"실",rt:a3,feat:false},
    {name:"B 트윈",cnt:b.rooms+"실",rt:b,feat:false},
    {name:"C 발코니",cnt:c.rooms+"실",rt:c,feat:false},
    {name:"D1·D2 킹",cnt:(d1.rooms+d2.rooms)+"실",rt:d1,feat:false},
    {name:"303호 다인실",cnt:r303.rooms+"실",rt:r303,feat:false},
  ];

  var gridHtml=mainCards.map(function(item){
    var p=adjPrice(item.rt,selIdx), ota=c1000(p/(1-promo));
    return '<div class="rcard'+(item.feat?" featured":"")+'">'
      +'<div class="rcard-top"><span class="rcard-name">'+item.name+'</span><span class="rcard-cnt">'+item.cnt+'</span></div>'
      +'<div><div class="rcard-price">'+won(p)+'</div><div class="rcard-ota">OTA 입력 '+won(ota)+'</div></div>'
      +'</div>';
  }).join("");

  var accP=adjPrice(acc,selIdx), accOta=c1000(accP/(1-promo));
  var accHtml='<div class="sub-rcard" style="margin-top:10px">'
    +'<div><div class="n">장애인 객실</div><div class="c">'+acc.rooms+'실</div></div>'
    +'<div><div class="p">'+won(accP)+'</div><div class="o">OTA 입력 '+won(accOta)+'</div></div>'
    +'</div>';

  var h='<div class="card">'
    +'<div class="sec-head"><span class="sec-title">객실 타입별 추천가</span><span class="sec-sub">판매 가능 52실 (203호 제외)</span></div>'
    +'<div class="room-grid">'+gridHtml+'</div>'
    +accHtml
    +'</div>';

  $("#rooms-wrap").innerHTML=h;
}

function renderMeta(){
  var dom=D.domestic||{};
  var chHtml=(dom.channels||[]).map(function(ch){
    return '<div class="meta-row"><span>'+esc(ch.name)+'</span><span><b>'+esc(ch.badge)+'</b></span></div>';
  }).join("");
  var h='<details class="meta-acc"><summary>산출 기준 · 수집 상태 보기</summary><div class="meta-body">'
    +'<div class="meta-row"><span>기준 시각</span><span>'+esc(D.generated_label)+'</span></div>'
    +'<div class="meta-row"><span>수집 범위</span><span>'+esc(D.from)+' ~ '+esc(D.to)+' (60일)</span></div>'
    +'<div class="meta-row"><span>고척돔·여의도 할증(제안)</span><span>콘서트 +18% · 일반 +8% · 불꽃축제 +40%</span></div>'
    +'<div class="meta-row"><span>OTA 입력가 기준</span><span>상시 프로모션 10% 적용 후 추천가 일치</span></div>'
    +chHtml
    +'<div style="margin-top:8px;color:var(--muted)">실측 데이터(Booking.com 15개사·여기어때 9개사·KOPIS 공연)와 제안/가정 규칙을 분리해 반영합니다. 매일 오전 6시 자동 갱신.</div>'
    +'</div></details>';
  $("#meta-wrap").innerHTML=h;
}

function renderMarket(){
  var dom=D.domestic||{}, ov=dom.overall||{}, comps=dom.per_comp||[];
  var maxP=0;
  comps.forEach(function(c){
    var ya=c.domestic_avg!=null?c.domestic_avg:c.yanolja_avg;
    if(c.booking_avg&&c.booking_avg>maxP)maxP=c.booking_avg;
    if(ya&&ya>maxP)maxP=ya;
  });
  if(!maxP)maxP=250000;

  var barsHtml=comps.filter(function(c){return c.booking_avg||(c.domestic_avg||c.yanolja_avg)}).map(function(c){
    var bk=c.booking_avg||0, yg=(c.domestic_avg!=null?c.domestic_avg:c.yanolja_avg)||0;
    var g=c.median_gap_pct;
    var gPill=typeof g==="number"
      ?'<span class="pill '+(g<-10?"amber":(g>10?"ok":"gray"))+'">'+(g>0?"+":"")+g+'%</span>'
      :'<span class="pill gray">마감</span>';
    return '<div class="bar-item"><div class="bar-head"><span class="bar-name">'+esc(c.name)+'</span>'+gPill+'</div>'
      +'<div class="bar-tracks">'
      +'<div class="bar-line"><span class="bar-lbl">부킹</span><div class="bar-bg"><div class="bar-fill bk" style="width:'+Math.min(100,Math.round(bk/maxP*100))+'%"></div></div><span class="bar-val">'+won(bk)+'</span></div>'
      +'<div class="bar-line"><span class="bar-lbl">여기어때</span><div class="bar-bg"><div class="bar-fill yg" style="width:'+Math.min(100,Math.round(yg/maxP*100))+'%"></div></div><span class="bar-val">'+(yg?won(yg):"마감")+'</span></div>'
      +'</div></div>';
  }).join("");

  var evs=[];
  var a1=typeById("A1");
  D.dates.forEach(function(ds,k){
    var ev=localEv(D.factors[k]);
    if(ev)evs.push({idx:k,ds:ds,dow:D.dows[k],ev:ev,m:D.factors[k].m_event,p:a1.prices[k]});
  });

  var evHtml=evs.map(function(x){
    return '<div class="ev-item" data-ei="'+x.idx+'">'
      +'<div class="ev-date">'+(+x.ds.slice(5,7))+'/'+(+x.ds.slice(8,10))+'('+x.dow+')</div>'
      +'<div class="ev-mid"><div class="ev-title">'+esc(x.ev.label.replace(/^[^:]+:\s*/,""))+'</div><div class="ev-meta">'+esc(x.ev.venue)+' · '+esc(x.ev.source||"KOPIS")+'</div></div>'
      +'<div class="ev-right"><div class="ev-p">'+won(x.p)+'</div><span class="pill rose" style="padding:2px 7px;font-size:11px">'+pct(x.m)+'</span></div>'
      +'</div>';
  }).join("");

  var h='<div class="card">'
    +'<div class="sec-head"><div><div class="sec-title">국내 시세 비교 (여기어때 vs 부킹)</div><div class="sec-sub">동일일 '+(ov.n||0)+'건 실측 · 중앙 괴리 '+(typeof ov.median_gap_pct==="number"?(ov.median_gap_pct>0?"+":"")+ov.median_gap_pct+"%":"–")+'</div></div><span class="pill ok">실측</span></div>'
    +barsHtml+'</div>'
    +'<div class="card">'
    +'<div class="sec-head"><div><div class="sec-title">고척돔 · 여의도 대형 행사</div><div class="sec-sub">탭하면 해당 날짜 추천가로 이동</div></div><span class="pill rose">'+evs.length+'일</span></div>'
    +(evHtml||'<div class="sec-sub">향후 60일 내 예정된 대형 행사가 없습니다.</div>')
    +'</div>';

  $("#view-market").innerHTML=h;
  $("#view-market").querySelectorAll(".ev-item[data-ei]").forEach(function(item){
    item.onclick=function(){
      selIdx=+item.getAttribute("data-ei");
      monthIdx=Math.max(0,months.indexOf(D.dates[selIdx].slice(0,7)));
      renderHome();
      setView("home");
    };
  });
}

function renderPlan(){
  var st=D.staffing, h="";
  if(st&&st.results&&st.results.length){
    var occs=[];st.results.forEach(function(r){if(occs.indexOf(r.occupancy)<0)occs.push(r.occupancy)});
    if(occs.indexOf(occSel)<0)occSel=occs[0];
    var rows=st.results.filter(function(r){return r.occupancy===occSel});
    h+='<div class="card">'
      +'<div class="sec-head"><span class="sec-title">청소 인력 전략 (월 52실 · 가정)</span></div>'
      +'<div class="seg" id="occ-seg" style="margin-bottom:14px;grid-template-columns:repeat('+occs.length+',1fr)">'
      +occs.map(function(o){return '<button type="button" data-o="'+o+'" class="'+(o===occSel?"on":"")+'">점유율 '+Math.round(o*100)+'%</button>'}).join("")
      +'</div>'
      +rows.map(function(r){
        return '<div class="plan-card'+(r.scenario==="c"?" best":"")+'">'
          +'<div class="plan-title">'+esc(r.label)+'</div>'
          +'<div class="plan-nums">'
          +'<div><div class="k">월 매출</div><div class="v">'+manw(r.revenue)+'</div></div>'
          +'<div><div class="k">청소 인건비</div><div class="v">'+manw(r.cleaning_cost)+'</div></div>'
          +'<div><div class="k">기여이익</div><div class="v" style="color:'+(r.scenario==="c"?"var(--emerald)":"var(--ink)")+'">'+manw(r.contribution)+'</div></div>'
          +'</div></div>';
      }).join("")
      +'</div>';
  }
  var ls=D.longstay;
  if(ls&&ls.summary&&ls.summary.n){
    h+='<div class="card">'
      +'<div class="sec-head"><div><div class="sec-title">장기체류 시세 (33m2 실측)</div><div class="sec-sub">영등포구 '+ls.summary.n+'건 중앙값 '+manw(ls.summary.median)+'</div></div><span class="pill gray">참고</span></div>'
      +'<div class="room-grid">'
      +["A1","B","C","D1"].map(function(id){
        var rt=typeById(id), v=ls.summary.vs_corporate&&ls.summary.vs_corporate[id];
        return '<div class="rcard"><div class="rcard-top"><span class="rcard-name">'+esc(rt.short||rt.id)+'</span><span class="rcard-cnt">법인 월세</span></div>'
          +'<div><div class="rcard-price">'+(v?manw(v.rate):"–")+'</div><div class="rcard-ota">33m2 대비 '+(v?(v.pct>0?"+":"")+v.pct+"%":"–")+'</div></div></div>';
      }).join("")
      +'</div></div>';
  }
  $("#view-plan").innerHTML=h;
  var os=$("#occ-seg");
  if(os)os.querySelectorAll("button").forEach(function(b){
    b.onclick=function(){occSel=+b.getAttribute("data-o");renderPlan()};
  });
}

load().then(init).catch(function(){$("#date-chip").textContent="불러오기 실패"});
})();
