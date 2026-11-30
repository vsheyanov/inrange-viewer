'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let sessionShots = normalize(window.INITIAL_ROWS);
let targetShots = sessionShots;
let shots = sessionShots, selected = -1, view = 'range', metric = 'carry', unit = 'm';
let targetFilter = '';
let clubFilter = '';
let clubColors = new Map();
let showAll = false;
let chartLayoutWidth;
let dismissedShotLabel = null;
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
const targetKey = s => s.target !== null && s.target >= 0 ? String(s.target) : 'unknown';
const clubPalette = ['#bf256e', '#2167ad', '#087d61', '#a65312', '#6f48a7', '#89710c'];
const clubColor = s => clubColors.get(s.club);
function stat(label,value,suffix,sub) { return `<div class="stat"><div class="stat-label">${label}</div><div class="stat-value">${value}<small>${suffix}</small></div><div class="stat-sub">${sub}</div></div>`; }
function renderFilters() {
  const targets = new Set(sessionShots.map(targetKey));
  const hasUnknown = targets.delete('unknown');
  const options = [...targets].sort((a, b) => Number(a) - Number(b)).map(target => {
    const distance = Number(dist(Number(target), 2));
    return `<option value="${target}">${distance} ${unit}</option>`;
  });
  if (hasUnknown) options.push('<option value="unknown">Unknown distance</option>');
  const distanceSelector = $('#distance-filter');
  distanceSelector.innerHTML = '<option value="">All distances</option>' + options.join('');
  distanceSelector.value = targetFilter;

  const counts = new Map();
  for (const shot of targetShots) counts.set(shot.club, (counts.get(shot.club) || 0) + 1);
  clubColors = new Map([...counts.keys()].map((club, index) => [
    club,
    clubPalette[index] ?? `hsl(${(325 + index * 137.508) % 360} 65% 35%)`
  ]));
  const clubOptions = [...counts].map(([club, count]) =>
    `<option value="${esc(club)}">${esc(clubName(club))} (${count})</option>`
  );
  const selector = $('#club-filter');
  selector.innerHTML = '<option value="">All clubs</option>' + clubOptions.join('');
  selector.value = clubFilter;
}

function filterSession(target, club) {
  const currentShot = shots[selected];
  const previousTarget = targetFilter;
  const matchingTarget = target ? sessionShots.filter(shot => targetKey(shot) === target) : sessionShots;
  targetFilter = matchingTarget.length ? target : '';
  targetShots = targetFilter ? matchingTarget : sessionShots;
  clubFilter = targetShots.some(shot => shot.club === club) ? club : '';
  shots = clubFilter ? targetShots.filter(shot => shot.club === clubFilter) : targetShots;
  selected = targetFilter === previousTarget ? shots.indexOf(currentShot) : -1;
  $('.table-scroll').scrollTop = 0;
  render();
}

function loadSession(imported, filename, source = 'csv') {
  sessionShots = imported;
  targetShots = sessionShots;
  sessionSource = source;
  shots = sessionShots;
  targetFilter = '';
  clubFilter = '';
  selected = -1;
  dismissedShotLabel = null;
  $('#source-name').textContent = filename;
  if (!shots.some(shot => shot[metric] !== null)) metric = metric === 'carry' ? 'total' : 'carry';
  render();
}

function render() {
  renderFilters();
  $('main').classList.toggle('shared-results', sessionSource !== 'csv');
  const hasOffsets=shots.some(s=>s.offset!==null);
  const carries = shots.map(s=>s.carry).filter(n=>n!==null), clubs=[...new Set(shots.map(s=>s.club))];
  const filtered = targetFilter || clubFilter;
  let stats = stat(filtered?'Shots shown':'Shots in session',shots.length,'',clubs.length===1?esc(clubName(clubs[0]))+' throughout':clubs.length+' clubs') + stat('Average carry',dist(average(carries),1),unit,'Across '+carries.length+' measured shots') + stat('Longest carry',dist(carries.length?Math.max(...carries):null),unit,filtered?'Best carry of the shots shown':'Best carry of the session');
  if (sessionSource === 'csv') {
    const speeds = shots.map(s => s.speed).filter(n => n !== null);
    stats += stat('Average ball speed', fmt(average(speeds), 1), 'kph', 'Across ' + speeds.length + ' measured shots');
  }
  $('#stats').innerHTML = stats;
  const sessionClubs = [...new Set(sessionShots.map(shot => shot.club))];
  $('#club-tag').textContent=sessionClubs.length===1?clubName(sessionClubs[0]):sessionClubs.length+' clubs';
  $('#shot-count').textContent=filtered?shots.length+' of '+sessionShots.length+' shots':shots.length+' shots';
  $('#carry-heading').textContent=`Carry (${unit})`; $('#total-heading').textContent=`Total (${unit})`; $('#apex-heading').textContent=`Apex (${unit})`;
  $('#club-legend').innerHTML = clubs.map(club =>
    `<span class="legend-item"><span class="legend-dot" style="background-color:${clubColors.get(club)}" aria-hidden="true"></span>${esc(clubName(club))}</span>`
  ).join('');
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
function select(index, fromTable = false) {
  selected = Math.max(0, Math.min(shots.length - 1, index));
  dismissedShotLabel = null;
  renderChart();
  renderDetail();
  renderTable();
  if (fromTable && window.innerWidth < 741) $('#chart').scrollIntoView({behavior:'smooth',block:'center'});
}
function renderDetail() {
  $('#prev').disabled = selected <= 0;
  $('#next').disabled = selected >= shots.length - 1;
  const s = shots[selected];
  if (!s) {
    $('#detail').innerHTML = '<h2 id="detail-title">Select a shot</h2>';
    return;
  }
  const estimate=metric==='total'&&view==='range'?mapPoint(s):null;
  $('#detail').innerHTML=`<h2 id="detail-title">Shot ${esc(s.id)}</h2><span class="club-pill">${esc(clubName(s.club))}</span><div class="distance-main"><div class="distance">${dist(s[metric])} <small>${unit}</small></div><div class="distance-label">${metric==='carry'?'Carry · first landing':'Total · including rollout'}</div></div><dl class="detail-grid"><div><dt>${metric==='carry'?'Total distance':'Carry distance'}</dt><dd>${dist(s[metric==='carry'?'total':'carry'])} <small>${unit}</small></dd></div><div class="csv-only"><dt>Ball speed</dt><dd>${fmt(s.speed)} <small>kph</small></dd></div><div><dt>Apex</dt><dd>${dist(s.apex)} <small>${unit}</small></dd></div><div><dt>Launch angle</dt><dd>${fmt(s.launch)}<small>°</small></dd></div></dl><div class="position-note"><span aria-hidden="true">↗</span><div><strong>${s.offset===null?'Landing offset unavailable':sideLabel(s.offset)+' at landing'}</strong>Launch direction: ${sideLabel(s.direction,true)}.<span class="csv-only"><br>Curve recorded: ${esc(s.curve ?? '—')}.${s.offset===null?' Curve alone doesn’t give landing direction.':''}</span></div></div>`;
  if(estimate&&estimate.known)$('#detail').innerHTML+=`<p class="estimate-note">Estimated final position: <strong>${sideLabel(estimate.x)}</strong>. Assumes rollout continues along the bay-to-landing direction.</p>`;
}
function renderTable() {
  const box=$('.table-scroll'),scroll=box.scrollTop;
  $('#shot-table').innerHTML=shots.map((s,i)=>`<tr class="${i===selected?'selected':''}"><td><button class="shot-link" data-index="${i}" aria-label="Select shot ${esc(s.id)}" ${i===selected?'aria-current="true"':''}>${i===selected?'<span class="row-dot"></span>':''}#${esc(s.id)}</button></td><td>${esc(s.club)}</td><td>${dist(s.carry)}</td><td>${dist(s.total)}</td><td>${sideLabel(s.offset)}</td><td>${sideLabel(s.direction,true)}</td><td class="csv-only">${fmt(s.speed)}</td><td>${dist(s.apex)}</td><td class="csv-only">${esc(s.curve ?? '—')}</td></tr>`).join('');
  box.scrollTop=scroll;
}

function flightCaption(shot, flight, desktopLimit) {
  if (view === 'sequence') return 'Each dot is one shot, in the order you hit it. The dashed line is the session average.';
  const hasFlight = flight || (!shot && showAll);
  const selectionHint = 'Select a shot to see its estimated flight.';
  if (view === 'side') {
    const note = hasFlight
      ? 'Estimated flight uses launch angle, apex height, and carry. Height and distance use separate scales.'
      : shot ? 'The selected shot needs a launch angle, positive apex height, and carry distance to draw a side arc.' : selectionHint;
    return metric === 'total' && flight && shot.total > shot.carry ? note + ' Dashes show the estimated rollout.' : note;
  }

  const notes = [];
  if (hasFlight) notes.push('Estimated flight uses launch direction and landing offset. Distance and offset use separate scales.');
  else notes.push(shot ? 'The selected shot needs a launch direction, carry distance, and landing offset to draw a top arc.' : selectionHint);
  if (metric === 'total' && shots.some(s => mapPoint(s)?.known)) notes.push('Estimated final positions assume straight rollout along the bay-to-landing line.');
  if (shots.some(s => mapPoint(s)?.known === false)) notes.push('Shots with unknown sideways positions are aligned to the aim line.');
  if (desktopLimit && shots.some(s => Math.abs(mapPoint(s)?.x ?? 0) > desktopLimit)) {
    notes.push(`Shots outside ${dist(desktopLimit)} ${unit} left or right are available in the shot list.`);
  }
  return notes.join(' ');
}

function flightPath(path, color, isSelected) {
  const selectedClass = isSelected ? ' is-selected' : '';
  return `<path class="flight-arc${selectedClass}" d="${path}" stroke="${color}"/>`;
}

function rolloutLine(from, to, color, isSelected) {
  const selectedClass = isSelected ? ' is-selected' : '';
  return `<line class="flight-rollout${selectedClass}" x1="${from[0]}" y1="${from[1]}" x2="${to[0]}" y2="${to[1]}" stroke="${color}" stroke-width="1.2" stroke-dasharray="5 4" pointer-events="none"/>`;
}

function renderTargetCount(target, radius) {
  const counter = $('#target-count');
  counter.hidden = radius === null;
  if (radius === null) return;

  const positions = shots.map(mapPoint).filter(p => p?.known && Number.isFinite(p.x) && Number.isFinite(p.y));
  const inside = positions.filter(p => Math.hypot(p.x, p.y - target) <= radius).length;
  const label = positions.length ? `${inside}/${positions.length} in target` : 'No known shot positions';
  if (counter.textContent !== label) counter.textContent = label;
}

function topViewBounds(isMobile, ringExtent) {
  if (!isMobile) {
    const limit = Math.max(topViewLimitMetres, Math.ceil(ringExtent / 20) * 20);
    return [-limit, limit];
  }

  const offsets = shots.map(mapPoint).filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.y)).map(p => p.x);
  const left = Math.min(-ringExtent, ...offsets);
  const right = Math.max(ringExtent, ...offsets);
  return left === right ? [-5, 5] : [left, right];
}

function renderChart() {
  const shot = shots[selected];
  const isTopView = view === 'range';
  const viewportWidth = window.innerWidth;
  const isMobile = viewportWidth <= 740;
  const displayTarget = isTopView ? targetFilter || (shot ? targetKey(shot) : 'unknown') : 'unknown';
  const target = displayTarget === 'unknown' ? null : Number(displayTarget);
  const targetRadius = targetFilter && target !== null ? ShotMath.targetRadius(target) : null;
  const ringExtent = targetRadius === null ? 0 : targetRadius + Math.max(0.5, targetRadius * 0.05);
  const lateralBounds = isTopView ? topViewBounds(isMobile, ringExtent) : null;
  renderTargetCount(target, targetRadius);

  const topFlight = s => ShotMath.topFlight(s.carry, s.offset, s.direction);
  const sideFlight = s => ShotMath.sideFlight(s.carry, s.apex, s.launch);
  const flightShots = showAll ? shots.filter(s => s !== shot) : [];
  if (shot) flightShots.push(shot);
  const selectedFlight = shot && (isTopView ? topFlight(shot) : view === 'side' ? sideFlight(shot) : null);
  $('#show-all-option').hidden = view === 'sequence';
  $('#chart-note').textContent = flightCaption(shot, selectedFlight, isMobile ? null : lateralBounds?.[1]);

  const card = $('.chart-card');
  if (chartLayoutWidth !== viewportWidth) {
    chartLayoutWidth = viewportWidth;
    const {width, height} = window.screen ?? {};
    const phoneScreen = width > 0 && width <= 740 && height > 0;
    card.style.height = isMobile && phoneScreen ? `${height * 0.9}px` : '';
  }
  if (isMobile) {
    card.style.minHeight = '';
  } else {
    const cardTop = card.getBoundingClientRect().top + window.scrollY;
    const bottomGap = 16;
    card.style.minHeight = `${Math.max(0, window.innerHeight - cardTop - bottomGap)}px`;
  }
  const chart = $('#chart');
  const W = chart.clientWidth;
  const H = chart.clientHeight;
  const bayOffset = targetRadius !== null && W < 420 ? 25 : 0;
  const pad = {l:45,r:26,t:55 + bayOffset,b:65};
  const bottom = H - pad.b;
  const plotH = bottom - pad.t;
  const plotWidth = W - pad.l - pad.r;
  if (plotH <= 0 || plotWidth <= 0) return;
  const vals=shots.map(s=>convert(s[metric])).filter(n=>n!==null);
  const targets = isTopView ? shots.map(s => convert(s.target)).filter(n => n !== null && n >= 0) : [];
  const targetExtent = targetRadius === null ? 0 : convert(target + ringExtent);
  const min = targetRadius === null ? 0 : Math.min(0, convert(target - ringExtent));
  const carryExtent = view === 'sequence' ? [] : shots.map(s => convert(s.carry) ?? 0);
  const distanceExtent = Math.max(0, ...vals, ...targets, ...carryExtent) * 1.14;
  const max = Math.max(20, Math.ceil(Math.max(distanceExtent, targetExtent) / 20) * 20);
  const scale = plotH / (max - min);
  if (!Number.isFinite(max) || !Number.isFinite(scale) || scale <= 0) {
    chart.innerHTML = '';
    return;
  }
  const y = n => bottom - (n - min) * scale;
  const axisLeft = pad.l;
  const axisRight = W - pad.r;
  const step=max>160?Math.max(40, Math.ceil(max / 800) * 40):20;
  const chartName = {range: 'Top view of estimated ball flight', side: 'Side view of estimated ball flight', sequence: 'Shot sequence distance graph'}[view];
  let svg=`<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${chartName}, ${unit}. Use the shot list below to select individual shots.">`;
  svg+=`<defs><pattern id="stripes" width="${W}" height="${plotH/6}" patternUnits="userSpaceOnUse"><rect width="${W}" height="${plotH/12}" fill="#f2e6f0" fill-opacity=".6"/></pattern>`;
  if (isTopView) svg += `<clipPath id="top-view-bounds"><rect x="${axisLeft}" width="${plotWidth}" y="${pad.t}" height="${plotH}"/></clipPath>`;
  svg += `</defs><rect x="0" y="${pad.t}" width="${W}" height="${plotH}" fill="url(#stripes)"/>`;
  if (view !== 'side') {
    for(let n=0;n<=max;n+=step)svg+=`<line x1="${axisLeft}" x2="${axisRight}" y1="${y(n)}" y2="${y(n)}" stroke="#e8d9e5" stroke-dasharray="${n?'3 5':'0'}"/><text x="${axisLeft-15}" y="${y(n)+4}" text-anchor="end" fill="#785e74" font-size="10">${n}</text>`;
    svg+=`<text x="${axisLeft-15}" y="${pad.t-21}" text-anchor="end" fill="#785e74" font-size="10">${unit}</text>`;
  }
  let position;
  if (isTopView) {
    const [left, right] = lateralBounds;
    const x = offset => axisLeft + (offset - left) / (right - left) * plotWidth;
    const bayX = x(0);
    const targetY = y(convert(target));
    const radiusText = targetRadius === null ? '' : `${dist(targetRadius, 1).replace(/\.0$/, '')} ${unit}`;
    const project = p => [x(p.x), y(convert(p.y))];
    position = s => {
      const p = mapPoint(s);
      if (!p) return null;
      const projected = project(p);
      return projected.every(Number.isFinite) ? projected : null;
    };
    const ticks = [];
    if (isMobile) {
      ticks.push(left);
      if (bayX > axisLeft + 30 && bayX < axisRight - 30) ticks.push(0);
      ticks.push(right);
    } else {
      const divisions = plotWidth < 150 ? 1 : 3;
      for (let i = -divisions; i <= divisions; i++) ticks.push(right * (i / divisions));
    }
    for (const offset of ticks) {
      const tickX = x(offset);
      const distance = isMobile ? Number(dist(Math.abs(offset), 2)) : dist(Math.abs(offset));
      const label = offset === 0 ? '0' : distance + (offset < 0 ? 'L' : 'R');
      svg += `<line x1="${tickX}" x2="${tickX}" y1="${pad.t}" y2="${bottom}" stroke="#e8d9e5" stroke-dasharray="3 5"/><text x="${tickX}" y="${bottom+17}" text-anchor="middle" fill="#785e74" font-size="10">${label}</text>`;
    }
    const frontLabelX = Math.max(60, Math.min(W - 60, bayX));
    const bayLabelX = Math.max(36, Math.min(W - 36, bayX));
    svg += `<line x1="${bayX}" x2="${bayX}" y1="${pad.t-5}" y2="${bottom}" stroke="#bf92b2" stroke-dasharray="4 6"/><path d="M ${bayX-4} ${24+bayOffset} L ${bayX} ${17+bayOffset} L ${bayX+4} ${24+bayOffset}" fill="none" stroke="#765271" stroke-width="1.5"/><text x="${frontLabelX}" y="${39+bayOffset}" text-anchor="middle" font-size="10" letter-spacing="2" fill="#765271">FRONT OF BAY</text>`;
    if (!isMobile) {
      svg += `<text x="${pad.l+10}" y="${bottom+46}" font-size="10" fill="#785e74">LEFT (${unit})</text><text x="${W-pad.r-10}" y="${bottom+46}" text-anchor="end" font-size="10" fill="#785e74">RIGHT (${unit})</text>`;
    }
    svg += `<rect x="${bayLabelX-34}" y="${bottom+28}" width="68" height="27" rx="5" fill="#4e294a"/><circle cx="${bayLabelX-15}" cy="${bottom+41}" r="3" fill="#f9b9d7"/><text x="${bayLabelX+6}" y="${bottom+45}" text-anchor="middle" fill="#fff3fa" font-size="10">YOU</text>`;
    svg += '<g clip-path="url(#top-view-bounds)">';
    if (targetRadius !== null) {
      svg += `<ellipse class="target-zone" cx="${bayX}" cy="${targetY}" rx="${x(targetRadius) - bayX}" ry="${convert(targetRadius) * scale}" fill="#ab638f" fill-opacity=".09" stroke="#ab638f" stroke-opacity=".65" stroke-dasharray="4 4" pointer-events="none"><title>Target zone · ${radiusText} radius</title></ellipse>`;
    }
    for (const flightShot of flightShots) {
      const topArc = topFlight(flightShot);
      if (!topArc) continue;
      const isSelected = flightShot === shot;
      const color = clubColor(flightShot);
      const control = project(topArc.control);
      const landing = project(topArc.landing);
      if (!control.every(Number.isFinite)) continue;
      svg += flightPath(`M ${bayX} ${y(0)} Q ${control.join(' ')} ${landing.join(' ')}`, color, isSelected);
      const finalPosition = metric === 'total' && flightShot.total > flightShot.carry ? position(flightShot) : null;
      if (finalPosition) {
        svg += rolloutLine(landing, finalPosition, color, isSelected);
        if (isSelected) svg += `<circle cx="${landing[0]}" cy="${landing[1]}" r="3" fill="#fff" stroke="${color}"><title>First landing</title></circle>`;
      }
    }
    svg += '</g>';
    if (target !== null) {
      const radiusLabel = radiusText ? `<tspan dx="6" fill="#785e74" font-size="9">r ${radiusText}</tspan>` : '';
      const labelOnLeft = isMobile && bayX > W / 2;
      const labelX = bayX + (labelOnLeft ? -13 : 13);
      svg += `<circle cx="${bayX}" cy="${targetY}" r="6" fill="none" stroke="#ab638f"/><circle cx="${bayX}" cy="${targetY}" r="2" fill="#ab638f"/><text x="${labelX}" y="${targetY+4}" text-anchor="${labelOnLeft ? 'end' : 'start'}" fill="#7b4e73" font-size="10">Target ${dist(target)} ${unit}${radiusLabel}</text>`;
    }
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
      const color = clubColor(flightShot);
      svg += flightPath(`M ${pad.l} ${bottom} C ${sideArc.ascent.map(coordinates).join(' ')} ${coordinates(sideArc.peak)} C ${sideArc.descent.map(coordinates).join(' ')} ${coordinates(sideArc.landing)}`, color, isSelected);
      if (isSelected) {
        const [peakX, peakY] = project(sideArc.peak);
        svg += `<circle cx="${peakX}" cy="${peakY}" r="3.5" fill="#fff" stroke="${color}"/><text x="${peakX}" y="${peakY-12}" text-anchor="middle" fill="${color}" font-size="11">Apex ${dist(shot.apex, 1)} ${unit}</text>`;
      }
      if (metric === 'total' && flightShot.total > flightShot.carry) {
        const landing = project(sideArc.landing);
        svg += rolloutLine(landing, position(flightShot), color, isSelected);
        if (isSelected) svg += `<circle cx="${landing[0]}" cy="${landing[1]}" r="3" fill="#fff" stroke="${color}"><title>First landing</title></circle>`;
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
  const point = (s, i, isSelected = false) => {
    const p = visiblePosition(s, i);
    if (!p) return '';
    const [x, cy] = p;
    const color = clubColor(s);
    const final = isTopView && metric === 'total' ? mapPoint(s) : null;
    const offsetLabel = final
      ? final.known ? 'estimated final position: ' + sideLabel(final.x) : 'final sideways position unknown'
      : s.offset === null ? 'sideways position unknown' : sideLabel(s.offset) + ' at landing';
    return `<circle class="point" data-index="${i}" cx="${x}" cy="${cy}" r="${isSelected?6:4.5}" fill="${color}" fill-opacity="${isSelected?1:.65}" stroke="${isSelected?'#fff':color}" stroke-width="${isSelected?2:.7}"><title>Shot ${esc(s.id)} · ${esc(clubName(s.club))} · ${dist(s[metric])} ${unit} · ${offsetLabel}</title></circle>`;
  };
  svg+=shots.map((s,i)=>point(s,i)).join('');
  const s=shots[selected];
  const selectedPosition = s && visiblePosition(s, selected);
  if (selectedPosition) {
    const [px, py] = selectedPosition;
    svg += `<circle cx="${px}" cy="${py}" r="12" fill="${clubColor(s)}" opacity=".22"/>` + point(s, selected, true);
    if (s !== dismissedShotLabel) {
      const labelX = Math.max(80, Math.min(W - 78, px + 91));
      const labelY = Math.max(42, py - 23);
      svg += `<g class="shot-callout" role="button" tabindex="0" aria-label="Hide shot ${esc(s.id)} label"><rect x="${labelX-68}" y="${labelY-16}" width="136" height="32" rx="5" fill="white" stroke="#ebdce7"/><text x="${labelX}" y="${labelY+4}" text-anchor="middle" fill="#563950" font-size="11">#${esc(s.id)} · ${dist(s[metric])} ${unit}</text></g>`;
    }
  }
  svg+='</svg>';chart.innerHTML=svg;
}
function dismissShotLabel() {
  dismissedShotLabel = shots[selected];
  renderChart();
}

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.view){view=b.dataset.view;render();}if(b.dataset.metric){metric=b.dataset.metric;render();}if(b.dataset.unit){unit=b.dataset.unit;render();}if(b.dataset.index!==undefined)select(Number(b.dataset.index),true);});
$('#chart').addEventListener('click', e => {
  if (e.target.closest('.shot-callout')) {
    dismissShotLabel();
    return;
  }
  const point = e.target.closest('[data-index]');
  if (point) select(Number(point.dataset.index));
});
$('#chart').addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.shot-callout')) {
    e.preventDefault();
    dismissShotLabel();
    $('#chart').focus({preventScroll:true});
  }
});
$('#show-all').addEventListener('change', e => {
  showAll = e.target.checked;
  renderChart();
});
$('#distance-filter').addEventListener('change', event => filterSession(event.target.value, clubFilter));
$('#club-filter').addEventListener('change', event => filterSession(targetFilter, event.target.value));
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
      showMessage();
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
