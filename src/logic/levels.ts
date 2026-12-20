// Level-Kurve (ohne Abhängigkeiten, damit auch die App-Varianten sie nutzen können)

/** Benötigte Gesamtpunkte für ein Level: 0, 25, 75, 150, 250, … */
export function levelSchwelle(level: number): number {
  return (25 * (level - 1) * level) / 2;
}

export interface LevelInfo {
  level: number;
  /** Punkte im aktuellen Level */
  imLevel: number;
  /** Punkte von diesem bis zum nächsten Level */
  spanne: number;
  bisNaechstes: number;
}

export function levelInfo(punkte: number): LevelInfo {
  let level = 1;
  while (punkte >= levelSchwelle(level + 1)) level++;
  const start = levelSchwelle(level);
  const spanne = levelSchwelle(level + 1) - start;
  return { level, imLevel: punkte - start, spanne, bisNaechstes: levelSchwelle(level + 1) - punkte };
}

