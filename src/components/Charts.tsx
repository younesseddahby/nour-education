"use client";

/** Graphiques du tableau de bord (Recharts). */
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";

export function FillChart({ data }: { data: { name: string; inscrits: number; capacite: number }[] }) {
  if (data.length === 0) return <p className="text-sm text-ink/60">Aucun groupe pour l'instant.</p>;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 40, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" angle={-28} textAnchor="end" interval={0} tick={{ fontSize: 11 }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
        <Tooltip />
        <Bar dataKey="capacite" name="Capacité" fill="#e3f0ee" stroke="#147d74" radius={[6, 6, 0, 0]} />
        <Bar dataKey="inscrits" name="Inscrits" fill="#147d74" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

const PIE_COLORS = ["#147d74", "#e8a33d", "#c25e3a"];

export function PaymentsChart({ data }: { data: { name: string; value: number }[] }) {
  const filtered = data.filter((d) => d.value > 0);
  if (filtered.length === 0) {
    return <p className="text-sm text-ink/60">Aucun paiement suivi pour l'instant.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={filtered} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90}
          label={(p: { name?: string }) => p.name ?? ""}>
          {filtered.map((_, i) => (
            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip formatter={(v: number) => [`${v.toLocaleString("fr-FR")} (montant saisi)`, ""]} />
      </PieChart>
    </ResponsiveContainer>
  );
}
