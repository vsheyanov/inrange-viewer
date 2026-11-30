(function (root) {
  'use strict';

  const hashPrefix = '#session=';
  const fileSizeLimit = 16 * 1024 * 1024;
  const linkSizeLimit = 16_000;
  const measurements = ['carry', 'total', 'apex', 'launch', 'direction', 'offset', 'target'];
  const fields = ['id', 'club', ...measurements];
  const chartFields = shot => Object.fromEntries(fields.map(field => [field, shot[field]]));

  function serialize(shots) {
    return JSON.stringify({version: 1, shots: shots.map(chartFields)});
  }

  function deserialize(json) {
    const data = JSON.parse(json);
    if (data?.version !== 1 || !Array.isArray(data.shots) || !data.shots.length || data.shots.length > 2000) {
      throw new Error('Unrecognized results format.');
    }

    return data.shots.map(shot => {
      if (typeof shot?.id !== 'string' || typeof shot.club !== 'string' ||
          !measurements.every(field => shot[field] === null || Number.isFinite(shot[field])) ||
          (shot.carry === null && shot.total === null) || shot.carry < 0 || shot.total < 0) {
        throw new Error('Invalid shot in shared results.');
      }
      return chartFields(shot);
    });
  }

  async function encodeLink(json) {
    if (typeof CompressionStream === 'undefined') return null;
    const file = new Blob([json]);
    if (file.size > fileSizeLimit) return null;
    const stream = file.stream().pipeThrough(new CompressionStream('gzip'));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    if (bytes.length > linkSizeLimit * 3 / 4) return null;
    const base64 = btoa(String.fromCharCode(...bytes));
    return hashPrefix + 'v1.' + base64.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  }

  async function decodeLink(hash) {
    const prefix = hashPrefix + 'v1.';
    const payload = hash.slice(prefix.length);
    if (!hash.startsWith(prefix) || payload.length > linkSizeLimit || !/^[A-Za-z0-9_-]+$/.test(payload)) {
      throw new Error('Invalid results link.');
    }

    const bytes = Uint8Array.from(atob(payload.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
    let size = 0;
    const limitSize = new TransformStream({
      transform(chunk, controller) {
        size += chunk.byteLength;
        if (size > fileSizeLimit) throw new Error('Shared results are too large.');
        controller.enqueue(chunk);
      }
    });
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).pipeThrough(limitSize);
    return deserialize(await new Response(stream).text());
  }

  root.ShotShare = {hashPrefix, fileSizeLimit, serialize, deserialize, encodeLink, decodeLink};
})(typeof window !== 'undefined' ? window : globalThis);
