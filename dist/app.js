'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let sessionShots = normalize(window.INITIAL_ROWS);
let shots = sessionShots, selected = shots.length - 1, view = 'range', metric = 'carry', unit = 'm';
let clubFilter = '';
let showAll = false;
let sessionSource = 'csv';
const share = window.ShotShare;
function numeric(value) { if (value == null || String(value).trim() === '' || value === '--') return null; const n = Number(String(value).replace(/°/g,'')); return Number.isFinite(n) ? n : null; }
function normalize(rows) { return rows.map((r,i) => ({id:r['Shot #'] || String(i+1),club:r.Club || 'Unknown',carry:numeric(r['Carry Dist. Range (m)']),total:numeric(r['Total Dist. Range (m)']),apex:numeric(r['Apex (m)']),speed:numeric(r['Ball Speed (kph)']),launch:numeric(r['Launch Angle (deg)']),direction:ShotMath.signedSide(r['Launch Direction']),offset:ShotMath.signedSide(r['From Centre (m)']),target:numeric(r['Target (m)']),curve:r.Curve || '—'})).map(s=>({...s,carry:s.carry!==null&&s.carry>=0?s.carry:null,total:s.total!==null&&s.total>=0?s.total:null})).filter(r => r.carry!==null || r.total!==null); }
const convert = n => n == null ? null : n * (unit === 'yd' ? 1.0936132983 : 1);
const fmt = (n,d=0) => n == null ? '—' : Number(n).toFixed(d);
const dist = (n,d=0) => fmt(convert(n),d);
const average = values => values.length ? values.reduce((a,b)=>a+b,0)/values.length : null;
const clubName = s => /^\d+i$/i.test(s) ? s.slice(0,-1)+'-iron' : s;
const sideLabel = (n,angle=false) => n===null?'Unknown':n===0?(angle?'0° · straight':'On centre'):fmt(angle?Math.abs(n):convert(Math.abs(n)))+(angle?'°':' '+unit)+' '+(n<0?'left':'right');
const mapPoint = s => metric==='total'?ShotMath.totalPoint(s.carry,s.offset,s.total):ShotMath.landingPoint(s.carry,s.offset);
const topViewLimitMetres = 60;
function stat(label,value,suffix,sub) { return `<div class="stat"><div class="stat-label">${label}</div><div class="stat-value">${value}<small>${suffix}</small></div><div class="stat-sub">${sub}</div></div>`; }
function renderClubSelector() {
  const counts = new Map();
  for (const shot of sessionShots) counts.set(shot.club, (counts.get(shot.club) || 0) + 1);
  const options = [...counts].map(([club, count]) =>
    `<option value="${esc(club)}">${esc(clubName(club))} (${count})</option>`
  );
  const selector = $('#club-filter');
  selector.innerHTML = '<option value="">All clubs</option>' + options.join('');
  selector.value = clubFilter;
}

function filterByClub(club) {
  const currentShot = shots[selected];
  clubFilter = sessionShots.some(shot => shot.club === club) ? club : '';
  shots = clubFilter ? sessionShots.filter(shot => shot.club === clubFilter) : sessionShots;
  selected = Math.max(0, shots.indexOf(currentShot));
  $('.table-scroll').scrollTop = 0;
  render();
}

function loadSession(imported, filename, source = 'csv') {
  sessionShots = imported;
  sessionSource = source;
  shots = sessionShots;
  clubFilter = '';
  selected = shots.length - 1;
  $('#source-name').textContent = filename;
  if (!shots.some(shot => shot[metric] !== null)) metric = metric === 'carry' ? 'total' : 'carry';
  render();
}

function render() {
  renderClubSelector();
  $('main').classList.toggle('shared-results', sessionSource !== 'csv');
  const hasOffsets=shots.some(s=>s.offset!==null);
  const carries = shots.map(s=>s.carry).filter(n=>n!==null), clubs=[...new Set(shots.map(s=>s.club))];
  let stats = stat(clubFilter?'Shots shown':'Shots in session',shots.length,'',clubs.length===1?esc(clubName(clubs[0]))+' throughout':clubs.length+' clubs') + stat('Average carry',dist(average(carries),1),unit,'Across '+carries.length+' measured shots') + stat('Longest carry',dist(carries.length?Math.max(...carries):null),unit,clubFilter?'Best carry for selected club':'Best carry of the session');
  if (sessionSource === 'csv') {
    const speeds = shots.map(s => s.speed).filter(n => n !== null);
    stats += stat('Average ball speed', fmt(average(speeds), 1), 'kph', 'Across ' + speeds.length + ' measured shots');
  }
  $('#stats').innerHTML = stats;
  const sessionClubs = [...new Set(sessionShots.map(shot => shot.club))];
  $('#club-tag').textContent=sessionClubs.length===1?clubName(sessionClubs[0]):sessionClubs.length+' clubs';
  $('#shot-count').textContent=clubFilter?shots.length+' of '+sessionShots.length+' shots':shots.length+' shots';
  $('#carry-heading').textContent=`Carry (${unit})`; $('#total-heading').textContent=`Total (${unit})`; $('#apex-heading').textContent=`Apex (${unit})`;
  $('#legend-label').textContent=view==='range'&&hasOffsets?(metric==='total'?'Total · estimated positions':'First landing'):metric==='carry'?'Carry distance':'Total distance';
  const viewTitles = {
    range: 'Shot map',
    side: 'Ball flight from the side',
    sequence: 'Shot sequence'
  };
  $('#chart-title').textContent = viewTitles[view];
  $('[data-metric="total"]').title = view === 'range' && hasOffsets
    ? 'Show total distance with estimated final left/right positions.' : '';
  document.querySelectorAll('[data-view]').forEach(b=>active(b,b.dataset.view===view));document.querySelectorAll('[data-metric]').forEach(b=>active(b,b.dataset.metric===metric));document.querySelectorAll('[data-unit]').forEach(b=>active(b,b.dataset.unit===unit));
  renderChart(); renderDetail(); renderTable();
}
function active(button,isActive) {button.classList.toggle('active',isActive);button.setAttribute('aria-pressed',String(isActive));}
function select(index,fromTable=false) { selected=Math.max(0,Math.min(shots.length-1,index));renderChart();renderDetail();renderTable();if(fromTable && window.innerWidth<741) $('#chart').scrollIntoView({behavior:'smooth',block:'center'}); }
function renderDetail() {
  const s=shots[selected];if(!s)return;
  const estimate=metric==='total'&&view==='range'?mapPoint(s):null;
  $('#detail').innerHTML=`<h2 id="detail-title">Shot ${esc(s.id)}</h2><span class="club-pill">${esc(clubName(s.club))}</span><div class="distance-main"><div class="distance">${dist(s[metric])} <small>${unit}</small></div><div class="distance-label">${metric==='carry'?'Carry · first landing':'Total · including rollout'}</div></div><dl class="detail-grid"><div><dt>${metric==='carry'?'Total distance':'Carry distance'}</dt><dd>${dist(s[metric==='carry'?'total':'carry'])} <small>${unit}</small></dd></div><div class="csv-only"><dt>Ball speed</dt><dd>${fmt(s.speed)} <small>kph</small></dd></div><div><dt>Apex</dt><dd>${dist(s.apex)} <small>${unit}</small></dd></div><div><dt>Launch angle</dt><dd>${fmt(s.launch)}<small>°</small></dd></div></dl><div class="position-note"><span aria-hidden="true">↗</span><div><strong>${s.offset===null?'Landing offset unavailable':sideLabel(s.offset)+' at landing'}</strong>Launch direction: ${sideLabel(s.direction,true)}.<span class="csv-only"><br>Curve recorded: ${esc(s.curve ?? '—')}.${s.offset===null?' Curve alone doesn’t give landing direction.':''}</span></div></div>`;
  if(estimate&&estimate.known)$('#detail').innerHTML+=`<p class="estimate-note">Estimated final position: <strong>${sideLabel(estimate.x)}</strong>. Assumes rollout continues along the bay-to-landing direction.</p>`;
  $('#prev').disabled=selected===0;$('#next').disabled=selected===shots.length-1;
}
function renderTable() {
  const box=$('.table-scroll'),scroll=box.scrollTop;
  $('#shot-table').innerHTML=shots.map((s,i)=>`<tr class="${i===selected?'selected':''}"><td><button class="shot-link" data-index="${i}" aria-label="Select shot ${esc(s.id)}" ${i===selected?'aria-current="true"':''}>${i===selected?'<span class="row-dot"></span>':''}#${esc(s.id)}</button></td><td>${esc(s.club)}</td><td>${dist(s.carry)}</td><td>${dist(s.total)}</td><td>${sideLabel(s.offset)}</td><td>${sideLabel(s.direction,true)}</td><td class="csv-only">${fmt(s.speed)}</td><td>${dist(s.apex)}</td><td class="csv-only">${esc(s.curve ?? '—')}</td></tr>`).join('');
  box.scrollTop=scroll;
}

function flightCaption(shot, flight) {
  if (view === 'sequence') return 'Each dot is one shot, in the order you hit it. The dashed line is the session average.';
  if (view === 'side') {
    const note = flight
      ? 'Estimated flight uses launch angle, apex height, and carry. Height and distance use separate scales.'
      : 'The selected shot needs a launch angle, positive apex height, and carry distance to draw a side arc.';
    return metric === 'total' && flight && shot.total > shot.carry ? note + ' Dashes show the estimated rollout.' : note;
  }

  const notes = [];
  if (flight) notes.push('Estimated flight starts in the recorded launch direction and bends toward the first landing.');
  else notes.push('The selected shot needs a launch direction, carry distance, and landing offset to draw a top arc.');
  if (metric === 'total' && mapPoint(shot)?.known) notes.push('Estimated final positions assume straight rollout along the bay-to-landing line.');
  if (shots.some(s => mapPoint(s)?.known === false)) notes.push('Shots with unknown sideways positions are aligned to the aim line.');
  if (shots.some(s => Math.abs(mapPoint(s)?.x ?? 0) > topViewLimitMetres)) {
    notes.push(`Shots outside ${dist(topViewLimitMetres)} ${unit} left or right are available in the shot list.`);
  }
  return notes.join(' ');
}

function flightPath(path, isSelected) {
  const selectedClass = isSelected ? ' is-selected' : '';
  return `<path class="flight-arc${selectedClass}" d="${path}"/>`;
}

function rolloutLine(from, to, isSelected) {
  const selectedClass = isSelected ? ' is-selected' : '';
  return `<line class="flight-rollout${selectedClass}" x1="${from[0]}" y1="${from[1]}" x2="${to[0]}" y2="${to[1]}" stroke="#b52264" stroke-width="1.2" stroke-dasharray="5 4" pointer-events="none"/>`;
}

function renderChart() {
  const shot = shots[selected];
  const topFlight = s => ShotMath.topFlight(s.carry, s.offset, s.direction);
  const sideFlight = s => ShotMath.sideFlight(s.carry, s.apex, s.launch);
  const flightShots = showAll ? [...shots.filter(s => s !== shot), shot] : [shot];
  const selectedFlight = view === 'range' ? topFlight(shot) : view === 'side' ? sideFlight(shot) : null;
  $('#show-all-option').hidden = view === 'sequence';
  $('#chart-note').textContent = flightCaption(shot, selectedFlight);

  const card = $('.chart-card');
  const cardTop = card.getBoundingClientRect().top + window.scrollY;
  const bottomGap = 16;
  card.style.minHeight = `${Math.max(0, window.innerHeight - cardTop - bottomGap)}px`;
  const chart = $('#chart');
  const W = chart.clientWidth;
  const H = chart.clientHeight;
  const pad = {l:45,r:26,t:55,b:65};
  const bottom = H - pad.b;
  const plotH = bottom - pad.t;
  if (plotH <= 0 || W <= pad.l + pad.r) return;
  const vals=shots.map(s=>convert(s[metric])).filter(n=>n!==null);
  const targets=view==='range'?shots.map(s=>convert(s.target)).filter(n=>n!==null&&n>=0):[];
  const carryExtent = view === 'sequence' ? [] : shots.map(s => convert(s.carry) ?? 0);
  const max=Math.max(20,Math.ceil(Math.max(0,...vals,...targets,...carryExtent)*1.14/20)*20);
  const isTopView = view === 'range';
  const lateralLimit = convert(topViewLimitMetres);
  const plotWidth = W - pad.l - pad.r;
  const scale = isTopView ? Math.min(plotH / max, plotWidth / (2 * lateralLimit)) : plotH / max;
  if (!Number.isFinite(max) || !Number.isFinite(scale) || scale <= 0) {
    chart.innerHTML = '';
    return;
  }
  const y=n=>bottom-n*scale;
  const mid = pad.l + plotWidth / 2;
  const axisLeft = isTopView ? mid - lateralLimit * scale : pad.l;
  const axisRight = isTopView ? mid + lateralLimit * scale : W - pad.r;
  const step=max>160?Math.max(40, Math.ceil(max / 800) * 40):20;
  const chartName = {range: 'Top view of estimated ball flight', side: 'Side view of estimated ball flight', sequence: 'Shot sequence distance graph'}[view];
  let svg=`<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${chartName}, ${unit}. Use the shot list below to select individual shots.">`;
  svg+=`<defs><pattern id="stripes" width="${W}" height="${plotH/6}" patternUnits="userSpaceOnUse"><rect width="${W}" height="${plotH/12}" fill="#f2e6f0" fill-opacity=".6"/></pattern>`;
  if (isTopView) svg += `<clipPath id="top-view-bounds"><rect x="${axisLeft}" width="${axisRight - axisLeft}" height="${H}"/></clipPath>`;
  svg += `</defs><rect x="${isTopView ? axisLeft : 0}" y="${pad.t}" width="${isTopView ? axisRight - axisLeft : W}" height="${plotH}" fill="url(#stripes)"/>`;
  if (view !== 'side') {
    for(let n=0;n<=max;n+=step)svg+=`<line x1="${axisLeft}" x2="${axisRight}" y1="${y(n)}" y2="${y(n)}" stroke="#e8d9e5" stroke-dasharray="${n?'3 5':'0'}"/><text x="${axisLeft-15}" y="${y(n)+4}" text-anchor="end" fill="#785e74" font-size="10">${n}</text>`;
    svg+=`<text x="${axisLeft-15}" y="${pad.t-21}" text-anchor="end" fill="#785e74" font-size="10">${unit}</text>`;
  }
  let position;
  if (isTopView) {
    const x=n=>mid+n*scale;
    const project = p => [x(convert(p.x)), y(convert(p.y))];
    position = s => {
      const p = mapPoint(s);
      if (!p) return null;
      const projected = project(p);
      return projected.every(Number.isFinite) ? projected : null;
    };
    const lateralStep = axisRight - axisLeft < 150 ? topViewLimitMetres : 20;
    for (let offset = -topViewLimitMetres; offset <= topViewLimitMetres; offset += lateralStep) {
      const tickX = x(convert(offset));
      const label = offset === 0 ? '0' : dist(Math.abs(offset)) + (offset < 0 ? 'L' : 'R');
      svg += `<line x1="${tickX}" x2="${tickX}" y1="${pad.t}" y2="${bottom}" stroke="#e8d9e5" stroke-dasharray="3 5"/><text x="${tickX}" y="${bottom+17}" text-anchor="middle" fill="#785e74" font-size="10">${label}</text>`;
    }
    svg+=`<line x1="${mid}" x2="${mid}" y1="${pad.t-5}" y2="${bottom}" stroke="#bf92b2" stroke-dasharray="4 6"/><path d="M ${mid-4} 24 L ${mid} 17 L ${mid+4} 24" fill="none" stroke="#765271" stroke-width="1.5"/><text x="${mid}" y="39" text-anchor="middle" font-size="10" letter-spacing="2" fill="#765271">FRONT OF BAY</text><text x="${pad.l+10}" y="${bottom+46}" font-size="10" fill="#785e74">LEFT (${unit})</text><text x="${W-pad.r-10}" y="${bottom+46}" text-anchor="end" font-size="10" fill="#785e74">RIGHT (${unit})</text><rect x="${mid-34}" y="${bottom+28}" width="68" height="27" rx="5" fill="#4e294a"/><circle cx="${mid-15}" cy="${bottom+41}" r="3" fill="#f9b9d7"/><text x="${mid+6}" y="${bottom+45}" text-anchor="middle" font-size="10" fill="#fff3fa">YOU</text>`;
    svg += '<g clip-path="url(#top-view-bounds)">';
    for (const flightShot of flightShots) {
      const topArc = topFlight(flightShot);
      if (!topArc) continue;
      const isSelected = flightShot === shot;
      const control = project(topArc.control);
      const landing = project(topArc.landing);
      if (!control.every(Number.isFinite)) continue;
      svg += flightPath(`M ${mid} ${bottom} Q ${control.join(' ')} ${landing.join(' ')}`, isSelected);
      const finalPosition = metric === 'total' && flightShot.total > flightShot.carry ? position(flightShot) : null;
      if (finalPosition) {
        svg += rolloutLine(landing, finalPosition, isSelected);
        if (isSelected) svg += `<circle cx="${landing[0]}" cy="${landing[1]}" r="3" fill="#fff" stroke="#b52264"><title>First landing</title></circle>`;
      }
    }
    svg += '</g>';
    if(shot.target!==null&&shot.target>=0){const ty=y(convert(shot.target));svg+=`<circle cx="${mid}" cy="${ty}" r="6" fill="none" stroke="#ab638f"/><circle cx="${mid}" cy="${ty}" r="2" fill="#ab638f"/><text x="${mid+13}" y="${ty+4}" fill="#7b4e73" font-size="10">Target ${dist(shot.target)} ${unit}</text>`;}
  } else if (view === 'side') {
    const tallest = Math.max(0, ...shots.map(s => convert(s.apex) ?? 0));
    const heightStep = Math.max(1, Math.ceil(tallest / 5));
    const maxHeight = Math.max(heightStep, Math.ceil(tallest / heightStep * 1.25) * heightStep);
    if (!Number.isFinite(maxHeight)) {
      chart.innerHTML = '';
      return;
    }
    const x = n => pad.l + n / max * (W - pad.l - pad.r);
    const heightY = n => bottom - n / maxHeight * plotH;
    const project = p => [x(convert(p.x)), heightY(convert(p.y))];
    position = s => [x(convert(s[metric])), bottom];

    svg += `<text x="${pad.l}" y="34" fill="#765271" font-size="10" letter-spacing="1">HEIGHT (${unit})</text>`;
    for (let n = 0; n <= maxHeight; n += heightStep) {
      const gy = heightY(n);
      svg += `<line x1="${pad.l}" x2="${W-pad.r}" y1="${gy}" y2="${gy}" stroke="#e8d9e5" stroke-dasharray="${n ? '3 5' : '0'}"/><text x="${pad.l-12}" y="${gy+4}" text-anchor="end" fill="#785e74" font-size="10">${n}</text>`;
    }
    for (let n = 0; n <= max; n += step) {
      svg += `<line x1="${x(n)}" x2="${x(n)}" y1="${pad.t}" y2="${bottom}" stroke="#e8d9e5" stroke-dasharray="3 5"/><text x="${x(n)}" y="${bottom+21}" text-anchor="middle" fill="#785e74" font-size="10">${n}</text>`;
    }
    svg += `<text x="${(pad.l+W-pad.r)/2}" y="${bottom+46}" text-anchor="middle" fill="#765271" font-size="10" letter-spacing="1">DISTANCE (${unit})</text>`;

    const coordinates = p => project(p).join(' ');
    for (const flightShot of flightShots) {
      const sideArc = sideFlight(flightShot);
      if (!sideArc) continue;
      const isSelected = flightShot === shot;
      svg += flightPath(`M ${pad.l} ${bottom} C ${sideArc.ascent.map(coordinates).join(' ')} ${coordinates(sideArc.peak)} C ${sideArc.descent.map(coordinates).join(' ')} ${coordinates(sideArc.landing)}`, isSelected);
      if (isSelected) {
        const [peakX, peakY] = project(sideArc.peak);
        svg += `<circle cx="${peakX}" cy="${peakY}" r="3.5" fill="#fff" stroke="#b52264"/><text x="${peakX}" y="${peakY-12}" text-anchor="middle" fill="#872958" font-size="11">Apex ${dist(shot.apex, 1)} ${unit}</text>`;
      }
      if (metric === 'total' && flightShot.total > flightShot.carry) {
        const landing = project(sideArc.landing);
        svg += rolloutLine(landing, position(flightShot), isSelected);
        if (isSelected) svg += `<circle cx="${landing[0]}" cy="${landing[1]}" r="3" fill="#fff" stroke="#b52264"><title>First landing</title></circle>`;
      }
    }
  } else {
    const x=i=>pad.l+(shots.length===1?.5:i/(shots.length-1))*(W-pad.l-pad.r);
    position=(s,i)=>[x(i),y(convert(s[metric]))];
    const avg=average(vals);
    if(avg!==null)svg+=`<line x1="${pad.l}" x2="${W-pad.r}" y1="${y(avg)}" y2="${y(avg)}" stroke="#b78bac" stroke-dasharray="7 5"/><text x="${W-pad.r}" y="${pad.t-19}" text-anchor="end" fill="#7b4e73" font-size="10">Average ${fmt(avg,1)} ${unit}</text>`;
    let path='',pen=false;shots.forEach((s,i)=>{if(s[metric]===null){pen=false;return;}const [px,py]=position(s,i);path+=`${pen?'L':'M'} ${px} ${py} `;pen=true;});
    svg+=`<path d="${path}" stroke="#b28aa9" stroke-width="1" fill="none" opacity=".5"/>`;
    const indices=[...new Set([0,Math.round((shots.length-1)*.25),Math.round((shots.length-1)*.5),Math.round((shots.length-1)*.75),shots.length-1])];
    indices.forEach(i=>svg+=`<text x="${x(i)}" y="${bottom+23}" text-anchor="middle" fill="#785e74" font-size="10">${esc(shots[i].id)}</text>`);
    svg+=`<text x="${(pad.l+W-pad.r)/2}" y="${H-14}" text-anchor="middle" fill="#785e74" letter-spacing="1.5" font-size="9">SHOT NUMBER</text>`;
  }
  const visiblePosition = (s, i) => {
    if (s[metric] === null) return null;
    const p = position(s, i);
    if (p && isTopView && (p[0] < axisLeft || p[0] > axisRight)) return null;
    return p;
  };
  const point=(s,i,isSelected=false)=>{const p=visiblePosition(s,i);if(!p)return '';const [x,cy]=p;return `<circle class="point" data-index="${i}" cx="${x}" cy="${cy}" r="${isSelected?6:4.5}" fill="${isSelected?'#bf256e':'#a777a2'}" fill-opacity="${isSelected?1:.65}" stroke="${isSelected?'#fff':'#895e84'}" stroke-width="${isSelected?2:.7}"><title>Shot ${esc(s.id)} · ${dist(s[metric])} ${unit} · ${view==='range'&&metric==='total'?(mapPoint(s)?.known?'estimated final position: '+sideLabel(mapPoint(s).x):'final sideways position unknown'):(s.offset===null?'sideways position unknown':sideLabel(s.offset)+' at landing')}</title></circle>`;};
  svg+=shots.map((s,i)=>point(s,i)).join('');
  const s=shots[selected];
  const selectedPosition = s && visiblePosition(s, selected);
  if(selectedPosition){const [px,py]=selectedPosition,labelX=Math.max(80,Math.min(W-78,px+91)),labelY=Math.max(42,py-23);svg+=`<circle cx="${px}" cy="${py}" r="12" fill="#bf256e" opacity=".14"/>`+point(s,selected,true)+`<rect x="${labelX-68}" y="${labelY-16}" width="136" height="32" rx="5" fill="white" stroke="#ebdce7"/><text x="${labelX}" y="${labelY+4}" text-anchor="middle" fill="#563950" font-size="11">#${esc(s.id)} · ${dist(s[metric])} ${unit}</text>`;}
  svg+='</svg>';chart.innerHTML=svg;
}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.view){view=b.dataset.view;render();}if(b.dataset.metric){metric=b.dataset.metric;render();}if(b.dataset.unit){unit=b.dataset.unit;render();}if(b.dataset.index!==undefined)select(Number(b.dataset.index),true);});
$('#chart').addEventListener('click',e=>{const point=e.target.closest('[data-index]');if(point)select(Number(point.dataset.index));});
$('#show-all').addEventListener('change', e => {
  showAll = e.target.checked;
  renderChart();
});
$('#club-filter').addEventListener('change', event => filterByClub(event.target.value));
$('#prev').onclick=()=>select(selected-1);$('#next').onclick=()=>select(selected+1);
function parseCSV(text) {
  text=text.replace(/^\uFEFF/,'');const records=[];let row=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted && text[i+1]==='"'){field+='"';i++;}else if(!quoted && field==='')quoted=true;else if(quoted)quoted=false;else throw new Error('Unexpected quote in CSV.');}else if(c===','&&!quoted){row.push(field);field='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(v=>v.trim()!==''))records.push(row);row=[];field='';}else field+=c;}
  if(quoted)throw new Error('CSV contains an unclosed quoted field.');row.push(field);if(row.some(v=>v.trim()!==''))records.push(row);
  if(records.length<2)throw new Error('Add a CSV with a header and at least one shot.');const headers=records.shift().map(s=>s.trim());
  if(!headers.includes('Carry Dist. Range (m)')&&!headers.includes('Total Dist. Range (m)'))throw new Error('Use a shot export with Carry Dist. Range (m) or Total Dist. Range (m).');
  return records.map(r=>Object.fromEntries(headers.map((h,i)=>[h,(r[i]||'').trim()])));
}

function showMessage(text = '') {
  $('#message').textContent = text;
  $('#message').hidden = !text;
}

function clearSharedLink() {
  if (!window.location.hash.startsWith(share.hashPrefix)) return;
  const url = new URL(window.location.href);
  url.hash = '';
  window.history.replaceState(window.history.state, '', url);
}

function restoreOriginal() {
  clearSharedLink();
  loadSession(normalize(window.INITIAL_ROWS), window.INITIAL_FILENAME);
  $('#reset').hidden = true;
  showMessage();
}

function loadSharedResults(imported, source) {
  loadSession(imported, 'Shared results', source);
  $('#reset').hidden = false;
  showMessage();
}

async function openSharedLink() {
  const hash = window.location.hash;
  if (!hash.startsWith(share.hashPrefix)) {
    if (sessionSource === 'link') restoreOriginal();
    return;
  }

  try {
    const imported = await share.decodeLink(hash);
    if (window.location.hash === hash) loadSharedResults(imported, 'link');
  } catch {
    if (window.location.hash === hash) showMessage('Couldn’t open this results link. Ask for a new link or a results file.');
  }
}

$('#upload').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (/\.json$/i.test(file.name)) {
      if (file.size > share.fileSizeLimit) throw new Error('Please choose a results file smaller than 16 MB.');
      const imported = share.deserialize(await file.text());
      clearSharedLink();
      loadSharedResults(imported, 'file');
    } else {
      if (file.size > 2 * 1024 * 1024) throw new Error('Please choose a CSV smaller than 2 MB.');
      const imported = normalize(parseCSV(await file.text()));
      if (!imported.length) throw new Error('No shots with valid range distances were found.');
      if (imported.length > 2000) throw new Error('Please import up to 2,000 shots at a time.');
      clearSharedLink();
      loadSession(imported, file.name);
      $('#reset').hidden = false;
      showMessage(`Loaded ${sessionShots.length} shots. Your imported CSV stays in this browser.`);
    }
  } catch (error) {
    showMessage(error.message);
  }
  event.target.value = '';
});
$('#reset').onclick = restoreOriginal;

const shareDialog = $('#share-dialog');
const shareNote = $('#share-note');
const shareStatus = $('#share-status');
const linkControls = $('#share-link-controls');
const shareLink = $('#share-link');
const resultsDownload = $('#download-results');
let resultsFileUrl = '';

$('#share').addEventListener('click', async () => {
  const json = share.serialize(sessionShots);
  const file = new Blob([json], {type: 'application/json'});
  const fileUrl = URL.createObjectURL(file);
  if (resultsFileUrl) URL.revokeObjectURL(resultsFileUrl);
  resultsFileUrl = fileUrl;
  resultsDownload.href = fileUrl;
  shareNote.textContent = `Includes chart values for all ${sessionShots.length} shots in this session.`;
  shareStatus.textContent = '';
  shareLink.value = '';
  linkControls.hidden = true;
  shareDialog.showModal();

  if (!['https:', 'http:'].includes(window.location.protocol)) {
    shareStatus.textContent = 'Share the results file and have recipients open it with Import.';
    return;
  }

  shareStatus.textContent = 'Preparing link…';
  const hash = await share.encodeLink(json).catch(() => null);
  if (!shareDialog.open || resultsFileUrl !== fileUrl) return;
  if (!hash) {
    shareStatus.textContent = 'Use the results file if a link is unavailable.';
    return;
  }
  const url = new URL(window.location.href);
  url.username = '';
  url.password = '';
  url.search = '';
  url.hash = hash;
  shareLink.value = url.href;
  linkControls.hidden = false;
  shareStatus.textContent = 'Anyone with the link can open these results.';
});

$('#copy-share-link').addEventListener('click', async () => {
  const url = shareLink.value;
  try {
    await navigator.clipboard.writeText(url);
    if (shareDialog.open && shareLink.value === url) shareStatus.textContent = 'Link copied.';
  } catch {
    if (!shareDialog.open || shareLink.value !== url) return;
    shareLink.focus();
    shareLink.select();
    shareStatus.textContent = 'Copy the selected link.';
  }
});

shareDialog.addEventListener('close', () => {
  if (shareDialog.open) return;
  URL.revokeObjectURL(resultsFileUrl);
  resultsFileUrl = '';
  resultsDownload.removeAttribute('href');
});

const chartSizeObserver = new ResizeObserver(renderChart);
for (const selector of ['#chart', '.topbar', '#message']) {
  chartSizeObserver.observe($(selector));
}
window.addEventListener('resize', renderChart);
window.addEventListener('hashchange', openSharedLink);
render();
openSharedLink();
