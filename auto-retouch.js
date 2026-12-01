/* Detect isolated spots in skin-colored areas and store only their positions and sizes. */
function detectRetouchSpots(image) {
  const surface=document.createElement('canvas');
  const scale=Math.min(1,1600/Math.max(image.width,image.height));
  const width=surface.width=Math.max(1,Math.round(image.width*scale));
  const height=surface.height=Math.max(1,Math.round(image.height*scale));
  const ctx=surface.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,0,0,width,height);
  const {data}=ctx.getImageData(0,0,width,height);
  const steps=[[1,0],[.707,.707],[0,1],[-.707,.707],[-1,0],[-.707,-.707],[0,-1],[.707,-.707]];
  const offset=(x,y)=>4*(y*width+x);
  const light=i=>(data[i]*2+data[i+1]*5+data[i+2])/8;
  const redness=i=>data[i]-data[i+1];
  const skin=i=>{
    const r=data[i],g=data[i+1],b=data[i+2];
    return data[i+3]>245 && g>26 && r<250 && r-g>5 && r-g<72 && g-b>-7 && g-b<54;
  };
  const candidates=[];
  for(const radius of [3,5,8]){
    const spread=radius*2;
    const ring=steps.map(([x,y])=>offset(Math.round(x*spread),Math.round(y*spread)));
    const near=[-4,4,-width*4,width*4];
    for(let y=spread;y<height-spread;y+=2){
      for(let x=spread;x<width-spread;x+=2){
        const center=offset(x,y);
        if(!skin(center) || !near.every(delta=>skin(center+delta)))continue;
        const base=light(center),red=redness(center);
        let lightDelta=0,redDelta=0,min=255,max=0,minRed=255,maxRed=-255,skinCount=0;
        for(const delta of ring){
          const i=center+delta,l=light(i),r=redness(i);
          skinCount+=Number(skin(i));
          lightDelta+=l-base;redDelta+=red-r;
          min=Math.min(min,l);max=Math.max(max,l);minRed=Math.min(minRed,r);maxRed=Math.max(maxRed,r);
        }
        if(skinCount<8 || max-min>16 || maxRed-minRed>14)continue;
        lightDelta/=8;redDelta/=8;
        const dark=lightDelta>12 && lightDelta<32 && min-base>8;
        const reddish=redDelta>10 && redDelta<27 && red-maxRed>7 && Math.abs(lightDelta)<25;
        if(!dark && !reddish)continue;
        if(!near.every(delta=>Math.abs(light(center+delta)-base)<7 && Math.abs(redness(center+delta)-red)<7))continue;
        candidates.push({x,y,radius,score:Math.max(lightDelta,redDelta*1.4)-(max-min)*.45});
      }
    }
  }
  surface.width=surface.height=1;
  candidates.sort((a,b)=>b.score-a.score);
  const accepted=[];
  for(const spot of candidates){
    if(accepted.some(other=>Math.hypot(spot.x-other.x,spot.y-other.y)<3*(spot.radius+other.radius)))continue;
    accepted.push(spot);
    if(accepted.length===24)break;
  }
  const pack=value=>Math.round(value*1295).toString(36).padStart(2,'0');
  return accepted.map(({x,y,radius})=>pack(x/width)+pack(y/height)+pack(radius*1.55/Math.min(width,height))).join('');
}

function healRetouchSpots(ctx,path,width,height,projectPoint) {
  const {width:limitX,height:limitY}=ctx.canvas;
  ctx.save();
  for(let index=0;index+5<path.length;index+=6){
    const read=at=>parseInt(path.slice(index+at,index+at+2),36)/1295;
    const [x,y]=projectPoint(read(0),read(2));
    const radius=read(4)*Math.min(width,height);
    if(!Number.isFinite(x+y+radius) || radius<1)continue;
    const distance=radius*1.35;
    if(x-distance<0 || y-distance<0 || x+distance>=limitX || y+distance>=limitY)continue;
    const colors=[];
    for(let direction=0;direction<8;direction++){
      const angle=direction*Math.PI/4;
      const sample=ctx.getImageData(Math.floor(x+distance*Math.cos(angle)),Math.floor(y+distance*Math.sin(angle)),1,1).data;
      if(sample[3]>245)colors.push(sample);
    }
    if(colors.length<8)continue;
    const rgb=[0,1,2].map(channel=>{
      const values=colors.map(color=>color[channel]).sort((a,b)=>a-b);
      return (values[3]+values[4])/2;
    });
    const mask=ctx.createRadialGradient(x,y,0,x,y,radius);
    mask.addColorStop(0,'rgba('+rgb.join(',')+',.76)');
    mask.addColorStop(.38,'rgba('+rgb.join(',')+',.64)');
    mask.addColorStop(1,'rgba('+rgb.join(',')+',0)');
    ctx.fillStyle=mask;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  ctx.restore();
}
