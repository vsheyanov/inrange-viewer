const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const shotMath=require('./dist/shot-math.js');
const {signedSide,landingPoint,totalPoint}=shotMath;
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
assert.match(element('#detail').innerHTML,/7 m left at landing/);
assert.match(element('#detail').innerHTML,/5° right/);
let chart=element('#chart').innerHTML;
assert.equal((chart.match(/class="point"/g)||[]).length,7);
assert.ok(!/NaN|Infinity/.test(chart));
const point=i=>{const m=chart.match(new RegExp('data-index="'+i+'" cx="([^" ]+)" cy="([^" ]+)"'));return [Number(m[1]),Number(m[2])];};
const centre=(45+700-26)/2;
assert.ok(point(5)[0]<centre,'7L must appear to the left of the bay');
assert.ok(point(0)[0]>centre,'6R must appear to the right of the bay');
const xScale=(centre-point(5)[0])/7;
const forward=Math.sqrt(83*83-7*7);
assert.ok(Math.abs((365-point(5)[1])/forward-xScale)<1e-10,'axes must use equal distance scale');
assert.match(chart,/Target 85 m/);
function click(key){const b=element(key);handlers['document:click']({target:{closest(){return b;}}});}
const shotSix = element('shot-six');
shotSix.dataset.index = '5';
click('shot-six');
chart = element('#chart').innerHTML;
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
assert.match(element('#legend-label').textContent,/estimated positions/);
const totalForward=Math.sqrt(83*83-7*7)*96/83,totalSide=-7*96/83;
assert.ok(Math.abs((365-point(5)[1])/(point(5)[0]-centre)-totalForward/totalSide)<1e-10,'Total must preserve the bay-to-landing direction');
click('[data-metric="carry"]');
click('[data-unit="yd"]');chart=element('#chart').innerHTML;
assert.match(element('#detail').innerHTML,/8 yd left at landing/);
assert.ok(!/NaN|Infinity/.test(chart));
click('[data-view="sequence"]');
click('[data-metric="total"]');assert.match(element('#detail').innerHTML,/Total · including rollout/);
click('[data-view="range"]');assert.match(element('#detail').innerHTML,/Total · including rollout/);
assert.match(element('#legend-label').textContent,/estimated positions/);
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
assert.match(element('#detail').innerHTML,/8 yd left at landing/);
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
  await handlers['#upload:change']({target:{
    files:[{name:'new-session.csv',size:original.length,text:async()=>original}],
    value:'new-session.csv'
  }});
  assert.equal(element('#club-filter').value, '');
  assert.equal(element('#shot-count').textContent, '3 shots');
  assert.doesNotMatch(element('#club-filter').innerHTML, /9-iron/);
  assert.equal(element('#source-name').textContent, 'new-session.csv');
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

verifyImport().then(verifySharing).then(verifyTopViewWidth).catch(error => { console.error(error); process.exitCode=1; });
