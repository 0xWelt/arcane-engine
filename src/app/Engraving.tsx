/** Small typesetting ornaments shared by the frontispiece and both tables. */
export function Frame() {
  return (
    <span className="frame" aria-hidden="true">
      {[0, 1, 2, 3].map((n) => (
        <svg key={n} viewBox="0 0 60 60" fill="none" stroke="currentColor">
          <path d="M0 54V18L18 0H54M6 48V21L21 6H48M0 28Q28 28 28 0M0 39H4M39 0V4" />
          <path d="M4 4L13 6 6 13Z M13 13L26 26" />
          <path d="M26 20Q26 26 32 26Q26 26 26 32Q26 26 20 26Q26 26 26 20" fill="currentColor" />
        </svg>
      ))}
    </span>
  );
}

export function Star() {
  return (
    <svg className="star" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">
      <path d="M20 0C22 17 23 18 40 20 23 22 22 23 20 40 18 23 17 22 0 20 17 18 18 17 20 0Z" />
      <path d="M9 9L20 17 31 9 23 20 31 31 20 23 9 31 17 20Z" opacity=".58" />
    </svg>
  );
}

export function Arrow() {
  return (
    <svg className="arrow" viewBox="0 0 40 16" aria-hidden="true" fill="none" stroke="currentColor">
      <path d="M0 8H38Q30 6 28 1M38 8Q30 10 28 15" />
    </svg>
  );
}

export function Atmosphere() {
  return (
    <span className="dust" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <i
          key={i}
          style={{
            left: 6 + ((i * 43) % 89) + '%',
            top: 12 + ((i * 17) % 74) + '%',
            animationDelay: -i * 1.7 + 's',
            animationDuration: 7 + (i % 6) + 's',
          }}
        />
      ))}
    </span>
  );
}

export function Scene({ id }: { id: string }) {
  return (
    <div className="scene" aria-hidden="true">
      <img src={`${import.meta.env.BASE_URL}ritual/${id}.webp`} alt="" fetchPriority="high" />
      <span className="halo" />
      <span className="orbit">
        <Star />
      </span>
      <span className="ripple">
        {[0, 1, 2, 3, 4].map((n) => (
          <i key={n} style={{ top: n * 19 + '%', animationDelay: -n * 1.3 + 's' }} />
        ))}
      </span>
    </div>
  );
}
