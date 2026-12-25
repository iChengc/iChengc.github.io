const degrees = 180 / Math.PI
const ring = (count:number, mark:(index:number)=>string) =>
  Array.from({length:count},(_,i)=>`<g transform="rotate(${360*i/count})">${mark(i)}</g>`).join('')

/** Wind seal astrolabe. Angles are clockwise in radians from twelve o'clock. */
export class Dial {
  readonly root = document.createElement('div')
  private readonly needle: SVGGElement
  private readonly target: SVGGElement
  private readonly arc: SVGCircleElement
  private readonly score: SVGTextElement
  private previousTolerance = NaN
  private previousTarget = NaN

  constructor() {
    this.root.className = 'seal-dial'
    this.root.hidden = true
    this.root.innerHTML = `
      <style>
        .seal-dial{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);
          width:min(32vh,320px);aspect-ratio:1;pointer-events:none;
          border-radius:50%;box-shadow:0 5px 35px #03183247}
        #ui .seal-dial>svg,.seal-dial>svg{width:100%;height:100%;overflow:visible;display:block}
        .seal-dial .needle{color:#ffc557}
        .seal-dial .key{fill:#18354a;stroke:#ffe2a1;stroke-width:2}
        .seal-dial .letter{fill:#fff4d5;font:bold 36px Georgia,serif}
        .seal-dial .score{fill:#ffeac0;font:24px Georgia,serif;letter-spacing:1px}
        .seal-dial.aligned .key{fill:#8affed;stroke:#e1fff8;filter:drop-shadow(0 0 7px #4dfadd)}
        .seal-dial.aligned .letter{fill:#0e3b42}
        .seal-dial.aligned .needle{color:#fff6ab;filter:drop-shadow(0 0 5px #ffdd70)}
        .seal-dial.aligned .core{stroke:#8affed;stroke-width:2}
      </style>
      <svg viewBox="-160 -160 320 320" fill="none" text-anchor="middle">
        <defs>
          <radialGradient id="seal-face" cx="42%" cy="35%" r="65%">
            <stop stop-color="#205368" stop-opacity=".88"/>
            <stop offset=".7" stop-color="#102c44" stop-opacity=".9"/>
            <stop offset="1" stop-color="#081e31" stop-opacity=".96"/>
          </radialGradient>
          <linearGradient id="seal-brass" x2=".37" y2="1">
            <stop stop-color="#fff6d6"/><stop offset=".55" stop-color="#dfb46a"/><stop offset="1" stop-color="#fff1b7"/>
          </linearGradient>
        </defs>
        <circle r="154" fill="url(#seal-face)" stroke="url(#seal-brass)" stroke-width="2"/>
        <circle r="149" stroke="#ffdf99" stroke-opacity=".48"/>
        <circle r="127" stroke="#e4bf79" stroke-opacity=".69"/>
        <circle r="113" stroke="#041629" stroke-width="21" stroke-opacity=".55"/>
        <circle r="99" stroke="#92f9e1" stroke-opacity=".48"/>
        <g stroke="#ffdf99">
          ${ring(72,i=>i%9===0 ? '' : i%3===0
            ? '<path d="M0 -131V-144" stroke-width="2"/>'
            : '<path d="M0 -133V-139" stroke-opacity=".66"/>')}
        </g>
        ${ring(8,i=>`
          <path d="M-8 -149L0 -159L8 -149L0 -131Z" fill="#132d41" stroke="#ffe2a1" stroke-width="1.5"/>
          <path d="M-4 -148L0 -154L4 -148L0 -139Z" fill="${i%2 ? '#ffe2a1' : '#94f4e0'}"/>
          <path d="M-20 -76L0 -93L20 -76L0 -69Z" stroke="#8bf9e4" stroke-opacity=".35"/>
          <path d="M0 -89L4 -79L0 -73L-4 -79Z" fill="#9ce9db" opacity=".56"/>
        `)}
        <g class="target">
          <circle r="113" stroke="#42ead1" stroke-width="20" transform="rotate(-90)" pathLength="${Math.PI*2}"/>
          <path d="M-6 -127L0 -134L6 -127L0 -119Z" fill="#d1fff0" stroke="#0c4d56" stroke-width="1.25"/>
        </g>
        <circle r="66" stroke="url(#seal-brass)" stroke-opacity=".7"/>
        <g class="needle">
          <path d="M0 -140L13 -93L7 -83L6 -59H-6L-7 -83L-13 -93Z" fill="currentColor" stroke="#152839" stroke-width="3"/>
          <path d="M0 -132V-64H-4L-5 -84L-10 -94Z" fill="#fff6ce"/>
          <path d="M0 -109L5 -94L0 -86L-5 -94Z" fill="#ad6425"/>
          <path d="M0 -104L2 -94L0 -91L-2 -94Z" fill="#fff6ce"/>
        </g>
        <circle class="core" r="61" fill="#0c283c" fill-opacity=".92" stroke="#ffe2a1"/>
        <path d="M-50 -10L-38 -15L-32 -10L-38 -5Z M50 -10L38 -15L32 -10L38 -5Z" fill="#ffe2a1"/>
        <rect x="-25" y="-33" width="50" height="49" rx="7" fill="#bc9152"/>
        <rect class="key" x="-25" y="-36" width="50" height="48" rx="7"/>
        <text class="letter" y="0">F</text>
        <text class="score" y="43"></text>
      </svg>`
    this.needle = this.root.querySelector<SVGGElement>('.needle')!
    this.target = this.root.querySelector<SVGGElement>('.target')!
    this.arc = this.target.querySelector('circle')!
    this.score = this.root.querySelector<SVGTextElement>('.score')!
  }

  update(angle:number,target:number,tolerance:number,aligned:boolean,progress:number,total:number) {
    this.needle.setAttribute('transform',`rotate(${angle*degrees})`)
    if (target !== this.previousTarget) {
      this.target.setAttribute('transform',`rotate(${target*degrees})`)
      this.previousTarget = target
    }
    if (tolerance !== this.previousTolerance) {
      // A circle's stroke starts on +X. Rotating the arc places its midpoint
      // at the local twelve o'clock mark even when the sector crosses zero.
      this.arc.setAttribute('transform',`rotate(${-90-tolerance*degrees})`)
      this.arc.setAttribute('stroke-dasharray',`${2*tolerance} ${Math.PI*2}`)
      this.previousTolerance = tolerance
    }
    this.root.classList.toggle('aligned',aligned)
    const text = `${progress} / ${total}`
    if (this.score.textContent !== text) this.score.textContent = text
  }
}
