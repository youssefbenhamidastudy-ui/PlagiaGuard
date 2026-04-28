import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { TrendingUp, FileSearch, BarChart3 } from "lucide-react";
import type { User } from "@supabase/supabase-js";

interface Props { user: User | null; }

export default function StatsCard({ user }: Props) {
  const { data: analyses } = useQuery({
    queryKey: ["analyses", user?.id],
    queryFn: async () => {
      const query = supabase
        .from("analyses")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(20);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  if (!user || !analyses?.length) return null;

  const totalAnalyses = analyses.length;
  const avgScore = Math.round(analyses.reduce((sum, a) => sum + a.score, 0) / analyses.length);

  const chartData = analyses.slice(0, 10).reverse().map((a, i) => ({
    name: `#${i + 1}`,
    score: a.score,
    level: a.risk_level,
  }));

  const getBarColor = (level: string) => {
    switch (level) {
      case "safe": return "hsl(152, 60%, 42%)";
      case "warning": return "hsl(38, 92%, 50%)";
      case "danger": return "hsl(0, 72%, 51%)";
      default: return "hsl(248, 58%, 52%)";
    }
  };

  return (
    <Card className="p-6 shadow-lg glass-card">
      <div className="flex items-center gap-2 mb-4">
        <BarChart3 className="w-5 h-5 text-muted-foreground" />
        <h2 className="text-lg font-semibold text-foreground">Statistiques</h2>
        <span className="ml-auto text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
          {totalAnalyses} analyse{totalAnalyses > 1 ? "s" : ""}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="stat-box">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
            <FileSearch className="w-3.5 h-3.5" />
            Total analyses
          </div>
          <p className="text-2xl font-bold text-foreground">{totalAnalyses}</p>
        </div>
        <div className="stat-box">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
            <TrendingUp className="w-3.5 h-3.5" />
            Score moyen
          </div>
          <p className={`text-2xl font-bold ${
            avgScore > 60 ? "text-danger" : avgScore > 30 ? "text-warning" : "text-success"
          }`}>{avgScore}%</p>
        </div>
      </div>

      {chartData.length > 1 && (
        <div className="h-36">
          <p className="text-xs text-muted-foreground mb-2">Dernières analyses</p>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                axisLine={false}
                tickLine={false}
                width={30}
              />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                labelStyle={{ color: "hsl(var(--foreground))" }}
                formatter={(value: number) => [`${value}%`, "Score"]}
              />
              <Bar dataKey="score" radius={[4, 4, 0, 0]}>
                {chartData.map((entry, index) => (
                  <Cell key={index} fill={getBarColor(entry.level)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
