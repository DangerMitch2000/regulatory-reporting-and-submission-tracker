/* Build-time only: dissolve shared Natural Earth boundaries for the EU guide. */
'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {pathToFileURL} = require('node:url');
const MEMBERS = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ');
const HASH = '3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb';
const REVISION = '9380cca83db5f9aef52d5e762765100745f84b27';
const SOURCE_URL = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${REVISION}/geojson/ne_50m_admin_0_countries.geojson`;
const round = value => Math.round(value * 10) / 10;

// Each exact shared source segment is one topological arc. Opposite directions
// reference the same arc, allowing topojson-client.merge to remove internal borders.
function topology(features) {
  const arcs = [], known = new Map(); let shared = 0;
  const ring = coordinates => coordinates.slice(1).map((b, i) => {
    const a = coordinates[i], forward = JSON.stringify([a, b]), reverse = JSON.stringify([b, a]);
    if (known.has(forward)) {shared++; return known.get(forward);}
    if (known.has(reverse)) {shared++; return ~known.get(reverse);}
    const id = arcs.length; arcs.push([a, b]); known.set(forward, id); return id;
  });
  const geometries = features.map(feature => ({type: 'MultiPolygon', arcs:
    (feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates).map(polygon => polygon.map(ring))}));
  return {value: {type: 'Topology', arcs, objects: {eu: {type: 'GeometryCollection', geometries}}}, shared};
}

function distance(point, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = dx || dy ? Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
  return (point[0] - a[0] - t * dx) ** 2 + (point[1] - a[1] - t * dy) ** 2;
}
function simplify(points, tolerance) {
  const keep = new Set([0, points.length - 1]), stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let furthest = -1, max = tolerance ** 2;
    for (let i = a + 1; i < b; i++) {const d = distance(points[i], points[a], points[b]); if (d > max) {max = d; furthest = i;}}
    if (furthest >= 0) {keep.add(furthest); stack.push([a, furthest], [furthest, b]);}
  }
  const result = points.filter((_, i) => keep.has(i));
  return result.length >= 4 ? result : points;
}
const ringArea = points => Math.abs(points.reduce((sum, p, i) => {const next = points[(i + 1) % points.length];return sum + p[0] * next[1] - next[0] * p[1];}, 0)) / 2;
function contains(points, point) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if ((a[1] > point[1]) !== (b[1] > point[1]) && point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
const simplifiedRing = (points, tolerance) => simplify([...points, points[0]], tolerance).slice(0, -1).map(point => point.map(round));
const ringsPath = rings => rings.map(points => points.map((point, i) => `${i ? 'L' : 'M'}${point.join(',')}`).join('') + 'Z').join('');
async function main() {
  const file = process.argv[2] || path.resolve(__dirname, '../output/registration-map-geography/ne_50m_admin_0_countries.geojson');
  const bytes = await fs.readFile(file);
  if (createHash('sha256').update(bytes).digest('hex') !== HASH) throw Error('Unexpected Natural Earth source');
  const features = JSON.parse(bytes).features.filter(feature => feature.properties.ADM0_A3 !== 'ATA');
  const eu = features.filter(feature => MEMBERS.includes(feature.properties.ISO_A2) || MEMBERS.includes(feature.properties.ISO_A2_EH));
  if (eu.length !== 27) throw Error('Expected 27 EU source features');
  const d3 = await import(pathToFileURL(require.resolve('d3-geo', {paths: [path.resolve(__dirname, '../powerbi-visual')]})).href);
  const topojson = require('topojson-client');
  const built = topology(eu);
  const union = topojson.merge(built.value, built.value.objects.eu.geometries);
  const projection = d3.geoNaturalEarth1().fitExtent([[14,14],[986,506]], {type:'FeatureCollection',features});
  const raw = d3.geoPath(projection).digits(4)(union);
  const rings = raw.split('Z').filter(Boolean).map(ring => [...ring.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map(match => [+match[1],+match[2]]));
  const holeFlags = union.coordinates.flatMap(polygon => polygon.map((_, index) => index > 0));
  if (holeFlags.length !== rings.length) throw Error('Projected EU rings no longer match their source topology');
  // Tiny decorative rings become bright specks at overview scale. This threshold
  // keeps every member's main landmass, including Malta (0.185 projected units²).
  // It only generalizes the guide; every original country path remains intact.
  const minimumRingArea = 0.15;
  const outlineRings = rings.map(points => simplifiedRing(points, 0.3)).filter(points => ringArea(points) >= minimumRingArea);
  const svgPath = ringsPath(outlineRings);
  // A second cartographic detail level removes distracting subpixel islands in
  // small panels. Preserve each member's main labelled landmass, even Malta.
  const protectedRings = new Set(), memberRings = {};
  for (const feature of eu) {
    const p = feature.properties, point = projection([Number(p.LABEL_X), Number(p.LABEL_Y)]);
    let best = -1, score = Infinity;
    for (let i = 0; i < rings.length; i++) {
      const candidate = contains(rings[i], point) ? -1 / Math.max(ringArea(rings[i]), 0.0001)
        : Math.min(...rings[i].map((a, j) => distance(point, a, rings[i][(j + 1) % rings[i].length])));
      if (candidate < score) {score = candidate; best = i;}
    }
    protectedRings.add(best); memberRings[MEMBERS.includes(p.ISO_A2) ? p.ISO_A2 : p.ISO_A2_EH] = best;
  }
  const compactRings = rings.flatMap((points, i) => {
    // Keep every enclave hole visible in the full guide (including Andorra).
    const preserveHole = holeFlags[i] && ringArea(simplifiedRing(points, 0.3)) >= minimumRingArea;
    if (ringArea(points) < 2 && !protectedRings.has(i) && !preserveHole) return [];
    let simplified = simplifiedRing(points, 0.8);
    if (ringArea(simplified) < minimumRingArea) simplified = simplifiedRing(points, 0.3);
    return ringArea(simplified) >= minimumRingArea ? [simplified] : [];
  });
  const compactPath = ringsPath(compactRings);
  const anchor = projection([15,51]), label = projection([-2,76]);
  const result = {width:1000,height:520,path:svgPath,compactPath,labelX:round(label[0]),labelY:round(label[1]),anchorX:round(anchor[0]),anchorY:round(anchor[1]),memberCodes:MEMBERS,
    source:{name:'Natural Earth 1:50m Admin 0 Countries',version:'5.1.1',url:SOURCE_URL,revision:REVISION,sha256:HASH,license:'Public domain',
      membershipUrl:'https://european-union.europa.eu/principles-countries-history/eu-countries_en',membershipYear:2026,
      projection:'Natural Earth I',method:'Shared source boundaries dissolved before projection; overlay simplification only',simplificationTolerance:0.3,coordinateDecimals:1,
      minimumRingArea,sharedSegments:built.shared,sourceRingCount:rings.length,ringCount:outlineRings.length,
      compact:{simplificationTolerance:0.8,minimumRingArea:2,preservedMemberMainlands:MEMBERS,memberSourceRings:memberRings,ringCount:compactRings.length}}};
  await fs.writeFile(path.join(__dirname,'eu-geometry.json'),JSON.stringify(result)+'\n');
  console.log(`EU guide: ${eu.length} members; ${built.shared} shared segments removed; ${outlineRings.length} full / ${compactRings.length} compact rings; ${svgPath.length} / ${compactPath.length} path characters`);
}
main().catch(error => {console.error(error);process.exitCode=1;});
