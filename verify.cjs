const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const shotMath=require('./dist/shot-math.js');
const {signedSide,landingPoint,totalPoint,targetRadius}=shotMath;
assert.equal(targetRadius(46), 7);
assert.equal(targetRadius(64), 11);
assert.equal(targetRadius(90), 16);
assert.equal(targetRadius(55), 9);
assert.equal(targetRadius(77), 13.5);
assert.equal(targetRadius(23), 3.5);
assert.equal(targetRadius(116), 21);
assert.equal(targetRadius(0), 1);
assert.equal(signedSide('30L'),-30);
assert.equal(signedSide('14°R'),14);
assert.equal(signedSide('0°'),0);
assert.equal(signedSide('0R'),0);
assert.equal(signedSide('--'),null);
assert.equal(signedSide(''),null);
assert.equal(signedSide('10junk'),null);
assert.deepEqual(landingPoint(50,-30),{x:-30,y:40,known:true});
assert.deepEqual(landingPoint(0,0),{x:0,y:0,known:true});
assert.deepEqual(landingPoint(50,null),{x:0,y:50,known:false});
assert.equal(landingPoint(10,20),null);
assert.deepEqual(totalPoint(50,-30,100),{x:-60,y:80,known:true,estimated:true});
assert.deepEqual(totalPoint(50,30,100),{x:60,y:80,known:true,estimated:true});
assert.equal(totalPoint(0,0,30).known,false);
assert.equal(totalPoint(50,null,100).known,false);
assert.equal(totalPoint(50,-30,null),null);
const elements=new Map(),handlers={};
function element(key){if(!elements.has(key))elements.set(key,{innerHTML:'',textContent:'',scrollTop:0,clientWidth:700,clientHeight:430,style:{},getBoundingClientRect(){return {top:80};},dataset:{},classList:{toggle(){}},setAttribute(){},removeAttribute(name){delete this[name];},showModal(){this.open=true;},addEventListener(event,fn){handlers[key+':'+event]=fn;}});return elements.get(key);}
const buttons=['[data-metric="carry"]','[data-metric="total"]','[data-view="range"]','[data-view="side"]','[data-view="sequence"]','[data-unit="m"]','[data-unit="yd"]'];
buttons.forEach(key=>{const match=key.match(/data-(\w+)="(\w+)"/);element(key).dataset[match[1]]=match[2];});
const location = new URL('https://example.test/viewer/?token=private');
let clipboard;
const context={console,ShotMath:shotMath,ResizeObserver:class{observe(){}},
  URL,Blob,Response,CompressionStream,DecompressionStream,TransformStream,atob,btoa,
  navigator:{clipboard:{writeText:async text=>{clipboard=text;}}},
  window:{location,history:{replaceState(state,title,url){location.href=url.href;}},innerWidth:1100,innerHeight:900,scrollY:0,addEventListener(event,fn){handlers['window:'+event]=fn;}},
  document:{querySelector:element,querySelectorAll(selector){return buttons.filter(b=>b.startsWith(selector.slice(0,-1)+'=')).map(element);},addEventListener(event,fn){handlers['document:'+event]=fn;}}};
vm.createContext(context);
for (const script of ['data', 'shot-share', 'app']) vm.runInContext(fs.readFileSync('./dist/'+script+'.js','utf8'),context);
assert.match(element('#stats').innerHTML,/2 clubs/);
assert.equal(element('#shot-count').textContent, '6 shots');
assert.match(element('#detail').innerHTML, /Select a shot/);
assert.doesNotMatch(element('#shot-table').innerHTML, /aria-current="true"/);
let chart=element('#chart').innerHTML;
assert.doesNotMatch(chart, /shot-callout|flight-arc is-selected/);
assert.equal((chart.match(/class="point"/g)||[]).length,6);
assert.ok(!/NaN|Infinity/.test(chart));
const point=i=>{const m=chart.match(new RegExp('data-index="'+i+'" cx="([^" ]+)" cy="([^" ]+)"'));return [Number(m[1]),Number(m[2])];};
const centre=(45+700-26)/2;
assert.ok(point(5)[0]<centre,'7L must appear to the left of the bay');
assert.ok(point(0)[0]>centre,'6R must appear to the right of the bay');
const xScale = (700 - 45 - 26) / 120;
const plotHeight = 430 - 55 - 65;
const forward=Math.sqrt(83*83-7*7);
assert.ok(Math.abs(point(5)[0] - (centre - 7 * xScale)) < 1e-10, 'the Top view uses the full plot width');
assert.ok(Math.abs(point(5)[1] - (365 - forward * plotHeight / 160)) < 1e-10, 'forward distance uses the full plot height');
function click(key){const b=element(key);handlers['document:click']({target:{closest(){return b;}}});}
const shotSix = element('shot-six');
shotSix.dataset.index = '5';
click('shot-six');
chart = element('#chart').innerHTML;
assert.match(chart, /Target 85 m/);
assert.match(element('#detail').innerHTML, /7 m left at landing/);
assert.match(element('#detail').innerHTML, /5° right/);
const topPath = chart.match(/class="flight-arc is-selected" d="M ([\d.]+) ([\d.]+) Q ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)"/);
assert.ok(topPath, 'Top view draws a curved flight path');
assert.ok(Number(topPath[3]) > centre, 'Shot 6 initially heads right');
assert.ok(Number(topPath[5]) < centre, 'Shot 6 lands left of the aim line');
const countArcs = () => (element('#chart').innerHTML.match(/class="flight-arc\b/g) ?? []).length;
const showAll = checked => handlers['#show-all:change']({target:{checked}});
assert.equal(countArcs(), 1);
showAll(true);
assert.equal(countArcs(), 6);
assert.equal((element('#chart').innerHTML.match(/class="flight-arc is-selected"/g) ?? []).length, 1);
click('[data-view="sequence"]');
assert.equal(element('#show-all-option').hidden, true);
assert.equal(countArcs(), 0);
click('[data-view="side"]');
assert.equal(element('#show-all-option').hidden, false);
assert.ok(countArcs() > 1 && countArcs() < 6, 'Side shows all arcs with positive apex data');
showAll(false);
assert.equal(countArcs(), 1);
const sideChart = element('#chart').innerHTML;
assert.match(sideChart,/HEIGHT \(m\)/);
assert.match(sideChart,/Apex 10\.0 m/);
assert.match(sideChart,/class="flight-arc is-selected" d="M .* C .* C /);
assert.match(element('#detail').innerHTML,/Shot 6/);
click('[data-metric="total"]');
assert.match(element('#chart').innerHTML,/class="flight-rollout is-selected"/);
click('[data-unit="yd"]');
assert.match(element('#chart').innerHTML,/Apex 10\.9 yd/);
click('[data-unit="m"]');
click('[data-metric="carry"]');
click('[data-view="range"]');
vm.runInContext('select(shots.length - 1)',context);
chart=element('#chart').innerHTML;
const carryChart=chart;
click('[data-metric="total"]');chart=element('#chart').innerHTML;
assert.notEqual(chart,carryChart,'Total must update the map');
assert.equal((chart.match(/class="point"/g)||[]).length,7);
assert.match(element('#detail').innerHTML,/96/);
assert.match(element('#detail').innerHTML,/Estimated final position/);
assert.match(element('#chart-note').textContent,/Estimated final positions/);
const totalForward=Math.sqrt(83*83-7*7)*96/83,totalSide=-7*96/83;
assert.ok(Math.abs(point(5)[0] - (centre + totalSide * xScale)) < 1e-10, 'Total uses the same lateral scale as Carry');
assert.ok(Math.abs(point(5)[1] - (365 - totalForward * plotHeight / 180)) < 1e-10, 'Total projects the rollout along the bay-to-landing direction');
click('[data-metric="carry"]');
click('[data-unit="yd"]');chart=element('#chart').innerHTML;
assert.match(element('#detail').innerHTML,/8 yd left at landing/);
assert.ok(!/NaN|Infinity/.test(chart));
click('[data-view="sequence"]');
click('[data-metric="total"]');assert.match(element('#detail').innerHTML,/Total · including rollout/);
click('[data-view="range"]');assert.match(element('#detail').innerHTML,/Total · including rollout/);
assert.doesNotMatch(element('#club-legend').innerHTML, /First landing|estimated positions/);
click('[data-metric="carry"]');assert.match(element('#detail').innerHTML,/Carry · first landing/);
const original = [
  'Shot #,Club,Carry Dist. Range (m),Total Dist. Range (m),Launch Direction',
  '1,6i,142,155,2R',
  '2,6i,138,150,0',
  '3,6i,147,161,3L'
].join('\n');
vm.runInContext('loadSession(normalize(parseCSV('+JSON.stringify(original)+')), "original.csv")',context);
assert.match(element('#chart-note').textContent,/unknown sideways positions/);
assert.ok(!/NaN|Infinity/.test(element('#chart').innerHTML));
element('#reset').onclick();assert.equal(element('#source-name').textContent,'Demo session');
assert.match(element('#detail').innerHTML, /Select a shot/);
click('[data-unit="m"]');
vm.runInContext(`
  loadSession(normalize(window.INITIAL_ROWS.slice(0, 3).map((row, index) => ({
    ...row,
    Club: index === 1 ? '9i' : '7i',
    'Apex (m)': '5',
    'Carry Dist. Range (m)': ['100', '20', '50'][index]
  }))), 'mixed.csv');
`, context);
const chooseClub = value => handlers['#club-filter:change']({target:{value}});
assert.match(element('#club-filter').innerHTML, /7-iron \(2\)/);
assert.match(element('#club-filter').innerHTML, /9-iron \(1\)/);
vm.runInContext('select(2)', context);
chooseClub('7i');
assert.equal(element('#club-filter').value, '7i');
assert.equal(element('#shot-count').textContent, '2 of 3 shots');
assert.match(element('#stats').innerHTML, /75\.0/);
assert.match(element('#detail').innerHTML, /Shot 3/);
assert.doesNotMatch(element('#shot-table').innerHTML, /Select shot 2/);
assert.equal((element('#chart').innerHTML.match(/class="point"/g) ?? []).length, 3);
showAll(true);
assert.equal(countArcs(), 2);
click('[data-view="side"]');
assert.equal(countArcs(), 2);
chooseClub('9i');
assert.match(element('#detail').innerHTML, /Select a shot/);
assert.equal(element('#next').disabled, false);
element('#next').onclick();
assert.match(element('#detail').innerHTML, /Shot 2/);
assert.equal(element('#prev').disabled, true);
assert.equal(element('#next').disabled, true);
assert.equal(countArcs(), 1);
click('[data-view="sequence"]');
click('[data-metric="total"]');
assert.equal(element('#shot-count').textContent, '1 of 3 shots');
chooseClub('');
assert.equal(element('#shot-count').textContent, '3 shots');
assert.match(element('#detail').innerHTML, /Shot 2/);
assert.equal(element('#club-tag').textContent, '2 clubs');
chooseClub('9i');

async function verifyImport() {
  await handlers['#upload:change']({target:{files:[{name:'invalid.csv',size:3,text:async()=> 'bad'}]}});
  assert.equal(element('#message').hidden, false);
  assert.match(element('#message').textContent, /Add a CSV/);
  await handlers['#upload:change']({target:{
    files:[{name:'new-session.csv',size:original.length,text:async()=>original}],
    value:'new-session.csv'
  }});
  assert.equal(element('#club-filter').value, '');
  assert.equal(element('#shot-count').textContent, '3 shots');
  assert.doesNotMatch(element('#club-filter').innerHTML, /9-iron/);
  assert.equal(element('#source-name').textContent, 'new-session.csv');
  assert.match(element('#detail').innerHTML, /Select a shot/);
  assert.doesNotMatch(element('#chart').innerHTML, /shot-callout/);
  assert.equal(element('#message').hidden, true);
  assert.equal(element('#message').textContent, '');
  element('#reset').onclick();
  assert.equal(element('#club-filter').value, '');
  assert.equal(element('#shot-count').textContent, '6 shots');
  console.log('Passed chart checks, club counts, filtered averages, chart and table filtering, selected-shot preservation, Top/Side/sequence, Show all, import, and reset.');
}

async function verifySharing() {
  vm.runInContext(`
    loadSession(normalize([
      {'Shot #':'12', Club:'7i', 'Carry Dist. Range (m)':'62', 'Total Dist. Range (m)':'71',
       'Launch Angle (deg)':'13', 'Launch Direction':'4R', 'From Centre (m)':'2L', 'Apex (m)':'6',
       'Target (m)':'65', 'Ball Speed (kph)':'237', Curve:'do-not-share', Player:'private-player'},
      {'Shot #':'19', Club:'É wedge', 'Total Dist. Range (m)':'20'}
    ]), 'private-filename.csv');
  `, context);
  const views = ['range', 'side', 'sequence'];
  const chartMarkup = view => {
    click('[data-view="'+view+'"]');
    return element('#chart').innerHTML;
  };
  const originalCharts = views.map(chartMarkup);
  chooseClub('7i');
  await handlers['#share:click']();
  assert.match(element('#share-note').textContent, /all 2 shots/);
  const file = await fetch(element('#download-results').href).then(response => response.text());
  const data = JSON.parse(file);
  assert.deepEqual(data.shots, [
    {id:'12', club:'7i', carry:62, total:71, apex:6, launch:13, direction:4, offset:-2, target:65},
    {id:'19', club:'É wedge', carry:null, total:20, apex:null, launch:null, direction:null, offset:null, target:null}
  ]);
  assert.doesNotMatch(file, /private|do-not-share|237/);

  assert.equal(element('#share-link-controls').hidden, false);
  await handlers['#copy-share-link:click']();
  assert.equal(element('#share-status').textContent, 'Link copied.');
  const url = new URL(clipboard);
  assert.equal(url.origin + url.pathname, 'https://example.test/viewer/');
  assert.equal(url.search, '');
  assert.match(url.hash, /^#session=v1\.[A-Za-z0-9_-]+$/);
  const decoded = await context.window.ShotShare.decodeLink(url.hash);
  assert.deepEqual(JSON.parse(JSON.stringify(decoded)), data.shots);

  element('#share-dialog').open = false;
  handlers['#share-dialog:close']();
  location.href = url.href;
  await handlers['window:hashchange']();
  assert.equal(element('#source-name').textContent, 'Shared results');
  assert.equal(element('#club-filter').value, '');
  assert.equal(element('#shot-count').textContent, '2 shots');
  assert.doesNotMatch(element('#stats').innerHTML, /Ball speed/i);
  assert.deepEqual(views.map(chartMarkup), originalCharts);
  assert.doesNotMatch(element('#detail').innerHTML, /do-not-share|237|undefined/);

  location.hash = '#session=v1.bad';
  await handlers['window:hashchange']();
  assert.match(element('#message').textContent, /Couldn’t open/);
  assert.equal(element('#shot-count').textContent, '2 shots');

  element('#reset').onclick();
  assert.equal(location.hash, '');
  assert.equal(element('#shot-count').textContent, '6 shots');
  assert.match(element('#stats').innerHTML, /Ball speed/i);
  await handlers['#upload:change']({target:{files:[{name:'inrange-results.json', size:file.length, text:async()=>file}]}});
  assert.equal(element('#source-name').textContent, 'Shared results');
  assert.deepEqual(views.map(chartMarkup), originalCharts);

  location.href = 'file:///viewer/shot-bay.html';
  await handlers['#share:click']();
  assert.equal(element('#share-link-controls').hidden, true);
  assert.match(element('#share-status').textContent, /results file/);
  element('#share-dialog').open = false;
  handlers['#share-dialog:close']();
  console.log('Passed chart-field allowlist, hosted share and copy, all three shared charts, invalid links, reset, and local file sharing.');
}

function verifyTopViewWidth() {
  vm.runInContext(`
    loadSession(normalize([
      {'Carry Dist. Range (m)':'100', 'Total Dist. Range (m)':'100', 'From Centre (m)':'60L', 'Launch Direction':'2R'},
      {'Carry Dist. Range (m)':'100', 'Total Dist. Range (m)':'120', 'From Centre (m)':'60R', 'Launch Direction':'3R'},
      {'Carry Dist. Range (m)':'100', 'Total Dist. Range (m)':'115', 'From Centre (m)':'80L', 'Launch Direction':'2L'}
    ]), 'wide.csv');
  `, context);
  click('[data-view="range"]');
  click('[data-metric="carry"]');
  click('[data-unit="m"]');
  chart = element('#chart').innerHTML;
  const [left, width] = chart.match(/<clipPath id="top-view-bounds"><rect x="([^"]+)" width="([^"]+)"/).slice(1).map(Number);
  assert.deepEqual([left, width], [45, 700 - 45 - 26]);
  assert.match(chart, /60L<\/text>/);
  assert.match(chart, /60R<\/text>/);
  assert.doesNotMatch(chart, /80L<\/text>|data-index="2"/);
  assert.match(chart, /<g clip-path="url\(#top-view-bounds\)"><path class="flight-arc/);
  assert.equal(point(0)[0], left);
  assert.equal(point(1)[0], left + width);
  assert.match(element('#shot-table').innerHTML, /80 m left/);
  assert.match(element('#chart-note').textContent, /outside 60 m left or right/);

  click('[data-unit="yd"]');
  chart = element('#chart').innerHTML;
  assert.match(chart, /66L<\/text>/);
  assert.match(chart, /66R<\/text>/);
  assert.match(chart, /class="point" data-index="1"/);

  click('[data-metric="total"]');
  assert.doesNotMatch(element('#chart').innerHTML, /data-index="[12]"/);
  click('[data-view="side"]');
  assert.match(element('#chart').innerHTML, /class="point" data-index="2"/);
  console.log('Passed fixed Top view bounds in metres and yards, edge shots, cropped trajectories, and outliers in the shot list.');
}

function verifyDistanceAndClubFilters() {
  vm.runInContext(`
    const filterFixture = [
      ['7i', 120, 10, '4L'],
      ['9i', 85, 8, '3R'],
      ['PW', 85, 9, '4R'],
      ['7i', 85, 11, '3L'],
      ['5i', null, 12, '8R']
    ].map(([club, target, apex, offset]) => ({
      Club: club,
      'Target (m)': target,
      'Carry Dist. Range (m)': 80,
      'Total Dist. Range (m)': 93,
      'Apex (m)': apex,
      'Launch Angle (deg)': 18,
      'Launch Direction': '2R',
      'From Centre (m)': offset
    }));
    loadSession(normalize(filterFixture), 'distance-filter.csv');
  `, context);
  const chooseDistance = value => handlers['#distance-filter:change']({target:{value}});
  click('[data-view="range"]');
  click('[data-unit="m"]');
  showAll(true);
  const distances = element('#distance-filter');
  assert.match(distances.innerHTML, /All distances.*85 m.*120 m.*Unknown distance/);
  vm.runInContext('select(1)', context);
  assert.match(element('#chart').innerHTML, /shot-callout/);
  chooseDistance('85');
  assert.doesNotMatch(element('#chart').innerHTML, /shot-callout|flight-arc is-selected/);
  assert.match(element('#detail').innerHTML, /Select a shot/);
  assert.doesNotMatch(element('#shot-table').innerHTML, /aria-current="true"/);
  const selector = element('#club-filter');
  assert.match(selector.innerHTML, /All clubs.*9-iron \(1\).*PW \(1\).*7-iron \(1\)/);
  assert.doesNotMatch(selector.innerHTML, /5-iron/);
  assert.equal(element('#shot-count').textContent, '3 of 5 shots');
  assert.doesNotMatch(element('#shot-table').innerHTML, /Select shot [15]/);
  assert.match(element('#chart').innerHTML, /Target 85 m/);
  assert.equal(element('#target-count').hidden, false);

  const chartColors = () => [...element('#chart').innerHTML.matchAll(/<circle class="point"[^>]+fill="([^"]+)"/g)]
    .map(match => match[1]);
  const colors = [...new Set(chartColors())];
  assert.equal(colors.length, 3);
  for (const color of colors) {
    assert.ok(element('#club-legend').innerHTML.includes('background-color:' + color));
    assert.match(element('#chart').innerHTML, new RegExp('<path class="flight-arc[^>]+stroke="' + color + '"'));
    assert.match(element('#chart').innerHTML, new RegExp('<line class="flight-rollout[^>]+stroke="' + color + '"'));
  }
  click('[data-view="side"]');
  assert.deepEqual([...new Set(chartColors())], colors);
  click('[data-view="sequence"]');
  assert.deepEqual([...new Set(chartColors())], colors);

  chooseClub('PW');
  assert.equal(element('#shot-count').textContent, '1 of 5 shots');
  assert.ok(chartColors().every(color => color === colors[1]));
  click('[data-unit="yd"]');
  assert.equal(distances.value, '85');
  assert.match(distances.innerHTML, /92\.96 yd/);
  chooseDistance('120');
  assert.equal(selector.value, '');
  assert.match(selector.innerHTML, /All clubs.*7-iron \(1\)/);
  chooseDistance('unknown');
  assert.match(selector.innerHTML, /5-iron \(1\)/);
  chooseDistance('');
  assert.equal(element('#shot-count').textContent, '5 shots');
  chooseClub('7i');
  chooseDistance('85');
  assert.equal(selector.value, '7i');
  assert.equal(element('#shot-count').textContent, '1 of 5 shots');
  element('#reset').onclick();
  assert.equal(distances.value, '');
  assert.equal(selector.value, '');
  console.log('Passed distance-first filtering, three club colours and their legend, unit changes, and filter reset.');
}

function verifyTargetZone() {
  const chooseDistance = value => handlers['#distance-filter:change']({target:{value}});
  const markup = () => element('#chart').innerHTML;
  const ring = () => markup().match(/<ellipse class="target-zone" cx="([^"]+)" cy="([^"]+)" rx="([^"]+)" ry="([^"]+)"/);
  const assertRingFits = () => {
    const [, cx, cy, rx, ry] = ring().map(Number);
    const [, left, width, top, height] = markup().match(/<clipPath id="top-view-bounds"><rect x="([^"]+)" width="([^"]+)" y="([^"]+)" height="([^"]+)"/).map(Number);
    assert.ok(cx - rx > left && cx + rx < left + width, 'the ring fits between the left and right plot edges');
    assert.ok(cy - ry > top && cy + ry < top + height, 'the ring fits between the top and bottom plot edges');
  };
  click('[data-view="range"]');
  click('[data-unit="m"]');
  assert.equal(ring(), null);

  chooseDistance('85');
  assert.match(markup(), /Target 85 m.*r 15 m/);
  const [centreX, centreY, shortRadius] = ring().slice(1).map(Number);
  assert.match(markup(), new RegExp(`<circle cx="${centreX}" cy="${centreY}" r="6"`));
  assert.ok(Math.abs(shortRadius - targetRadius(85) * (700 - 45 - 26) / 120) < 1e-10);

  chooseDistance('140');
  assert.match(markup(), /Target 140 m.*r 25\.6 m/);
  const farRadius = Number(ring()[3]);
  assert.ok(farRadius > shortRadius);
  click('[data-unit="yd"]');
  assert.match(markup(), /r 28 yd/);
  assert.equal(Number(ring()[3]), farRadius);
  click('[data-view="side"]');
  assert.equal(ring(), null);

  click('[data-view="range"]');
  vm.runInContext(`
    loadSession(normalize([
      {'Target (m)': 10, 'Carry Dist. Range (m)': 12},
      {'Target (m)': 350, 'Carry Dist. Range (m)': 260},
      {'Target (m)': 46, 'Carry Dist. Range (m)': 42, 'From Centre (m)': '2R'},
      {'Target (m)': 46, 'Carry Dist. Range (m)': 45, 'From Centre (m)': '4L'},
      {'Target (m)': 0, 'Carry Dist. Range (m)': 1},
      {'Carry Dist. Range (m)': 19}
    ]), 'target-zones.csv');
  `, context);
  click('[data-unit="m"]');
  chooseDistance('10');
  assert.match(markup(), /Target 10 m.*r 1\.5 m/);
  chooseDistance('350');
  assertRingFits();
  assert.match(markup(), /80L<\/text>/);

  context.window.innerWidth = 402;
  element('#chart').clientWidth = 320;
  chooseDistance('46');
  assertRingFits();
  assert.match(markup(), /7\.5L<\/text>/);
  assert.match(markup(), /7\.5R<\/text>/);
  assert.match(markup(), /Target 46 m.*r 7 m/);
  assert.equal(element('#target-count').textContent, '2/2 in target');
  chooseDistance('0');
  assertRingFits();
  context.window.innerWidth = 1100;
  element('#chart').clientWidth = 700;
  chooseDistance('unknown');
  assert.equal(ring(), null);
  console.log('Passed target zone sizing, unit changes, and full ring visibility on mobile and desktop.');
}

function verifyShotLabelDismissal() {
  vm.runInContext(`
    loadSession(normalize([{
      'Shot #': '19', 'Carry Dist. Range (m)': 42, 'Total Dist. Range (m)': 50,
      'From Centre (m)': '4L', 'Launch Direction': '2R'
    }]), 'callout.csv');
  `, context);
  click('[data-view="range"]');
  click('[data-metric="carry"]');
  click('[data-unit="m"]');
  const chartElement = element('#chart');
  assert.doesNotMatch(chartElement.innerHTML, /shot-callout/);
  const pointTarget = {closest: selector => selector === '[data-index]' ? pointTarget : null, dataset:{index:'0'}};
  handlers['#chart:click']({target:pointTarget});
  assert.match(chartElement.innerHTML, /#19 · 42 m/);

  const label = {closest: selector => selector === '.shot-callout' ? label : null};
  handlers['#chart:click']({target:label});
  assert.doesNotMatch(chartElement.innerHTML, /shot-callout|#19 · 42 m/);
  assert.match(chartElement.innerHTML, /class="flight-arc is-selected"/);
  assert.match(chartElement.innerHTML, /class="point" data-index="0"[^>]+r="6"/);
  assert.match(element('#detail').innerHTML, /Shot 19/);

  handlers['#chart:click']({target:pointTarget});
  assert.match(chartElement.innerHTML, /#19 · 42 m/);
  let restoredFocus = false;
  chartElement.focus = () => { restoredFocus = true; };
  handlers['#chart:keydown']({target:label,key:'Enter',preventDefault(){}});
  assert.doesNotMatch(chartElement.innerHTML, /shot-callout/);
  assert.equal(restoredFocus, true);
  console.log('Passed click and keyboard dismissal of the shot label, with the selected shot preserved.');
}

function verifyTargetCount() {
  vm.runInContext(`
    const targetCountFixture = [
      ['7i', 90, 110, '0', 90],
      ['7i', 70, 90, '0', 90],
      ['9i', 100, 106, '0', 90],
      ['9i', 80, 80, '13R', 90],
      ['9i', 90, null, '0', 90],
      ['9i', 90, 90, null, 90],
      ['9i', null, 90, '0', 90],
      ['PW', 70, 70, null, 70]
    ].map(([club, carry, total, offset, target]) => ({
      Club: club,
      'Carry Dist. Range (m)': carry,
      'Total Dist. Range (m)': total,
      'From Centre (m)': offset,
      'Target (m)': target
    }));
    loadSession(normalize(targetCountFixture), 'target-count.csv');
  `, context);
  const chooseDistance = value => handlers['#distance-filter:change']({target:{value}});
  const output = element('#target-count');
  click('[data-view="range"]');
  click('[data-metric="carry"]');
  assert.equal(output.hidden, true);

  chooseDistance('90');
  assert.equal(output.hidden, false);
  assert.equal(output.textContent, '3/5 in target');
  const chartElement = element('#chart');
  chartElement.clientWidth = 320;
  handlers['window:resize']();
  assert.match(chartElement.innerHTML, /y="64"[^>]+>FRONT OF BAY/);
  chartElement.clientWidth = 700;
  click('[data-metric="total"]');
  assert.equal(output.textContent, '2/4 in target');
  chooseClub('9i');
  assert.equal(output.textContent, '1/2 in target');
  click('[data-unit="yd"]');
  assert.equal(output.textContent, '1/2 in target');
  click('[data-view="side"]');
  assert.equal(output.hidden, true);
  click('[data-view="range"]');
  chooseDistance('70');
  assert.equal(output.textContent, 'No known shot positions');
  chooseDistance('');
  assert.equal(output.hidden, true);
  console.log('Passed target counts for Carry and Total, distance and club filters, and shots with missing positions.');
}

function verifyMobileTopViewWidth() {
  const chartElement = element('#chart');
  context.window.innerWidth = 402;
  context.window.screen = {width:402,height:874};
  context.window.innerHeight = 760;
  chartElement.clientWidth = 320;
  vm.runInContext(`
    loadSession(normalize([
      {'Club':'7i', 'Carry Dist. Range (m)':100, 'Total Dist. Range (m)':120, 'From Centre (m)':'14.25L'},
      {'Club':'9i', 'Carry Dist. Range (m)':100, 'Total Dist. Range (m)':120, 'From Centre (m)':'80R'},
      {'Club':'PW', 'Carry Dist. Range (m)':100, 'Total Dist. Range (m)':120}
    ]), 'mobile-width.csv');
  `, context);
  click('[data-view="range"]');
  click('[data-unit="m"]');
  click('[data-metric="carry"]');
  assert.equal(element('.chart-card').style.minHeight, '');
  assert.equal(element('.chart-card').style.height, '786.6px');
  chart = chartElement.innerHTML;
  assert.match(chart, /14\.25L<\/text>/);
  assert.match(chart, /80R<\/text>/);
  assert.equal(point(0)[0], 45);
  assert.equal(point(1)[0], 320 - 26);
  assert.doesNotMatch(element('#chart-note').textContent, /outside 60 m/);

  click('[data-metric="total"]');
  chart = chartElement.innerHTML;
  assert.match(chart, /17\.1L<\/text>/);
  assert.match(chart, /96R<\/text>/);
  assert.equal(point(0)[0], 45);
  assert.equal(point(1)[0], 320 - 26);

  chooseClub('9i');
  chart = chartElement.innerHTML;
  assert.match(chart, /x="45" y="382"[^>]+>0<\/text>/);
  assert.match(chart, /96R<\/text>/);
  assert.equal(point(0)[0], 320 - 26);
  chooseClub('PW');
  chart = chartElement.innerHTML;
  assert.match(chart, /5L<\/text>/);
  assert.match(chart, /5R<\/text>/);
  assert.equal(point(0)[0], (45 + 320 - 26) / 2);

  context.window.innerHeight = 830;
  handlers['window:resize']();
  assert.equal(element('.chart-card').style.height, '786.6px');

  context.window.innerWidth = 1100;
  context.window.innerHeight = 900;
  chartElement.clientWidth = 700;
  handlers['window:resize']();
  assert.equal(element('.chart-card').style.height, '');
  assert.equal(element('.chart-card').style.minHeight, '804px');
  assert.match(chartElement.innerHTML, /60L<\/text>/);
  console.log('Passed exact mobile bounds for Carry and Total, one-sided and centred shots, and desktop bounds.');
}

verifyImport().then(verifySharing).then(verifyTopViewWidth).then(verifyDistanceAndClubFilters).then(verifyTargetZone).then(verifyShotLabelDismissal).then(verifyTargetCount).then(verifyMobileTopViewWidth).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
