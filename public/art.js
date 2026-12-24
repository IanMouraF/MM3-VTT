// All terrain is painted once, in local coordinates. No external art or font dependencies.
export function paintMap(canvas, sceneId = 'docks') {
  canvas.width = 2400;
  canvas.height = 1600;
  const g = canvas.getContext('2d');
  const W = 1200, H = 800, turn = 2 * Math.PI;
  let seed = sceneId === 'lab' ? 29712 : 71655;
  function rand() {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  }
  const r = (a, b) => a + (b - a) * rand();
  const pick = list => list[Math.floor(rand() * list.length)];
  const ink = '#051220', black = '#030c15', steel = '#758590', cream = '#ffe8af';
  const paint = '#d6c38aab', white = '#bbcbd2ad';
  g.scale(2, 2);

  function local(x, y, a, fn) {
    g.save();
    g.translate(x, y);
    if (a) g.rotate(a);
    fn();
    g.restore();
  }
  function box(x,y,w,h,c) {
    g.fillStyle = c;
    g.fillRect(x,y,w,h);
  }
  function path(xy, close = true) {
    g.beginPath();
    for (let i = 0; i < xy.length; i += 2) g.lineTo(xy[i], xy[i+1]);
    if (close) g.closePath();
  }
  function fill(c) { g.fillStyle = c; g.fill(); }
  function stroke(c, width = 1) { g.strokeStyle = c; g.lineWidth = width; g.stroke(); }
  function poly(xy,c) { path(xy); fill(c); }
  function line(xy,c,w = 1) { path(xy,false); stroke(c,w); }
  function clip(xy, fn) { g.save(); path(xy); g.clip(); fn(); g.restore(); }
  function ellipse(x,y,rx,ry) { g.beginPath(); g.ellipse(x,y,rx,ry,0,0,turn); }
  function disk(x,y,rx,ry,c) { ellipse(x,y,rx,ry); fill(c); }
  function ring(x,y,rx,ry,c,w) { ellipse(x,y,rx,ry); stroke(c,w); }
  function blend(mode, fn) {
    g.save(); g.globalCompositeOperation = mode; fn(); g.restore();
  }
  function ramp(grad, colors) {
    colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));
    return grad;
  }
  const horizontal = (x,w,...colors)=>ramp(g.createLinearGradient(x,0,x+w,0),colors);
  const vertical = (y,h,...colors)=>ramp(g.createLinearGradient(0,y,0,y+h),colors);
  function glow(x,y,a,b,col,mode='screen') {
    local(x,y,0,()=>{
      g.scale(a,b);
      const grad = g.createRadialGradient(0,0,0,0,0,1);
      grad.addColorStop(0,col);
      grad.addColorStop(1,col.slice(0,7)+'00');
      g.globalCompositeOperation=mode;
      box(-1,-1,2,2,grad);
    });
  }
  function light(x,y,a,c,w=1) {
    local(x,y,a,()=>{
      glow(0,0,28*w,22*w,c+'8d');
      glow(0,0,9*w,8*w,c+'ce');
      glow(0,0,44*w,1.1*w,c+'a2');
      box(-3*w,-w,6*w,2*w,'#fcfffa');
    });
  }
  function beam(x,y,a,len,width,c) {
    local(x,y,a,()=>{
      g.globalCompositeOperation='screen';
      for(let i=0;i<12;i++) {
        const w=width*(1-i*.067);
        poly([-6,0,6,0,w,len,-w,len],vertical(0,len,c+'1c',c+'0a',c+'00'));
      }
      glow(0,len*.33,width*.68,len*.67,c+'37');
    });
  }
  function bevel(x,y,w,h,base,b=2,hi='#ffffff3f',lo='#05101d80') {
    box(x,y,w,h,base);
    poly([x,y+h,x,y,x+w,y,x+w-b,y+b,x+b,y+b,x+b,y+h-b],hi);
    poly([x+w,y,x+w,y+h,x,y+h,x+b,y+h-b,x+w-b,y+h-b,x+w-b,y+b],lo);
  }
  function chamfer(x,y,w,h,b) {
    return [x+b,y,x+w-b,y,x+w,y+b,x+w,y+h-b,x+w-b,y+h,x+b,y+h,x,y+h-b,x,y+b];
  }
  function stencil(text,x,y,size,c,align='center',font='bold') {
    g.font=font+' '+size+'px Arial, sans-serif';
    g.textBaseline='middle'; g.textAlign=align;g.fillStyle=c;
    g.fillText(text,x,y);
  }
  // A soft contact shadow plus a directional cast, independent of zoom.
  function shadow(x,y,w,h,d=16) {
    for(let i=1;i<=6;i++) {
      const o=i*d/6;
      box(x-o*.68,y+o,w+o*.1,h,'#030a1642');
      box(x-i,y-i*.55,w+i*2,h+i*1.8,'#020c1929');
    }
  }
  function bars(x,y,w,h,step=14,col='#dbaf53',bg=ink) {
    clip([x,y,x+w,y,x+w,y+h,x,y+h],()=>{
      box(x,y,w,h,bg);
      for(let j=x-h;j<x+w;j+=step)
        poly([j,y+h,j+h,y,j+h+step*.5,y,j+step*.5,y+h],col);
    });
  }
  function vent(x,y,w,h) {
    bevel(x-1,y-1,w+2,h+2,'#5c6c77',1);
    box(x,y,w,h,black);
    for(let i=y+3;i<y+h-1;i+=3.4) box(x+1,i,w-2,1.5,'#415260');
    box(x+w*.48,y,1.5,h,'#283746');
  }
  function turbine(x,y,d) {
    local(x,y,rand()*turn,()=>{
      disk(0,0,d,d,ink);
      for(let i=0;i<8;i++) {
        g.rotate(turn/8);
        poly([0,1,d*.84,-d*.32,d*.87,d*.13,2,4],'#405565');
      }
      for(let j=1;j<=4;j++)ring(0,0,d*j/4,d*j/4,'#091623b0',1);
      ring(0,0,d,d,'#72858a',1.3);
      disk(0,0,d*.2,d*.2,steel);
    });
  }
  function rivets(x,y,w,h) {
    for(let i of [x,x+w]) for(let j of [y,y+h]){
      disk(i,j,1.3,1.3,'#030e19cb');disk(i-.34,j-.45,.76,.76,'#adbfcbab');
    }
  }
  function pallet(x,y,size=28,a=0,tint='#98714e') {
    local(x,y,a,()=>{
      const s=size/28;g.scale(s,s);
      shadow(-14,-14,28,28,6);
      bevel(-14,-14,28,28,tint,2);
      for(let j=-11;j<14;j+=4)box(j,-12,.8,24,'#2b180d88');
      line([-12,-11,11,12],'#3c2d27',3.6);
      line([-12,-12,12,12],'#bb9667',2);
      line([12,-12,-12,12],'#45332b',3);
      line([11,-12,-12,11],'#a78660',2);
      box(-11,-10,6,4,'#e6dabb');box(-10,-9,4,.7,ink);
      rivets(-12,-12,24,24);
    });
  }
  function drum(x,y,c='#a34c31') {
    disk(x-3,y+4,8,8,'#030b15bd');disk(x,y,7,7,c);
    ring(x,y,6.9,6.9,'#0d1725',1.3);ring(x,y-.7,5.9,5.9,'#f0dbbc72',.9);
    disk(x+2,y+2,1.45,1.45,ink);disk(x-2,y-2,.95,.95,cream);
  }
  function rack(x,y,w,h) {
    shadow(x,y,w,h,8);bevel(x,y,w,h,'#344454');
    for(let i=x+4;i<x+w-12;i+=14) {
      bevel(i,y+3,12,h-6,vertical(y,h,'#62737d','#243749','#162330'),1);
      box(i+3,y+5,5,2,pick(['#ffd399','#54e5ff','#e87353']));
      box(i+2,y+h-13,8,8,ink);box(i+3,y+h-11,5,2,'#678b9c');
    }
    rivets(x+2,y+2,w-4,h-4);
  }
  function scrap(x,y,n=13) {
    for(let i=0;i<n;i++) {
      const a=rand()*turn, d=rand()**2*29;
      local(x+Math.cos(a)*d,y+Math.sin(a)*d,r(-1,1),()=>{
        box(-1,1,4,2,'#08132078');
        box(0,0,r(1,5),r(1,3),pick(['#937950','#72554b','#c8c7a9','#526578','#090f19']));
      });
    }
  }
  function cable(x,y,c1,d1,c2,d2,endX,endY) {
    g.beginPath(); g.moveTo(x,y); g.bezierCurveTo(c1,d1,c2,d2,endX,endY);
    stroke('#03122077',5);stroke('#040a0e',3);stroke('#475158',.8);
  }
  function cargo(x,y,w,h,a,base,mark) {
    local(x,y,a,()=>{
      shadow(0,0,w,h,21);
      bevel(-2,1,w+4,h+6,'#111e28');
      box(0,h-1,w,7,base);box(0,h-1,w,7,'#05132199');
      for(let i=8;i<w-6;i+=9)box(i,h,2,6,'#07162699');
      bevel(0,0,w,h,base,3);
      bevel(5,4,w-10,h-8,'#16203140',1);
      for(let i=9;i<w-9;i+=8) {
        box(i,7,5,h-14,base);
        box(i,7,1.1,h-14,'#07121e9c');
        box(i+1,7,4,1.5,'#08121970');
        box(i+5,7,1,h-14,'#f5f3ca4f');
        box(i+1,h-8,4,1,'#ffe8c348');
      }
      for(let i=0;i<160;i++)
        box(r(3,w-4),r(3,h-5),r(.4,2.4),r(.5,6),pick(['#20100930','#321a1229','#f6dccb24']));
      box(0,0,w,h,vertical(0,h,'#fff1c513','#0a1d3008','#0311223f'));
      box(w-5,6,4,h-12,ink);box(w-4,6,1,h-12,'#a2a9a7');
      for(let i of [1,w-7])for(let j of [1,h-6]) {
        bevel(i,j,6,5,'#52616d',1);box(i+1,j+1,3,2,ink);
      }
      box(10,9,22,7,'#152735bc');
      stencil(mark,21,12.7,4.8,'#dbddd6');
      box(11,h-16,7,5,'#ebe1c2');box(13,h-15,4,1,'#44312f');
      bars(w-22,h-15,11,5,6);
      if(w>170){
        // Worn shipping company emblem.
        poly([w*.51,h*.51,w*.51-15,h*.51+9,w*.51-15,h*.51-9],'#d4d9cb78');
        line([w*.51-3,h*.51-9,w*.51+11,h*.51,w*.51-3,h*.51+9],'#d4d9cb78',3);
      }
    });
  }
  function factory(x,y,w,h) {
    shadow(x,y,w,h,29);
    bevel(x,y,w,h,'#526373',3);
    box(x+5,y+4,w-10,h-8,'#253748');
    for(let i=x+6;i<x+w-12;i+=9)bevel(i,y+5,8,h-11,'#334657',1);
    for(let yy of [y+9,y+h-19]){
      box(x+4,yy,w-8,6,'#0b1928');
      box(x+4,yy-2,w-8,5,vertical(yy-2,5,'#acbbc0','#485e6c','#172634'));
      for(let xx=x+10;xx<x+w-10;xx+=30)bevel(xx,yy-3,3,7,steel,1);
    }
    for(let xx=x+21;xx<x+w-63;xx+=77) {
      shadow(xx,y+25,57,32,6);
      bevel(xx,y+25,57,32,'#4d6271',2);
      turbine(xx+16,y+41,13);vent(xx+33,y+29,19,24);
    }
    for(let xx=x+8;xx<x+w-40;xx+=48)bars(xx,y+h-6,29,5,10,'#ba9a5f');
  }
  function truck(x,y,a) {
    local(x,y,a,()=>{
      shadow(-24,-24,136,48,14);
      for(let i of [-14,12,91])for(let j of [-26,19])bevel(i,j,15,7,black,1);
      bevel(-26,-25,94,50,'#1d2d3c',3);
      bevel(-20,-22,83,44,'#55616a',2);
      for(let i=-16;i<60;i+=5)box(i,-19,2,38,'#1e3441');
      pallet(4,-9,18,.05);pallet(6,10,18,.05);
      pallet(29,-9,19,-.1,'#736140');drum(42,11);drum(26,11);
      for(let i of [-9,18,53])box(i,-23,2.5,46,'#d19640');
      bevel(66,-22,46,44,'#ba8b47',3);
      box(75,-24,4,48,'#101c2c');box(74,-30,4,60,ink);
      poly([89,-20,99,-17,99,17,89,20],horizontal(88,11,'#386075','#0b2333'));
      bevel(70,-19,20,38,'#c98e3b',3);
      vent(73,-7,9,14);
      bevel(101,-14,11,28,'#96632e');
      box(111,-20,4,40,'#32404d');bars(111,-7,5,14,8);
      for(let v of [-17,17]){
        beam(115,v,-Math.PI/2,155,50,'#ffe3a0');light(114,v,Math.PI/2,'#ffda83',1.25);
        light(-26,v,Math.PI/2,'#ff3f14',.72);
      }
    });
  }
  function forklift(x,y,a) {
    local(x,y,a,()=>{
      shadow(-21,-16,49,32,7);
      for(let k of [-10,8]){
        box(21,k+2,34,2,ink);box(21,k,34,2,'#8d9d9f');
      }
      for(let k of [-18,11])for(let j of [-17,9])bevel(j,k,11,7,black);
      bevel(-22,-14,41,28,'#d1903d');
      bevel(-8,-13,24,26,'#253947');
      for(let k=-10;k<13;k+=5)box(-6,k,20,1.8,'#839495');
      bars(-20,-10,7,20,9);
      bevel(19,-17,7,34,'#3c515f',1);box(22,-15,1,30,'#aab5ad');
      light(-11,-8,0,'#ff9010',.72);
    });
  }
  function crane(x,y) {
    local(x,y,0,()=>{
      for(let i of [-70,61]) {
        shadow(i,-62,24,129,12);
        bevel(i,-62,24,129,'#344650');bars(i+3,-56,18,26,12);bars(i+3,34,18,26,12);
        for(let j of [-43,43])bevel(i-3,j-4,28,9,'#b17432');
      }
      shadow(-64,-47,132,94,25);bevel(-62,-47,135,94,'#5c4537',3);
      for(let j of [-41,31])bevel(-62,j,135,11,'#ba772e');
      for(let j=-25;j<29;j+=8)box(-61,j,129,2,'#150f14');
      disk(0,8,51,51,ink);disk(0,0,49,49,'#78512d');
      for(let i=0;i<40;i++) {
        const a=i*turn/40;
        disk(Math.cos(a)*44,Math.sin(a)*44,2,2,ink);
      }
      local(0,0,.22,()=>{
        shadow(-86,-24,393,48,42);
        bevel(-91,-33,106,66,'#b87928',4);vent(-84,-26,26,52);
        bevel(-52,-29,49,58,'#765431',3);
        for(let i=-22;i<24;i+=10)box(-49,i,38,5,'#43352d');
        for(let j of [-1,1]) {
          line([-66,j*30,50,j*10,268,j*28],'#03101a',2.6);
          line([-66,j*29,50,j*9,268,j*27],'#8d9691',.9);
          bevel(-28,27*j-5,347,10,'#bf7934',2);
          line([1,j*22,315,j*22],'#f2b045',1.6);
        }
        for(let i=0;i<296;i+=25) {
          let d=(i/25)%2===0?23:-23;
          line([i,d+3,i+25,3-d],ink,8);
          line([i,d,i+25,-d],'#955520',7);
          line([i,d-2,i+25,-d-2],'#f1b64b',2);
        }
        for(let i=0;i<300;i+=51)bevel(i,-32,6,64,'#b97325',1);
        for(let j of [-8,8])line([0,j,314,j],ink,2.3);
        bevel(-25,-31,44,62,'#df9c42',3);vent(-18,-20,16,40);
        bevel(35,-49,34,26,'#8d542d');
        box(40,-46,26,17,'#172d38');box(45,-46,21,3,'#86ebee');
        light(41,-48,0,'#35d9fa',.9);
        bevel(193,-27,28,54,'#45464a',3);bars(197,-25,19,50,13);
        light(208,23,0,'#ff5d23',1.35);
        light(-86,-30,0,'#ff4213',1.1);
        light(-86,29,0,'#ff4213',1.1);
      });
    });
  }
  function boat(x,y) {
    local(x,y,.013,()=>{
      const hull=[-47,107,-47,-68,-39,-99,-23,-123,0,-136,23,-123,39,-99,47,-68,47,107,35,122,-35,122];
      glow(-26,16,84,164,'#000919c9','multiply');
      for(let i of [1.12,1.07,1.024,1]) {
        g.save();g.scale(i,i);path(hull);
        stroke(i===1?'#09131f':'#74b3b231',3);g.restore();
      }
      for(let i of [-45,44])for(let j of [-64,-24,16,56,96]){
        disk(i,j,10,11,black);ring(i,j,8,8,'#3d4e58',1);
      }
      poly(hull,'#966031');stroke('#be9059',3);
      g.scale(.94,.96);poly(hull,'#172f40');stroke('#a1acad',2);
      for(let i=-90;i<97;i+=10)box(-34,i,68,1,'#7e969739');
      for(let i of [-1,1]){
        line([i*40,85,i*40,-72,i*33,-93,i*6,-126],'#829498',1.5);
        light(i*35,-47,0,i===-1?'#ff2b14':'#1dffb3',.75);
      }
      shadow(-29,-45,58,88,9);
      bevel(-30,-45,60,88,'#d57632',3);
      bevel(-27,-48,54,19,'#476f79',3);
      for(let j=-22;j<26;j+=12)box(j,-45,10,12,'#072333');
      bevel(-24,-29,48,53,'#abb7b0',3);
      turbine(0,-6,15);vent(-17,12,34,7);
      box(-36,-22,72,4,ink);box(-36,-24,72,4,'#b9c0a7');
      disk(0,-23,5,5,ink);light(0,-23,0,'#ffc640',1.1);
      for(let j of [-24,24]) {
        drum(j,62,'#3c606e');disk(j,-72,8,8,'#9eacad');disk(j,-72,5,5,ink);
      }
      bevel(-34,77,68,26,'#7c4531',3);bars(-28,80,56,6);
      line([0,-91,0,-120],steel,5);disk(0,-88,8,8,black);ring(0,-88,5,5,steel,2);
      light(0,-114,0,'#93dcf1',1.7);
    });
  }
  function water() {
    box(0,0,W,H,horizontal(990,210,'#031623','#124254','#102f41','#104458'));
    for(let y of [45,241,397,704]){
      const col=y===397||y===45?'#ffa63e':'#28c6ec';
      glow(1055,y,136,51,col+'73');
      for(let i=0;i<180;i++){
        const x=rand()**1.8*151;
        box(1044+x,y+r(-17,17)*(1+x/150),r(1,9),r(.5,1.8),col+'5f');
      }
    }
    for(let i=0;i<5600;i++) {
      let x=r(1030,1200), y=r(0,800),d=r(1,13);
      line([x,y,x+d*.5,y+r(-1.5,1.5),x+d,y],pick(['#4aa6b038','#71c1cc27','#020f224d','#05182e68']),r(.5,2.4));
    }
    box(1030,0,37,H,horizontal(1030,37,'#041323ce','#00294400'));
    for(let j=6;j<800;j+=46){
      bevel(1034,j,13,32,'#352f2c');
      disk(1043,j+17,9,12,black);ring(1043,j+17,6,8,'#364653',1.3);
    }
    for(let j of [495,740]) {
      line([1029,j,1103,j+12],'#030b14',4);line([1029,j,1103,j+12],'#a29472',1.5);
    }
    boat(1139,611);
  }
  function puddle(x,y,w,h,c) {
    const p=[],n=39;
    for(let i=0;i<n;i++) {
      const a=i*turn/n, k=1+r(-.16,.14)+.17*Math.cos(a*5);
      p.push(x+Math.cos(a)*w*k,y+Math.sin(a)*h*k);
    }
    poly(p,c);stroke('#afddec18',.55);
    clip(p,()=>{
      for(let i=0;i<14;i++)box(x+r(-w,w),y+r(-h,h),r(1,19),r(.2,1.3),'#94d1d627');
    });
  }
  function arrow(x,y,a) {
    local(x,y,a,()=>{
      poly([-30,-5,3,-5,3,-15,31,0,3,15,3,5,-30,5],'#d7dece74');
      box(-28,-2,42,1,'#14222c38');
    });
  }
  function marks() {
    // Cargo lanes, worn center markings and wheel tracks.
    for(let y of [238,558]){
      box(0,y,328,3,paint);box(549,y,273,3,paint);
      box(0,y+5,309,1.5,paint);box(554,y+5,268,1.5,paint);
      for(let i=0;i<305;i+=37)box(i,y-2,3,10,'#101e2f66');
    }
    for(let x of [325,548]){
      box(x,0,3,240,paint);box(x,558,3,243,paint);
    }
    for(let x=7;x<821;x+=58)if(x<307||x>539)box(x,397,34,3,white);
    for(let y=6;y<808;y+=47)if(y<228||y>545)box(437,y,2.8,29,white);
    for(let y=255;y<551;y+=24)box(292,y,43,11,'#c5d4cc70');
    box(284,251,4,136,white);box(284,414,4,134,white);
    box(553,259,3,104,'#c5d4cc6a');box(554,416,3,119,'#c5d4cc6a');
    for(let x=344;x<540;x+=24)box(x,552,12,29,'#c5d4cc6c');
    for(let y of [232,558])for(let x=335;x<551;x+=22)box(x,y,9,1.6,paint);
    arrow(199,311,Math.PI);arrow(633,487,0);arrow(384,198,Math.PI/2);arrow(492,640,-Math.PI/2);
    for(let y of [264,509]) {
      line([703,y,760,y,760,y+(y>300?-14:14)],'#e7b5638e',2);
      line([616,y,574,y,574,y+(y>300?-14:14)],'#e7b5638e',2);
    }
    stencil('07',673,319,75,'#c5d4ce41');
    stencil('PIER',673,359,12,'#c5d4ce64');
    bars(786,246,25,307,33,'#d7aa5270','#131f2c74');
    box(785,246,2,307,paint);box(810,246,2,307,paint);
    for(let x of [837,974]){
      box(x,0,11,H,'#101925');
      box(x+2,0,5,H,horizontal(x,7,'#758084','#354755','#99a6a8'));
      for(let y=0;y<H;y+=17)box(x-1,y,12,2.3,'#17233285');
    }
    for(let i=0;i<5;i++) {
      let x=105+i*25;
      for(let j of [0,24]){
        g.beginPath();g.moveTo(x+j,113);
        g.bezierCurveTo(x+j+90,340,415+j+i*31,235,420+j+i*35,720);
        stroke('#08161e28',5);
      }
    }
    for(let i=0;i<10;i++) {
      let y=r(247,524);
      for(let j of [0,25]){
        g.beginPath();g.moveTo(0,y+j);
        g.bezierCurveTo(320,y+j+45,469,y+j-27,822,y+j+22);
        stroke('#01071925',r(2,6));
      }
    }
  }
  function docks() {
    water();
    box(0,0,1035,800,vertical(0,H,'#373e49','#3c4c56','#324757'));
    for(let y=-59;y<800;y+=142)for(let x=-17;x<1035;x+=173){
      let w=Math.min(1035-x,173);
      box(x,y,w,142,pick(['#0b192911','#c5d7db09','#0a1a2411']));
      line([x,y+142,x,y,x+w,y],'#0d1e293f',1);
      box(x+1,y+1,w,1,'#787f8a26');
    }
    for(let i=0;i<260;i++)glow(r(0,1008),r(0,H),r(7,125),r(3,58),'#07121a39','multiply');
    for(let i=0;i<110;i++){
      let x=r(0,1025),y=r(0,H),a=r(0,turn);
      const coords=[x,y];
      for(let j=0;j<r(4,17);j++){
        a+=r(-1.1,1.1);x+=Math.cos(a)*r(1,10);y+=Math.sin(a)*r(1,9);coords.push(x,y);
      }
      line(coords,'#0615217f',r(.45,1.2));
    }
    marks();
    for(let i=0;i<28500;i++){
      const x=r(0,1030), y=r(0,800);
      box(x,y,r(.2,3.4),r(.3,1.9),pick(['#07182335','#2a394751','#15243164','#b8c4c824']));
    }
    for(let i=0;i<390;i++)box(r(0,1030),r(0,800),r(3,18),r(.3,1),'#19202b60');
    for(let [x,y,w,h] of [[134,262,107,13],[312,273,51,15],[514,244,54,9],[224,543,83,17],[391,619,30,10],[796,433,46,18],[721,530,94,20],[856,282,74,22],[401,341,51,8],[614,641,65,12],[571,412,47,11],[906,560,61,20]]){
      puddle(x,y,w,h,vertical(y-h,h*2,'#081c2eb2','#13354599','#6691a075'));
    }
    for(let [x,y] of [[541,222],[321,521],[712,205],[743,572],[151,548],[875,245],[918,629]])vent(x,y,20,10);
    for(let [x,y] of [[150,353],[521,514],[738,283],[879,470],[381,75]]){
      disk(x,y,11,11,'#263342');ring(x,y,10,10,'#09131f',1.7);
      ring(x,y,7,7,'#52616b',1);for(let j=-4;j<5;j+=3)box(x+j,y-4,1,8,ink);
    }
    box(1005,0,27,H,horizontal(1005,27,'#344451','#627079','#3c4750'));
    bars(1022,0,12,H,29,'#cc9b45');
    for(let y=5;y<800;y+=31)box(1005,y,27,1.4,ink);
    for(let y=18;y<810;y+=78) {
      shadow(1011,y-6,16,12,5);bevel(1011,y-7,16,14,'#9c642b');
      disk(1018,y,6,6,'#111f28');disk(1018,y-2,5,5,'#8f7442');
    }
    for(let x of [2,582,862])for(let j=0;j<10;j++){
      let y=25+j*74;if(y>232&&y<555)continue;
      box(x,y,20,1.8,paint);box(x,y,2,13,paint);box(x+134,y,14,1.8,paint);
    }
    for(let i of [296,554]){
      bevel(i,0,20,142,'#526374',3);bars(i+3,70,13,64);
      rack(i-7,4,34,39);
    }
    for(let x of [333,519]){bevel(x,99,18,21,'#9d783d');bars(x+2,103,14,9);}
    box(348,105,61,6,'#101a26');bars(348,102,61,6,12,'#883834','#e7d8b5');
    light(406,105,0,'#fc4e22',.65);
    for(let [x,y] of [[249,180],[570,194],[732,564],[42,619],[865,217],[230,565],[980,701],[871,499]])scrap(x,y,21);
    cable(747,34,819,65,756,241,823,229);
    cable(865,125,879,184,804,191,867,229);
    cable(78,194,92,251,220,268,257,209);
    cable(907,762,811,744,849,610,802,647);
    factory(-49,-21,337,116);
    cargo(-74,123,228,64,-.01,'#904e34','PAC 186');
    cargo(25,80,209,65,.018,'#1b6373','PLC 740');
    cargo(167,143,119,59,-.04,'#a95036','SUL 091');
    pallet(14,207,28,.12);pallet(47,203,29,-.15);
    forklift(121,207,.18);
    for(let i=0;i<4;i++)drum(221+i*16,215,'#d09040');
    cargo(584,-39,211,59,.01,'#7b4234','QRS 148');
    cargo(608,29,181,60,.01,'#2e5869','INT 738');
    cargo(576,98,207,58,-.012,'#9a5836','QRS 201');
    cargo(594,69,175,55,.032,'#825529','RTL 281');
    for(let i of [677,706,735,764])pallet(i,180,26,.025);
    forklift(598,179,.08);
    crane(906,102);
    rack(821,191,37,27);drum(878,211);drum(891,221);
    truck(64,454,-.05);pallet(11,403,31,-.12);pallet(44,404,29,.05);
    cargo(-41,573,241,65,.019,'#226371','NVA 221');
    cargo(61,645,249,67,-.02,'#934732','PLS 224');
    cargo(12,718,218,68,.01,'#9a712c','ICR 116');
    cargo(-9,673,222,61,.008,'#396574','ICP 561');
    pallet(231,605,35,.1);pallet(269,601,30,-.09);pallet(255,619,30,.14);
    drum(298,601);drum(302,617);drum(288,620);
    cargo(563,598,217,64,.054,'#783939','NVA 279');
    factory(549,697,262,135);rack(472,751,59,38);
    cargo(869,624,184,64,Math.PI/2,'#1d6976','ATL 21');
    cargo(969,575,164,64,Math.PI/2,'#bb6237','SUL 94');
    cargo(955,658,165,59,Math.PI/2,'#8c4b2e','SUL 93');
    for(let i=0;i<3;i++)pallet(943+i*18,547+8*i,19,r(-.3,.3));
    pallet(893,593,31,-.12);pallet(929,588,32,.02);
    for(let j=320;j<380;j+=17){drum(962,j);drum(979,j,'#937344');}
    pallet(951,400,26,.1);
    forklift(901,294,2.25);
    // Light spill is composited over the yard, never over the player's actors.
    box(0,0,1038,800,vertical(0,H,'#08102248','#02183235','#00122b45'));
    glow(528,390,299,182,'#050e202d','multiply');
    for(let [x,y,a,c,len,d] of [[278,206,-.36,'#ffc165',239,99],[72,151,-.22,'#27ccff',219,122],[323,116,-.08,'#25cedf',192,70],[549,127,.05,'#ffa735',176,87],[773,151,.28,'#62d8eb',246,122],[849,567,2.75,'#ffaf47',283,155],[567,682,2.77,'#41c9e9',247,127],[267,643,3.64,'#ffb749',228,112],[5,545,-1.74,'#45cfe1',180,109]]) {
      glow(x,y,125,120,c+'51');
      beam(x,y,a,len,d,c);
      local(x,y,a,()=>{
        bevel(-15,-9,30,12,ink);box(-10,0,20,3,c);
        light(0,0,0,c,2.3);
      });
    }
    for(let y of [45,241,397,704]){
      const col=y===397||y===45?'#ffa63e':'#28c6ec';
      light(1031,y,Math.PI/2,col,1.6);glow(1022,y,77,61,col+'7c');
    }
  }
  function lab() {
    const mint='#58e3e2',ice='#56d2ff',red='#ff4123';
    function wall(x,y,w,a=0){
      local(x,y,a,()=>{
        shadow(0,0,w,32,11);
        bevel(0,0,w,32,'#647987',3);
        bevel(4,4,w-8,24,vertical(4,26,'#496577','#273c52','#405464'));
        for(let i=0;i<w-12;i+=45){
          bevel(i,0,10,32,'#6f8292',2);
          box(i+13,8,Math.min(23,w-i-14),2,'#10212c');
          box(i+13,20,Math.min(23,w-i-14),2,'#10212c');
        }
        bevel(w-10,0,10,32,'#6f8292');
        const cx=w/2;
        box(cx-23,27,46,6,black);
        box(cx-18,29,36,2,'#b3f9ff');
        glow(cx,36,56,21,ice+'94');
        beam(cx,30,0,79,51,ice);
      });
    }
    function workstation(x,y,a,c=mint) {
      local(x,y,a,()=>{
        shadow(-45,-26,90,44,7);
        poly(chamfer(-48,-26,96,46,6),'#6d8391');stroke(ink,2);
        poly(chamfer(-42,-23,84,39,5),'#203544');
        for(let j of [-39,-12,15]) {
          bevel(j,-19,25,26,ink);
          box(j+2,-17,21,21,c+'47');
          for(let i=0;i<5;i++)box(j+4,i*3-15,r(5,16),1.3,c+'df');
          for(let i=0;i<5;i++)box(j+3+i*4,9,2,3,rand()<.6?c:cream);
        }
        glow(0,-20,67,38,c+'74');
        shadow(-12,24,24,20,6);bevel(-12,24,24,20,'#283948',2);
        bevel(-13,39,26,8,'#475967',2);box(-9,40,18,1,steel);
      });
    }
    function reactor(x,y,c) {
      local(x,y,0,()=>{
        shadow(-53,-60,106,120,16);
        poly(chamfer(-56,-62,112,124,21),'#101e30');stroke('#75899c',3);
        poly(chamfer(-49,-58,98,116,18),'#233649');stroke('#080d16',2);
        for(let i of [-1,1]){
          vent(-26,i*48-4,52,9);
          box(i*47-3,-29,6,58,ink);box(i*47-1,-25,2,50,c);
        }
        disk(0,0,45,45,ink);ring(0,0,42,42,steel,4);
        ring(0,0,38,38,c,1.7);
        disk(0,0,36,36,ramp(g.createRadialGradient(0,0,0,0,0,37),[ink,c+'36',c+'85',ink]));
        for(let i=0;i<35;i++){
          const a=r(0,turn),d=r(1,31);
          disk(d*Math.cos(a),d*Math.sin(a),1.1,1.1,c+'c2');
        }
        glow(0,0,86,81,c+'61');
        for(let k=0;k<3;k++){
          g.rotate(turn/3);
          poly([-6,-5,-10,-18,10,-18,6,-5],c);stroke(black,.8);
          bevel(-8,36,16,11,'#485f6f',1.2);box(-5,38,10,2,c);
        }
        disk(0,0,4,4,c);glow(-8,-10,34,29,c+'84');
        g.beginPath();g.arc(0,0,30,0,1.2);stroke('#ffffff80',3.2);
      });
    }
    box(0,0,W,H,vertical(0,H,'#152739','#213545','#1c3045'));
    for(let i=-1;i<18;i++)for(let j=0;j<10;j++){
      let x=40+i*80,y=j*80;
      poly(chamfer(x,y,79,79,4),pick(['#33495c','#3e5062','#3d5062','#374d62']));
      stroke('#0d1c2d',1.3);line([x+1,y+74,x+1,y+5,x+5,y+1,x+75,y+1],'#acc6d252',1);
      rivets(x+6,y+6,67,67);
      box(x+27,y+3,26,2,'#2a3749');
    }
    // Circular test platform with a flush observation window in the middle.
    local(600,400,0,()=>{
      disk(0,0,241,241,'#142533');
      for(let r=0;r<32;r++){
        g.rotate(turn/32);
        poly([-22,-239,22,-239,18,-207,-18,-207],'#53687b');
        line([-20,-236,20,-236],'#a4b6c1',1);
        poly([-19,-233,19,-233,17,-218,-17,-218],'#1d3343');
        for(let i=-14;i<=15;i+=5)line([i,-230,i*.9,-220],'#435967',2);
        if(r%4===1){
          box(-15,-216,30,3,ice);
          glow(0,-213,47,21,ice+'7e');
        }
      }
      disk(0,0,206,206,'#364e61');ring(0,0,208,208,'#101f2d',3);
      for(let j=0;j<16;j++){
        g.rotate(turn/16);
        line([0,-206,0,-86],'#132739',1.2);line([1,-206,1,-86],'#c7d9e133',1);
        box(3,-186,6,6,'#203242');
      }
      ring(0,0,197,197,'#b5ced997',2);
      ring(0,0,145,145,'#b1d2dd45',1.5);
      ring(0,0,92,92,ink,10);ring(0,0,92,92,'#638799',7);
      disk(0,0,88,88,'#102537');ring(0,0,82,82,mint+'8f',2);
      for(let j=0;j<36;j++){
        g.rotate(turn/36);
        line([0,-76,0,-46],'#263f52',2.3);
        box(-2,-87,4,3,ink);
        if(j%3===1)box(-1,-77,2,5,mint+'8e');
      }
      glow(0,0,150,150,'#38e7fd57');ring(0,0,44,44,ink,3);
      for(let i=0;i<3;i++){g.rotate(turn/3);poly([1,-9,-10,-27,22,-15,10,-9],'#78e7ef5b');}
    });
    for(let i=0;i<3000;i++)box(r(20,1180),r(0,H),r(1,4),r(.4,.9),'#9fbfd619');
    for(let j of [0,1])local(j?1200:0,j?800:0,j?Math.PI:0,()=>{
      for(let p=0;p<2;p++){
        const x=p?744:52;
        box(x,0,402,175,'#0b253952');
        wall(x,139,403);
        for(let i=0;i<3;i++)rack(x+43+i*102,10,91,46);
        for(let i=0;i<2;i++)workstation(x+91+i*164,99,Math.PI,p===1&&j===0?'#fb8238':mint);
        for(let i=0;i<5;i++)bevel(x+60+i*57,179,22,10,'#394755',1.4);
      }
      for(let x of [456,706]){
        wall(x+32,0,170,Math.PI/2);
        rack(x+4,169,26,36);
        light(x+17,194,0,'#e55f23',1);
      }
      bars(488,144,218,9,24,'#d29e49');
      box(488,0,218,77,'#162635');
      for(let i=0;i<8;i++)box(489,i*9,216,3,'#425568');
      for(let i of [0,1]){
        const x=489+i*109;
        bevel(x,75,108,48,'#708391',4);
        bevel(x+8,82,92,32,'#294557',2);
        box(x+14,88,80,4,mint+'82');box(x+14,96,80,2,mint+'95');
        box(x+14,103,80,2,mint+'7f');
        glow(x+52,97,86,48,mint+'50');
      }
      for(let i=0;i<2;i++){
        wall(32,i*489,312,Math.PI/2);
        wall(154,i*270+170,190,Math.PI/2);
      }
      cable(49,188,124,210,33,303,191,291);
      cable(139,297,153,327,76,287,121,251);
      for(let y of [196,273,517,581]){
        rack(43,y,47,49);turbine(106,y+29,13);
      }
      for(let i=0;i<3;i++){
        let c=i===0&&j===0?'#ff602f':i===2?'#649efa':mint;
        reactor(230,245+i*154,c);
      }
      for(let y of [235,493]) {
        bevel(308,y,28,76,'#172b3e',2);vent(311,y+3,22,70);
        box(318,y+12,5,51,'#8de8fa');glow(319,y+37,29,78,ice+'aa');
      }
      bars(32,355,12,90);box(46,359,2,83,'#b5d0d3');
      vent(63,460,51,29);
      for(let y of [187,580]) {
        for(let k=0;k<3;k++)bevel(335+k*42,y,32,4,steel,1);
      }
    });
    glow(600,400,670,390,'#05223933','multiply');
    puddle(297,330,44,17,'#30162199');scrap(312,317,38);scrap(319,359,14);
    for(let i=0;i<5;i++)pallet(1094+Math.sin(i*3.8)*31,376+i*21,24,i*.37,'#495c70');
    for(let i=0;i<3;i++)drum(83+i*17,436,'#156780');
    glow(256,284,179,151,red+'58');
    light(279,295,0,red,1.7);
    cable(290,208,301,260,291,297,309,330);
  }
  if(sceneId==='blank'){box(0,0,W,H,'#222a32');g.setTransform(1,0,0,1,0,0);return;}
  if(sceneId==='lab')lab();else docks();
  const shade=g.createRadialGradient(592,385,150,592,385,782);
  g.save();g.translate(0,111);g.scale(1,.72);
  box(-5,-170,1210,1200,ramp(shade,['#020a1100','#02101e08','#010b1c9c']));
  g.restore();
  const pixels=g.getImageData(0,0,canvas.width,canvas.height),v=pixels.data;
  for(let i=0;i<v.length;i+=4) {
    const delta=(rand()-.5)*(sceneId==='lab'?8:17);
    v[i]+=delta;v[i+1]+=delta;v[i+2]+=delta;
  }
  g.putImageData(pixels,0,0);
  g.setTransform(1,0,0,1,0,0);
}
