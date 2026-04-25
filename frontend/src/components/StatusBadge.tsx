type Props = {
  label: string;
  tone?: "neutral" | "good" | "warning" | "danger";
};

export function StatusBadge({ label, tone = "neutral" }: Props) {
  return <span className={`badge badge-${tone}`}>{label}</span>;
}
