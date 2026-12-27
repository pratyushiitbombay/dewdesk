/* Hero background: flowing silk ("Ether Fabric" WebGL shader, the user's pick 2026-12-12: hero only, "Your purple",
   strength 24 %, speed 0.87). Battery care: runs only while the hero is on screen and the tab is visible, 30 fps, 1x pixels,
   off on phones and with Reduce Motion. The galaxy/stars layer (index.html, texture) draws on top of it. */
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || innerWidth < 760) return;
  var STRENGTH = 0.24, SPEED = 0.87;
  var PAL = { dark: ['#161022', '#2b1650', '#a855f7', '#f0e1ff'], light: ['#F6F2FA', '#E4D7FA', '#B48CF5', '#7A55D3'] };
  var VERT = '#version 300 es\nconst vec2 c[3]=vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.));void main(){gl_Position=vec4(c[gl_VertexID],0.,1.);}';
  var FRAG = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes; uniform float uTime, uClock, uIntro;
uniform vec3 uC0, uC1, uC2, uC3; uniform vec3 uMouse; uniform vec2 uDrag;
float hash(uvec3 v){uint h=v.x*1664525u+v.y*1013904223u+v.z*2654435761u;h^=h>>16;h*=0x7feb352du;h^=h>>15;h*=0x846ca68bu;h^=h>>16;return float(h)/4294967295.0;}
vec2 sineWarp(vec2 p,float t,float amount){float a=1.35*amount;for(int i=0;i<6;i++){float ph=float(i)*1.618;
  p.x+=a*sin(p.y*1.25+t*0.16+ph*2.39);p.y+=a*cos(p.x*1.85+t*0.12+ph*1.73);a*=0.52;}return p;}
float band(float lo,float hi,float x){float c=(lo+hi)*0.5;float w=(hi-lo)*0.5;return smoothstep(c-w,c+w+1e-4,x);}
void main(){
  vec2 frag=gl_FragCoord.xy; vec2 st=frag/uRes-0.5; st.x*=uRes.x/uRes.y;
  vec2 tm=st-uMouse.xy; st-=uDrag*exp(-dot(tm,tm)/0.07)*uMouse.z;
  float ca=cos(0.4363),sa=sin(0.4363); st=mat2(ca,sa,-sa,ca)*st; st*=2.2/1.15;
  float reveal=uIntro*uIntro*(3.0-2.0*uIntro);
  vec2 wp=sineWarp(st,uTime,mix(0.35,1.0,reveal));
  float m1=sin((wp.x*1.55+wp.y*0.95)*0.9)*0.5+0.5, m2=sin((wp.x*0.85-wp.y*1.35)*0.9+uTime*0.08)*0.5+0.5;
  float pattern=mix(m1,m2,0.12);
  vec3 color=uC0; color=mix(color,uC1,band(0.08,0.52,pattern)); color=mix(color,uC2,band(0.6,0.86,pattern)); color=mix(color,uC3,band(0.84,0.97,pattern));
  float sw=sin(wp.x*0.22+wp.y*0.12-uTime*0.4)*0.5+0.5; float sheen=pow(sw,8.0)*0.8; float low=1.0-smoothstep(0.5,0.66,pattern);
  color+=uC2*0.22*sheen*low; color+=uC3*0.38*sheen*(1.0-low);
  color=mix(uC0,color,reveal);
  uvec2 cell=uvec2(floor(frag/1.6)); uint seed=uint(mod(floor(uClock*24.0),4096.0));
  float raw=(hash(uvec3(cell,seed))+hash(uvec3(cell+uvec2(7919u,104729u),seed+4099u)))*0.5;
  float g=smoothstep(0.2,0.8,raw)-0.5; float luma=dot(color,vec3(0.299,0.587,0.114));
  color+=g*luma*(1.0-luma)*4.0*0.18*0.5;
  outColor=vec4(clamp(color,0.0,1.0),1.0);
}`;
  var cv = document.createElement('canvas'); cv.id = 'etherCv'; cv.setAttribute('aria-hidden', 'true');
  var gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return;
  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  var prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
  var U = {}; ['uRes', 'uTime', 'uClock', 'uIntro', 'uC0', 'uC1', 'uC2', 'uC3', 'uMouse', 'uDrag'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
  document.body.insertBefore(cv, document.body.firstChild); document.body.classList.add('ether-on');
  cv.style.opacity = STRENGTH;

  function isDark() { var t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  var time = 0, clock = 0, intro = 0, last = 0, lastDraw = 0, raf = 0, onScreen = true;
  var mouse = { x: 0, y: 0, s: 0, t: 0, dx: 0, dy: 0, lx: 0, ly: 0, has: false };
  function resize() {
    var m = [].filter.call(document.querySelectorAll('.hero-macs, .phones'), function (e) { return e.offsetParent; })[0], h = m ? m.getBoundingClientRect().bottom + scrollY + 60 : 900;
    cv.style.height = h + 'px'; cv.width = innerWidth; cv.height = Math.round(h); gl.viewport(0, 0, cv.width, cv.height);
  }
  function draw() {
    var p = PAL[isDark() ? 'dark' : 'light'];
    gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform1f(U.uTime, time); gl.uniform1f(U.uClock, clock); gl.uniform1f(U.uIntro, intro);
    gl.uniform3fv(U.uC0, rgb(p[0])); gl.uniform3fv(U.uC1, rgb(p[1])); gl.uniform3fv(U.uC2, rgb(p[2])); gl.uniform3fv(U.uC3, rgb(p[3]));
    gl.uniform3f(U.uMouse, mouse.x, mouse.y, mouse.s * 0.6); gl.uniform2f(U.uDrag, mouse.dx, mouse.dy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    raf = 0; if (!onScreen || document.hidden) return;
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; clock += dt; time += dt * SPEED;
    if (intro < 1) intro = Math.min(1, intro + dt / 2.2);
    mouse.s += (mouse.t - mouse.s) * (1 - Math.exp(-dt * 3)); var d = Math.exp(-dt * 2.2); mouse.dx *= d; mouse.dy *= d;
    if (now - lastDraw >= 32) { lastDraw = now; draw(); }
    raf = requestAnimationFrame(loop);
  }
  function start() { if (!raf && onScreen && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } }
  addEventListener('pointermove', function (e) {
    var r = cv.getBoundingClientRect(), inside = e.clientY >= r.top && e.clientY <= r.bottom;
    var x = ((e.clientX - r.left) / r.width - 0.5) * (r.width / r.height), y = 0.5 - (e.clientY - r.top) / r.height;
    if (inside && mouse.has) { mouse.dx = Math.max(-.6, Math.min(.6, mouse.dx + (x - mouse.lx) * .9)); mouse.dy = Math.max(-.6, Math.min(.6, mouse.dy + (y - mouse.ly) * .9)); }
    mouse.lx = x; mouse.ly = y; mouse.has = inside; mouse.x = x; mouse.y = y; mouse.t = inside ? 1 : 0;
  }, { passive: true });
  new IntersectionObserver(function (en) { onScreen = en.some(function (x) { return x.isIntersecting; }); start(); }).observe(cv);
  document.addEventListener('visibilitychange', start);
  addEventListener('resize', function () { resize(); draw(); });
  addEventListener('load', function () { resize(); draw(); });
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  resize(); start();
})();
