{
const $=s=>document.querySelector(s);
const items=[]; // {file,name,thumb:{src,w,h},ar,px,py,size,bad}
let color='#ffffff',dl=null,sel=null,nFix=null,lay=null,ps=1;
const st=$('#status'),cv=$('#cv');
(async()=>{try{dl=await window.claude?.use?.('downloads')}catch(e){dl=null}})();

const live=()=>items.filter(i=>i.thumb&&!i.bad);
function opts(){const [w,h]=$('#shape').value.split('x').map(Number);return{mode:$('#mode').value,w,h,b:+$('#border').value,c:color}}

async function decode(file,maxSide){
  let bmp;
  try{bmp=await createImageBitmap(file,{imageOrientation:'from-image'})}
  catch(e){bmp=await new Promise((res,rej)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>res(im);im.onerror=()=>{URL.revokeObjectURL(u);rej(e)};im.src=u})}
  const iw=bmp.width||bmp.naturalWidth,ih=bmp.height||bmp.naturalHeight;
  if(!maxSide)return{src:bmp,w:iw,h:ih};
  const k=Math.min(1,maxSide/Math.max(iw,ih)),c=shrink(bmp,iw,ih,Math.round(iw*k),Math.round(ih*k));
  bmp.close?.();return{src:c,w:c.width,h:c.height};
}
function shrink(src,sw,sh,dw,dh){
  let cur=src,cw=sw,ch=sh;
  while(cw>dw*2&&ch>dh*2){const nw=Math.ceil(cw/2),nh=Math.ceil(ch/2),c=document.createElement('canvas');c.width=nw;c.height=nh;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(cur,0,0,nw,nh);cur=c;cw=nw;ch=nh}
  const c=document.createElement('canvas');c.width=dw;c.height=dh;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(cur,0,0,dw,dh);return c;
}

// ---------- layout (in slide units: one slide = o.w × o.h) ----------
function kind(it){return it.size!=='auto'?it.size:(it.ar>1.05?'medium':'large')}
function layout(o,L){
  const W=o.w,H=o.h,m=Math.round(Math.min(W,H)*o.b/100),g=m,cells=[];
  if(o.mode==='single'){
    L.forEach((it,i)=>{const k=Math.min((W-2*m)/it.ar,H-2*m),w=k*it.ar,h=k;cells.push({it,x:i*W+(W-w)/2,y:(H-h)/2,w,h})});
    return{N:L.length,cells,auto:L.length};
  }
  const fh=H-2*m,cols=[],cap={small:3,medium:2};
  for(let i=0;i<L.length;){
    const k=kind(L[i]);
    if(k==='page'){cols.push({w:W-2*m,c:[L[i]],page:true});i++;continue}
    const run=[L[i]];i++;
    while(cap[k]&&run.length<cap[k]&&L[i]&&kind(L[i])===k){run.push(L[i]);i++}
    const h=(fh-g*(run.length-1))/run.length;
    cols.push({w:Math.max(h*run.reduce((a,x)=>a+x.ar,0)/run.length,W*.25),c:run});
  }
  if(!$('#cross').checked)for(const c of cols)c.w=Math.min(c.w,W-2*m);
  const place=(col,x,w)=>{const n=col.c.length,h=(fh-g*(n-1))/n;col.c.forEach((it,i)=>cells.push({it,x,y:m+i*(h+g),w,h}))};
  // Choose where slide breaks go: at a break every slide edge gets a full margin;
  // otherwise a photo must cross the cut with a good share on both sides.
  const K=cols.length,INF=1e9,MAXS=60,MAX=20,cross=$('#cross').checked;
  const segCost=(a,b,n)=>{
    const cnt=b-a;let sw=0;for(let i=a;i<b;i++){sw+=cols[i].w;if(cols[i].page&&(cnt>1||n>1))return INF}
    const f=(n*W-2*m-g*(cnt-1))/sw;if(!(cross?f>.55&&f<1.8:f>.3&&f<3))return INF;
    let cost=cnt*Math.log(f)**2*8+2,x=m;const ed=[];
    for(let i=a;i<b;i++){const w=cols[i].w*f;ed.push([x,x+w]);x+=w+g}
    for(let q=1;q<n;q++){
      const sx=q*W,e=ed.find(([l,r])=>l<sx&&r>sx);
      if(!e){cost+=8;continue}
      const side=Math.min(sx-e[0],e[1]-sx);if(side<.3*W)cost+=2+6*(1-side/(.3*W));
    }
    return cost;
  };
  const dp=Array.from({length:K+1},()=>new Array(MAXS+1).fill(INF)),bk=Array.from({length:K+1},()=>new Array(MAXS+1).fill(null));
  dp[0][0]=0;
  for(let j=1;j<=K;j++)for(let i=Math.max(0,j-8);i<j;i++)for(let n=1;n<=(cross?6:1);n++){
    const c=segCost(i,j,n);if(c>=INF)continue;
    for(let s0=0;s0+n<=MAXS;s0++){if(dp[i][s0]>=INF)continue;const v=dp[i][s0]+c;if(v<dp[j][s0+n]){dp[j][s0+n]=v;bk[j][s0+n]=[i,n]}}
  }
  let auto=-1;for(let s1=1;s1<=MAX;s1++)if(dp[K][s1]<INF&&(auto<0||dp[K][s1]<dp[K][auto]))auto=s1;
  let N=nFix||auto;
  if(N>0&&dp[K][N]>=INF){let best=-1;for(let s1=1;s1<=MAX;s1++)if(dp[K][s1]<INF&&(best<0||Math.abs(s1-N)<Math.abs(best-N)))best=s1;N=best}
  if(N>0){
    const segs=[];let j=K,s1=N;while(j>0){const [i,n]=bk[j][s1];segs.unshift([i,j,n]);j=i;s1-=n}
    let start=0;
    for(const [a2,b2,n] of segs){
      let sw=0;for(let i=a2;i<b2;i++)sw+=cols[i].w;
      const f=(n*W-2*m-g*(b2-a2-1))/sw;let x=start*W+m;
      for(let i=a2;i<b2;i++){const col=cols[i],w=col.w*f;
        place(col,x,w);
        x+=w+g}
      start+=n;
    }
    return{N,cells,auto};
  }
  // fallback: plain stretch
  const k=cols.length,sum=cols.reduce((a,c)=>a+c.w,0),T=sum+g*(k-1)+2*m;
  auto=Math.min(MAX,Math.max(1,Math.round(T/W)));N=Math.min(MAX,Math.max(1,nFix||auto));const tight=T>MAX*W*1.15;
  const f=Math.max(.05,(N*W-2*m-g*(k-1))/sum);
  let x=m;
  for(const col of cols){
    const w=col.w*f;
    place(col,x,w);
    x+=w+g;
  }
  return{N,cells,auto,tight};
}
function crop(img,it,w,h){const s=Math.max(w/img.w,h/img.h),sw=w/s,sh=h/s;return{sx:(img.w-sw)*it.px,sy:(img.h-sh)*it.py,sw,sh,ox:img.w*s-w,oy:img.h*s-h}}

// ---------- preview ----------
let raf=0;const draw=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(paint)};
let view='grid';
function scene(x,d,k,n,o){
  x.setTransform(d*ps,0,0,d*ps,-k*o.w*d*ps,0);x.imageSmoothingQuality='high';
  x.fillStyle=o.c;x.fillRect(k*o.w,0,n*o.w,o.h);
  for(const c of lay.cells){if(c.x+c.w<k*o.w||c.x>(k+n)*o.w)continue;const r=crop(c.it.thumb,c.it,c.w,c.h);x.drawImage(c.it.thumb.src,r.sx,r.sy,r.sw,r.sh,c.x,c.y,c.w,c.h)}
  if(sel)for(const c of lay.cells)if(c.it===sel){x.strokeStyle='#ff4d2e';x.lineWidth=5/ps;x.strokeRect(c.x+2.5/ps,c.y+2.5/ps,c.w-5/ps,c.h-5/ps)}
}
function paint(){
  const L=live(),o=opts();
  $('#zip').disabled=!L.length;$('#clear').disabled=!items.length;
  $('#drop').hidden=!!items.length;$('#work').hidden=!L.length;
  $('#slidesGrp').style.opacity=o.mode==='single'?.4:1;
  if(!L.length){$('#nOut').textContent='–';return}
  lay=layout(o,L);
  const strip1=view==='strip',stage=$('#stage'),tiles=$('#tiles'),d=Math.min(2,devicePixelRatio||1);
  stage.hidden=!strip1;tiles.hidden=strip1;$('#nav').hidden=!strip1;
  if(strip1){
    ps=Math.min(400,Math.max(260,innerHeight*.48))/o.h;
    const cw=lay.N*o.w*ps,ch=o.h*ps;
    cv.width=Math.round(cw*d);cv.height=Math.round(ch*d);cv.style.width=cw+'px';cv.style.height=ch+'px';
    const x=cv.getContext('2d');scene(x,d,0,lay.N,o);
    x.strokeStyle='rgba(255,77,46,.85)';x.lineWidth=1.5/ps;x.setLineDash([6/ps,5/ps]);
    for(let k=1;k<lay.N;k++){x.beginPath();x.moveTo(k*o.w,0);x.lineTo(k*o.w,o.h);x.stroke()}
    x.setLineDash([]);
    $('#ruler').innerHTML=Array.from({length:lay.N},(_,i)=>`<span style="width:${o.w*ps}px">Slide ${i+1}</span>`).join('');
  }else{
    const cols=Math.max(2,Math.floor((tiles.clientWidth+14)/240)),tw=(tiles.clientWidth-14*(cols-1))/cols;
    tiles.style.gridTemplateColumns=`repeat(${cols},minmax(0,1fr))`;ps=tw/o.w;
    while(tiles.children.length<lay.N){const f=document.createElement('figure'),fc=document.createElement('figcaption'),c=document.createElement('canvas');f.append(fc,c);tiles.append(f)}
    while(tiles.children.length>lay.N)tiles.lastChild.remove();
    [...tiles.children].forEach((f,k)=>{
      f.firstChild.textContent='Slide '+(k+1);const c=f.lastChild;c.dataset.k=k;
      c.width=Math.round(tw*d);c.height=Math.round(o.h*ps*d);c.style.aspectRatio=o.w+'/'+o.h;
      scene(c.getContext('2d'),d,k,1,o);
    });
  }
  $('#nOut').textContent=lay.N;$('#auto').setAttribute('aria-pressed',nFix?'false':'true');
  const bad=items.filter(i=>i.bad).map(i=>i.name);
  let msg=`${L.length} photos · ${lay.N} slide${lay.N>1?'s':''}`;
  if(bad.length)msg+=` · skipped (can't read): ${bad.join(', ')}`;
  st.className='';
  if(lay.tight){msg+=' · That’s a lot of photos for 20 slides, so they’re squeezed. Set some to Small or remove a few.';st.className='warn'}
  if(o.mode==='single'&&lay.N>20){msg+=` · Instagram allows 20 slides per post, so the ZIP will be split into ${Math.ceil(lay.N/20)} posts (post_1, post_2…).`}
  else if(o.mode==='collage')msg+=' · max 20';
  st.textContent=msg;
  buildStrip(L);
  panel();
}
// ---------- filmstrip ----------
const strip=$('#strip'),tag={small:'S',medium:'M',large:'L',page:'▣'};
function buildStrip(L){
  for(const it of L){
    if(!it.th){
      const b=document.createElement('button');b.type='button';b.className='th';b.setAttribute('aria-label',it.name);
      const c=document.createElement('canvas'),h=144;c.height=h;c.width=Math.round(h*it.ar);
      c.getContext('2d').drawImage(it.thumb.src,0,0,c.width,h);
      const n=document.createElement('i');b.append(c,n);b._it=it;it.th=b;
    }
  }
  if(strip.children.length!==L.length||L.some((it,i)=>strip.children[i]!==it.th))strip.replaceChildren(...L.map(i=>i.th));
  L.forEach((it,i)=>{const n=it.th.querySelector('i');n.textContent=i+1;if(tag[it.size]){const b=document.createElement('b');b.textContent=' '+tag[it.size];n.append(b)}it.th.classList.toggle('on',it===sel)});
}
function moveTo(it,idx){
  const L=live(),from=L.indexOf(it);idx=Math.max(0,Math.min(L.length-1,idx));
  if(from<0||idx===from)return;
  const tgt=L[idx];items.splice(items.indexOf(it),1);
  const j=items.indexOf(tgt);items.splice(from<idx?j+1:j,0,it);draw();
}
function focusCell(it){
  const c=lay?.cells.find(c=>c.it===it),s=$('#stage');if(!c)return;
  if(view==='grid'){$('#tiles').children[Math.floor((c.x+c.w/2)/opts().w)]?.scrollIntoView({block:'nearest',behavior:'smooth'});return}
  s.scrollTo({left:c.x*ps+c.w*ps/2-s.clientWidth/2,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
}
let sd=null;
function clearIns(){strip.querySelectorAll('.ins,.insAfter').forEach(e=>e.classList.remove('ins','insAfter'))}
function insIndex(x,y){const k=[...strip.children];for(let i=0;i<k.length;i++){const r=k[i].getBoundingClientRect();if(y<r.top-6||(y<=r.bottom+6&&x<r.left+r.width/2))return i}return k.length}
strip.addEventListener('pointerdown',e=>{const b=e.target.closest('.th');if(!b)return;sd={b,x:e.clientX,y:e.clientY,on:false};});
strip.addEventListener('pointermove',e=>{
  if(!sd)return;
  if(!sd.on){if(Math.hypot(e.clientX-sd.x,e.clientY-sd.y)<6)return;sd.on=true;sd.b.classList.add('drag');try{strip.setPointerCapture(e.pointerId)}catch(_){}}
  const r=strip.getBoundingClientRect();
  clearIns();const k=strip.children,i=insIndex(e.clientX,e.clientY);
  if(i<k.length)k[i].classList.add('ins');else k[k.length-1].classList.add('insAfter');
});
const sEnd=e=>{
  if(!sd)return;const {b,on}=sd;sd=null;b.classList.remove('drag');clearIns();
  if(!on){sel=sel===b._it?null:b._it;draw();if(sel)requestAnimationFrame(()=>focusCell(sel));return}
  if(e.type==='pointercancel')return;
  const L=live(),from=L.indexOf(b._it);let i=insIndex(e.clientX,e.clientY);if(i>from)i--;
  sel=b._it;moveTo(b._it,i);requestAnimationFrame(()=>focusCell(sel));
};
strip.addEventListener('pointerup',sEnd);strip.addEventListener('pointercancel',sEnd);

function panel(){
  $('#panel').hidden=!sel;if(!sel)return;
  const L=live();$('#pos').max=L.length;if(document.activeElement!==$('#pos'))$('#pos').value=L.indexOf(sel)+1;
  document.querySelectorAll('#size button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===sel.size));
  $('#size').style.display=opts().mode==='single'?'none':'';
}

// ---------- pointer: select + drag to reframe ----------
let drag=null;
function hit(e){const t=e.target.closest?.('canvas[data-k]');if(!t||!lay)return;const r=t.getBoundingClientRect(),X=+t.dataset.k*opts().w+(e.clientX-r.left)/ps,Y=(e.clientY-r.top)/ps;return lay.cells.find(c=>X>=c.x&&X<=c.x+c.w&&Y>=c.y&&Y<=c.y+c.h)}
const wk=$('#work');
wk.addEventListener('pointerdown',e=>{const c=hit(e);if(!c)return;drag={c,t:e.target,x:e.clientX,y:e.clientY,px:c.it.px,py:c.it.py,moved:false};e.target.setPointerCapture(e.pointerId)});
wk.addEventListener('pointermove',e=>{
  if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<5)return;
  drag.moved=true;drag.t.classList.add('drag');sel=drag.c.it;
  const r=crop(drag.c.it.thumb,drag.c.it,drag.c.w,drag.c.h);
  if(r.ox>.5)drag.c.it.px=Math.min(1,Math.max(0,drag.px-(dx/ps)/r.ox));
  if(r.oy>.5)drag.c.it.py=Math.min(1,Math.max(0,drag.py-(dy/ps)/r.oy));
  draw();
});
const end=e=>{if(!drag)return;if(!drag.moved)sel=sel===drag.c.it?null:drag.c.it;drag.t.classList.remove('drag');drag=null;draw()};
wk.addEventListener('pointerup',end);wk.addEventListener('pointercancel',end);
$('#view').onclick=e=>{const b=e.target.closest('button');if(!b)return;view=b.dataset.v;document.querySelectorAll('#view button').forEach(x=>x.setAttribute('aria-pressed',x===b));draw()};
const slideBy=n=>{const s=$('#stage');s.scrollBy({left:n*opts().w*ps,behavior:'smooth'})};
$('#prev').onclick=()=>slideBy(-1);$('#next').onclick=()=>slideBy(1);
$('#stage').addEventListener('wheel',e=>{const s=e.currentTarget;if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&s.scrollWidth>s.clientWidth){s.scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false});
addEventListener('keydown',e=>{if(view!=='strip'||/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName))return;if(e.key==='ArrowRight')slideBy(1);else if(e.key==='ArrowLeft')slideBy(-1)});

// ---------- panel actions ----------
const move=d=>{if(sel){moveTo(sel,live().indexOf(sel)+d);requestAnimationFrame(()=>focusCell(sel))}};
$('#left').onclick=()=>move(-1);$('#right').onclick=()=>move(1);
$('#pos').onchange=e=>{const v=parseInt(e.target.value,10);if(sel&&v>0){moveTo(sel,v-1);requestAnimationFrame(()=>focusCell(sel))}};
$('#size').onclick=e=>{const b=e.target.closest('button');if(!b||!sel)return;sel.size=b.dataset.s;draw()};
$('#reset').onclick=()=>{if(sel){sel.px=sel.py=.5;draw()}};
$('#rm').onclick=()=>{if(!sel)return;items.splice(items.indexOf(sel),1);sel=null;draw()};

// ---------- adding ----------
async function addFiles(list){
  const files=[...list].filter(f=>f.type.startsWith('image/')||/\.(heic|heif)$/i.test(f.name))
    .sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  if(!files.length)return;
  nFix=null;
  const fresh=files.map(f=>({file:f,name:f.name,px:.5,py:.5,size:'auto'}));
  items.push(...fresh);$('#drop').hidden=true;
  let i=0;
  for(const it of fresh){
    st.className='';st.textContent=`Reading photos… ${++i} of ${fresh.length}`;
    try{it.thumb=await decode(it.file,1000);it.ar=it.thumb.w/it.thumb.h}catch(e){it.bad=true}
    if(i%6===0)draw();
  }
  draw();
}

// ---------- export ----------
async function save(filename,data){
  if(!dl){ // standalone (e.g. GitHub Pages): plain browser download
    const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data])),a=document.createElement('a');
    a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);
    st.textContent='Saved '+filename+'.';return}
  try{await dl.save({filename,data});st.textContent='Saved '+filename+'.'}
  catch(e){st.textContent=e?.code==='declined'?'Download cancelled.':'Couldn’t save: '+(e?.message||e?.code||'unknown error')}
}
async function renderCell(c,sc){
  const X=Math.round(c.x*sc),Y=Math.round(c.y*sc),tw=Math.round((c.x+c.w)*sc)-X,th=Math.round((c.y+c.h)*sc)-Y;
  const img=await decode(c.it.file,0),r=crop(img,c.it,tw,th);
  const cw=Math.max(1,Math.round(r.sw)),ch=Math.max(1,Math.round(r.sh)),c1=document.createElement('canvas');
  c1.width=cw;c1.height=ch;c1.getContext('2d').drawImage(img.src,r.sx,r.sy,r.sw,r.sh,0,0,cw,ch);
  img.src.close?.();
  return{cv:shrink(c1,cw,ch,tw,th),X,Y,X2:X+tw};
}
$('#zip').onclick=async()=>{
  const o=opts(),L=live();if(!L.length)return;
  const sc=+$('#scale').value,Lay=layout(o,L),Wp=o.w*sc,Hp=o.h*sc,zip=new JSZip(),cache=new Map();
  $('#zip').disabled=true;
  try{
    for(let s=0;s<Lay.N;s++){
      st.className='';st.textContent=`Exporting slide ${s+1} of ${Lay.N}…`;
      const c=document.createElement('canvas');c.width=Wp;c.height=Hp;const x=c.getContext('2d');
      x.fillStyle=o.c;x.fillRect(0,0,Wp,Hp);
      for(const cell of Lay.cells){
        const X=Math.round(cell.x*sc),X2=Math.round((cell.x+cell.w)*sc);
        if(X2<=s*Wp||X>=(s+1)*Wp)continue;
        if(!cache.has(cell))cache.set(cell,await renderCell(cell,sc));
        const r=cache.get(cell);x.drawImage(r.cv,r.X-s*Wp,r.Y);
      }
      for(const [k,v] of cache)if(v.X2<=(s+1)*Wp)cache.delete(k);
      const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',0.95));
      const split=Lay.N>20,nm=`slide_${String(split?s%20+1:s+1).padStart(2,'0')}.jpg`;
      zip.file(split?`post_${Math.floor(s/20)+1}/${nm}`:nm,blob);
    }
    st.textContent='Packing ZIP…';
    const blob=await zip.generateAsync({type:'blob',compression:'STORE'});
    await save('carousel.zip',blob);
  }catch(e){st.textContent='Export failed: '+(e?.message||e)}
  $('#zip').disabled=false;
};

// ---------- controls ----------
$('#mode').onchange=()=>{nFix=null;draw()};
$('#shape').onchange=draw;
$('#border').oninput=e=>{$('#bout').textContent=e.target.value+'%';draw()};
$('#sw').onclick=e=>{const b=e.target.closest('button');if(!b)return;color=b.dataset.c;document.querySelectorAll('#sw button').forEach(x=>x.setAttribute('aria-pressed',x===b));draw()};
$('#custom').oninput=e=>{color=e.target.value;document.querySelectorAll('#sw button').forEach(x=>x.setAttribute('aria-pressed','false'));draw()};
$('#minus').onclick=()=>{if(lay&&opts().mode==='collage'){nFix=Math.max(1,lay.N-1);draw()}};
$('#plus').onclick=()=>{if(lay&&opts().mode==='collage'){nFix=Math.min(20,lay.N+1);draw()}};
$('#cross').onchange=draw;
$('#auto').onclick=()=>{nFix=null;draw()};
$('#add').onclick=()=>$('#file').click();
$('#drop').onclick=()=>$('#file').click();
$('#drop').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#file').click()}};
$('#file').onchange=e=>{addFiles(e.target.files);e.target.value=''};
$('#clear').onclick=()=>{items.length=0;sel=null;nFix=null;draw()};
addEventListener('dragover',e=>{e.preventDefault();$('#drop').classList.add('on')});
addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#drop').classList.remove('on')});
addEventListener('drop',e=>{e.preventDefault();$('#drop').classList.remove('on');addFiles(e.dataTransfer.files)});
addEventListener('resize',draw);
}
