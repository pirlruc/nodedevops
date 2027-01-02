// A card. The comment lines and the constants stand above the first JSX element,
// where the defect reports lines that ran as missed.

const EMPTY = [];

export function label(count) {
  if (count > 1) {
    return "items";
  }
  return "item";
}

export function Card({ title, rows = EMPTY }) {
  const text = `${rows.length} ${label(rows.length)}`;
  return (
    <section>
      <h1>{title}</h1>
      <p>{text}</p>
    </section>
  );
}
