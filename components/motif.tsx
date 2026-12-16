export function Motif({ type }: { type: "voice" | "scribe" }) {
  return (
    <svg className="motif" viewBox="0 0 200 100" fill="none" stroke="currentColor" aria-hidden="true">
      {type === "voice" ? Array.from({ length: 24 }, (_, i) => (
        <path key={i} d={`M0 50 C45 ${50+i*5} 52 ${-74+i*4} 100 50 S155 ${50-i*5} 200 50`} />
      )) : Array.from({ length: 44 }, (_, i) => {
        const h = Math.round(3 + Math.pow(Math.sin(i*.23), 2) * (15 + 24 * Math.sin(i/44*Math.PI)) * (.6 + .4*Math.sin(i*2.3)**2));
        return <path key={i} strokeWidth="2.8" strokeLinecap="round" d={`M${3+i*4.5} ${50-h}v${h*2}`} />;
      })}
    </svg>
  );
}
