(function(){
"use strict";
var TYPES=[{k:"A",id:"A1A2",name:"A"},{k:"B",id:"B",name:"B"},{k:"C",id:"C",name:"C"},{k:"D",id:"D1",name:"D"}];
var VENUE={"Gocheok Sky Dome":"고척스카이돔","Olympic Park":"올림픽공원","Seoul World Cup Stadium":"월드컵경기장","KSPO DOME":"KSPO돔","Jamsil":"잠실","Yes24 Live Hall":"예스24라이브홀"};
var DOWK=["일","월","화","수","목","금","토"];
var D=null, tab="all", cur=null, monthIdx=0, months=[], todayIdx=0, view="cal", occSel=0.85, offline=false;
function $(s){return document.querySelector(s)}
function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e}
function won(n){return n==null?"–":Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,",")+"원"}
function man(n){return n==null?"–":(Math.round(n/1000)/10).toFixed(1)}
function manw(n){return n==null?"–":Math.round(n/10000).toString().replace(/\B(?=(\d{3})+(?!\d))/g,",")+"만원"}
function pct(m){var v=Math.round((m-1)*1000)/10;if(v===0)return "±0%";return (v>0?"+":"")+v+"%"}
function cls(m){return m>1.0004?"pos":(m<0.9996?"neg":"zero")}
function typeById(id){for(var i=0;i<D.types.length;i++)if(D.types[i].id===id)return D.types[i]}
function kstToday(){var p=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());return p}
function dowOf(ds){var a=ds.split("-");return new Date(Date.UTC(+a[0],+a[1]-1,+a[2])).getUTCDay()}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}

function load(){
  return fetch("data.json?t="+Date.now(),{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(j){offline=false;try{localStorage.setItem("rms_data",JSON.stringify(j))}catch(e){}return j})
  .catch(function(){offline=true;var s=localStorage.getItem("rms_data");if(s)return JSON.parse(s);return fetch("data.json").then(function(r){return r.json()})});
}
function init(j){
  D=j;
  var t=kstToday();
  todayIdx=D.dates.indexOf(t);
  var stale=false, past=false;
  if(todayIdx<0){ if(t<D.dates[0]){todayIdx=0}else{todayIdx=D.dates.length-1;past=true} }
  var genDay=D.generated_at.slice(0,10);
  if(genDay<t)stale=true;
  $("#upd").textContent="업데이트: "+D.generated_label+(offline?" · 오프라인(저장된 데이터)":"");
  var w=$("#warn");var msgs=[];
  if(stale)msgs.push("오늘 자료가 아직 갱신되지 않았어요. 매일 아침 6시경 자동 갱신돼요. 지금 보이는 가격은 "+genDay+" 기준이에요.");
  if(past)msgs.push("저장된 데이터가 모두 지난 날짜예요. 새 데이터가 올라올 때까지 기다려 주세요.");
  if(offline)msgs.push("인터넷에 연결되지 않아 마지막으로 저장된 데이터를 보여줘요.");
  if(msgs.length){w.hidden=false;w.textContent=msgs.join(" ")}else w.hidden=true;
  var ms={};D.dates.forEach(function(d){ms[d.slice(0,7)]=1});months=Object.keys(ms).sort();
  var tm=D.dates[todayIdx].slice(0,7);monthIdx=Math.max(0,months.indexOf(tm));
  var q=new URLSearchParams(location.search);
  if(q.get("tab"))tab=q.get("tab");
  if(q.get("m")&&months.indexOf(q.get("m"))>=0)monthIdx=months.indexOf(q.get("m"));
  buildTabs();renderToday();renderCal();renderLegend();renderPlan();
  if(q.get("v"))setView(q.get("v"));
  if(q.get("d")&&D.dates.indexOf(q.get("d"))>=0)openDetail(D.dates.indexOf(q.get("d")));
}
function buildTabs(){
  var n=$("#typetabs");n.innerHTML="";
  [["all","전체"],["A","A"],["B","B"],["C","C"],["D","D"]].forEach(function(a){
    var b=el("button",a[0]===tab?"on":"",a[1]);b.setAttribute("data-t",a[0]);
    b.onclick=function(){tab=a[0];buildTabs();renderCal()};n.appendChild(b)});
}
function tp(k){var t=TYPES.filter(function(x){return x.k===k})[0];return typeById(t.id)}
function dayKind(i){
  var ds=D.dates[i],dw=dowOf(ds),f=D.factors[i];
  if(f.holiday&&f.holiday.indexOf("전날:")!==0)return "공휴일";
  return (dw===5||dw===6)?"주말(금·토)":"평일";
}
function renderToday(){
  var i=todayIdx,ds=D.dates[i],f=D.factors[i],s=$("#today");
  var d=ds.split("-");
  var h='<div class="h"><span><b>오늘 '+(+d[1])+"/"+(+d[2])+" ("+D.dows[i]+")</b> · "+dayKind(i)+"</span><span>탭하면 자세히</span></div><div class='row'>";
  var lm=false;
  TYPES.forEach(function(t){var T=typeById(t.id);if(T.lm[i])lm=true;
    h+='<div class="it"><div class="k c'+t.k+'">'+t.name+'</div><div class="v c'+t.k+'">'+man(T.prices[i])+'<small>만</small></div></div>'});
  h+="</div>";
  var A=typeById("A1A2");
  var sub="";
  if(lm)sub+='<span class="pill lm">막판가 적용</span> A 막판 전 가격 '+won(A.regular[i])+" · ";
  var cm=f.comp_median_direct!=null?f.comp_median_direct:f.anchor;
  sub+="경쟁사 중앙값 "+won(cm)+(f.comp_median_direct==null?" (보간)":"");
  if(f.holiday)sub+=' <span class="pill hol">'+esc(holName(f.holiday))+"</span>";
  if(f.events)sub+=' <span class="pill ev">행사</span>';
  if(msN(i)>=2)sub+=' <span class="pill ms">최소 2박 권장</span>';
  h+='<div class="sub">'+sub+"</div>";
  s.innerHTML=h;s.onclick=function(){openDetail(i)};
}
function msN(i){return (D.min_stay&&D.min_stay[i])||1}
function holName(h){return h.indexOf("전날:")===0?h.slice(3)+" 전날":h}
function range(T){var mn=Infinity,mx=-Infinity;T.prices.forEach(function(p){if(p<mn)mn=p;if(p>mx)mx=p});return [mn,mx]}
function renderCal(){
  var g=$("#grid");g.innerHTML="";
  var ym=months[monthIdx],y=+ym.slice(0,4),m=+ym.slice(5);
  $("#monthlabel").textContent=y+"년 "+m+"월";
  $("#prev").disabled=monthIdx===0;$("#next").disabled=monthIdx===months.length-1;
  var first=new Date(Date.UTC(y,m-1,1)).getUTCDay(),days=new Date(Date.UTC(y,m,0)).getUTCDate();
  var rng=range(tab==="all"?tp("A"):tp(tab));
  var d0=1,blanks=first;
  if(ym===D.dates[0].slice(0,7)){var fd=+D.dates[0].slice(8),sd=fd-dowOf(D.dates[0]);if(sd>1){d0=sd;blanks=0}}
  for(var b=0;b<blanks;b++)g.appendChild(el("div","cell out"));
  for(var d=d0;d<=days;d++){
    var ds=ym+"-"+(d<10?"0":"")+d,i=D.dates.indexOf(ds),dw=(first+d-1)%7;
    var c=el("div","cell"+(tab==="all"?" all":"")+(dw===0?" sun":"")+(dw===6?" sat":""));
    if(i<0){c.className+=" out";c.innerHTML='<div class="dn"><span>'+d+"</span></div>";g.appendChild(c);continue}
    var f=D.factors[i];
    var base=tab==="all"?tp("A"):tp(tab);
    var t=rng[1]>rng[0]?(base.prices[i]-rng[0])/(rng[1]-rng[0]):0;
    c.style.background="rgba(249,115,22,"+(0.04+t*0.42).toFixed(2)+")";
    if(i<todayIdx)c.className+=" na";
    if(i===todayIdx)c.className+=" today";
    var lm=TYPES.some(function(x){return typeById(x.id).lm[i]});
    if(lm)c.className+=" lm";
    var dots="";if(msN(i)>=2)dots+='<b class="ms2">2박</b>';if(f.holiday)dots+='<i class="h"></i>';if(f.events)dots+='<i class="e"></i>';
    var h='<div class="dn"><span>'+d+'</span><span class="dots">'+dots+"</span></div>";
    if(tab==="all"){
      TYPES.forEach(function(x){h+='<div class="p c'+x.k+'"><em>'+x.name+"</em>"+man(typeById(x.id).prices[i])+"</div>"});
    }else{
      var T=tp(tab);h+='<div class="big c'+tab+'">'+man(T.prices[i])+"<small>만</small></div>";
      if(T.lm[i])h+='<div class="tag">막판가</div>';
    }
    c.innerHTML=h;(function(ii){c.onclick=function(){openDetail(ii)}})(i);
    g.appendChild(c);
  }
}
function renderLegend(){
  $("#legend").innerHTML='가격 단위: 만원 (예: 12.2 = 122,000원). 칸 색이 진할수록 비싼 날이에요.<br>'+
  '<span class="dot" style="background:var(--hol)"></span>공휴일·전날 &nbsp; <span class="dot" style="background:var(--ev)"></span>근처 공연·행사 &nbsp; <span style="border:1.5px dashed #f97316;display:inline-block;width:12px;height:9px;vertical-align:-1px;border-radius:2px"></span> 막판가 적용일 &nbsp; <b class="ms2">2박</b> 최소 2박 권장일(가정)<br>'+
  '<b class="cA">A</b> A1·A2(A3 포함) · <b class="cB">B</b> 트윈 · <b class="cC">C</b> 퀸+발코니 · <b class="cD">D</b> D1·D2 킹<br>'+
  '모든 가격은 추천가 프로그램 계산값이며, 오픈 전이라 자체 예약 데이터는 반영되지 않았어요 (가정 포함).';
}
function venueText(ev){
  return ev.split(" / ").map(function(s){
    var i=s.indexOf(": ");if(i<0)return s;
    var v=s.slice(0,i),t=s.slice(i+2);return (VENUE[v]||v)+" · "+t}).filter(Boolean);
}
function openDetail(i){
  var ds=D.dates[i],f=D.factors[i],dw=dowOf(ds),a=ds.split("-");
  var h='<button class="x" id="xx">✕</button><h2>'+(+a[1])+"월 "+(+a[2])+"일 ("+DOWK[dw]+") <span style='font-size:13px;color:var(--mut);font-weight:600'>"+dayKind(i)+"</span></h2>";
  var pills="";if(f.holiday)pills+='<span class="pill hol">'+esc(holName(f.holiday))+"</span>";if(f.events)pills+='<span class="pill ev">공연·행사</span>';
  var anyLm=TYPES.some(function(x){return typeById(x.id).lm[i]});if(anyLm)pills+='<span class="pill lm">막판가 적용일</span>';
  if(msN(i)>=2)pills+='<span class="pill ms">최소 2박 권장</span>';
  if(i<todayIdx)pills+='<span class="pill">지난 날짜</span>';
  if(pills)h+="<div>"+pills+"</div>";
  // 가격표
  h+='<h3>타입별 추천가</h3><table><tr><th>타입</th><th>추천가</th><th>당일·전날<br>남으면</th><th>정상 판매<br>최저가</th><th class="mut">손해 마지노선<br>(참고)</th></tr>';
  var rows=[],seen={};
  D.types.forEach(function(T){var key=T.prices[i]+"|"+T.regular[i]+"|"+T.floor_variable+"|"+T.floor_regular+"|"+T.type_factor+"|"+(T.lm_price?T.lm_price[i]:"");
    if(T.id==="D2"&&seen["D1"]&&seen["D1"].key===key){seen["D1"].merged=true;return}
    var r={T:T,key:key};seen[T.id]=r;rows.push(r)});
  rows.forEach(function(r){var T=r.T,k=(T.id==="A1A2"?"A":T.id==="B"?"B":T.id==="C"?"C":"D");
    var nm=T.id==="A1A2"?"A (A1·A2·A3)":T.id==="D1"?(r.merged?"D (D1·D2)":"D1"):T.id==="D2"?"D2":T.id;
    h+='<tr><td class="c'+k+'"><b>'+nm+'</b></td><td class="big c'+k+'">'+won(T.prices[i])+(T.lm[i]?"<small>막판가 · 막판 전 가격 "+won(T.regular[i])+"</small>":"")+'</td><td class="lmp">'+won(T.lm_price?T.lm_price[i]:T.prices[i])+"</td><td>"+won(T.floor_regular)+'</td><td class="mut">'+won(T.floor_variable)+"</td></tr>"});
  h+='</table><div class="note"><b>당일·전날 남으면</b> = 그날 방이 안 팔리고 남았을 때 실제로 내릴 가격이에요(경쟁사 중앙값 −7%와 막판 전 가격 −10% 중 낮은 값, 시장 최저가 아래로는 안 내림). 오늘·내일 날짜에만 실제 적용돼요. <b>정상 판매 최저가</b> = 평소 판매 시 최저 가격.</div><div class="note mut">손해 마지노선: 이 아래로 팔면 변동비도 못 건져요. 고정비(인건비·임대료)는 미포함. 실제로 이 가격에 팔지 않아요.</div>';
  // OTA 입력 정상가
  if(D.ota_rule&&typeById("A1A2").ota_list&&typeById("A1A2").ota_list.length){
    var R=D.ota_rule,fo=Math.round(R.flag_over_market*100);
    h+="<h3>OTA 입력 정상가 <span class='tag-a'>가정</span></h3><table><tr><th>타입</th><th>최종 판매가<br>(추천가)</th><th>입력 정상가<br>프로모션 "+Math.round(R.promo_pct*100)+"%</th><th>입력 정상가<br>오픈특가 "+Math.round(R.open_promo_pct*100)+"% <span class='tag-a'>제안</span></th></tr>";
    var o2=[],sn2={};
    D.types.forEach(function(T){var key=T.prices[i]+"|"+T.ota_list[i]+"|"+T.ota_list_open[i]+"|"+T.market_ref[i];
      if(T.id==="D2"&&sn2["D1"]&&sn2["D1"].key===key){sn2["D1"].merged=true;return}
      var r2={T:T,key:key};sn2[T.id]=r2;o2.push(r2)});
    var flags=[];
    o2.forEach(function(r2){var T=r2.T,k=(T.id==="A1A2"?"A":T.id==="B"?"B":T.id==="C"?"C":"D");
      var nm=T.id==="A1A2"?"A":T.id==="D1"?(r2.merged?"D (D1·D2)":"D1"):T.id==="D2"?"D2":T.id;
      var g1=T.ota_list[i]/T.market_ref[i]-1,g2=T.ota_list_open[i]/T.market_ref[i]-1;
      function gs(g){var v=Math.round(g*100);var bad=g>R.flag_over_market;return '<small class="'+(bad?"warnr":"mut")+'">시장 '+(v>0?"+":"")+v+"%"+(bad?" ⚠":"")+"</small>"}
      if(g1>R.flag_over_market)flags.push(nm+" "+Math.round(g1*100)+"%");
      h+='<tr><td class="c'+k+'"><b>'+nm+'</b></td><td class="big c'+k+'">'+won(T.prices[i])+'</td><td><b>'+won(T.ota_list[i])+"</b><br>"+gs(g1)+"</td><td><b>"+won(T.ota_list_open[i])+"</b><br>"+gs(g2)+"</td></tr>"});
    h+='</table><div class="note">OTA에는 <b>입력 정상가</b>를 올리고 공식 프로모션(모바일가·회원 할인·얼리버드·연박·오픈특가)을 합쳐 위 %만큼 걸면 최종 판매가가 추천가가 돼요. 정상가를 부풀렸다 깎는 게 아니라 표시광고 위험을 줄이는 방식이에요. 입력 정상가 = 추천가 ÷ (1 − 프로모션%), 1,000원 올림. 프로모션 %는 <b>가정</b>(기본 '+Math.round(R.promo_pct*100)+'%), 오픈특가 '+Math.round(R.open_promo_pct*100)+'%는 <b>제안</b>이에요. "시장"은 이 정상가가 경쟁사 보정 시장 기준가(타입 보정)보다 몇 % 높은지예요.</div>';
    if(flags.length)h+='<div class="note flagbox"><b>검토 의견</b>: 이 날은 입력 정상가가 시장 기준가보다 '+fo+'% 넘게 높아요('+flags.join(", ")+'). 정상가가 경쟁사보다 튀면 노출·전환에 불리할 수 있어 프로모션 %를 줄이거나 가격을 다시 검토해 보세요. (기준 '+fo+'%는 <b>가정</b>)</div>';
  }
  // 최소숙박
  var mw=(D.min_stay_why&&D.min_stay_why[i])||"";
  h+="<h3>최소 숙박 추천 <span class='tag-a'>가정</span></h3><div class='note'><b>"+(msN(i)>=2?"최소 2박":"최소 1박")+"</b>"+(mw?" — 이유: "+esc(mw):" — 평소 날이라 제한 없음")+".<br>금·토·공휴일 전날·큰 공연일처럼 방이 잘 팔리는 날은 1박짜리가 연박 손님 자리를 쪼개므로 2박으로 받는 걸 권장해요. 기준은 설정 파일에서 바꿀 수 있고, 오늘·내일은 남은 방을 팔려고 1박을 허용해요.</div>";
  // 경쟁사
  h+="<h3>경쟁사 (Booking.com 공개가)</h3><ul class='why'>";
  h+="<li><span>경쟁사 중앙값(보정) "+(f.comp_median_direct==null?"<span class='tag-a'>이 날은 직접 조회 없음 → 앞뒤 날짜로 보간</span>":"")+"</span><span class='eff'>"+won(f.comp_median_direct!=null?f.comp_median_direct:f.anchor)+"</span></li>";
  h+="<li><span>시장 기준가 (A 기준, 면적·취사 보정)</span><span class='eff'>"+won(f.anchor)+"</span></li>";
  if(f.comp_min_norm!=null)h+="<li><span>시장 최저(보정)</span><span class='eff'>"+won(f.comp_min_norm)+"</span></li>";
  h+="<li><span>참고한 경쟁사</span><span class='eff'>직접 "+f.n_direct+" · 보간 "+f.n_interp+(f.n_soldout?" · 품절 "+f.n_soldout:"")+"곳</span></li></ul>";
  // 이유
  h+="<h3>가격이 이렇게 나온 이유</h3><ul class='why'>";
  function li(txt,m){h+="<li><span>"+txt+'</span><span class="eff '+cls(m)+'">'+pct(m)+"</span></li>"}
  li(DOWK[dw]+"요일 "+(dw===5||dw===6?"(주말 수요)":dw===0?"(일요일은 낮은 편)":"(평일)"),f.m_dow);
  if(f.holiday||f.m_hol!==1)li(f.holiday?esc(f.holiday.indexOf("전날:")===0?"공휴일 전날 · "+f.holiday.slice(3):"공휴일 · "+f.holiday):"공휴일 영향",f.m_hol);
  if(f.events){h+="<li><span>공연·행사<br><small style='color:var(--mut)'>"+venueText(f.events).map(esc).join("<br>")+"</small></span><span class='eff "+cls(f.m_event)+"'>"+pct(f.m_event)+"</span></li>"}
  else li("공연·행사 없음",f.m_event);
  var mo=+a[1];li(mo+"월 계절 요인",f.m_season);
  if(f.m_weather!==1)li("비 예보(강수확률 80% 이상)",f.m_weather);
  if(f.m_lead!==1)li("판매까지 30일 이상 남음",f.m_lead);
  li("신규 오픈 할인 <span class='tag-a'>가정</span>",D.settings.launch_factor);
  h+="<li><span>자체 점유율 반영</span><span class='eff zero'>없음 (오픈 전)</span></li></ul>";
  h+="<div class='note'>위 %는 추천가 프로그램이 경쟁사 가격과 겹치지 않도록 줄여서 실제 반영한 값이에요. 요일·공휴일·계절·행사 계수는 모두 <b>가정</b>값이고 운영 데이터가 쌓이면 조정해요.</div>";
  // 계산식
  h+="<h3>계산 (막판 전 가격, 반올림 전 추정)</h3><div class='note'>";
  TYPES.forEach(function(x){var T=typeById(x.id);
    h+="<b class='c"+x.k+"'>"+x.name+"</b> "+won(f.anchor)+" × 타입 "+T.type_factor+" × 오픈 "+D.settings.launch_factor+" × 수요 "+f.demand_mult+" ≈ "+won(f.anchor*T.type_factor*D.settings.launch_factor*f.demand_mult)+" → 막판 전 가격 "+won(T.regular[i])+"<br>"});
  h+="타입 계수(B +3%, C +6%, D +10%)도 <b>가정</b>이에요.</div>";
  var s=$("#sheet");s.innerHTML=h;s.hidden=false;$("#sheetbg").hidden=false;s.scrollTop=0;
  $("#xx").onclick=closeSheet;
}
function closeSheet(){$("#sheet").hidden=true;$("#sheetbg").hidden=true}
function renderPlan(){
  var P=$("#view-plan"),S=D.staffing,A=S.assumptions||{};
  var h='<div class="card"><h3>30박 · 7박 요금 <span class="tag-a">추정</span></h3><div class="note">추천가 프로그램 계산: 오늘 입실 기준 일별 추천가 합계에서 30박 −20%, 7박 −5% (둘 다 <b>가정</b>). 법인 월 요금은 우리가 <b>제안</b>한 시작가예요.</div><table><tr><th>타입</th><th>30박 (박당)</th><th>30박 합계</th><th>법인 월 제안</th></tr>';
  var rows=D.types.slice(),seenD1=null;
  rows.forEach(function(T){
    var cr=(A.corporate_rates||{})[T.id];
    var nm=T.id==="A1A2"?"A":T.id==="D1"?"D1":T.id==="D2"?"D2":T.id;
    h+="<tr><td><b>"+nm+"</b></td><td>"+won(T.month_per_night)+"</td><td>"+manw(T.month_total)+"</td><td>"+(cr?manw(cr):"–")+"</td></tr>"});
  h+='</table><table style="margin-top:8px"><tr><th>타입</th><th>7박 (박당)</th><th>7박 합계</th></tr>';
  rows.forEach(function(T){h+="<tr><td><b>"+(T.id==="A1A2"?"A":T.id)+"</b></td><td>"+won(T.week_per_night)+"</td><td>"+manw(T.week_total)+"</td></tr>"});
  h+='</table><div class="note">부가세 포함 여부·주차비 등은 계약 시 <b>확인 필요</b>.</div></div>';
  // staffing
  var occs=[];S.results.forEach(function(r){if(occs.indexOf(r.occupancy)<0)occs.push(r.occupancy)});occs.sort();
  if(occs.indexOf(occSel)<0)occSel=occs[occs.length-1];
  h+='<div class="card"><h3>청소 인력·비용 시뮬레이션 <span class="tag-a">가정</span></h3><div class="seg">';
  occs.forEach(function(o){h+='<button data-o="'+o+'" class="'+(o===occSel?"on":"")+'">점유율 '+Math.round(o*100)+"%</button>"});
  h+="</div>";
  S.results.filter(function(r){return r.occupancy===occSel&&(r.weekday_short_occ_factor==null||r.weekday_short_occ_factor===1)}).forEach(function(r){
    h+='<div class="sc"><b>'+esc(r.label)+'</b><div class="m"><span>월 청소비 <b>'+manw(r.cleaning_cost)+'</b></span><span>월 남는 돈 <b>'+manw(r.contribution)+'</b></span><span>하루 퇴실 청소 <b>'+r.turnovers_day_avg+'실</b></span><span>하루 최대 퇴실 <b>'+(r.turnovers_day_peak!=null?r.turnovers_day_peak:"–")+'실</b></span><span>도우미 필요일 <b>'+r.helper_days+'일</b></span><span>방 판매 <b>'+r.room_nights+'박</b></span></div></div>'});
  h+='<div class="note">남는 돈 = 매출 − OTA 수수료 − 변동비 − 청소비 (임대료 등 다른 고정비 제외). 4대보험 약 10%는 별도(<b>추정</b>)예요.<br>';
  h+="가정값: 부부팀 월 "+manw(A.couple_monthly)+" · 파트타이머 월 "+manw(A.part_timer_monthly)+" · 도우미 일당 "+won(A.helper_rate_per_day)+" · 1인 하루 "+A.rooms_per_person_day+"실 처리 · 법인 비중 "+Math.round((A.corporate_share||0)*100)+"% · OTA 수수료 "+Math.round((A.ota_short||0)*100)+"%.</div></div>";
  var WS=(S.weekday_sensitivity||[]).filter(function(r){return r.occupancy===occSel});
  if(WS.length){
    h+='<div class="card"><h3>평일 단기 점유가 낮으면? <span class="tag-a">가정</span></h3><div class="note">법인 월세(c)는 평일에도 방이 차지만, 최소숙박 없는 전략(d·e)은 평일 단기 점유가 기본보다 낮을 수 있어요. 일~목 점유를 기본의 100/85/70%로 가정해 비교한 월 <b>남는 돈</b>(만원)이에요.</div><table><tr><th>평일 점유</th><th>(c) 법인+3박</th><th>(d) 최소숙박 없음</th><th>(e) 성수 2박</th></tr>';
    var fs=[];WS.forEach(function(r){if(fs.indexOf(r.weekday_short_occ_factor)<0)fs.push(r.weekday_short_occ_factor)});fs.sort(function(a,b){return b-a});
    fs.forEach(function(fv){h+="<tr><td><b>기본의 "+Math.round(fv*100)+"%</b></td>";["c","d","e"].forEach(function(sc){var r=WS.filter(function(x){return x.scenario===sc&&x.weekday_short_occ_factor===fv})[0];h+="<td>"+(r?manw(r.contribution):"–")+"</td>"});h+="</tr>"});
    h+='</table><div class="note">평일 단기 점유가 기본의 약 70%까지 떨어지면 (c)와 (d)·(e)가 비슷해져요.</div></div>';
  }
  if(D.longstay&&D.longstay.summary){var L=D.longstay.summary;
    h+='<div class="card"><h3>장기체류 시세 비교 (삼삼엠투 공개 매물)</h3><div class="note">영등포구 오피스텔·원룸 '+L.n+'건의 월 환산(임대료+관리비+청소비)이에요. <b>참고용</b>이고 일일 추천가에는 연결하지 않았어요.</div><table><tr><th>구분</th><th>월 환산</th></tr><tr><td>중앙값</td><td><b>'+manw(L.median)+'</b></td></tr><tr><td>하위 25% ~ 상위 25%</td><td>'+manw(L.p25)+" ~ "+manw(L.p75)+'</td></tr><tr><td>최저 ~ 최고</td><td>'+manw(L.min)+" ~ "+manw(L.max)+'</td></tr></table><div class="note">우리 법인 월 제안가(A 270 / B 280 / C 290 / D 300만원)는 이 중앙값보다 약 '+(L.vs_corporate&&L.vs_corporate.A1A2?L.vs_corporate.A1A2.pct:"?")+"~"+(L.vs_corporate&&L.vs_corporate.D1?L.vs_corporate.D1.pct:"?")+'% 높아요. 호텔은 청소·린넨·공과금이 포함되는 점을 감안해 판단하세요. '+esc((D.longstay.blocked||[]).join(", "))+'은 접근이 막혀 수집하지 못했어요.</div></div>';
  }
  if(D.domestic&&D.domestic.overall&&D.domestic.overall.n){var O=D.domestic.overall;
    h+='<div class="card"><h3>국내 플랫폼 교차검증 (야놀자)</h3><div class="note">같은 숙소·같은 날짜의 야놀자 정가 ÷ Booking 가격 (비교 '+O.n+'건): 중앙값 <b>'+(O.median_gap_pct>0?"+":"")+O.median_gap_pct+'%</b>, ±10% 이내 '+O.within_10pct+'건. <b>참고 열</b>로만 쓰고 시장 기준가에는 반영하지 않았어요.</div><table><tr><th>숙소</th><th>비교</th><th>중앙 차이</th></tr>';
    (D.domestic.per_comp||[]).forEach(function(p){h+="<tr><td>"+esc(p.name.replace(/\(.*\)/,""))+"</td><td>"+p.n_both+"/"+p.n_dates+"</td><td>"+(p.median_gap_pct==null?(p.n_soldout_yanolja?"야놀자 판매 안 함":"–"):(p.median_gap_pct>0?"+":"")+p.median_gap_pct+"%")+"</td></tr>"});
    h+='</table><div class="note">'+esc((D.domestic.blocked||[]).join(" · "))+'. 네이버 호텔은 이번에 확인하지 않았어요.</div></div>';
  }
  h+='<div class="card"><h3>자료 출처</h3><div class="note">';
  (D.sources||[]).forEach(function(s){h+=(s.status==="ok"?"✅ ":s.status==="none"?"➖ ":"⚠️ ")+esc(s.name)+" — "+esc(s.detail)+"<br>"});
  h+="</div></div>";
  P.innerHTML=h;
  P.querySelectorAll(".seg button").forEach(function(b){b.onclick=function(){occSel=parseFloat(b.getAttribute("data-o"));renderPlan()}});
}
function setView(v){
  view=v;$("#view-cal").hidden=v!=="cal";$("#view-plan").hidden=v!=="plan";
  document.querySelectorAll(".bottom button").forEach(function(b){b.className=b.getAttribute("data-v")===v?"on":""});
  window.scrollTo(0,0);
}
document.querySelectorAll(".bottom button").forEach(function(b){b.onclick=function(){setView(b.getAttribute("data-v"))}});
$("#prev").onclick=function(){if(monthIdx>0){monthIdx--;renderCal()}};
$("#next").onclick=function(){if(monthIdx<months.length-1){monthIdx++;renderCal()}};
$("#sheetbg").onclick=closeSheet;
var sx=0,sy=0;
var gr=$("#view-cal");
gr.addEventListener("touchstart",function(e){sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});
gr.addEventListener("touchend",function(e){var dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;
  if(Math.abs(dx)>60&&Math.abs(dy)<45){if(dx<0&&monthIdx<months.length-1){monthIdx++;renderCal()}else if(dx>0&&monthIdx>0){monthIdx--;renderCal()}}},{passive:true});
load().then(init).catch(function(e){$("#upd").textContent="데이터를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.";});
if("serviceWorker" in navigator){window.addEventListener("load",function(){navigator.serviceWorker.register("sw.js").catch(function(){})});}
document.addEventListener("visibilitychange",function(){if(!document.hidden&&D){load().then(function(j){if(j.run!==D.run||offline)init(j)})}});
})();
