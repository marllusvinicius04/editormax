function imageFramePath(w,h,shape) {
  const path=new Path2D();
  const radius=Math.min(w,h)/2;
  switch(shape){
    case 'circle':path.arc(w/2,h/2,radius,0,2*Math.PI);break;
    case 'ellipse':path.ellipse(w/2,h/2,w/2,h/2,0,0,2*Math.PI);break;
    case 'rounded':path.roundRect(0,0,w,h,radius*.42);break;
    case 'diamond':
      path.moveTo(w/2,0);path.lineTo(w,h/2);path.lineTo(w/2,h);path.lineTo(0,h/2);path.closePath();break;
    default:path.rect(0,0,w,h);
  }
  return path;
}

