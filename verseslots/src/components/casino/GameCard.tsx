import { thumbnailSrc } from '../../lib/thumbnails';

export function GameCard({
  slug,
  title,
  blurb,
  kind,
  testId,
  disabled,
  trim,
  glow,
  onClick,
}: {
  slug: string;
  title: string;
  blurb?: string;
  kind?: string;
  testId?: string;
  disabled?: boolean;
  trim?: string;
  glow?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="game-card"
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
      style={{ ['--slot-trim' as string]: trim ?? '#c9a45b', ['--slot-glow' as string]: glow ?? '#c9a45b' }}
    >
      <span className="game-card-art">
        <img src={thumbnailSrc(slug)} alt="" width={640} height={360} />
        <span className="game-card-pill">
          {kind && <em>{kind}</em>}
          <strong>{title}</strong>
        </span>
      </span>
      {blurb && <span className="game-card-blurb">{blurb}</span>}
    </button>
  );
}

export function GameHero({ slug, title, blurb }: { slug: string; title: string; blurb?: string }) {
  return (
    <div className="game-hero" data-testid={`hero-${slug}`}>
      <span className="game-card-art">
        <img src={thumbnailSrc(slug)} alt="" width={640} height={360} />
        <span className="game-card-pill">
          <strong>{title}</strong>
        </span>
      </span>
      {blurb && <p className="game-card-blurb">{blurb}</p>}
    </div>
  );
}
