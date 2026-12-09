// Nota (0 a 100) numa pílula de cor única, como no histórico: o número basta,
// sem a escala de cinco cores nem o vermelho (achado H4).
export default function ScoreBadge({ score, size = 'md', className = '' }) {
  if (score === null || score === undefined || score === '') return null;
  const raw = Number(score);
  if (Number.isNaN(raw)) return null;

  const nota = Math.max(0, Math.min(100, Math.round(raw)));

  return (
    <span className={`score-pill score-${size} ${className}`.trim()} title={`Nota ${nota} de 100`}>
      {nota}
    </span>
  );
}
