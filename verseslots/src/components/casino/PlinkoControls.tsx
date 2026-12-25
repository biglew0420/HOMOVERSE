import { PLINKO_RISKS, PLINKO_ROWS, type PlinkoRisk, type PlinkoRows } from '@sweep';

export function PlinkoControls({
  rows,
  risk,
  onRows,
  onRisk,
}: {
  rows: PlinkoRows;
  risk: PlinkoRisk;
  onRows: (rows: PlinkoRows) => void;
  onRisk: (risk: PlinkoRisk) => void;
}) {
  return (
    <div className="plinko-controls" data-testid="plinko-controls">
      <div>
        <b>Rows</b>
        <div className="plinko-pills" role="group" aria-label="Plinko rows">
          {PLINKO_ROWS.map((value) => (
            <button key={value} type="button" data-testid={`plinko-rows-${value}`} aria-pressed={rows === value} onClick={() => onRows(value)}>{value}</button>
          ))}
        </div>
      </div>
      <div>
        <b>Risk</b>
        <div className="plinko-pills" role="group" aria-label="Plinko risk">
          {PLINKO_RISKS.map((value) => (
            <button key={value} type="button" data-testid={`plinko-risk-${value}`} aria-pressed={risk === value} onClick={() => onRisk(value)}>{value[0].toUpperCase() + value.slice(1)}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
