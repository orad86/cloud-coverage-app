const CENTRE = 16;
const RADIUS = 14;
const SVG = 'http://www.w3.org/2000/svg';

/** Wedge from 12 o'clock, clockwise, covering `percent` of the disc. Empty below 1%. */
export function wedgePath(percent: number): string {
  if (percent <= 0) return '';
  const top = CENTRE - RADIUS;
  if (percent >= 100) {
    const bottom = CENTRE + RADIUS;
    return `M${CENTRE} ${top}A${RADIUS} ${RADIUS} 0 1 1 ${CENTRE} ${bottom}A${RADIUS} ${RADIUS} 0 1 1 ${CENTRE} ${top}Z`;
  }
  const angle = (percent / 100) * 2 * Math.PI;
  const x = CENTRE + RADIUS * Math.sin(angle);
  const y = CENTRE - RADIUS * Math.cos(angle);
  const large = percent > 50 ? 1 : 0;
  return `M${CENTRE} ${CENTRE}L${CENTRE} ${top}A${RADIUS} ${RADIUS} 0 ${large} 1 ${x.toFixed(2)} ${y.toFixed(2)}Z`;
}

/** Cloud cover as a sky disc: a full disc is overcast. */
export function disc(percent: number): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('class', 'disc');
  svg.setAttribute('aria-hidden', 'true');

  const track = document.createElementNS(SVG, 'circle');
  track.setAttribute('class', 'disc-track');
  track.setAttribute('cx', String(CENTRE));
  track.setAttribute('cy', String(CENTRE));
  track.setAttribute('r', String(RADIUS));
  svg.append(track);

  const d = wedgePath(percent);
  if (d) {
    const wedge = document.createElementNS(SVG, 'path');
    wedge.setAttribute('class', 'disc-fill');
    wedge.setAttribute('d', d);
    svg.append(wedge);
  }
  return svg;
}
