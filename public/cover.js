/* Original two-ink illustration of the Hanoi Flag Tower, drawn in postcard proportions. */
export function drawCover(canvas) {
  if (!canvas) return
  const g = canvas.getContext('2d')
  const ink='#743336', paper='#efd7a1', light='#f9e9c7'
  canvas.width=840; canvas.height=490
  g.scale(2,2)
  g.fillStyle=paper; g.fillRect(0,0,420,245)
  let seed=1930
  function random(){ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296 }
  function line(x,y,a,b,color=ink,width=.7) {
    g.beginPath(); g.strokeStyle=color; g.lineWidth=width; g.moveTo(x,y); g.lineTo(a,b); g.stroke()
  }
  function shape(points,fill,stroke=ink){
    g.beginPath(); points.forEach(([x,y],i)=>i ? g.lineTo(x,y):g.moveTo(x,y));g.closePath()
    g.fillStyle=fill;g.fill();g.strokeStyle=stroke;g.lineWidth=1.1;g.stroke()
  }
  for(let y=3;y<245;y+=3) for(let x=y%2;x<420;x+=3){
    g.fillStyle='rgba(116,51,54,'+(.035+random()*.09)+')';g.fillRect(x,y,1,1)
  }
  g.save();g.beginPath();g.arc(273,88,53,0,Math.PI*2);g.clip()
  g.fillStyle='#d09c70';g.fillRect(215,32,116,115)
  for(let y=32;y<145;y+=2.7) line(212,y,332,y,paper,1.3)
  g.restore()
  for(let i=0;i<23;i++){
    let x=random()*410,y=20+random()*105
    line(x,y,x+8+random()*36,y,'#b98d70',.6)
  }
  function trees(baseline, height, color) {
    g.fillStyle=color;g.beginPath();g.moveTo(-4,250)
    for(let x=-4;x<=426;x+=3) g.lineTo(x,baseline-height*(.3+Math.abs(Math.sin(x*.033)+Math.cos(x*.063))*.4)-random()*5)
    g.lineTo(426,250);g.fill()
  }
  trees(185,23,'#b08665');trees(193,25,'#94705a')
  function tier(cx,top,width,h){
    const l=cx-width*.55,r=cx+width*.45, edge=cx+width*.22
    shape([[l,top+5],[edge,top],[r,top+5],[r+3,top+h],[edge,top+h+2],[l-4,top+h+7]],paper)
    shape([[edge,top],[r,top+5],[r+3,top+h],[edge,top+h+2]],'#aa7a60')
    for(let row=0;row<h/3;row++){
      let y=top+6+row*3
      line(l,y,edge,y-5,'#a78162',.55)
      for(let x=l+(row%2)*4;x<edge;x+=9)line(x,y-(x-l)/(edge-l)*5,x,y+2-(x-l)/(edge-l)*5,'#ab8968',.45)
    }
    shape([[l-3,top+2],[edge,top-4],[r+3,top+1],[r+3,top+5],[edge,top],[l-3,top+7]],light)
  }
  tier(222,187,196,28);tier(224,171,132,19);tier(226,157,76,16)
  shape([[215,157],[220,80],[230,78],[237,81],[241,157],[227,162]],paper)
  shape([[230,79],[237,81],[241,157],[229,161]],'#b48c6c')
  for(let i=0;i<24;i++){const y=84+i*3;line(220-(y-80)*.06,y,235+(y-80)*.05,y-1,'#98765e',.6)}
  for(let i=0;i<7;i++){
    const y=88+i*9;g.fillStyle=ink;g.fillRect(223-i*.18,y,1.8,3);g.fillRect(232+i*.22,y-1,1.6,2.8)
  }
  tier(228,77,22,4)
  shape([[218,76],[219,66],[236,65],[238,77]],paper)
  for(let x=221;x<237;x+=4){g.fillStyle=ink;g.fillRect(x,68,2,7)}
  shape([[216,66],[221,62],[230,60],[239,65],[234,67]],ink)
  line(228,62,228,22,ink,1.2)
  shape([[229,24],[239,21],[249,24],[258,22],[255,35],[247,37],[239,34],[229,37]],'#a13935')
  g.fillStyle=light;g.font='9px Georgia';g.fillText('★',238,32)
  for(let i=0;i<5;i++) {g.beginPath();g.arc(144+i*24,207-i*1.5,3.4,Math.PI,0);g.lineTo(147.4+i*24,215-i*1.5);g.lineTo(140.6+i*24,215-i*1.5);g.fillStyle=ink;g.fill()}
  trees(225,17,'#765149');trees(244,24,ink)
  for(let i=0;i<830;i++){
    let x=random()*420,y=219+random()*28
    line(x,y,x+random()*5,y-1,'#a67c61',.6)
  }
}
