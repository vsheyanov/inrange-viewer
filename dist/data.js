window.INITIAL_FILENAME = 'Demo session';

// Fictional shots to make the charts usable before a CSV is imported.
window.INITIAL_ROWS = [
  ['7i', 134, 151, 17, 153, 18, '2R', '6R', 140, '1R'],
  ['PW',  78,  86, 12, 118, 26, '1L', '2L',  85, '1L'],
  ['7i', 128, 147, 16, 151, 20, '1R', '5R', 140, '0'],
  ['PW',  66,  75,  0, 101, 21, '3L', '5L',  85, '2L'],
  ['7i', 123, 143, 14, 150, 19, '1L', '3R', 140, '2R'],
  ['PW',  83,  96, 10, 119, 23, '5R', '7L',  85, '3L']
].map(([club, carry, total, apex, speed, launch, direction, offset, target, curve], index) => ({
  'Shot #': String(index + 1),
  Club: club,
  'Carry Dist. Range (m)': carry,
  'Total Dist. Range (m)': total,
  'Apex (m)': apex,
  'Ball Speed (kph)': speed,
  'Launch Angle (deg)': launch,
  'Launch Direction': direction,
  'From Centre (m)': offset,
  'Target (m)': target,
  Curve: curve
}));
