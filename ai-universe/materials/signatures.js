// Inject only the selected motif into each shader. Coordinates are local to the shell.
export const signatures = {
  AI: `
    float r=length(n.xy);
    float beat=.5+.5*sin(time*1.7);
    float corona=exp(-abs(r-.62-.10*(warp-.5)-.045*beat)*14.0);
    float flare=pow(max(0.0,1.0-abs(f-.51)*6.0),3.0);
    c+=mix(vec3(.24,.045,1.),vec3(.08,.72,1.),smoothstep(.3,.7,warp))
       *(.16+.60*corona+flare*.32)*(.72+.28*beat)*smoothstep(.25,.57,r);
  `,
  WEB: `
    vec2 grid=vec2(n.x+n.y*.4,n.y-n.x*.4)*5.;
    vec2 line=abs(fract(grid+.5)-.5);
    c+=vec3(.08,.44,1.)*(1.-smoothstep(.015,.085,min(line.x,line.y)))
       *(.28+.52*pow(.5+.5*sin(time*1.8+grid.y),4.));
  `,
  PYTHON: `
    float lane=floor(n.x*14.);
    vec2 cell=vec2(n.x*14.,n.y*6.+time*(.7+hash31(vec3(lane)))+lane*7.1);
    vec2 uv=fract(cell)-.5;
    float drop=1.-smoothstep(.06,.24,length(uv*vec2(1.,.55)));
    c+=vec3(.055,1.,.51)*drop*step(.4,hash31(vec3(floor(cell),1.)));
  `,
  RAG: `
    vec2 uv=fract(vec2(n.x+n.y*.55,n.y-n.x*.55)*3.5+.5)-.5;
    float wire=1.-smoothstep(.01,.055,min(abs(uv.x),abs(uv.y)));
    float node=1.-smoothstep(.04,.16,length(uv));
    c+=vec3(.06,.85,1.)*(wire*.25+node*(.8+.5*sin(time*2.+n.x*6.)));
  `,
  AGENTS: `
    for(int i=0;i<7;i++){
      float k=float(i);
      float a=k*2.4+time*(.24+.035*k);
      vec2 pos=vec2(cos(a),sin(a))*(.67+.16*sin(time+k*3.));
      float d=length(n.xy-pos);
      c+=vec3(1.,.32,.045)*(1.8*exp(-d*24.)+.32*exp(-d*7.));
    }
  `,
  APPS: `
    for(int i=0;i<3;i++){
      float a=time*.18+float(i)*.29;
      vec2 uv=abs(mat2(cos(a),-sin(a),sin(a),cos(a))*n.xy);
      float d=max(uv.x,uv.y)-.42-float(i)*.14;
      c+=vec3(.34,.22,1.)*exp(-abs(d)*44.)*.87;
    }
  `,
  AUTOMATION: `
    float a=atan(n.y,n.x+.00001);
    float ticks=smoothstep(.24,.54,cos(a*18.));
    float pulse=pow(.5+.5*cos(a*3.-time*2.4),4.);
    c+=vec3(1.,.66,.055)*ticks*(.25+1.55*pulse)
       *(1.-smoothstep(.045,.12,abs(length(n.xy)-.72)));
  `
};
