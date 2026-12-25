const liveries = {
  McLaren: { base: '#ff8300', light: '#ffbf57', shade: '#ac3900', trim: '#15191e', tip: '#ff8000', ink: '#11141a' },
  Ferrari: { base: '#e30a20', light: '#ff4f46', shade: '#8a001a', trim: '#fff3dc', tip: '#e41019', ink: '#ffffff' },
  Mercedes: { base: '#aeb8bc', light: '#f7fafb', shade: '#40474c', trim: '#00ddbd', tip: '#12191d', ink: '#10151a' },
  'Red Bull': { base: '#182753', light: '#475892', shade: '#080c21', trim: '#fa243b', tip: '#ffca21', ink: '#ffffff' },
};

export function car(team, number, uid) {
  const { base, light, shade, trim, tip, ink } = Object.hasOwn(liveries, team)
    ? liveries[team] : liveries.Mercedes;
  const id = 'car-' + String(uid).replace(/[^a-zA-Z0-9-]/gu, c => '_' + c.codePointAt(0)) + '-';
  const raceNumber = /^\d{1,2}$/.test(number) ? Number(number) : '';
  const paint = key => `url(#${id}${key})`;
  function gradient(key, stops, horizontal = false) {
    const axis = horizontal ? 'x2="1" y2="0"' : 'x2="0" y2="1"';
    return `<linearGradient id="${id}${key}" ${axis}>
      ${stops.map(([at, color]) => `<stop offset="${at}%" stop-color="${color}"/>`).join('')}
    </linearGradient>`;
  }
  function mirrored(key, shapes) {
    return `<g id="${id}${key}">${shapes}</g>
      <use href="#${id}${key}" transform="translate(0 216) scale(1 -1)"/>`;
  }
  function tyre(x, h) {
    return `<g transform="translate(${x} 5)">
      <rect width="75" height="${h}" rx="8" fill="${paint('rubber')}"/>
      <rect width="75" height="${h}" rx="8" fill="${paint('shoulder')}"/>
      <path d="M6 3H69M6 ${h-3}H69" stroke="#fff" stroke-opacity=".15" fill="none"/>
      <path d="M17 6H58M17 ${h-6}H58" stroke="#080a0d" stroke-width="1.3" stroke-opacity=".45"/>
      <path d="M23 ${h}h29l-3 4H26Z" fill="#11151a"/>
      <path d="M29 ${h+1}h17" stroke="#7b8588" stroke-width="1.6"/>
    </g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 216" width="100%" aria-hidden="true" focusable="false">
    <defs>
      ${gradient('rubber', [[0,'#050506'],[13,'#161819'],[34,'#353637'],[54,'#292a2b'],[84,'#121314'],[100,'#040505']],true)}
      ${gradient('wing', [[0,'#0c0f12'],[17,'#373c42'],[31,'#14181b'],[57,'#25282d'],[72,'#121419'],[93,'#40464c'],[100,'#090b0d']],true)}
      ${gradient('carbon', [[0,'#090c10'],[8,'#32353a'],[23,'#15191d'],[62,'#292e32'],[91,'#101216'],[100,'#050608']])}
      ${gradient('pod', [[0,shade],[8,base],[17,light],[29,base],[66,base],[91,shade],[100,'#16161b']])}
      ${gradient('chassis', [[0,shade],[13,base],[23,light],[38,base],[68,base],[92,shade],[100,'#0f1117']])}
      <linearGradient id="${id}shoulder" x2="0" y2="1">
        <stop stop-color="#000" stop-opacity=".85"/><stop offset=".12" stop-color="#fff" stop-opacity=".03"/>
        <stop offset=".76" stop-opacity="0"/><stop offset="1" stop-opacity=".85"/>
      </linearGradient>
      <radialGradient id="${id}helmet" cx=".38" cy=".28" r=".7">
        <stop stop-color="white"/><stop offset=".38" stop-color="${light}"/><stop offset=".84" stop-color="${tip}"/>
        <stop offset="1" stop-color="#22262c"/>
      </radialGradient>
      <filter id="${id}shadow" x="-5%" y="-12%" width="110%" height="130%">
        <feDropShadow dx="-1" dy="4" stdDeviation="3" flood-color="#111720" flood-opacity=".35"/>
      </filter>
    </defs>
    <g filter="${paint('shadow')}">
      <path d="M25 84H125L205 74H358L485 98V118L358 142H205L125 132H25Z" fill="${paint('carbon')}"/>
      ${mirrored('sides', `
        <path d="M144 26L159 20H341L378 44L365 95H123L114 71L149 51Z" fill="${paint('carbon')}"/>
        <path d="M158 23H337L363 39M154 26H314" stroke="#545a61" fill="none" stroke-width="1.6"/>
        <path d="M140 71L239 41L344 35L377 54L355 87H177Z" fill="#090b10"/>
        <path d="M158 68C219 48 255 25 325 27L347 32L358 47L351 79L314 92L236 82Z" fill="${paint('pod')}"/>
        <path d="M153 72Q239 39 327 56L313 85L254 83Z" fill="#0b0e15"/>
        <path d="M168 68Q251 44 329 52L327 60Q253 48 168 68Z" fill="${trim}"/>
        <path d="M327 33L350 42L341 66L317 72Z" fill="${paint('wing')}"/>
        <path d="M329 34L349 42L340 64" stroke="${light}" stroke-width="2" fill="none"/>
        <path d="M348 35L366 48L356 74L344 70Z" fill="#101319"/>
        <path d="M347 32L368 45L367 49L345 38Z" fill="${trim}"/>
        <path d="M231 47L235 55M240 44L245 53M250 41L255 51M260 39L265 50M270 38L275 49M280 37L285 49" stroke="${shade}" opacity=".75" stroke-width="3"/>
        <path d="M42 85L99 47L163 78M73 87L108 46L122 94M370 85L470 37L530 99M407 96L478 43L490 94" fill="none" stroke="#0e1114" stroke-width="6"/>
        <path d="M81 87L107 47M371 84L469 37L529 98M405 94L478 42L489 94" fill="none" stroke="#575c61" stroke-width="1.6"/>
        <path d="M109 49V89M478 40L458 92" stroke="#141619" stroke-width="8"/>
        <path d="M384 80L376 45H363L365 49H373L379 84Z" fill="#0d1015"/>
        <rect x="364" y="32" width="12" height="21" rx="4" fill="${paint('pod')}"/>
        <path d="M434 53L458 45V51L433 58Z" fill="#12161b"/>
        ${tyre(68,43)}
        ${tyre(440,36)}
        <path d="M526 7L578 6L580 19L595 102L529 108L514 60Z" fill="${paint('wing')}"/>
        <path d="M536 9Q523 52 534 100M549 9Q535 55 547 101M559 9Q548 57 561 102M569 9Q567 58 579 103" stroke="#757980" stroke-width="1.6" fill="none"/>
        <path d="M519 43L526 7H577L580 16L531 18Z" fill="${base}"/>
        <path d="M526 7L579 6L580 10H525Z" fill="${light}"/>
        <path d="M519 42L537 40L539 45L516 51ZM528 76L583 71L586 78L531 83Z" fill="${trim}"/>
        <path d="M577 17L594 106" stroke="${base}" stroke-width="4"/>
      `)}
      <path d="M8 47L48 42L59 53V163L48 174L8 169Z" fill="${paint('wing')}"/>
      <path d="M11 51H46L51 64V152L46 165H11Z" fill="${base}"/>
      <path d="M20 49H37L45 66V150L37 167H20Z" fill="${paint('wing')}"/>
      <path d="M7 47H54M7 169H54" stroke="#121316" stroke-width="7"/>
      <path d="M10 47H53M10 169H53" stroke="${light}" stroke-width="2"/>
      <path d="M6 56V160M44 58V158" stroke="#111217" stroke-width="3"/>
      <path d="M17 78V138M20 78V138" stroke="${trim}" stroke-width="1.5"/>
      <path d="M60 96L167 88L255 70Q292 63 334 72L383 83L430 92L571 98Q587 108 571 118L430 124L383 133L334 144Q292 153 255 146L167 128L60 120Z" fill="${paint('chassis')}"/>
      <path d="M62 108L201 94L251 73L166 91L62 98ZM62 108L201 122L251 143L166 125L62 118Z" fill="#101219"/>
      <path d="M65 108L206 103L241 108L206 113Z" fill="${trim}"/>
      <path d="M400 91L567 99L570 117L400 125L432 115L530 110L432 101Z" fill="${tip}"/>
      <path d="M396 89L460 94L521 98L426 98ZM396 127L460 122L521 118L426 118Z" fill="${trim}"/>
      <path d="M531 98H579L591 103V113L579 118H531L541 108Z" fill="${tip}"/>
      <path d="M433 101L569 104" stroke="white" stroke-opacity=".5" stroke-width="2"/>
      <path d="M299 85Q329 69 376 89L398 108L376 127Q329 147 299 131Z" fill="${paint('carbon')}"/>
      <path d="M309 90Q344 76 374 95L377 121Q344 140 309 126Z" fill="#05060a"/>
      <path d="M281 108L298 87Q315 91 315 108T298 129Z" fill="${paint('wing')}"/>
      <ellipse cx="299" cy="108" rx="7" ry="13" fill="#06070b"/>
      <circle cx="337" cy="108" r="17" fill="${paint('helmet')}"/>
      <path d="M344 94Q360 108 344 122L341 118Q349 108 341 98Z" fill="#12253b"/>
      <path d="M325 101Q334 106 338 96L337 99Q333 109 322 105Z" fill="white"/>
      <path d="M318 84C395 67 395 149 318 132M377 108H397" fill="none" stroke="#0b0d12" stroke-width="8"/>
      <path d="M318 82C393 66 393 146 318 130M377 106H396" fill="none" stroke="#777e86" stroke-width="2"/>
      <text x="253" y="122" font-family="Arial, sans-serif" font-size="40" font-style="italic" font-weight="900" letter-spacing="-2" text-anchor="middle" fill="${ink}">${raceNumber}</text>
    </g>
  </svg>`;
}
