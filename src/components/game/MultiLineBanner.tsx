/** Identical line celebration in local, CPU and online matches. */
export default function MultiLineBanner({ count }: { count: number }) {
  return <div className="multiline-overlay" role="status" aria-live="polite">
    <div className="multiline-glass" data-lines={count}>
      <span className="multiline-light" aria-hidden>✦</span>
      <span>Multi-line <strong>× {count}</strong></span>
      <span className="multiline-light" aria-hidden>✦</span>
    </div>
  </div>;
}