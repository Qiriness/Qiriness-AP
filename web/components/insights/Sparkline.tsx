import styles from "./Sparkline.module.css";

/**
 * The recent shape of a KPI, beside its figure: a 2px line, the last point
 * marked. No axis and no hover — the tile's number is the reading; this only
 * says « rising » or « falling ». The title names what the points are.
 * Server-renderable.
 */
export function Sparkline({
  values,
  title,
  width = 84,
  height = 28,
}: {
  values: number[];
  title: string;
  width?: number;
  height?: number;
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = 3;
  const x = (i: number) => pad + (i / (values.length - 1)) * (width - pad * 2);
  const y = (v: number) => (max === min ? height / 2 : pad + ((max - v) / (max - min)) * (height - pad * 2));
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const last = values.length - 1;
  return (
    <svg className={styles.spark} width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
      <title>{title}</title>
      <path d={d} className={styles.line} />
      <circle cx={x(last)} cy={y(values[last])} r={2.75} className={styles.dot} />
    </svg>
  );
}
