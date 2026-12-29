import {clamp,lerp} from './physics.js'
// Scale each front elevation to 685.8 mm. From tip to bridge the values
// below are half-breadths divided by sqrt(1-u²) at 10% height intervals.
// Smoothed at string stencils, grommets and the Y junction. All in mm.
// The last array is the outside of one fork at 500,475,...,325 mm from tip.
const leaves=[
 ['VC988G',13,332.5,[159,139,131,126,125,122,120,118,116,117,144],[17.3,16.9,19.2,25.7,33.8,44.7,57.3,71.7]],
 ['HRGMP',13.9,339.7,[134,133,131,129,127,124,121,120,119,120,126],[17.1,14.5,18.1,25.2,33.9,45.5,58.3,75.4]],
 ['TF4016',13.6,337.6,[129,133,127,124,122,120,120,120,120,121,128],[16.6,15.2,18.4,24.1,31.6,42.3,55.5,76.2]],
 ['HSPPL5',14.1,349.7,[132,133,129,125,125,123,121,120,118,116,121],[16.2,14.4,18.9,26.7,37.5,49.4,63.4,80.4]],
 ['PERC97',13.4,340.1,[176,142,133,127,127,124,122,123,120,125,168],[15.8,15.7,20.6,27.6,37.1,49,64.2,80.1]],
 ['HSPDM',14,350.2,[135,133,129,127,125,124,121,120,117,119,122],[16.4,15,19.5,27.9,39.8,51.3,65,82]],
 ['WB1009',13.7,342.5,[134,134,129,128,126,126,123,123,121,121,124],[16.6,17.4,22.5,29.5,37.3,47.9,61.2,77.3]],
 ['ACSTR3',14.4,339,[139,132,130,124,123,121,120,116,117,120,124],[17.2,16,21.6,29,37.9,47.7,59.7,75.5]],
 ['BPAR',12.5,341.9,[139,133,131,129,127,125,123,122,119,121,126],[18.5,17.4,20.6,27.5,36.6,47.5,62.5,81.3]],
 ['HSPDP',13.5,350.6,[135,133,130,127,126,124,122,121,119,120,125],[16,15,19.8,27.7,38.6,50.7,65.4,82]],
 ['WB9816',12.9,344,[133,136,130,125,125,122,120,120,118,120,123],[17.1,16,21.6,28.3,38.3,50.3,62.7,78]],
 ['PS97CV',15.8,336,[133,130,126,124,120,119,119,118,117,120,122],[16.1,18.4,20.1,28.7,34.9,44.8,56.7,71.5]]
]
// A cubic spline with limited tangents avoids pinches across measurements.
function profile(row,x){
 x=clamp(x,0,row.length-1)
 const i=Math.min(Math.floor(x),row.length-2),u=x-i
 const b=row[i],c=row[i+1],a=row[i-1]??2*b-c,d=row[i+2]??2*c-b
 const tangent=(a,b)=>a*b<=0?0:2*a*b/(a+b)
 const h=tangent(b-a,c-b),k=tangent(c-b,d-c)
 return b+(c-b)*u*u*(3-2*u)+u*(1-u)*((1-u)*h-u*k)
}
export function measuredMould(id){
 const [code,top,end,shape,branches]=leaves[id]
 const radius=t=>Math.sqrt(Math.max(0,1-t*t))*profile(shape,5-5*t)/shape[5]
 const half=(end-top)*.0005
 const rim=top*.001-.0014
 const photo='https://img.tennis-warehouse.com/watermark/rs.php?path='+code+'-1.jpg&nw=1200'
 return {code,photo,half,rim,radius,branches}
}
// All geometry, recessed decals and labels share this outer shoulder.
export function fork(g,t){
 const {center,half,rim,width,mould,branches}=g
 const y=lerp(.136,center-half*.564,t),mm=621.8-1000*y
 const wide=mould==='aero',slim=mould==='gravity'
 const radius=lerp(wide?.0097:slim?.00635:.00785,wide?.00755:.0055,t)
 const sb=mm<325?branches[7]+(325-mm)*.641:profile(branches,(500-mm)/25)
 const approach=clamp((t-.78)/.22)
 const x=lerp(sb*.001-radius,width(-.564)+rim*.45,approach**3)
 return {y,x,radius,z:g.section(1-.197*t)*.0005}
}
