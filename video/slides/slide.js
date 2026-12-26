// Builds the full 1920x1080 slide chrome around window.GAME.scene
(function () {
  const G = window.GAME;
  const SLATES = {
    1: ['Slate 1 · Original 5', 's1'],
    2: ['Slate 2 · Alternate Angles', 's2'],
    3: ['Slate 3 · Dark Horses & Meta', 's3'],
  };
  const LABELS = [
    ['m', 'Metrics'], ['e', 'Editor'], ['t', 'Theme'], ['f', 'Feasible'], ['v', 'Virality'],
  ];
  const scores = G.scores.map((val, i) => {
    const [cls, label] = LABELS[i];
    const pct = Math.max(4, Math.min(100, val * 10));
    return `<div class="sc ${cls}">
      <div class="l">${label}</div>
      <div class="v"><b>${val}</b><span>/10</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
    </div>`;
  }).join('');

  const rail = Array.from({ length: 18 }, (_, i) => {
    const idx = i + 1;
    const cls = idx === G.n ? 'on' : (idx < G.n ? 'done' : '');
    return `<i class="${cls}"></i>`;
  }).join('');

  const snow = Array.from({ length: 46 }, (_, i) => {
    const x = (i * 197 + 61) % 1920;
    const y = (i * 131 + 37) % 1080;
    const r = 1.5 + ((i * 7) % 5) * 0.9;
    const o = 0.08 + ((i * 13) % 7) * 0.035;
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#F7F3E8" opacity="${o.toFixed(2)}"/>`;
  }).join('');

  const [slateText, slateCls] = SLATES[G.slate];
  const titleSize = G.size || 80;

  document.body.innerHTML = `
  <div class="bg">
    <svg width="1920" height="1080" viewBox="0 0 1920 1080">${snow}</svg>
  </div>
  <div class="vignette"></div>

  <div class="top">
    <div class="brand"><span class="dot"></span> RUN &nbsp;·&nbsp; <b>Winter Jam 2026</b> &nbsp;·&nbsp; Snow Surprise</div>
    <div>Concept Reel &nbsp;·&nbsp; 18 Ideas</div>
  </div>

  <div class="left">
    <div class="slate ${slateCls}"><span class="sd"></span>${slateText}</div>
    <div class="numrow"><div class="num">#${String(G.n).padStart(2, '0')} <small>/ 18</small></div></div>
    <div class="title" style="font-size:${titleSize}px">${G.title}</div>
    <div class="hook">${G.hook}</div>
    <div class="surprise">
      <div class="lbl">❄ Snow Surprise</div>
      <div class="txt">${G.surprise}</div>
    </div>
    <div class="scores">${scores}</div>
    <div class="verdict ${G.vclass === 'top' ? 'vtop' : G.vclass}"><span class="star">${G.vclass === 'top' ? '★' : '◆'}</span>${G.verdict}</div>
  </div>

  <div class="frame">
    <div class="framebar">
      <span class="fd" style="background:#FF5A5F"></span>
      <span class="fd" style="background:#FFB23E"></span>
      <span class="fd" style="background:#7DF2C0"></span>
      <span class="ft">Imagined gameplay &nbsp;—&nbsp; <b>${G.title}</b></span>
      <span class="fr">How it could look</span>
    </div>
    <div class="scene" style="${G.sceneBg ? '' : ''}">${G.scene}</div>
  </div>

  <div class="under">
    <div><b>Mock screenshot</b> · not actual gameplay</div>
    <div>Stage 1076 × 612 &nbsp;·&nbsp; one screen, one hook</div>
  </div>

  <div class="foot">
    <div class="rail">${rail}</div>
    <div class="meta">Idea <b>${String(G.n).padStart(2, '0')}</b> / 18</div>
  </div>
  <div class="footline">
    <div>Snow Surprise concept reel · Dec 2026</div>
    <div>Judging: 40% Metrics · 40% Editor · 20% Theme</div>
  </div>`;
})();
