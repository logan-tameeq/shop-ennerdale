'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="page"><h1>This page did not load</h1><p className="lead">The problem is on our side. Try again in a minute.</p><button type="button" className="main" onClick={reset}>Try again</button></main>;
}
