// Arte de abertura. Renderização fora do navegador, sem bibliotecas 3D.
import sharp from "sharp";
const width = 3200, height = 2200;
const pixels = Buffer.alloc(width * height * 4);
const depth = new Float32Array(width * height).fill(-Infinity);
const { sin, cos, PI, sqrt, exp } = Math;
const bell = (x, r) => exp(-(x * x) / (r * r));
function palette(t) {
  const stops = [[0,69,155,255],[.17,25,69,253],[.38,33,40,241],[.51,133,86,240],[.62,251,117,130],[.75,255,75,38],[1,255,142,54]];
  const i = stops.findIndex(s => s[0] >= t);
  const a = stops[Math.max(i-1,0)], b = stops[i];
  return b.slice(1).map((v,j) => a[j+1]+(v-a[j+1])*(t-a[0])/(b[0]-a[0]||1));
}
// O perfil de cada espira combina duas cristas e uma torção no eixo longitudinal.
function ring(t, u) {
  const r = 10 + 136*bell(t-.305,.119) + 152*bell(t-.69,.135) + 20*sin(PI*t);
  const a = 2*PI*u;
  const phase = 5*PI*t;
  const y = 273 + 83*sin(t*4*PI+.32) + 54*cos(PI*t);
  const twist = .79*sin(t*PI*3-.6);
  const h = r*cos(a), d = r*sin(a);
  return [44+712*t + h*twist*.78 + d*.45, y+h, d+60*sin(phase)];
}
const scale = 4;
for(let k=0;k<=188;k++) {
  const t=k/188, color=palette(t);
  const radius=scale*(1.12+.93*sin(PI*t));
  let p=ring(t,0);
  for(let j=1;j<=620;j++) {
    const q=ring(t,j/620);
    const [dx,dy,dz]=q.map((v,i)=>(v-p[i])*scale);
    const x=p[0]*scale, y=p[1]*scale, z=p[2]*scale;
    const len=dx*dx+dy*dy;
    for(let iy=Math.floor(y-radius-Math.abs(dy));iy<=y+radius+Math.abs(dy);iy++)
      for(let ix=Math.floor(x-radius-Math.abs(dx));ix<=x+radius+Math.abs(dx);ix++) {
        const f=Math.max(0,Math.min(1,((ix-x)*dx+(iy-y)*dy)/len));
        const nx=(ix-x-dx*f)/radius, ny=(iy-y-dy*f)/radius, zz=1-nx*nx-ny*ny;
        if(zz<0 || ix<0 || ix>=width || iy<0 || iy>=height) continue;
        const nz=sqrt(zz), index=iy*width+ix, distance=z+dz*f+radius*nz;
        if(depth[index]>distance)continue;
        depth[index]=distance;
        const light=.48+.47*nz-.26*ny-.13*nx+.18*cos(j/620*2*PI);
        const spec=118*Math.pow(Math.max(0,-.28*nx-.44*ny+.853*nz),14)+30*(1-nz);
        for(let c=0;c<3;c++) pixels[index*4+c]=Math.min(255,Math.max(0,color[c]*light+spec));
        pixels[index*4+3]=255;
      }
    p=q;
  }
}
await sharp(pixels,{raw:{width,height,channels:4}}).resize(1600).webp({quality:94}).toFile("public/brand/onda.webp");
