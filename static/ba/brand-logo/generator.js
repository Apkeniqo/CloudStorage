// Adapted from nulla2011/bluearchive-logo src/canvas.ts & settings.ts.
// Copyright (c) 2023 nulla. MIT; see LICENSE.txt. Pinned source in references/brand-logo.md.
// Upstream geometry/compositing retained; use the packaged licensed BA Rounded font.
export async function generateLogo(left, right) {
  if (!left.trim() || !right.trim()) throw new Error('两段标题都不能为空');
  const font='800 84px "BA Rounded"';
  await document.fonts.load(font, left+right);
  const load=async name=>{const img=new Image();img.src=new URL(name,import.meta.url);await img.decode();return img;};
  const [halo,cross]=await Promise.all([load('halo.png'),load('cross.png')]);
  const canvas=document.createElement('canvas'); canvas.height=250;
  const c=canvas.getContext('2d'); c.font=font;
  const l=c.measureText(left),r=c.measureText(right),tilt=-.4,base=170;
  const wl=l.width-(base+l.fontBoundingBoxDescent)*tilt;
  const wr=r.width+(base-r.fontBoundingBoxAscent)*tilt;
  const middle=Math.max(450,wl+10);canvas.width=Math.ceil(middle+Math.max(450,wr+10));
  c.font=font;c.fillStyle='#128AFA';c.textAlign='end';c.setTransform(1,0,tilt,1,0,0);
  c.fillText(left,middle,base);c.resetTransform();
  const x=middle-125-15;c.drawImage(halo,x,0,250,250);
  c.fillStyle='#2B2B2B';c.textAlign='start';c.globalCompositeOperation='destination-out';
  c.strokeStyle='white';c.lineWidth=12;c.setTransform(1,0,tilt,1,0,0);
  c.strokeText(right,middle,base);c.globalCompositeOperation='source-over';c.fillText(right,middle,base);c.resetTransform();
  c.beginPath();[[284,136],[321,153],[159,410],[148,403]].forEach(([px,py],i)=>c[i?'lineTo':'moveTo'](x+px/2,py/2));
  c.closePath();c.globalCompositeOperation='destination-out';c.fill();c.globalCompositeOperation='source-over';
  c.drawImage(cross,x,0,250,250);
  // Trim transparent margins by actual pixels, also covering long asymmetric titles.
  const pixels=c.getImageData(0,0,canvas.width,250).data;let x0=canvas.width,y0=250,x1=0,y1=0;
  for(let y=0;y<250;y++)for(let x=0;x<canvas.width;x++)if(pixels[(y*canvas.width+x)*4+3]){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  const out=document.createElement('canvas');out.width=x1-x0+21;out.height=y1-y0+21;
  out.getContext('2d').drawImage(canvas,x0,y0,x1-x0+1,y1-y0+1,10,10,x1-x0+1,y1-y0+1);
  return out;
}
