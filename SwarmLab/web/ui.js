"use strict";
// Tìm phần tử HTML theo id, ví dụ $('play') là nút điều khiển phát.
const $ = id => document.getElementById(id);
const paths = {
  script:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
  printer:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z',
  network:'M12 7v5m-7 4v-4h14v4M9 2h6v5H9zM2 16h6v5H2zm14 0h6v5h-6z',
  chart:'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  sliders:'M3 6h9m4 0h5M3 12h4m4 0h10M3 18h11m4 0h3 M12 4h4v4h-4zM7 10h4v4H7zm7 6h4v4h-4z',
  reset:'M3 4v6h6M3.5 10A9 9 0 1 1 6 19',
  play:'M5 3 21 12 5 21Z', pause:'M5 4h4v16H5zM15 4h4v16h-4z',
  expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink:'M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5',
  wifi:'M2 2l20 20M3 8q1.3-1 2.8-1.6M10 5q6-1 12 3m-2.8 4q-1.5-1.4-4-2M6 12q2-1.6 4-2m-1 6q3-2.5 6 0M12 20h.01',
  shield:'M12 2 3.5 6v5q0 7 8.5 11 8.5-4 8.5-11V6zM8.5 12l2.5 2.5 5-5',
  activity:'M2 12h5l3-9 4 18 3-9h5',
  distance:'M2 5v14M22 5v14M5 12h14m-4-4 4 4-4 4M9 8l-4 4 4 4',
  info:'M22 12A10 10 0 1 0 2 12a10 10 0 0 0 20 0M12 11v5m0-9v.2'
};

// Tạo mã SVG từ tên biểu tượng để dùng chung cho các nút và tiêu đề.
function icon(key) {
  const fill = ['play','pause'].includes(key) ? 'currentColor' : 'none';
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+fill+'" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
$('export').setAttribute('aria-label','Xuất CSV');

const scenarios = [
  {loss:0,dos:false,safety:true,color:'#315eeb'},
  {loss:30,dos:false,safety:true,color:'#8455db'},
  {loss:0,dos:true,safety:false,color:'#ed4856'},
  {loss:0,dos:true,safety:true,color:'#079c76'}
];
// Lấy tên kịch bản từ danh sách trên giao diện để bảng so sánh và tệp CSV dùng cùng tên.
const nameOf = k => $('preset').options[k].text;
let sim, cases, page, version=0, playing=false, seconds=0, lastTime, animation;
// Đổi thời gian phát (giây) thành chỉ số mẫu gần nhất tại hoặc trước thời điểm đó.
// Cộng một lượng nhỏ để tránh chọn nhầm mẫu trước do sai số số thực.
const indexAt = () => Math.min(sim.frames.length-1, Math.floor(seconds*sim.fps + 1e-7));
// Lấy bản ghi hiện tại gồm vị trí, liên kết, sai số và khoảng cách gần nhất.
const frame = () => sim.frames[indexAt()];
const TAU = 2*Math.PI;
const blue='#3264ef', red='#ef4854', green='#059974', purple='#8956dd';

// Chuẩn bị Canvas theo mật độ điểm ảnh của màn hình để hình vẽ rõ nét.
// Xóa hình cũ rồi trả về ngữ cảnh vẽ, chiều rộng và chiều cao theo pixel CSS.
function surface(canvas) {
  const w=canvas.clientWidth, h=canvas.clientHeight, d=window.devicePixelRatio || 1;
  const width=Math.round(w*d), height=Math.round(h*d);
  if(canvas.width!==width || canvas.height!==height){
    canvas.width=width; canvas.height=height;
  }
  const c=canvas.getContext('2d');
  c.setTransform(d,0,0,d,0,0);
  c.clearRect(0,0,w,h);
  c.lineCap='round'; c.lineJoin='round';
  return [c,w,h];
}

// Vẽ đoạn thẳng từ (x, y) đến (a, b). Xóa kiểu nét đứt sau khi vẽ để tránh ảnh hưởng đến đường sau.
function stroke(c,x,y,a,b,color,width=1,dash=[]){
  c.beginPath(); c.moveTo(x,y); c.lineTo(a,b);
  c.lineWidth=width; c.strokeStyle=color; c.setLineDash(dash); c.stroke(); c.setLineDash([]);
}

// Vẽ hình tròn tâm (x, y), bán kính r. Có thể tô bên trong, vẽ viền hoặc kết hợp cả hai.
function disk(c,x,y,r,fill,border,width=1){
  c.beginPath(); c.arc(x,y,r,0,TAU);
  if(fill){ c.fillStyle=fill; c.fill(); }
  if(border){ c.strokeStyle=border; c.lineWidth=width; c.stroke(); }
}

// Vẽ hình chữ nhật cho thân xe và nhãn tên, bo góc nếu trình duyệt hỗ trợ.
function box(c,x,y,w,h,r,fill,border){
  c.beginPath();
  if(c.roundRect)c.roundRect(x,y,w,h,r);
  else c.rect(x,y,w,h);
  c.fillStyle=fill; c.fill();
  if(border){ c.strokeStyle=border; c.lineWidth=1; c.stroke(); }
}

// Vẽ lưới nền quanh gốc (ox, oy). Mỗi ô rộng 0,5 m vì scale là số pixel ứng với 1 m.
function grid(c,w,h,ox,oy,scale){
  const step=scale/2;
  for(let i=-Math.ceil(ox/step);i*step<w-ox;i++){
    const x=ox+i*step;
    stroke(c,x,0,x,h,i%2?'#e6eefb':'#dae6f8',.8);
    if(i%4===0){
      for(let y=oy%(4*step);y<h;y+=4*step){
        stroke(c,x-3,y,x+3,y,'#adc4e5'); stroke(c,x,y-3,x,y+3,'#adc4e5');
      }
    }
  }
  for(let j=-Math.ceil(oy/step);j*step<h-oy;j++){
    stroke(c,0,oy+j*step,w,oy+j*step,j%2?'#e6eefb':'#dae6f8',.8);
  }
}

// Vẽ robot theo vị trí và hướng đi. Thân đỏ báo khoảng cách dưới ngưỡng,
// đèn giữa đỏ báo mất mọi liên kết, mũi tên cho biết robot đang di chuyển.
function rover(c,x,y,angle,size,danger,isolated,moving){
  c.save(); c.translate(x,y); c.rotate(angle); c.scale(size,size);
  const accent=danger?red:blue;
  c.shadowColor='#15387b42'; c.shadowBlur=8; c.shadowOffsetY=4;
  box(c,-16,-16,32,32,9,'#16264c'); c.shadowColor='transparent';
  for (const yy of [-18,11]){
    box(c,-15,yy,30,7,2.8,'#182943');
    for(let j=-11;j<=12;j+=4)stroke(c,j,yy+1,j,yy+6,'#506480',1.7);
  }
  box(c,-18,-13,36,26,7,'#dce7fc','#48659a');
  box(c,-17,-12,34,22,6,'#ffffff');
  const grad=c.createLinearGradient(-10,-10,9,10);
  grad.addColorStop(0,danger?'#ff7981':'#6099ff');grad.addColorStop(1,danger?'#d7293b':'#204ad8');
  box(c,-15,-10,29,20,5,grad);
  box(c,12,-7,4,14,2,'#142851');
  for(const yy of [-5,3])box(c,13,yy,2,2,1,'#54ffec');
  for(const yy of [-7,3])box(c,-17,yy,2,4,1,'#ff7b5a');
  disk(c,-2,0,8,'#18306c','#a9d4ff');
  disk(c,-2,0,6.4,'#f4faff');
  disk(c,-2,0,4.2,isolated?red:accent);
  disk(c,-3,-1,1.3,'#ffffffb8');
  if(moving){
    c.fillStyle=accent;c.beginPath();c.moveTo(29,0);c.lineTo(21,-5);c.lineTo(21,5);c.closePath();c.fill();
  }
  c.restore();
}

// Vẽ đội hình, quỹ đạo, liên kết và cảnh báo tại giây seconds.
// Khi preview bật, vẽ vào hình minh họa trong tab Kịch bản thay vì bản đồ chính.
function drawMap(sim,seconds,preview=false){
  const [c,w,h]=surface($(preview?'sceneMap':'field'));
  if(w<40||h<100)return;
  const k=Math.min(sim.frames.length-1,Math.floor(seconds*sim.fps+1e-7)), f=sim.frames[k];
  const a=sim.frames[Math.min(k+1,sim.frames.length-1)];
  const b=sim.frames[Math.max(0,k-1)];
  const mix=seconds*sim.fps-k;
  const scale=Math.min((w-30)/12.9,(h-(preview?44:96))/6.55);
  const ox=w/2,oy=h/2+5;
  const size=Math.min(1.35,Math.max(.48,scale/59));
  if(!preview)$('ruler').style.width=scale+'px';
  grid(c,w,h,ox,oy,scale);
  // Nội suy giữa hai mẫu liên tiếp để robot di chuyển mượt, rồi đổi tọa độ từ mét sang pixel.
  const points=f.p.map(([x,y],i)=>[ox+(x+(a.p[i][0]-x)*mix)*scale,oy+(y+(a.p[i][1]-y)*mix)*scale]);
  const dangerous=points.map(([x,y],i)=>points.some(([u,v],j)=>i!==j&&Math.hypot(x-u,y-v)<sim.safe*scale));
  const isolated=points.map((p,i)=>sim.edges.every((edge,j)=>!edge.includes(i)||f.links[j]!==0));
  if(preview||$('trails').checked){
    points.forEach(([x,y],i)=>{
      c.beginPath();
      for(let t=Math.max(0,k-100);t<=k;t++){
        const [u,v]=sim.frames[t].p[i];
        c.lineTo(ox+u*scale,oy+v*scale);
      }
      c.lineTo(x,y); c.strokeStyle='#377df54d';c.lineWidth=3;c.stroke();
    });
  }
  const crosses=[];
  sim.edges.forEach(([i,j],id)=>{
    const [x,y]=points[i],[u,v]=points[j],state=f.links[id];
    stroke(c,x,y,u,v,[blue+'c4','#8899b1',red][state],state===2?2:1.8,state?[7,6]:[]);
    if(state===2 && Math.hypot(x-u,y-v)>55*size)crosses.push([(x+u)/2,(y+v)/2]);
    if(!state){
      const z=((seconds*.52+id*.31)%1);
      disk(c,x+(u-x)*z,y+(v-y)*z,3.3,'#fff',blue,1.8);
    }
  });
  for(const [x,y] of crosses){
    disk(c,x,y,9,'#fff',red,1.6);
    stroke(c,x-3,y-3,x+3,y+3,red,1.9);stroke(c,x-3,y+3,x+3,y-3,red,1.9);
  }
  // Mỗi vòng có bán kính bằng nửa ngưỡng. Hai vòng cùng loại vừa chạm nhau
  // khi khoảng cách giữa tâm hai robot bằng đúng ngưỡng tương ứng.
  if(preview||$('rings').checked){
    points.forEach(([x,y],i)=>{
      const color=dangerous[i]?red:blue;
      c.setLineDash([4,3]);
      disk(c,x,y,scale*(sim.sense ?? 1.25)/2,color+'10',color+'91',1.2);
      c.setLineDash([]);
      disk(c,x,y,scale*sim.safe/2,color+'21',color+'80',1.2);
    });
  }
  const labels=[];
  points.forEach(([x,y],i)=>{
    let vx=a.p[i][0]-b.p[i][0],vy=a.p[i][1]-b.p[i][1];
    const moving=Math.hypot(vx,vy)>0.0001;
    if(!moving){vx=ox-x;vy=oy-y}
    rover(c,x,y,Math.atan2(vy,vx),size,dangerous[i],isolated[i],moving);
    // Ưu tiên đặt tên phía trên, tránh che các robot khác.
    const wide=w>580, dh=wide?21:16,dw=(i===9?37:30)*(wide?1:.78);
    for(const dir of [-1,1,0,2]){
      const offset=Math.max(23*size,scale*(sim.sense ?? 1.25)/2)+dh/2+3;
      const cx=x+(dir===0?-1:dir===2?1:0)*(offset+6);
      const cy=y+(Math.abs(dir)===1?dir*offset:0);
      if(!preview && ((cy<56 && (cx<275 || cx>w-65)) || (cy>h-39 && cx<425)))continue;
      if(cx<dw/2 || cx>w-dw/2 || cy<dh/2 || cy>h-dh/2)continue;
      if(labels.some(l=>Math.abs(l.cx-cx)<dw+2 && Math.abs(l.cy-cy)<dh+2))continue;
      if(points.some(([px,py],j)=>i!==j&&Math.abs(px-cx)<dw/2+18*size&&Math.abs(py-cy)<dh/2+18*size))continue;
      labels.push({cx,cy,dw,dh,i});break;
    }
  });
  for(const {cx,cy,dw,dh,i} of labels){
    const warning=dangerous[i]||isolated[i];
    box(c,cx-dw/2,cy-dh/2,dw,dh,6,warning?'#ffedef':'#fff',warning?'#ffc6cd':'#c4d6f3');
    c.font='bold '+(w>580?12:10)+'px Arial';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=warning?'#ca263a':'#234993';c.fillText('R'+(i+1),cx,cy+.7);
  }
  if(preview)return;
  const event=$('event');
  const nearest=f.distance<sim.safe?pairName(f):'';
  event.classList.toggle('ok',f.error<=sim.tol && f.distance>=sim.safe);
  const target=isolated.findIndex((yes,i)=>yes&&sim.edges.some((e,j)=>e.includes(i)&&f.links[j]===2));
  event.textContent=f.distance<sim.safe?'Cảnh báo · '+nearest+' < '+sim.safe.toFixed(2)+' m':
    f.error<=sim.tol?'Đạt ngưỡng':target>=0?'DoS · R'+(target+1)+' bị cô lập':
    f.links.includes(1)?f.links.filter(v=>v===1).length+' liên kết mất gói':'';
}

// Tìm cặp gần nhất trong một mẫu để hiển thị tên như R1–R4. Nếu bằng nhau, lấy cặp gặp trước.
function pairName(f){
  let min=Infinity,names;
  for(let i=0;i<f.p.length;i++){
    for(let j=i+1;j<f.p.length;j++){
      const distance=Math.hypot(f.p[i][0]-f.p[j][0],f.p[i][1]-f.p[j][1]);
      if(distance<min){
        min=distance;names='R'+(i+1)+'–R'+(j+1);
      }
    }
  }
  return names;
}

// Đọc chỉ số của mẫu f. Riêng số liên kết hoạt động được tính bằng cách đếm các mã 0.
const value=(f,key)=>key==='active'?f.links.filter(v=>v===0).length:f[key];

// Vẽ một chỉ số theo thời gian. Khi chỉ có một lượt, đánh dấu thời điểm đang xem.
// Khi so sánh, vẽ các lượt trên cùng thang đo để thấy chênh lệch giữa các kịch bản.
function plot(id,key,runs,colors,threshold){
  const [c,w,h]=surface($(id));
  const compact=runs.length===1, duration=runs[0].duration;
  const left=25,right=w-12,bottom=h-21,top=9;
  const max=Math.ceil(Math.max(...runs.map(r=>key==='active'?r.edges.length:Math.max(...r.frames.map(f=>f[key])))));
  // X đổi giây thành tọa độ ngang, Y đổi giá trị chỉ số thành tọa độ dọc tính từ mép trên Canvas.
  const X=t=>left+(right-left)*t/duration,Y=v=>bottom-v/max*(bottom-top);
  c.font='11px Arial';c.textBaseline='middle';c.textAlign='right';
  for(const v of [0,key==='active'?Math.floor(max/2):max/2,max]){
    stroke(c,left,Y(v),right,Y(v),'#e5ebf4',1,[4,4]);
    c.fillStyle='#7987a1';c.fillText(v.toString(),left-6,Y(v));
  }
  c.textAlign='center';
  for(let t=0;t<=duration;t+=6)c.fillText(t+'s',X(t),h-7);
  if(threshold){
    stroke(c,left,Y(threshold),right,Y(threshold),red+'ad',1.3,[4,4]);
  }
  runs.forEach((run,i)=>{
    const color=colors[i];
    c.beginPath();
    let prev;
    for(const f of run.frames){
      const v=value(f,key);
      if(key==='active'&&prev!==undefined&&prev!==v)c.lineTo(X(f.t),Y(prev));
      c.lineTo(X(f.t),Y(v));prev=v;
    }
    c.strokeStyle=color; c.lineWidth=2.1;c.stroke();
    if(compact){
      c.lineTo(right,bottom);c.lineTo(left,bottom);c.closePath();
      const fill=c.createLinearGradient(0,top,0,bottom);
      fill.addColorStop(0,color+'2b');fill.addColorStop(1,color+'06');
      c.fillStyle=fill;c.fill();
      const x=X(seconds), y=Y(value(frame(),key));
      stroke(c,x,top,x,bottom,color+'75',1.2,[3,3]);disk(c,x,y,4.5,color,'white',1.6);
    }
  });
}

// Tính phần trăm đã trượt giữa hai đầu thang để CSS tô màu phần tương ứng.
function fillRange(el){
  el.style.setProperty('--fill',100*(el.value-el.min)/(el.max-el.min)+'%');
}

// Đồng bộ số robot và tỷ lệ mất gói hiển thị với vị trí hai thanh trượt.
function updateSliders(){
  for(const id of ['count','loss']){
    $(id+'Out').textContent=$(id).value+(id==='loss'?'%':'');
    fillRange($(id));
  }
}

// Cập nhật đồng hồ, bản đồ, ba chỉ số và biểu đồ của tab Mô phỏng tại cùng thời điểm.
function render(){
  if(!sim || page!=='simulation')return;
  const f=frame();
  $('time').textContent=seconds.toFixed(2)+' s';
  $('phase').textContent=playing?'Đang chạy':seconds===0?'Sẵn sàng':seconds>=sim.duration?'Hoàn tất':'Tạm dừng';
  $('seek').value=indexAt();fillRange($('seek'));
  drawMap(sim,seconds);
  const active=value(f,'active');
  $('error').textContent=f.error.toFixed(2);
  $('distance').textContent=f.distance.toFixed(2);
  $('distance').style.color=f.distance<sim.safe?red:'';
  $('distanceNote').textContent=f.distance<sim.safe?'Vi phạm ngưỡng':'An toàn ≥ '+sim.safe.toFixed(2)+' m';
  $('active').textContent=active;
  $('total').textContent='/ '+sim.edges.length;
  $('activeNote').textContent=(100*active/sim.edges.length).toFixed(1)+'% khả dụng';
  plot('errorPlot','error',[sim],[blue],sim.tol);
  plot('distancePlot','distance',[sim],[green],sim.safe);
  plot('activePlot','active',[sim],[purple]);
}

// Bắt đầu hoặc tạm dừng phát. Hủy lịch vẽ cũ để chỉ có một vòng phát chạy tại một thời điểm.
// Nếu người dùng phát lại sau khi hết lượt, đưa đồng hồ về giây 0.
function playback(run){
  cancelAnimationFrame(animation);
  playing=run && !!sim && page==='simulation';
  if(playing && seconds>=sim.duration)seconds=0;
  const end=sim&&seconds>=sim.duration;
  $('play').innerHTML=playing?icon('pause')+'Tạm dừng':icon('play')+(end?'Phát lại':seconds?'Tiếp tục':'Bắt đầu');
  render();
  if(playing){lastTime=performance.now();animation=requestAnimationFrame(advance)}
}

// Mỗi lần trình duyệt chuẩn bị vẽ, tăng thời gian mô phỏng theo tốc độ phát đã chọn.
// Chỉ tính tối đa 200 ms mỗi lần để tránh nhảy quá xa khi trình duyệt bị chậm.
function advance(now){
  seconds=Math.min(sim.duration,seconds+Math.min(Math.max(0,now-lastTime),200)*.001*Number($('speed').value));
  lastTime=now;
  if(seconds>=sim.duration){playback(false);return}
  render();animation=requestAnimationFrame(advance);
}

// Tua tới giây t trong phạm vi lượt chạy rồi tạm dừng để xem chi tiết.
function jump(t){if(!sim)return;seconds=Math.min(sim.duration,Math.max(0,t));playback(false)}
// Các nút phát, đặt lại và thanh tua cùng điều khiển thời điểm đang xem.
$('play').onclick=()=>playback(!playing);
$('reset').onclick=()=>jump(0);
$('seek').oninput=()=>{if(sim)jump(Number($('seek').value)/sim.fps)};
// Đổi vị trí bấm trên biểu đồ thành thời gian, trừ lề trái 25 px và lề phải 12 px như trong plot().
for(const el of document.querySelectorAll('.metrics canvas')){
  el.onclick=e=>{if(sim)jump(sim.duration*(e.offsetX-25)/(el.clientWidth-37))};
}
$('rings').onchange=$('trails').onchange=render;

// Phóng to hoặc thu nhỏ vùng mô phỏng, cập nhật nút và vẽ lại theo kích thước mới.
function expand(on){
  $('stage').classList.toggle('full',on);
  $('expand').innerHTML=icon(on?'shrink':'expand');
  $('expand').title=on?'Thu nhỏ':'Phóng to mô phỏng';
  $('expand').setAttribute('aria-label',$('expand').title);
  document.body.style.overflow=on?'hidden':'';
  render();
}
$('expand').onclick=()=>expand(!$('stage').classList.contains('full'));
// Dùng phím mũi tên để chuyển phần báo cáo, Escape để thu nhỏ và phím cách để phát hoặc dừng.
window.onkeydown=e=>{
  if(page==='scenarios' && e.target.tagName!=='INPUT' && !e.altKey && !e.metaKey && !e.ctrlKey){
    if(e.key==='ArrowLeft' && part>0)showPart(part-1);
    if(e.key==='ArrowRight' && part<chapters.length-1)showPart(part+1);
  }
  if(e.key==='Escape')expand(false);
  if(page==='simulation'&&e.code==='Space'&&e.target===document.body){
    e.preventDefault();$('play').click();
  }
};

// Đọc số robot, phần trăm mất gói và hai tùy chọn DoS, tránh va chạm từ bảng điều khiển.
function settings(){
  return {n:+$('count').value,loss:+$('loss').value,dos:$('dos').checked,safety:$('safety').checked};
}

// Gửi cấu hình cho Python qua /api/simulate. API nhận hai tùy chọn dưới dạng 0 hoặc 1.
// Trả về dữ liệu JSON của cả lượt chạy hoặc báo lỗi nếu yêu cầu HTTP thất bại.
async function getRun({n,loss,dos,safety}){
  const query=new URLSearchParams({n,loss,dos:+dos,safety:+safety});
  const response=await fetch('/api/simulate?'+query);
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.json();
}

// Hiển thị trạng thái kết nối và khóa các nút cần dữ liệu khi đang tính hoặc gặp lỗi.
function state(busy,error=false){
  $('status').classList.toggle('online',!busy&&!error);
  $('status').textContent=error?'Lỗi kết nối':busy?'Đang tính toán':'Đã kết nối';
  $('alert').hidden=!error;
  $('closest').disabled=$('export').disabled=$('play').disabled=busy||error;
}

// Nạp lượt chạy theo cấu hình hiện tại, tìm lúc hai robot gần nhau nhất và cập nhật thanh tua.
// restart đưa thời gian về 0, autoplay quyết định có phát ngay sau khi nạp xong hay không.
async function loadRun({restart=false,autoplay=playing}={}){
  // Mỗi yêu cầu có một số thứ tự. Nếu cấu hình hoặc tab đã đổi, bỏ qua kết quả cũ về muộn.
  const request=++version, cfg=settings();
  playback(false);
  state(true);
  const preset=scenarios.findIndex(s=>s.dos===cfg.dos&&s.safety===cfg.safety&&s.loss===cfg.loss);
  $('preset').selectedIndex=preset<0?4:preset;
  try{
    const data=await getRun(cfg);
    if(request!==version)return;
    sim=data;if(restart)seconds=0;
    const closest=sim.frames.find(f=>f.distance===sim.summary.minimum);
    $('closest').innerHTML=icon('distance')+'Xem lúc gần nhất · '+pairName(closest)+' · '+closest.distance.toFixed(3)+' m tại '+closest.t.toFixed(2)+' s';
    $('closest').classList.toggle('warn',closest.distance<sim.safe);
    $('closest').onclick=()=>{jump(closest.t);$('stage').scrollIntoView({block:'nearest'})};
    $('seek').max=sim.frames.length-1;
    $('end').textContent=sim.duration+' s';
    state(false);playback(autoplay);
  }catch(e){if(request===version)state(false,true)}
}

// Áp dụng kịch bản thứ k, giữ số robot người dùng đã chọn và chạy lại từ đầu.
function choose(k,autoplay=false){
  const s=scenarios[k];
  $('loss').value=s.loss;$('dos').checked=s.dos;$('safety').checked=s.safety;
  updateSliders();loadRun({restart:true,autoplay});
}
$('preset').onchange=()=>choose($('preset').selectedIndex,playing);
// Khôi phục cấu hình ban đầu với 6 robot và kịch bản DoS có tránh va chạm.
$('defaults').onclick=()=>{
  $('count').value=6;$('rings').checked=$('trails').checked=true;$('speed').value=1;choose(3);
};
$('count').oninput=$('loss').oninput=updateSliders;
for(const id of ['safety','dos','loss','count'])$(id).onchange=()=>loadRun({restart:id==='count'});

// Vẽ hai biểu đồ so sánh sai số và khoảng cách, dùng cùng màu cho mỗi kịch bản trên cả hai biểu đồ.
function comparePlots(){
  if(!cases)return;
  const colors=scenarios.map(s=>s.color);
  plot('compareError','error',cases,colors,cases[0].tol);
  plot('compareDistance','distance',cases,colors,cases[0].safe);
}

// Gửi đồng thời bốn yêu cầu với cùng số robot. Khi đủ kết quả, lập bảng so sánh
// và gắn nút phát lại cho từng dòng.
async function compare(){
  const request=++version,n=+$('count').value;
  state(true);$('sample').textContent=n+' robot · Mất gói ngẫu nhiên ở ca 2 là 30%';
  try{
    const data=await Promise.all(scenarios.map(s=>getRun({...s,n})));
    if(request!==version)return;
    cases=data;
    $('rows').innerHTML=cases.map(({summary:s,safe},k)=>
      '<tr><td><b style="background:'+scenarios[k].color+'"></b>'+nameOf(k)+'</td>'+
      '<td>'+(100*s.availability).toFixed(1)+'%</td><td>'+(s.settled===null?'Chưa đạt':s.settled.toFixed(2)+' s')+'</td>'+
      '<td>'+s.final.toFixed(3)+' m</td><td style="color:'+(s.minimum<safe?red:green)+'">'+s.minimum.toFixed(3)+' m</td>'+
      '<td>'+s.unsafe.toFixed(2)+' s</td><td><button aria-label="Phát '+nameOf(k)+'">'+icon('play')+'</button></td></tr>').join('');
    $('rows').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
      history.pushState(null,'','#simulation');route(i);
    });
    comparePlots();state(false);
  }catch(e){if(request===version)state(false,true)}
}
// Báo cáo dùng cố định sáu robot, độc lập với cấu hình của tab Mô phỏng.
const chapters=[...document.querySelectorAll('.chapter')];
const parts=[...document.querySelectorAll('.chapters button')];
const scenes=[
  {preset:0, title:'Từ vị trí xuất phát đến lục giác',
   cue:'Ở thời điểm xuất phát, khoảng cách giữa các robot chưa đồng đều. Đến cuối lượt, sáu robot tạo thành lục giác đều.',
   marks:[['Ban đầu',0],['Đội hình cuối',24]]},
  {preset:0, title:'Mạng ổn định',
   cue:'Cả 9 liên kết đều hoạt động. Từ giây 14,75 đến hết lượt, sai số duy trì ở mức 0,10 m hoặc thấp hơn.',
   marks:[['Xuất phát',0],['Hội tụ · 14,75 s',14.75]]},
  {preset:1, title:'Mất gói ngẫu nhiên',
   cue:'Tại giây thứ 24, sai số của ba lượt thử lần lượt là 0,007 m, 0,042 m và 0,706 m. Chỉ lượt mất gói 50% còn vượt ngưỡng hội tụ.',
   marks:[['10%',null,10],['30%',null,30],['50%',null,50],['Cuối lượt',24]]},
  {preset:2, title:'DoS · Tắt tránh va chạm',
   cue:'Ở giây 3,45, R1 và R4 tiến sát nhau trong khi R2 bị cô lập. Tại giây thứ 4, hai liên kết của R2 chuyển từ đỏ sang xanh.',
   marks:[['R1–R4 · 3,45 s',3.45],['R2 nối lại · 4 s',4],['R4 · 8 s',8],['R6 · 16 s',16]]},
  {preset:3, title:'DoS · Bật tránh va chạm',
   cue:'Mốc 3,45 giây dùng để so sánh R1 và R4 giữa hai lượt DoS. Mốc 2,10 giây cho thấy khoảng cách nhỏ nhất của lượt có bảo vệ.',
   marks:[['R1–R4 · 3,45 s',3.45],['R1–R5 · 2,10 s',2.1],['Hội tụ · 19,20 s',19.2]]},
  {cue:'Lực đẩy bắt đầu tác động khi khoảng cách dưới 1,25 m. Hệ thống ghi nhận vi phạm an toàn khi khoảng cách dưới 0,80 m.'}
];
let part=0, sceneRun, sceneTick=0, sceneAnimation=0, textSize=18;
// Làm tròn đến d chữ số sau dấu phẩy và dùng dấu phẩy thập phân trong báo cáo.
const decimal=(v,d=2)=>v.toFixed(d).replace('.',',');

// Cập nhật hình minh họa, số liệu và nút mốc đang chọn ở mẫu sceneTick của tab Kịch bản.
function renderScene(){
  if(page!=='scenarios'||!sceneRun)return;
  const f=sceneRun.frames[sceneTick];
  drawMap(sceneRun,f.t,true);
  $('sceneSeek').value=sceneTick;
  fillRange($('sceneSeek'));
  $('sceneTime').textContent=decimal(f.t)+' s';
  $('sceneError').textContent=decimal(f.error,3)+' m';
  $('sceneMin').textContent=decimal(f.distance,3)+' m';
  $('sceneMin').style.color=f.distance<sceneRun.safe?red:green;
  $('sceneLinks').textContent=value(f,'active')+' / '+sceneRun.edges.length;
  $('moments').querySelectorAll('button').forEach((btn,i)=>{
    const [,time,rate]=scenes[part].marks[i];
    btn.setAttribute('aria-pressed',rate!==undefined?rate===sceneRun.loss:time===f.t);
  });
}

// Dừng vòng phát minh họa và giữ nguyên mẫu đang xem để có thể tiếp tục từ đó.
function pauseScene(){
  cancelAnimationFrame(sceneAnimation);
  sceneAnimation=0;
  $('scenePlay').innerHTML=icon('play')+'Phát';
}

// Tạm dừng và chuyển hình minh họa tới mẫu số tick. Khác với jump(), đầu vào ở đây là chỉ số mẫu.
function seekScene(tick){
  pauseScene();
  sceneTick=tick;
  renderScene();
}
// Bật hoặc dừng phát minh họa. Nếu đã ở mẫu cuối, phát lại từ đầu.
$('scenePlay').onclick=()=>{
  if(sceneAnimation){pauseScene();return}
  if(!sceneRun)return;
  if(sceneTick===sceneRun.frames.length-1)sceneTick=0;
  const startTick=sceneTick, start=performance.now();
  $('scenePlay').innerHTML=icon('pause')+'Dừng';

  // Tính mẫu cần hiển thị từ thời gian đã trôi qua kể từ lúc bấm phát.
  // Chỉ vẽ khi sang mẫu mới và dừng ở mẫu cuối.
  function step(now){
    const tick=Math.min(sceneRun.frames.length-1,startTick+Math.floor(Math.max(0,now-start)*sceneRun.fps/1000));
    if(tick!==sceneTick){sceneTick=tick;renderScene()}
    if(tick===sceneRun.frames.length-1)pauseScene();
    else sceneAnimation=requestAnimationFrame(step);
  }
  renderScene();
  sceneAnimation=requestAnimationFrame(step);
};
$('sceneSeek').oninput=()=>seekScene(Number($('sceneSeek').value));
$('sceneReset').onclick=()=>seekScene(0);

// Nạp minh họa cho phần báo cáo đang đọc với 6 robot. Nếu có rate, dùng tỷ lệ mất gói này
// để người đọc thử các mức khác nhau tại cùng một thời điểm.
async function loadScene(rate){
  const request=++version;
  const scene=scenes[part], config=scenarios[scene.preset];
  pauseScene();sceneRun=null;
  state(true);
  $('illustration').inert=true;
  $('illustration').setAttribute('aria-busy','true');
  $('sceneTitle').textContent=scene.title+(rate?' · '+rate+'%':'');
  try{
    const data=await getRun({...config,n:6,loss:rate??config.loss});
    if(request!==version)return;
    sceneRun=data;
    $('sceneSeek').max=data.frames.length-1;
    $('illustration').inert=false;
    $('illustration').setAttribute('aria-busy','false');
    renderScene();
    state(false);
  }catch(e){if(request===version)state(false,true)}
}

// Chuyển đến phần k của báo cáo và tạo các nút xem nhanh theo mốc thời gian hoặc tỷ lệ mất gói.
// Giữ nguyên thời điểm khi chuyển qua lại giữa hai phần DoS để so sánh tác dụng của lực đẩy.
function showPart(k){
  const sameMoment=(part===3&&k===4)||(part===4&&k===3);
  if(k!==part&&!sameMoment)sceneTick=0;
  part=k;
  const scene=scenes[k];
  pauseScene();sceneRun=null;version++;
  chapters.forEach((el,i)=>{
    el.hidden=i!==k;
    if(i===k)parts[i].setAttribute('aria-current','step');
    else parts[i].removeAttribute('aria-current');
  });
  $('part').textContent='Phần '+(k+1)+' / '+chapters.length;
  $('prevPart').disabled=k===0;
  $('nextPart').textContent=k===chapters.length-1?'Về mở đầu ↺':'Phần tiếp →';
  $('cueText').textContent=scene.cue;
  $('moments').replaceChildren();
  $('illustration').hidden=!scene.marks;
  $('recap').hidden=!!scene.marks;
  if(scene.marks){
    for(const [label,t,rate] of scene.marks){
      const btn=document.createElement('button');
      btn.textContent=label;
      btn.onclick=()=>{
        if(rate!==undefined)loadScene(rate);
        else if(sceneRun)seekScene(Math.round(t*sceneRun.fps));
      };
      $('moments').append(btn);
    }
    loadScene(k===2?30:undefined);
  }else state(false);
  window.scrollTo(0,0);
}
parts.forEach((btn,i)=>btn.onclick=()=>showPart(i));
$('prevPart').onclick=()=>showPart(part-1);
$('nextPart').onclick=()=>showPart((part+1)%chapters.length);

// Tăng hoặc giảm cỡ chữ báo cáo theo số pixel yêu cầu, trong khoảng 16 đến 26 px.
function changeSize(step){
  textSize=Math.max(16,Math.min(26,textSize+step));
  $('scenarios').style.setProperty('--reading-size',textSize+'px');
  $('smaller').disabled=textSize===16;
  $('larger').disabled=textSize===26;
}
$('smaller').onclick=()=>changeSize(-2);
$('larger').onclick=()=>changeSize(2);
$('printReport').onclick=()=>{pauseScene();window.print()};

// Sơ đồ diễn giải thuật toán dùng các liên kết trong bản ghi của Python.
// Tọa độ ở đây chỉ để bố trí đỉnh đồ thị, không biểu diễn khoảng cách vật lý.
const graphPoints=[[80,53],[180,24],[280,53],[280,143],[180,172],[80,143]];
let graphRun, graphRobot=1;
// Tạo một nút cho mỗi robot. Bấm vào nút để xem hàng Laplacian tương ứng.
const graphNodes=graphPoints.map(([x,y],i)=>{
  const node=document.createElement('button');
  node.textContent='R'+(i+1);
  node.style.left=x/360*100+'%';
  node.style.top=y/196*100+'%';
  node.onclick=()=>{graphRobot=i;renderGraph()};
  $('graphNodes').append(node);
  return node;
});
scenarios.forEach((s,k)=>{
  const suffix=s.loss?' · '+s.loss+'%':'';
  $('graphCase').add(new Option((k+1)+'. '+nameOf(k)+suffix,k));
});

// Dựng sơ đồ mạng ở thời điểm đang chọn, liệt kê hàng xóm và viết công thức đồng thuận cho một robot.
// Kiểm tra cảm biến riêng vì robot ở gần vẫn có thể gây lực đẩy khi mất liên lạc.
function renderGraph(){
  if(!graphRun)return;
  const i=graphRobot, frame=graphRun.frames[+$('graphSeek').value];
  const row=Array(graphRun.n).fill(0), peers=[];
  // Mỗi liên kết còn hoạt động với hàng xóm j thêm 1 vào ô đường chéo và đặt −1 tại cột j.
  // Các cạnh bị ngắt vẫn được vẽ để giải thích vì sao chúng không góp vào hàng Laplacian.
  const lines=graphRun.edges.map(([a,b],k)=>{
    const state=frame.links[k], touches=a===i||b===i;
    if(!state&&touches){
      const j=a===i?b:a;
      row[j]=-1;
      row[i]++;
      peers.push(j);
    }
    const [x,y]=graphPoints[a],[u,v]=graphPoints[b];
    const kind=state===2?'blocked':state===1?'lost':touches?'direct':'other';
    return '<line class="'+kind+'" x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'"/>';
  });
  $('graphEdges').innerHTML=lines.join('');
  graphNodes.forEach((node,j)=>{
    node.classList.toggle('peer',row[j]===-1);
    node.setAttribute('aria-pressed',i===j);
  });
  peers.sort((a,b)=>a-b);
  // Đổi chỉ số từ 0 thành tên robot trên sơ đồ, ví dụ 0 thành R1.
  const label=j=>'R'+(j+1);
  // Tạo chỉ số dưới cho công thức, ví dụ q₁ là tâm ảo của R1.
  const sub=j=>'₁₂₃₄₅₆'[j];
  const terms=peers.map(j=>'q'+sub(j));
  const rhs=peers.length?'0,22 × ('+terms.join(' + ')+' − '+(row[i]>1?row[i]:'')+'q'+sub(i)+')':'0';
  $('graphPeers').textContent=label(i)+(peers.length?' nhận dữ liệu từ '+peers.map(label).join(', '):' mất tất cả liên kết');
  $('graphRow').textContent='Hàng '+(i+1)+' của L(t) = [ '+row.join('  ')+' ]';
  $('graphLaw').textContent='u'+sub(i)+' = '+rhs;
  const [x,y]=frame.p[i];
  const nearby=frame.p.flatMap(([u,v],j)=>j!==i&&Math.hypot(x-u,y-v)<graphRun.sense?[label(j)]:[]);
  const local=graphRun.safety&&nearby.length>0;
  $('graphSafety').textContent=(!graphRun.safety?'Lực đẩy đang tắt.':
    local?'Cảm biến kích hoạt lực đẩy do '+nearby.join(', ')+' ở cách '+label(i)+' dưới 1,25 m.':
    'Tránh va chạm đang bật. Không có robot nào cách '+label(i)+' dưới 1,25 m.')+
    (!peers.length&&!local?' '+label(i)+' đứng yên ở bước này.':'');
  $('graphTime').textContent=decimal(frame.t)+' s';
  fillRange($('graphSeek'));
}

// Nạp dữ liệu 6 robot của kịch bản được chọn và khóa sơ đồ tương tác cho đến khi có kết quả.
async function loadGraph(){
  const request=++version;
  graphRun=null;
  state(true);
  $('graphView').inert=true;
  $('graphView').setAttribute('aria-busy','true');
  try{
    const data=await getRun({...scenarios[+$('graphCase').value],n:6});
    if(request!==version)return;
    graphRun=data;
    $('graphSeek').max=data.frames.length-1;
    renderGraph();
    $('graphView').inert=false;
    $('graphView').setAttribute('aria-busy','false');
    state(false);
  }catch(e){if(request===version)state(false,true)}
}
$('graphSeek').oninput=renderGraph;
$('graphCase').onchange=loadGraph;
// Đưa sơ đồ về R2 ở giây 0 của kịch bản mạng ổn định.
$('graphReset').onclick=()=>{
  graphRobot=1;
  $('graphSeek').value=0;
  $('graphCase').value=0;
  loadGraph();
};

// Đọc phần sau dấu # trong địa chỉ để mở đúng tab, dừng lượt phát cũ và nạp nội dung tương ứng.
// Khi người dùng bấm phát từ bảng so sánh, replay là chỉ số kịch bản cần mở.
function route(replay){
  pauseScene();
  playback(false);expand(false);version++;
  page=location.hash.slice(1);
  if(!['simulation','scenarios','compare','theory'].includes(page))page='simulation';
  document.querySelectorAll('nav a').forEach(el=>{
    const active=el.hash==='#'+page;
    el.classList.toggle('current',active);
    $(el.hash.slice(1)).hidden=!active;
  });
  const titles={
    simulation:['Đồng thuận mạng đa robot','Phối hợp an toàn khi truyền thông gián đoạn và chịu tác động của DoS.'],
    scenarios:['Kịch bản báo cáo','6 robot · 4 kịch bản · Dùng phím ← và → để chuyển phần.'],
    compare:['So sánh kịch bản','Bốn thử nghiệm trên cùng đội hình và vị trí ban đầu.'],
    theory:['Nguyên lý đồng thuận và phối hợp an toàn','Từ thông tin của từng robot đến đội hình chung của cả mạng.']
  };
  [$('title').textContent,$('subtitle').textContent]=titles[page];
  $('printReport').hidden=page!=='scenarios' && page!=='theory';
  $('export').hidden=page==='theory'||page==='scenarios';$('alert').hidden=true;
  if(page==='compare')compare();
  else if(page==='scenarios')showPart(part);
  else if(page==='theory')loadGraph();
  else if(page==='simulation'){
    if(Number.isInteger(replay))choose(replay,true);
    else loadRun();
  }else state(false);
  window.scrollTo(0,0);
}

// Tải tệp CSV theo tab đang xem. Tab So sánh xuất một dòng cho mỗi kịch bản,
// tab Mô phỏng xuất một dòng cho mỗi mẫu, gồm cả tọa độ robot và trạng thái từng liên kết.
function csv(){
  const rows=[];
  if(page==='compare'){
    rows.push(['Kịch bản','Số robot','Mất gói (%)','DoS','Bảo vệ','Khả dụng (%)','Hội tụ (s)','Sai số cuối (m)','Gần nhất (m)','Dưới ngưỡng (s)']);
    cases.forEach(({n,loss,dos,safety,summary:s},i)=>rows.push([nameOf(i),n,loss,+dos,+safety,(100*s.availability).toFixed(3),s.settled??'Chưa đạt',s.final,s.minimum,s.unsafe]));
  }else {
    rows.push(['t_s','n','loss_pct','dos','safety','error_m','min_m','active','total','below_0.80m',
      ...sim.frames[0].p.flatMap((_,i)=>['x'+(i+1)+'_m','y'+(i+1)+'_m']),
      ...sim.edges.map(([a,b])=>'R'+(a+1)+'_R'+(b+1))]);
    sim.frames.forEach(f=>rows.push([f.t,sim.n,sim.loss,+sim.dos,+sim.safety,f.error,f.distance,value(f,'active'),sim.edges.length,+(f.distance<sim.safe),
      ...f.p.flat(),...f.links.map(s=>['ok','loss','DoS'][s])]));
  }
  const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='SwarmLab-'+page+'.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}
$('export').onclick=csv;
$('retry').onclick=window.onhashchange=()=>route();
// Vẽ lại nội dung của tab đang mở theo kích thước cửa sổ mới.
window.onresize=()=>{if(page==='compare')comparePlots();else if(page==='scenarios')renderScene();else render()};
// Khi bấm lại liên kết của tab hiện tại, cuộn lên đầu trang và giữ nguyên dữ liệu.
document.querySelectorAll('a[href^="#"]').forEach(link=>{
  link.onclick=e=>{
    if(link.hash===location.hash || (page==='simulation' && link.hash==='#simulation')){
      e.preventDefault();window.scrollTo(0,0);
    }
  };
});
updateSliders();route();
