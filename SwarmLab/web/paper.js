"use strict";
const $ = id => document.getElementById(id);
const fmt = (v,n=2) => v==null?'Chưa đến':v.toFixed(n).replace('.',',');
const clock = v => fmt(v)+' s';
const palette = ['#325eed','#e47e22','#8852d7'];
const roles = ['R0 · Dẫn đường','R1 · Chở bên trái','R2 · Chở bên phải'];
const modeName = {pi:'Bám PI',predict:'Dự đoán',stop:'Dừng an toàn'};
const trials = [[0,0],...[10,15,20].flatMap(p=>[.1,.5,1].map(d=>[p,d])),[0,0],[20,.5]];
let openFirstLoss=false;
let page, run, results, requestId=0, elapsed=0, playing=false, animation, before, lastFrame;
const index = () => Math.min(run.frames.length-1, Math.floor(elapsed/run.dt+1e-7));
const endTime = () => (run.frames.length-1)*run.dt;
const pathTo = (c,points) => {
  c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
};
function line(c,points,color,width,dash=[]){
  pathTo(c,points);c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.stroke();c.setLineDash([]);
}
function rect(c,x,y,w,h,r,color,border){
  c.beginPath();
  if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
  c.fillStyle=color;c.fill();
  if(border){c.strokeStyle=border;c.lineWidth=1;c.stroke()}
}
function circle(c,x,y,r,color,border){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  if(border){c.strokeStyle=border;c.lineWidth=1.5;c.stroke()}
}
function surface(id){
  const el=$(id), w=el.clientWidth,h=el.clientHeight,d=window.devicePixelRatio||1;
  if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){
    el.width=Math.round(w*d);el.height=Math.round(h*d);
  }
  const c=el.getContext('2d');
  c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
  c.lineJoin='round';c.lineCap='round';c.textBaseline='middle';c.textAlign='center';
  return [c,w,h];
}
function robot(c,[x,y,a],size,number,mode){
  c.save();c.translate(x,y);c.rotate(a);c.scale(size/15,size/15);
  const color=number?'#008777':'#305eeb';
  c.shadowColor='#14385640';c.shadowBlur=4;c.shadowOffsetY=2;
  if(run.romi){
    circle(c,0,0,14,'white','#274961');
    for(const t of [-15,11])rect(c,-8,t,16,4,2,'#102641');
  }else{
    for(const t of [-14,8])for(const i of [-15,4]){
      rect(c,i,t,11,6,2,'#102641');
      for(const j of [2,5,8])line(c,[[i+j,t+1],[i+j+1,t+5]],'#728497',1.2);
    }
    rect(c,-16,-10,32,20,5,'white','#2f5269');
  }
  c.shadowColor='transparent';
  rect(c,-13,-8,26,16,4,color);
  rect(c,10,-6,3,12,1,'#193957');
  circle(c,0,0,6,'#123250');circle(c,0,0,4.7,'#e6f1ff');
  circle(c,0,0,3,mode==='pi'?color:'#fc7318');
  if(number===0){
    line(c,[[17,-4],[22,0],[17,4]],color,2);
  }
  c.restore();
  if(mode!=='pi'){
    c.setLineDash([3,3]);
    circle(c,x,y,size*1.32,'transparent',mode==='stop'?'#e44750':'#eb8a2a');
    c.setLineDash([]);
  }
}
function drawBoard(){
  const [c,w,h]=surface('board');
  if(!w||!h)return;
  const cfg=run.config,[mw,mh]=cfg.size;
  const unit=Math.min((w-16)/mw,(h-10)/mh);
  if(unit<=0)return;
  const offX=(w-mw*unit)/2,offY=(h-mh*unit)/2;
  const screen=([x,y])=>[offX+unit*x,offY+unit*y];
  const k=index(),f=run.frames[k],next=run.frames[Math.min(k+1,run.frames.length-1)];
  const mix=elapsed/run.dt-k;
  const pos=f.p.map(([x,y,a],i)=>{
    const [u,v,b]=next.p[i];
    return [...screen([x+(u-x)*mix,y+(v-y)*mix]),a+mix*Math.atan2(Math.sin(b-a),Math.cos(b-a))];
  });
  const size=Math.max(6,unit*cfg.radius);
  // Nền lưới và các vách cố định. Hình vẽ chỉ dùng tọa độ do Python trả về.
  const grid=unit*(run.romi ? .2 : .5);
  for(let x=offX%grid;x<w;x+=grid)line(c,[[x,0],[x,h]],'#dfecef',.8);
  for(let y=offY%grid;y<h;y+=grid)line(c,[[0,y],[w,y]],'#dfecef',.8);
  for(const [x1,y1,x2,y2] of cfg.walls){
    const [x,y]=screen([x1,y1]),ww=(x2-x1)*unit,hh=(y2-y1)*unit;
    if(run.romi){
      rect(c,x,y,ww,hh,2,'#285bd9');
    }else{
      rect(c,x+2,y+4,ww,hh,2,'#c6d7de');
      rect(c,x,y+2,ww,hh,2,'#6f879c');
      rect(c,x,y-1,ww,hh,2,'#b2c6d3','#809bae');
      line(c,[[x+1,y],[x+ww-1,y]],'#e4f0fa',1.4);
    }
  }
  const route=run.path.map(screen),[gx,gy]=screen(cfg.goal);
  if(run.romi)line(c,run.path.map(([x,y])=>screen([x+cfg.lead,y])),'#29384b',3);
  else {
    line(c,route,'#16a5961a',Math.max(9,size*.96));
    line(c,route,'#048f82',2.2,[7,6]);
    for(const [x,y] of route)circle(c,x,y,3.6,'white','#01857a');
  }
  circle(c,gx,gy,size*1.34,'#00b48b1a','#1da38e');
  const flag=Math.max(15,size*1.75);
  line(c,[[gx,gy],[gx,gy-flag]],'#23435b',2);
  pathTo(c,[[gx,gy-flag],[gx+flag*.85,gy-flag],[gx+flag*.68,gy-flag*.74],[gx+flag*.85,gy-flag*.49],[gx,gy-flag*.49]]);
  c.fillStyle='#009476';c.fill();
  const [sx,sy]=route[0];
  if(k>20)circle(c,sx,sy,5,'white','#e98928');
  const cargo=[(pos[1][0]+pos[2][0])/2,(pos[1][1]+pos[2][1])/2];
  const trail=[];
  for(let j=0;j<=k;j+=3)trail.push(screen(run.frames[j].cargo));
  trail.push(cargo);
  line(c,trail,'#f18c27',3);
  // Hai chấu kẹp gắn kiện hàng với các robot vận chuyển.
  line(c,[pos[1],pos[2]],'#173a52',size*.43);
  line(c,[pos[1],pos[2]],'#aec3d1',size*.22);
  c.save();c.translate(...cargo);c.rotate(Math.atan2(pos[2][1]-pos[1][1],pos[2][0]-pos[1][0])-Math.PI/2);
  rect(c,-size*.8,-size*.68,size*1.6,size*1.36,2,'#ffbf46','#b96a0d');
  rect(c,-size*.13,-size*.64,size*.26,size*1.28,0,'#fff2b9');
  c.restore();
  pos.forEach((p,i)=>robot(c,p,size,i,f.modes[i]));
  const tiny=w<540;
  const labels=[];
  for(const i of [0,1,2]){
    const [x,y]=pos[i],bw=tiny?21:28,bh=tiny?14:18;
    const gap=size*1.45+bh*.6;
    // Ưu tiên nhãn ở phía ngoài đội hình.
    for(const [dx,dy] of [[0,i===2?gap:-gap],[i?-gap-5:gap+5,0],[0,i===2?-gap:gap]]){
      const xx=x+dx,yy=y+dy;
      if(xx<bw/2||xx>w-bw/2||yy<bh/2||yy>h-bh/2)continue;
      if(labels.some(([a,b])=>Math.abs(a-xx)<bw+1&&Math.abs(b-yy)<bh+1))continue;
      if(pos.some(([u,v],j)=>i!==j&&Math.abs(xx-u)<size+bw/2&&Math.abs(yy-v)<size+bh/2))continue;
      rect(c,xx-bw/2,yy-bh/2,bw,bh,5,'#fffffff5',i?'#8fd3c7':'#b3c5f5');
      c.font='bold '+(tiny?10:12)+'px Arial';c.fillStyle=i?'#037466':'#2753c3';
      c.fillText('R'+i,xx,yy+1);
      labels.push([xx,yy]);break;
    }
  }
}
function chart(id,lines,colors){
  const [c,w,h]=surface(id);
  if(!w||!h)return;
  const frames=run.frames, peak=Math.max(...lines.map(fn=>Math.max(...frames.map(fn))));
  const top=Math.max(.02, Math.ceil(peak*50)/50);
  const x=k=>37+(w-52)*k/(frames.length-1),y=v=>h-25-(h-35)*v/top;
  c.font='11px Arial';c.fillStyle='#607590';c.textAlign='right';
  for(const v of [0,top/2,top]){
    line(c,[[37,y(v)],[w-15,y(v)]],'#dfe7ef',1,[4,4]);
    c.fillText(fmt(v),32,y(v));
  }
  c.textAlign='center';
  for(let j=0;j<=4;j++){
    const k=Math.floor((frames.length-1)*j/4);
    c.fillText(Math.round(k*run.dt)+'s',x(k),h-7);
  }
  c.fillStyle='#f8929a';
  for(let k=0;k<frames.length-1;k++){
    if(frames[k].links.includes(false))c.fillRect(x(k),h-22,x(k+1)-x(k),3);
  }
  lines.forEach((fn,i)=>{
    c.beginPath();
    frames.forEach((f,k)=>c.lineTo(x(k),y(fn(f))));
    c.lineWidth=1.7;c.strokeStyle=colors[i];c.stroke();
  });
  const at=index();
  line(c,[[x(at),8],[x(at),h-24]],'#445975',1,[3,3]);
  lines.forEach((fn,i)=>circle(c,x(at),y(fn(frames[at])),3.6,colors[i],'white'));
}
function highlight(k){
  const f=run.frames[k], lost=[];
  $('time').textContent=clock(k*run.dt);
  $('seek').value=k;
  $('seek').style.setProperty('--fill',100*k/(run.frames.length-1)+'%');
  [...$('channels').children].forEach((path,j)=>{
    path.classList.toggle('lost',!f.links[j]);
    if(!f.links[j])lost.push(run.edges[j].map(i=>'R'+i).join('→'));
  });
  $('links').textContent=(4-lost.length)+' / 4';
  $('linkDetail').classList.toggle('loss',!!lost.length);
  $('linkDetail').textContent=lost.length?'Ngắt '+lost.join(', '):'Tất cả liên kết hoạt động';
  f.modes.forEach((mode,i)=>{
    const tag=$('mode'+i);tag.className=mode;tag.textContent=modeName[mode];
  });
  const stop=f.modes.includes('stop'), predict=f.modes.includes('predict');
  if(stop||predict){
    const nearest=Math.min(...f.predicted.filter(d=>d!==null));
    $('explain').textContent='Khoảng cách dự đoán nhỏ nhất '+fmt(nearest)+' m '+
      (stop?'<':'≥')+' ε = '+fmt(run.config.eps)+' m. '+(stop?'Dừng để tránh va chạm.':'Giữ lệnh cũ.');
  }else{
    $('explain').textContent=lost.length?'Dữ liệu còn lại vẫn đủ để điều khiển PI.':
      'R0 bám tuyến. R1 và R2 bám vị trí tương đối với R0.';
  }
  $('notice').hidden=!lost.length&&!stop&&!predict;
  $('notice').textContent=stop?'Dừng an toàn':predict?'Đang dự đoán':'Mất liên kết';
  $('notice').classList.toggle('danger',stop);
  $('err').textContent=fmt(f.error,3);
  [...$('pairKey').children].forEach((el,i)=>{
    el.style.setProperty('--series',palette[i]);
    el.textContent=['R0–R1','R0–R2','R1–R2'][i]+'  '+fmt(f.pair[i],3);
  });
  chart('chart',[f=>f.error],['#05887c']);
  chart('pairs',[f=>f.pair[0],f=>f.pair[1],f=>f.pair[2]],palette);
}
function render(force=false){
  if(page!=='demo'||!run)return;
  drawBoard();
  if(force||lastFrame!==index()){lastFrame=index();highlight(lastFrame)}
  const ended=elapsed>=endTime();
  $('phase').textContent=ended?(run.summary.time==null?'Chưa tới đích':'Đã giao hàng'):playing?'Đang vận chuyển':elapsed?'Tạm dừng':'Sẵn sàng';
}
function advance(now){
  elapsed=Math.min(endTime(),elapsed+Math.min(200,Math.max(0,now-before))*.001*Number($('speed').value));
  before=now;
  if(elapsed>=endTime()){setPlaying(false);return}
  render();animation=requestAnimationFrame(advance);
}
function setPlaying(active){
  cancelAnimationFrame(animation);
  playing=active&&!!run&&page==='demo';
  if(playing&&elapsed>=endTime())elapsed=0;
  $('play').textContent=playing?'Ⅱ  Tạm dừng':!run||!elapsed?'▶  Bắt đầu':elapsed>=endTime()?'▶  Phát lại':'▶  Tiếp tục';
  if(playing){before=performance.now();animation=requestAnimationFrame(advance)}
  render();
}
function jump(k){
  if(!run)return;
  elapsed=Math.max(0,Math.min(run.frames.length-1,Math.round(k)))*run.dt;
  setPlaying(false);
}
function expand(yes){
  $('stage').classList.toggle('full',yes);
  document.body.style.overflow=yes?'hidden':'';
  $('zoom').title=yes?'Thu nhỏ':'Phóng to';
  $('zoom').setAttribute('aria-label',$('zoom').title);
  render(true);
}
$('play').onclick=()=>setPlaying(!playing);
$('seek').oninput=()=>jump(+$('seek').value);
$('reset').onclick=()=>jump(0);
$('zoom').onclick=()=>expand(!$('stage').classList.contains('full'));
$('peak').onclick=()=>jump(run.summary.worst);
$('nextLoss').onclick=()=>{
  const starts=run.frames.map((f,k)=>f.links.some((up,j)=>!up&&(!k||run.frames[k-1].links[j]))?k:-1).filter(k=>k>=0);
  jump(starts.find(k=>k>index())??starts[0]);
};
for(const el of document.querySelectorAll('.plotBox canvas')){
  el.onclick=e=>{if(run)jump((run.frames.length-1)*(e.offsetX-37)/(el.clientWidth-52))};
}
window.onkeydown=e=>{
  if(page!=='demo')return;
  if(e.key==='Escape')expand(false);
  if(e.code==='Space'&&e.target===document.body){e.preventDefault();$('play').click()}
};
window.onresize=()=>render(true);

function status(busy,failed=false){
  $('status').textContent=failed?'Lỗi tải dữ liệu':busy?'Đang tính toán':'Đã kết nối';
  $('status').classList.toggle('online',!busy&&!failed);
  $('alert').hidden=!failed;
  $('download').disabled=busy||failed;
  for(const id of ['play','reset','peak','seek','nextLoss'])$(id).disabled=busy||failed;
  if(!busy&&!failed&&run)$('nextLoss').disabled=!run.frames.some(f=>f.links.includes(false));
}
async function fetchJson(path){
  const response=await fetch(path);
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.json();
}
async function loadTrial(number, showLoss=false){
  const id=++requestId;
  setPlaying(false);status(true);
  try{
    const data=await fetchJson('/api/paper?number='+number);
    if(id!==requestId)return;
    run=data;elapsed=0;lastFrame=-1;
    $('trial').value=number;
    $('prob').textContent=run.trial[0]+'%';
    $('duration').textContent=fmt(run.trial[1],1)+' s';
    $('end').textContent=clock(endTime());
    $('seek').max=run.frames.length-1;
    $('routeKey').textContent=run.romi?'Vạch dẫn R0':'Đường A*';
    $('routeKey').classList.toggle('blackLine',run.romi);
    reportTrial();
    $('summary').textContent=run.romi?'R0 bám vạch vòng qua vật cản. Hai robot vi sai cùng giữ hàng.':'R0 dẫn đường theo A*. R1 và R2 cùng giữ kiện hàng và đưa tới cờ đích.';
    $('errors').textContent='Trung bình '+fmt(run.summary.mean,3)+' · Cực đại '+fmt(run.summary.peak,3)+
      ' · '+(run.summary.time==null?'Chưa đến đích':'Giao hàng sau '+clock(run.summary.time));
    status(false);setPlaying(false);
    if(showLoss){
      $('speed').value='0.25';
      $('nextLoss').click();
    }
  }catch(error){if(id===requestId)status(false,true)}
}
function reportTrial(){
  const s=run.summary, [p,d]=run.trial, cfg=run.config;
  $('trialTitle').textContent='Thí nghiệm '+run.number+' · '+(run.romi?'Bám vạch bằng đế vi sai':'Vận chuyển trong kho bằng đế đa hướng');
  $('conditions').textContent=(p?'Xác suất ngắt '+p+'% mỗi lần xét, thời lượng '+clock(d)+' mỗi đợt. ':'Mạng hoạt động liên tục. ')+
    'Ngưỡng dừng dự phòng ε = '+fmt(cfg.eps)+' m. Vùng đích có bán kính '+fmt(cfg.tolerance,3)+' m.';
  $('process').textContent=s.fallback?'Trong tổng cộng '+clock(s.fallback)+', ít nhất một robot dùng chế độ dự phòng. '+
    (s.stops?'Có robot dừng để tránh va chạm trong '+clock(s.stops)+'.':'Không có robot nào phải dừng để tránh va chạm.'):
      'Cả ba robot dùng bộ điều khiển PI trong toàn bộ hành trình. Không cần chuyển sang chế độ dự phòng.';
  $('outcome').textContent=(s.time==null?'Hàng chưa đến đích khi hết thời gian. ':'Tâm kiện hàng vào vùng đích sau '+clock(s.time)+'. ')+
    'Sai số đội hình trung bình là '+fmt(s.mean,4)+', đạt cực đại '+fmt(s.peak,4)+' tại giây '+fmt(s.worst*run.dt)+'.';
  const base=run.baseline;
  if(!p){
    $('conclusion').textContent='Lượt có kết nối liên tục là mốc đối chứng cho '+(run.romi?'TN 12 trên cùng đường bám vạch.':'TN 2 đến TN 10 trên cùng tuyến đường trong kho.');
  }else if(s.time==null||base.time==null){
    $('conclusion').textContent='Cần cả hai lượt về đích để so sánh thời gian giao hàng.';
  }else{
    const difference=(v,places,unit='')=>Math.abs(v)<.5*10**(-places)?'gần như không đổi':
      (v>0?'tăng ':'giảm ')+fmt(Math.abs(v),places)+unit;
    $('conclusion').textContent='So với TN '+base.number+' khi mạng liên tục, thời gian giao hàng '+
      difference(s.time-base.time,2,' s')+' và sai số trung bình '+difference(s.mean-base.mean,4)+
      '. Kết quả này chỉ phản ánh một lịch gián đoạn cố định.';
  }
}
function showTable(container,rows){
  const head='<thead><tr><th colspan="3">Cấu hình</th><th colspan="3" class="local">Python 2D</th><th colspan="3">Bài báo</th><th></th></tr>'+
    '<tr><th>TN</th><th>p ngắt</th><th>t ngắt</th>'+['',''].map(()=>'<th>t<sub>f</sub> (s)</th><th>e trung bình</th><th>e cực đại</th>').join('')+'<th>Mở</th></tr></thead>';
  const body=rows.map(({number,trial,summary:s,published:p})=>{
    const fields=[number,trial[0]+'%',fmt(trial[1],1)+' s',fmt(s.time),fmt(s.mean,3),fmt(s.peak,3),
      fmt(p[0]),fmt(p[1],3),fmt(p[2],3)+(number===11?' *':'')];
    return '<tr>'+fields.map(x=>'<td>'+x+'</td>').join('')+
      '<td><button data-id="'+number+'" aria-label="Mở thí nghiệm '+number+'">▶</button></td></tr>';
  }).join('');
  $(container).innerHTML='<table>'+head+'<tbody>'+body+'</tbody></table>';
  $(container).querySelectorAll('button').forEach(btn=>btn.onclick=()=>{
    $('trial').value=btn.dataset.id;
    location.hash='demo';
  });
}
async function compare(){
  const id=++requestId;
  status(true);
  try{
    const data=results||await fetchJson('/api/paper/experiments');
    if(id!==requestId)return;
    results=data;
    showTable('labRuns',data.slice(0,10));showTable('lineRuns',data.slice(10));status(false);
  }catch(error){if(id===requestId)status(false,true)}
}
$('download').onclick=()=>{
  const rows=[];
  if(page==='experiments'){
    rows.push(['TN','p_pct','drop_s','python_tf_s','python_mean','python_max','paper_tf_s','paper_mean','paper_max']);
    for(const {number,trial,summary:s,published} of results)rows.push([number,...trial,s.time,s.mean,s.peak,...published]);
  }else{
    rows.push(['TN','p_pct','drop_s','t_s',...roles.flatMap((_,i)=>['x'+i+'_m','y'+i+'_m','theta'+i+'_rad']),
      'cargo_x_m','cargo_y_m','e01_m','e02_m','e12_m','e',...run.edges.map(e=>'link_'+e.join('_')),'mode0','mode1','mode2',
      'predicted_min0_m','predicted_min1_m','predicted_min2_m']);
    run.frames.forEach((f,k)=>rows.push([run.number,...run.trial,(k*run.dt).toFixed(2),...f.p.flat(),...f.cargo,...f.pair,f.error,...f.links.map(Number),...f.modes,...f.predicted]));
  }
  const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='BaiBao3-'+(page==='experiments'?'ket-qua':'TN'+run.number)+'.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
function route(){
  setPlaying(false);expand(false);requestId++;
  const sections={
    demo:['Phối hợp vận chuyển khi mất liên lạc','R0 dẫn đường. R1 và R2 giữ hàng.'],
    experiments:['Đối chiếu 12 thí nghiệm','Kết quả mô phỏng Python và số liệu tác giả công bố trong Bảng 4, Bảng 5.'],
    method:['Điều hướng phi tập trung khi truyền thông gián đoạn','Bài toán vận chuyển phối hợp · Thuật toán, ký hiệu và kết quả của 12 thí nghiệm']
  };
  page=location.hash.slice(1);
  if(!Object.keys(sections).includes(page))page='demo';
  for(const key of Object.keys(sections)){
    $(key).hidden=key!==page;
    document.querySelector('nav a[href="#'+key+'"]').classList.toggle('current',key===page);
  }
  [$('heading').textContent,$('summary').textContent]=sections[page];
  $('download').hidden=page==='method';
  if(page==='demo')loadTrial(+$('trial').value,openFirstLoss);
  else if(page==='experiments')compare();
  else status(false);
  openFirstLoss=false;
  window.scrollTo(0,0);
  if(page==='method')updateGuide();
}
// Minh họa Hình 3. Các cạnh có hướng từ nguồn đến đích.
function networkFigures(){
  const cycle=[[0,1],[1,2],[2,0]], reverse=cycle.map(([a,b])=>[b,a]);
  const diagrams=[
    ['Đầy đủ',cycle.concat(reverse)], ['Vòng',cycle],
    ['Vòng có cạnh ngược',cycle.concat([[2,1]])], ['Hình sao',[[0,1],[1,0],[0,2],[2,0]]]
  ];
  const points=[[95,22],[35,101],[155,101]];
  diagrams.forEach(([name,edges],index)=>{
    const box=document.createElement('div');
    if(index===2)box.className='chosen';
    const lines=edges.map(([a,b])=>{
      const [x,y]=points[a],[u,v]=points[b],len=Math.hypot(u-x,v-y);
      const dx=(u-x)/len,dy=(v-y)/len;
      const shift=edges.some(([s,d])=>s===b&&d===a)?5:0;
      return '<line x1="'+(x+dx*18-dy*shift)+'" y1="'+(y+dy*18+dx*shift)+'" x2="'+(u-dx*20-dy*shift)+'" y2="'+(v-dy*20+dx*shift)+'"/>';
    }).join('');
    const nodes=points.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="16"/><text x="'+x+'" y="'+(y+4)+'">R'+i+'</text>').join('');
    box.innerHTML='<svg viewBox="0 0 190 126" aria-hidden="true"><defs><marker id="tip'+index+'" refX="6" refY="3" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L6 3 0 6Z" fill="#008777"/></marker></defs><g marker-end="url(#tip'+index+')">'+lines+'</g>'+nodes+'</svg><b>'+name+'</b>';
    $('networkTypes').append(box);
  });
}
// Mục lục chỉ cuộn bên trong tab Nguyên lý. Giữ #method để có thể mở trực tiếp.
function setupReadingGuide(){
  const article=$('reading'), menu=$('guideSelect');
  const sections=[...article.querySelectorAll('section[data-title]')];
  function selectSection(i){
    const section=sections[i];
    section.focus({preventScroll:true});
    if(i===0)window.scrollTo(0,0);
    else section.scrollIntoView({block:'start'});
  }
  const buttons=sections.map((section,i)=>{
    const title=section.dataset.title, number=String(i+1).padStart(2,'0');
    section.tabIndex=-1;
    const btn=document.createElement('button');
    btn.type='button';
    btn.setAttribute('aria-controls',section.id);
    const num=document.createElement('span');
    num.textContent=number;
    btn.append(num,title);
    btn.onclick=()=>selectSection(i);
    $('guideLinks').append(btn);
    menu.append(new Option(number+' · '+title,i));
    return btn;
  });
  menu.onchange=()=>selectSection(Number(menu.value));
  function updateSection(){
    if(page!=='method')return;
    const top=$('guideLinks').offsetWidth?48:$('guideSelect').getBoundingClientRect().bottom+44;
    let current=0;
    sections.forEach((s,i)=>{if(s.getBoundingClientRect().top<=top)current=i});
    if(window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2)current=sections.length-1;
    if(buttons[current].hasAttribute('aria-current'))return;
    buttons.forEach((btn,i)=>{
      if(i===current)btn.setAttribute('aria-current','location');
      else btn.removeAttribute('aria-current');
    });
    menu.value=current;
  }
  window.addEventListener('scroll',updateSection,{passive:true});
  window.addEventListener('resize',updateSection);
  let size=17;
  function resizeText(step){
    const current=sections[Number(menu.value)];
    const oldY=current.getBoundingClientRect().top;
    size=Math.min(23,Math.max(15,size+step));
    article.style.fontSize=size+'px';
    $('smaller').disabled=size<=15;
    $('larger').disabled=size>=23;
    window.scrollBy(0,current.getBoundingClientRect().top-oldY);
    updateSection();
  }
  $('smaller').onclick=()=>resizeText(-2);
  $('larger').onclick=()=>resizeText(2);
  $('printGuide').onclick=()=>window.print();
  $('openExample').onclick=()=>{
    $('trial').value='9';
    openFirstLoss=true;
  };

  // Ví dụ một chiều để minh họa ngưỡng dừng, độc lập với các thí nghiệm.
  const slider=$('delay');
  function illustrateStop(){
    const t=Number(slider.value)/100;
    const distance=1-.30*t, stop=distance<.78;
    slider.style.setProperty('--fill',slider.value/slider.max*100+'%');
    slider.setAttribute('aria-valuetext',clock(t));
    $('age').textContent=clock(t);
    $('prediction').textContent='1 − 0,30 × '+fmt(t)+' = '+fmt(distance,3)+' m '+(stop?'<':'≥')+' 0,78 m';
    $('decisionLabel').textContent=stop?'Dừng robot':'Giữ lệnh cũ';
    $('decisionLabel').classList.toggle('unsafe',stop);
  }
  slider.oninput=illustrateStop;
  illustrateStop();
  return updateSection;
}

networkFigures();
const updateGuide=setupReadingGuide();
for(const [name,start,end] of [['Kho hàng · YouBot',0,10],['Bám vạch · Romi',10,12]]){
  const group=document.createElement('optgroup');group.label=name;
  for(let i=start;i<end;i++){
    const [rate,duration]=trials[i];
    group.append(new Option('TN '+(i+1)+' · '+(i<10?'Kho':'Vạch')+' · '+(rate?rate+'% / '+fmt(duration,1)+' s':'Liên tục'),i+1));
  }
  $('trial').append(group);
}
$('modes').innerHTML=roles.map((role,i)=>'<div class="row"><span>'+role+'</span><strong id="mode'+i+'"></strong></div>').join('');
$('trial').value=9;
$('trial').onchange=()=>loadTrial(+$('trial').value);
$('retry').onclick=window.onhashchange=route;
route();
