// Animações independentes da resolução mecânica. Todas as distâncias do
// desenho são em pixels CSS. A área no mapa conserva seu raio em metros.
const playing = new WeakMap();
const tau = Math.PI * 2;
const clamp = n => Math.min(1, Math.max(0, n));
const ease = n => 1 - (1 - clamp(n)) ** 3;
const pulse = n => Math.sin(Math.PI * clamp(n));
const part = (t, a, b) => clamp((t - a) / (b - a));
const palette = {
  time: ['#ffd373', '#a782ff'], ice: ['#98f8ff', '#219efd'],
  bolt: ['#f6b6ff', '#9e5bff'], strike: ['#ffd683', '#ff6235'],
  heal: ['#a2ffdc', '#32d9a1'], ping: ['#ffdc8f', '#ff9c41'],
  leap: ['#fff3af', '#ff944b'], teleport: ['#f2caff', '#ad66ff'],
  speed: ['#e4ffff', '#50c4ff']
};
const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

export function playEffect(canvas, fx, project, cell) {
  playing.get(canvas)?.();
  if (!fx?.origin && !fx?.center) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const kind = Object.hasOwn(palette, fx.fx) ? fx.fx : 'bolt';
  const [light, dark] = palette[kind];
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const ms = reduced ? 450 : kind === 'time' ? 1820 : kind === 'ping' ? 850 :
    kind === 'strike' ? 1300 : kind === 'speed' ? 870 : 1170;
  const terrain = canvas.ownerDocument?.getElementById('terrain');
  const wasFilter = terrain?.style.filter || '';
  let changedFilter = false;
  const unit = Math.max(16, Math.min(76, cell || 36));
  const radius = Math.max(0, (Number(fx.area) || 0) * (cell || unit) / 1.5);
  let origin, center, targets, frame, start;
  // Gerador local estável entre quadros e entre clientes da sala.
  let seed = 49087;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  const sparks = Array.from({ length: 122 }, (_, i) => ({
    a: (i + random() * .55) * 2.39996, r: .12 + .88 * random(), s: .3 + .7 * random(), p: random()
  }));
  const c = ctx;
  function at(point, fn, angle = 0) {
    c.save();
    c.translate(point.x, point.y);
    if (angle) c.rotate(angle);
    fn();
    c.restore();
  }
  function alpha(a, fn) {
    if (a <= .001) return;
    c.save(); c.globalAlpha *= clamp(a); fn(); c.restore();
  }
  function line(x, y, X, Y, color, width = 1) {
    c.strokeStyle = color; c.lineWidth = width;
    c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke();
  }
  function ring(r, color, width = 1, angle = 0, span = tau) {
    if (r < .5) return;
    c.strokeStyle = color; c.lineWidth = width;
    c.beginPath(); c.arc(0, 0, r, angle, angle + span); c.stroke();
  }
  function glow(r, color, x = 0, y = 0) {
    if (r < 1) return;
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0, color); g.addColorStop(1, color + '00');
    c.fillStyle = g; c.fillRect(x-r,y-r,r*2,r*2);
  }
  function polygon(points, color) {
    c.fillStyle = color; c.beginPath();
    for (let i=0; i<points.length; i+=2) c.lineTo(points[i], points[i+1]);
    c.closePath(); c.fill();
  }
  function star(x, y, r, color) {
    polygon([x-r,y, x-r*.12,y-r*.1, x,y-r*1.3, x+r*.12,y-r*.1, x+r,y,
      x+r*.12,y+r*.1, x,y+r*1.3, x-r*.12,y+r*.1], color);
  }
  function burst(t, size, n, crystals = false) {
    const k = ease(t);
    alpha(1 - t*t, () => {
      for (let i = 0; i < n; i++) {
        const {r,a,s} = sparks[i], d = size*r*k;
        c.save(); c.rotate(a);
        const length = (.08 + s*.34)*size*(1 - t*.72);
        if (crystals) {
          const w = length * (.12 + .16*s);
          polygon([d+length,0, d,0, d+.27*length,-w], light);
          polygon([d+length,0, d,0, d+.42*length,w], i%2 ? '#45b2ff' : '#d6ffff');
        } else {
          polygon([d+length,0, d,-2.6*s, d-.15*length,0, d,2.6*s], i%2 ? light : '#fff8df');
        }
        c.restore();
      }
    });
  }
  function shock(t, size, color = light) {
    alpha((1-t)*.88, () => {
      const r = size * ease(t);
      ring(r, color, 1.2+4*(1-t));
      ring(r*.89, color+'80', 1);
      glow(size*.77*(1-t), color);
    });
  }
  function targetCue(target, t) {
    if (!t) return;
    at(target, () => {
      alpha(ease(t*4), () => {
        ring(unit*.65, target.hit ? light : '#c4cde4', 2.1, 0, tau*.41);
        ring(unit*.65, target.hit ? light : '#c4cde4', 2.1, Math.PI, tau*.41);
        if (target.hit) star(unit*.65, 0, 5, '#fff7dc');
      });
    }, .4+ease(t)*.95);
  }
  function areaWave(t) {
    if (!radius) return;
    at(center, () => {
      const r = Math.max(1, radius * ease(t));
      const g = c.createRadialGradient(0,0,0,0,0,r);
      g.addColorStop(0, dark+'10'); g.addColorStop(.77, dark+'24');
      g.addColorStop(.97, dark+'50'); g.addColorStop(1, light+'84');
      c.fillStyle = g; c.beginPath(); c.arc(0,0,r,0,tau); c.fill();
      ring(r, light, 2.2); ring(r-6, light+'88');
    });
  }
  // Pequenas faixas refratadas sobre a frente de onda. Não lê pixels nem
  // altera a transformação ou o conteúdo permanente do mapa.
  function refract(r, amount) {
    if (amount < .05 || !terrain || terrain === canvas || terrain.tagName !== 'CANVAS' || !terrain.width) return;
    const bg = terrain.getBoundingClientRect(), surface = canvas.getBoundingClientRect();
    if (!bg.width || !surface.width) return;
    const x = bg.left - surface.left - center.x, y = bg.top - surface.top - center.y;
    const band = Math.min(17,unit*.27);
    for (let i = 0; i < 3; i++) {
      const outer = r - i*band;
      if (outer < band) break;
      const scale = 1 + [.064, -.03, .016][i]*amount;
      c.save();
      c.beginPath(); c.arc(0,0,outer,0,tau); c.arc(0,0,outer-band,0,tau,true);
      c.clip('evenodd');
      c.globalAlpha *= .72*amount;
      c.drawImage(terrain,x*scale,y*scale,bg.width*scale,bg.height*scale);
      c.restore();
    }
  }
  function gear(x,y,r,angle,teeth) {
    at({x,y}, () => {
      ring(r*.8,'#fed98ca0',r*.12); ring(r*.33,'#fec76c99',r*.11);
      for (let i=0; i<teeth; i++) {
        c.rotate(tau/teeth);
        line(r*.8,0,r*.96,0,'#ffda87ac',r*.105);
        if (i%3===0) line(.36*r,0,.76*r,0,'#ffcd7ca3',r*.07);
      }
    }, angle);
  }
  function clock(t) {
    const wave = part(t,.075,.58), quiet = part(t,.55,.88), stop = ease(part(t,.065,.65));
    if (terrain) {
      const intensity = ease(t*5) * (1 - ease(part(t,.83,1)));
      const prefix = wasFilter && wasFilter !== 'none' ? wasFilter+' ' : '';
      terrain.style.filter = prefix+'saturate('+(1-.96*intensity)+') brightness('+(1-.34*intensity)+')';
      changedFilter = true;
    }
    const outer = (radius || unit*6)*ease(wave);
    at(center, () => refract(outer, pulse(wave)));
    areaWave(wave);
    at(center, () => {
      const dial = Math.min(radius ? radius*.83 : unit*5, Math.min(canvas.width, canvas.height)*.42);
      alpha(pulse(t*3)*.82, () => glow(dial*.83,'#fff8cb'));
      if (wave>0) {
        alpha(1-wave, () => {
          ring(outer, '#fff4dd', 6);
          ring(outer*.95, '#ae66ff', 12);
          ring(outer*.92, '#ffe39c', 2);
        });
      }
      const q = ease(part(t,.065,.39));
      if (!q || dial < 10) return;
      const r = dial * (.46 + .54*q);
      alpha(q, () => {
        c.fillStyle = '#21143570'; c.beginPath(); c.arc(0,0,r,0,tau); c.fill();
        alpha(.55, () => {
          gear(-.29*r,.16*r,.34*r,stop*3.6,24);
          gear(.15*r,.39*r,.21*r,-stop*5.5,18);
          gear(.26*r,-.23*r,.29*r,stop*3.8,21);
        });
        ring(r, '#ffd378', 2.1); ring(r*.98, '#fff0b888'); ring(r*.72, '#ffcd65af',1.2);
        ring(r*.7, '#bc94ffbc',1.1); ring(r*.535, '#c8abff77');
        for (let i=0;i<12;i++) {
          c.save(); c.rotate((1-stop)*.69 + i*tau/12);
          ring(1.035*r, i%2 ? light : dark, 2.3, .048, .425);
          ring(1.07*r, i%2 ? dark : light, 1.1, .02, .24);
          star(r*1.04,0, i%3 ? 4 : 9, '#fff3ab');
          for(let j=0;j<5;j++) {
            line(r*.967,0,r*(j?.943:.892), '#ffe0a0', j?1.1:2.7);
            c.rotate(tau/60);
          }
          c.restore();
        }
        if(r>76) {
          c.fillStyle='#ffe0a3'; c.textAlign='center'; c.textBaseline='middle';
          c.font='bold '+Math.max(11,Math.min(r*.093,28))+'px Georgia,serif';
          for(let i=0;i<12;i++) {
            const a=i*tau/12 + (1-stop)*.69;
            c.fillText(numerals[i],Math.sin(a)*r*.82,-Math.cos(a)*r*.82);
          }
        }
        for(const [angle,len,thick] of [[-.66+(stop-1)*2.33,.59,.035],[.14+(stop-1)*tau,.88,.02]]) {
          c.save(); c.rotate(angle);
          const d=r*len, w=Math.max(2,r*thick);
          polygon([0,-d,-w*1.25,-d*.73,-w*.42,-d*.64,-w*.38,r*.15,0,r*.23,w*.38,r*.15,w*.42,-d*.64,w*1.25,-d*.73], '#ffe195');
          line(0,r*.15,0,-d*.93,'#fff9d3',1.4); c.restore();
        }
        ring(.05*r,light,2.5);
        alpha(pulse(part(t,.48,.76))*.69, () => ring((.6+.6*quiet)*r, '#fff6c5',2));
      });
      for (const s of sparks) {
        const d = s.r * outer, a = s.a - (1-stop)*.53;
        const x = Math.cos(a)*d, y = Math.sin(a)*d;
        if (s.p>.83) star(x,y,5*s.s, '#fff4c6');
        else line(x,y,x+(1-stop)*s.s*22+1,y-1,s.p>.35 ? '#ffd574c4' : '#e5baffcc',2*s.s);
      }
    });
    for (const p of targets) targetCue(p,part(t,.32,.71));
  }
  function ray(target,t,ice) {
    const dx=target.x-origin.x, dy=target.y-origin.y, distance=Math.hypot(dx,dy);
    const flicker=pulse(part(t,.06,.8)), end=ease(part(t,.06,.4));
    const impact=part(t,.31,.95), hit=target.hit;
    const reach=(distance + (hit ? 0 : 2*unit))*end;
    at(origin, () => {
      alpha(1-part(t,.45,.88), () => {
        glow(unit*1.4, dark); ring(unit*.65*ease(t*5),light,2.5);
        if(ice) {
          line(0,0,reach,0,dark+'52',unit*.56);
          line(0,0,reach,0,dark,unit*.21);
          line(0,0,reach,0,light,unit*.12);
          line(0,0,reach,0,'#ffffff',unit*.058);
          for(let i=0;i<32;i++) {
            const s=sparks[i], x=(s.p+t*1.85)%1*reach;
            const y=Math.sin(s.a)*unit*.39*(.4+s.r);
            line(x,y,Math.max(0,x-unit*.62*s.s),y*.89,i%3 ? light : '#ffffff',1.9*s.s);
          }
        } else {
          const n=Math.max(3,Math.min(65,Math.round(reach/13)));
          for(let j=0;j<3;j++) {
            c.beginPath(); c.moveTo(0,0);
            for(let i=1;i<n;i++) {
              const y=Math.sin((i+1)*84.2+j*2.8+Math.floor(t*17))*unit*(.2+j*.12);
              c.lineTo(reach*i/n,y);
            }
            c.lineTo(reach,0);
            for(const [color,width] of [[dark+'6a',14],[dark,4],[j?light:'#fff8ff',1.8]]) {
              c.strokeStyle=color; c.lineWidth=width/(j+1); c.stroke();
            }
          }
        }
        glow(unit*(.5+flicker),light,reach,0);
      });
    }, Math.atan2(dy,dx) + (hit ? 0 : Math.atan2(unit*1.12,Math.max(1,distance))));
    if(hit && impact) at(target,()=>{
      shock(impact,unit*2.12); burst(impact,unit*2,ice?35:24,ice);
      if (ice) {
        alpha(pulse(impact)*.84,()=>{
          for(let i=0;i<6;i++){
            c.rotate(tau/6);
            const l=unit*1.45*ease(impact*2.8);
            line(0,0,l,0,light,2.2);
            for(const a of [-1,1]) line(l*.55,0,l*.81,a*l*.21,'#d1ffff',1.7);
          }
        });
      }
    });
  }
  function strike(target,t) {
    const dx=target.x-origin.x,dy=target.y-origin.y;
    const n=target.hit ? 7 : 2;
    for(let i=0;i<n;i++) {
      const p=part(t,i*.096,i*.096+.37);
      if(p<=0 || p>=1) continue;
      const s=sparks[i],d=unit*(target.hit?.52:1.15);
      const x=dx+Math.cos(s.a)*d,y=dy+(target.hit?Math.sin(s.a):i?-1:1)*d;
      const length=Math.hypot(x,y),u=ease(p*1.85);
      at(origin,()=>{
        alpha(pulse(p),()=>{
          const start=Math.max(0, length*u-unit*3.6);
          for(const [color,thick] of [[dark+'b0',.25],[light,.13],['#fff6d5',.046]]){
            polygon([start,0,length*u-unit*.32,-unit*thick,length*u,0,length*u-unit*.32,unit*thick],color);
          }
          for (let j=-2;j<=2;j++) line(length*u-unit*1.92,j*unit*.14,length*u-unit*.36,j*unit*.13,light+'9c',1);
        });
      }, Math.atan2(y,x));
      if(target.hit && p>.27) at({x:origin.x+x,y:origin.y+y},()=>{
        const hit=part(p,.27,1);
        shock(hit,unit*1.14); burst(hit,unit*1.3,13);
        alpha(pulse(hit),()=>star(0,0,unit*.92,'#fff7ba'));
      }, s.a);
    }
    if(t>.67 && target.hit) at(target,()=>shock(part(t,.67,1),unit*2.45));
  }
  function healing(p,t) {
    if(!p.hit) return;
    at(p,()=>{
      alpha(.62*pulse(t),()=>glow(unit*2.7,dark));
      for(let i=0;i<3;i++) {
        const u=part(t,i*.12,i*.12+.69);
        alpha(pulse(u),()=>{
          c.scale(1,.38); c.translate(0,unit*(1.4-3*u));
          ring(unit*(.63+.41*u),light,2.3);
        });
      }
      for (let i=0;i<22;i++) {
        const s=sparks[i], q=(s.p+t*.92)%1;
        const x=Math.cos(s.a)*unit*s.r*1.7, y=unit*(1-2.8*q), d=s.s*unit*.14;
        alpha(pulse(q),()=>{
          if(i%2) star(x,y,d,'#ebfff9');
          else { line(x-d,y,x+d,y,light,2); line(x,y-d,x,y+d,light,2) }
        });
      }
    });
  }
  function travel(p,t) {
    const leap=kind==='leap',jump=kind==='teleport';
    const dx=p.x-origin.x,dy=p.y-origin.y;
    const height=leap ? Math.min(145,.38*Math.hypot(dx,dy)) : 0;
    const xy=q=>({x:origin.x+dx*q, y:origin.y+dy*q-height*pulse(q)});
    if(jump) {
      for(const [point,u] of [[origin,1-part(t,0,.51)],[p,part(t,.41,1)]]) {
        at(point,()=>{
          alpha(pulse(u),()=>{
            glow(unit*1.89,dark);
            for(let i=0;i<4;i++) ring(unit*(.45+.51*u),light,3,(i+u)*tau/4,1.16);
            burst(u, unit*1.62, 27);
          });
        });
      }
    } else {
      const q=part(t,.045,.82);
      const angle=Math.atan2(dy,dx);
      for(let i=0;i<24;i++) {
        const a=xy(clamp(q-i*.012)),b=xy(clamp(q-(i+1)*.012));
        alpha((1-i/25)*(1-part(t,.75,.94)),()=>{
          line(a.x,a.y,b.x,b.y,dark+'63',unit*.5);
          line(a.x,a.y,b.x,b.y,light,unit*.083);
          if(!leap) for(let j=-2;j<=2;j++){
            const x=Math.sin(angle)*unit*j*.12,y=Math.cos(angle)*unit*j*.12;
            line(a.x+x,a.y-y,b.x+x,b.y-y,light+'ca',1.6);
          }
        });
      }
      at(xy(q),()=>alpha(pulse(t),()=>glow(unit*.88,light)));
      at(origin,()=>shock(part(t,0,.29),unit*1.18));
      if(t>.7) at(p,()=>shock(part(t,.7,1),unit*1.69));
    }
  }
  function render(t) {
    origin=project(fx.origin || fx.center);
    center=project(fx.center || fx.origin);
    targets=(fx.targets || []).map(p=>({...project(p),hit:p.hit!==false}));
    if(!targets.length && !radius) targets.push({...center,hit:true});
    c.lineCap='round'; c.lineJoin='round';
    if (reduced) {
      if (radius) at(center,()=>ring(radius, light, 2));
      for (const target of targets) targetCue(target,1);
      return;
    }
    c.globalAlpha=1-ease(part(t,.86,1));
    if (kind==='time') return clock(t);
    if (kind==='ping') {
      at(center,()=>{
        for(let i=0;i<3;i++) {
          const q=part(t,i*.13,i*.13+.7);
          alpha((1-q)*ease(q*5),()=>ring(unit*2*ease(q),light,3.5-i));
        }
        star(0,0,unit*.52*pulse(t),light);
      }); return;
    }
    if (radius) areaWave(part(t,.035,.57));
    for(const p of targets) {
      if (kind==='heal') healing(p,t);
      else if (kind==='strike') strike(p,t);
      else if (kind==='bolt' || kind==='ice') ray(p,t,kind==='ice');
      else travel(p,t);
    }
  }
  function finish() {
    cancelAnimationFrame(frame);
    if (playing.get(canvas) !== finish) return;
    playing.delete(canvas);
    c.clearRect(0,0,canvas.width,canvas.height);
    if (changedFilter) terrain.style.filter = wasFilter;
  }
  function loop(now) {
    start ??= now;
    const t=clamp((now-start)/ms);
    if(t>=1) return finish();
    c.clearRect(0,0,canvas.width,canvas.height);
    c.save();
    try { render(t) }
    catch (error) { finish(); throw error }
    finally { c.restore() }
    frame=requestAnimationFrame(loop);
  }
  playing.set(canvas,finish);
  frame=requestAnimationFrame(loop);
  return finish;
}
