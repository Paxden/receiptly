// The credit line shown in the app, on the landing page and printed on every PDF.
export default function PoweredBy({ className = '' }) {
  return <p className={`powered-by ${className}`.trim()}>Powered by Quanby Nig Ltd</p>;
}
