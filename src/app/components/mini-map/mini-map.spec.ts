import { satellitePreview } from './mini-map';

describe('Satellite previews', () => {
  it('requests real Esri World Imagery satellite tiles with Web Mercator pin positions', () => {
    const kanpur = satellitePreview(26.4499, 80.3319);
    const london = satellitePreview(51.5072, -0.1276);
    expect(kanpur).not.toBeNull();
    expect(london).not.toBeNull();
    expect(new URL(kanpur!.url).host).toBe('server.arcgisonline.com');
    expect(kanpur!.url).not.toBe(london!.url);
    expect(kanpur!.x).toBeGreaterThanOrEqual(10);
    expect(kanpur!.x).toBeLessThanOrEqual(90);
    expect(kanpur!.y).toBeGreaterThanOrEqual(10);
    expect(kanpur!.y).toBeLessThanOrEqual(90);
  });

  it('handles projection limits and invalid locations', () => {
    expect(satellitePreview(91, 0)).toBeNull();
    expect(satellitePreview(0, 181)).toBeNull();
    const map = satellitePreview(0, 179.9)!;
    expect(map.x).toBeGreaterThan(50);
    expect(map.x).toBeLessThanOrEqual(90);
  });
});
