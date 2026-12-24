/* Lightweight spherical football projection. The original SVG remains as a
 * static fallback; only its panels and seams are animated, not its lighting. */
(function(root){
  'use strict';
  var PHI=(1+Math.sqrt(5))/2, R=130;
  function unit(a){var l=Math.hypot(a[0],a[1],a[2]);return a.map(function(x){return x/l;});}
  function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
  function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
  function mix(a,b,t){return a.map(function(x,i){return x+(b[i]-x)*t;});}
  function mesh(){
    var v=[],adj=[],points={},black=[],faces=[],seen={};
    [-1,1].forEach(function(a){[-1,1].forEach(function(b){v.push([0,a,b*PHI],[a,b*PHI,0],[b*PHI,0,a]);});});
    var key=function(i,j){return i+':'+j;};
    v.forEach(function(a,i){adj[i]=[];v.forEach(function(b,j){if(i!==j&&Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])-2)<.00001){adj[i].push(j);points[key(i,j)]=unit(mix(a,b,1/3));}});});
    v.forEach(function(a,i){
      var normal=unit(a),axis=unit(cross(normal,Math.abs(normal[1])>.9?[1,0,0]:[0,1,0])),side=cross(normal,axis);
      var pent=adj[i].slice().sort(function(j,k){return Math.atan2(dot(v[j],side),dot(v[j],axis))-Math.atan2(dot(v[k],side),dot(v[k],axis));}).map(function(j){return key(i,j);});
      black.push(pent);faces.push(pent);
    });
    for(var i=0;i<v.length;i++)for(var j=i+1;j<v.length;j++)for(var k=j+1;k<v.length;k++){
      if(adj[i].includes(j)&&adj[i].includes(k)&&adj[j].includes(k))faces.push([key(i,j),key(j,i),key(j,k),key(k,j),key(k,i),key(i,k)]);
    }
    function samples(a,b){var p=[];for(var i=0;i<5;i++)p.push(unit(mix(points[a],points[b],i/5)));return p;}
    var edges=[],patches=[];
    faces.forEach(function(face){face.forEach(function(a,i){var b=face[(i+1)%face.length],id=[a,b].sort().join('|');if(!seen[id]){seen[id]=true;edges.push(samples(a,b).concat([points[b]]));}});});
    black.forEach(function(face){var p=[];face.forEach(function(a,i){p=p.concat(samples(a,face[(i+1)%face.length]));});patches.push(p);});
    return {edges:edges,patches:patches,faces:faces.length,vertices:Object.keys(points).length};
  }
  function rotate(p,c,s){return [p[0]*c+p[2]*s,p[1],p[2]*c-p[0]*s];}
  function horizon(a,b){var p=mix(a,b,a[2]/(a[2]-b[2]));return unit([p[0],p[1],0]);}
  function coord(p){return (p[0]*R).toFixed(2)+','+(-p[1]*R).toFixed(2);}
  function frame(m,angle){
    var c=Math.cos(angle),s=Math.sin(angle),seams=[],patches=[];
    m.edges.forEach(function(edge){var p=edge.map(function(v){return rotate(v,c,s);}),open=false;
      for(var i=1;i<p.length;i++){var a=p[i-1],b=p[i],front=a[2]>=0,next=b[2]>=0;
        if(!front&&!next){open=false;continue;}
        var start=front?a:horizon(a,b),end=next?b:horizon(a,b);
        if(!open)seams.push('M'+coord(start));seams.push('L'+coord(end));open=next;
      }
    });
    m.patches.forEach(function(face){var p=face.map(function(v){return rotate(v,c,s);}),clipped=[];
      for(var i=0;i<p.length;i++){var a=p[(i+p.length-1)%p.length],b=p[i];if((a[2]>=0)!==(b[2]>=0))clipped.push(horizon(a,b));if(b[2]>=0)clipped.push(b);}
      if(clipped.length>2)patches.push('M'+clipped.map(coord).join('L')+'Z');
    });
    return {seams:seams.join(''),patches:patches.join('')};
  }
  if(typeof module==='object'&&module.exports){module.exports={mesh:mesh,frame:frame};return;}
  if(!root||!root.document||!root.requestAnimationFrame)return;
  var doc=root.document,hero=doc.querySelector('.news-hero'),seam=doc.querySelector('.hero-svg .ball .seam'),patch=doc.querySelector('.hero-svg .ball .patch');
  if(!hero||!seam||!patch)return;
  var motion=root.matchMedia('(prefers-reduced-motion: reduce)'),visible=false,raf=0,last=0,angle=.32,m,sp,pp;
  function draw(){var f=frame(m,angle);sp.setAttribute('d',f.seams);pp.setAttribute('d',f.patches);}
  function init(){
    if(sp)return;
    m=mesh();sp=doc.createElementNS('http://www.w3.org/2000/svg','path');pp=doc.createElementNS('http://www.w3.org/2000/svg','path');
    draw();seam.replaceChildren(sp);patch.replaceChildren(pp);
  }
  function tick(now){
    raf=0;if(!visible||motion.matches||doc.hidden){last=0;return;}
    if(!last||now-last>=33){angle=(angle+(last?Math.min(now-last,100):0)*Math.PI*2/14000)%(Math.PI*2);last=now;draw();}
    raf=root.requestAnimationFrame(tick);
  }
  function sync(){
    if(visible&&!motion.matches&&!doc.hidden){if(!raf){init();last=0;raf=root.requestAnimationFrame(tick);}}
    else{if(raf)root.cancelAnimationFrame(raf);raf=0;last=0;}
  }
  if('IntersectionObserver' in root){new root.IntersectionObserver(function(entries){visible=entries[0].isIntersecting;sync();},{threshold:.01}).observe(hero);}
  else{visible=true;sync();}
  doc.addEventListener('visibilitychange',sync);if(motion.addEventListener)motion.addEventListener('change',sync);
})(typeof window==='undefined'?null:window);
