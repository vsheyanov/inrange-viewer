(function(root) {
  'use strict';
  function signedSide(value) {
    if(value == null || String(value).trim()==='')return null;
    const match=String(value).trim().match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*°?\s*([LR])?$/i);
    if(!match)return null;
    const n=Number(match[1]);
    return match[2] ? Math.abs(n)*(match[2].toUpperCase()==='L'?-1:1) : n;
  }
  function landingPoint(distance,offset) {
    if(distance===null || !Number.isFinite(distance) || distance<0)return null;
    if(offset===null)return {x:0,y:distance,known:false};
    if(!Number.isFinite(offset) || Math.abs(offset)>distance)return null;
    return {x:offset,y:Math.sqrt(Math.max(0,distance*distance-offset*offset)),known:true};
  }
  function totalPoint(carry,offset,total) {
    if(total===null || !Number.isFinite(total) || total<0)return null;
    if(carry===null || carry<=0 || offset===null)return {...landingPoint(total,null),estimated:true};
    const landing=landingPoint(carry,offset);
    if(!landing)return null;
    const ratio=total/carry;
    return {x:landing.x*ratio,y:landing.y*ratio,known:true,estimated:true};
  }
  function topFlight(carry, offset, direction) {
    const landing = landingPoint(carry, offset);
    if (!landing?.known || landing.y <= 0 || !Number.isFinite(direction) || Math.abs(direction) >= 90) return null;
    const forward = landing.y / 2;
    return {
      control: {x: forward * Math.tan(direction * Math.PI / 180), y: forward},
      landing
    };
  }

  function sideFlight(carry, apex, launch) {
    if (!Number.isFinite(carry) || carry <= 0 || !Number.isFinite(apex) || apex <= 0 ||
        !Number.isFinite(launch) || launch < 0 || launch >= 90) return null;

    const slope = Math.tan(launch * Math.PI / 180);
    // Keep the ascent controls below the apex while matching the launch slope.
    const peakDistance = slope > 0 ? Math.min(carry * 0.55, 3 * apex / slope) : carry * 0.55;
    const descentDistance = carry - peakDistance;
    return {
      ascent: [{x: peakDistance / 3, y: slope * peakDistance / 3}, {x: peakDistance * 2 / 3, y: apex}],
      peak: {x: peakDistance, y: apex},
      descent: [{x: peakDistance + descentDistance / 3, y: apex}, {x: carry - descentDistance / 3, y: apex * 0.55}],
      landing: {x: carry, y: 0}
    };
  }

  // Target distance and zone radius in metres. Below the first app value, scale from zero.
  const targetSizes = [[0, 0], [46, 7], [64, 11], [90, 16]];

  function targetRadius(target) {
    if (!Number.isFinite(target) || target < 0) return null;
    const upperIndex = targetSizes.findIndex(([distance], index) => index > 0 && target <= distance);
    const index = upperIndex < 0 ? targetSizes.length - 1 : upperIndex;
    const [near, nearRadius] = targetSizes[index - 1];
    const [far, farRadius] = targetSizes[index];
    const radius = nearRadius + (target - near) / (far - near) * (farRadius - nearRadius);
    return Math.max(1, radius);
  }

  const api={signedSide,landingPoint,totalPoint,topFlight,sideFlight,targetRadius};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else root.ShotMath=api;
})(typeof window!=='undefined'?window:this);
