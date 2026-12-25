export function GameArt({
  title,
  emblem,
  accent,
  foil,
  bonus,
  kind,
}: {
  title: string;
  emblem: string;
  accent: string;
  foil: string;
  bonus?: boolean;
  kind?: string;
}) {
  return (
    <div className="game-art" data-testid="game-art" style={{ ['--art-accent' as string]: accent, ['--art-foil' as string]: foil }}>
      <div className="game-art-slot" aria-hidden>
        <span className="game-art-emblem">{emblem}</span>
      </div>
      <div className="game-art-copy">
        {kind && <span className="game-art-kind">{kind}</span>}
        <strong>{title}</strong>
        {bonus && <span className="bonus-badge" data-testid="bonus-badge">BONUS</span>}
      </div>
    </div>
  );
}
