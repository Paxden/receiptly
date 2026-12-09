// A tiny drawing of each PDF style, so the choice is visual. Decorative: the label next to it names it.
export default function ThemeThumb({ theme }) {
  return (
    <span className={`thumb thumb-${theme}`} aria-hidden="true">
      <span className="t-head">
        <i className="t-logo" />
        <i className="t-lines" />
        <i className="t-title" />
      </span>
      <span className="t-table">
        <i /> <i /> <i />
      </span>
      <span className="t-total" />
    </span>
  );
}
