import { describe, expect, it } from 'vitest';
import { bewegeFenster, MIN_WOCHEN } from './zeitfenster';

const start = { wochen: 12, versatz: 0 };

describe('Zeitfenster', () => {
  it('zoomt am rechten Rand, neueste Woche bleibt sichtbar', () => {
    expect(bewegeFenster(start, 1.5, 1, 1, 52)).toEqual({ wochen: 18, versatz: 0 });
    expect(bewegeFenster(start, 0.5, 1, 1, 52)).toEqual({ wochen: 6, versatz: 0 });
  });
  it('bleibt in den Grenzen', () => {
    expect(bewegeFenster(start, 100, 0.5, 0.5, 52)).toEqual({ wochen: 52, versatz: 0 });
    expect(bewegeFenster(start, 0.01, 1, 1, 52).wochen).toBe(MIN_WOCHEN);
    expect(bewegeFenster(start, 1, 0.9, 0.1, 52)).toEqual(start);
    expect(bewegeFenster({ wochen: 12, versatz: 38 }, 1, 0, 1, 52)).toEqual({ wochen: 12, versatz: 40 });
  });
  it('nach rechts wischen zeigt ältere Wochen', () => {
    expect(bewegeFenster(start, 1, 0.25, 0.75, 52)).toEqual({ wochen: 12, versatz: 6 });
  });
  it('hält beim Zoomen die Woche unter den Fingern fest', () => {
    expect(bewegeFenster({ wochen: 12, versatz: 6 }, 0.5, 0.5, 0.5, 52)).toEqual({ wochen: 6, versatz: 9 });
  });
});
