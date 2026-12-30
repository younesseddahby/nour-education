"use client";

/** Graphiques du tableau de bord (Recharts), couleurs pleines du système :
 *  royal = capacité/accent, émeraude = payé/présent, ambre = en attente,
 *  rose = en retard. Aucun dégradé. */
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const GRID = "#e6e1d6";
const TICK = { fontSize: 11, fill: "#667085" } as const;
const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: "1px solid #e6e1d6",
  boxShadow: "none",
  fontSize: 13,
} as const;

export function FillChart({ data }: {
  data: { name: string; inscrits: number; capacite: number }[];
}) {
  if (data.length === 0) {
    return <p className="text-sm text-muted">Aucun groupe pour l&apos;instant.</p>;
  }
  return (
    <div role="img" aria-label="Graphique du remplissage des groupes">
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: -16 }}
          barCategoryGap="28%">
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" angle={-24} textAnchor="end" interval={0} height={52}
            tick={TICK} axisLine={{ stroke: GRID }} tickLine={false} />
          <YAxis allowDecimals={false} tick={TICK} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#f7f5f0" }} />
          <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" />
          <Bar dataKey="capacite" name="Capacité" fill="#e9eefe"
            stroke="#2451e6" strokeWidth={1} radius={[6, 6, 0, 0]} />
          <Bar dataKey="inscrits" name="Inscrits" fill="#2451e6" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Ordre fixe : payé (émeraude), partiel (royal), en attente (ambre), en retard (rose). */
const PIE_COLORS = ["#0d7a55", "#2451e6", "#d98a16", "#c02b47"];

export function PaymentsChart({ data }: { data: { name: string; value: number }[] }) {
  const filtered = data
    .map((d, i) => ({ ...d, color: PIE_COLORS[i % PIE_COLORS.length] }))
    .filter((d) => d.value > 0);
  if (filtered.length === 0) {
    return <p className="text-sm text-muted">Aucun paiement suivi pour l&apos;instant.</p>;
  }
  return (
    <div role="img" aria-label="Graphique des paiements suivis">
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie data={filtered} dataKey="value" nameKey="name"
            innerRadius={58} outerRadius={92} paddingAngle={2}
            stroke="#ffffff" strokeWidth={2}
            label={(p: { name?: string }) => p.name ?? ""}>
            {filtered.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip contentStyle={TOOLTIP_STYLE}
            formatter={(v: number) => [
              `${v.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} DH`,
              "",
            ]} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
