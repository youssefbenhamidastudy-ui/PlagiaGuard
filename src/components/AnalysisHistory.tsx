import { useState, Fragment } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ShieldCheck, AlertTriangle, XCircle, History, ChevronDown, Lock, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import type { User } from "@supabase/supabase-js";

const levelIcons = {
  safe:    <ShieldCheck className="w-4 h-4 text-success" />,
  warning: <AlertTriangle className="w-4 h-4 text-warning" />,
  danger:  <XCircle className="w-4 h-4 text-danger" />,
};
const levelLabels  = { safe: "Faible", warning: "Modéré", danger: "Élevé" };
const levelColors  = { safe: "border-l-success/40", warning: "border-l-warning/40", danger: "border-l-danger/40" };

interface Props { user: User | null; }

export default function AnalysisHistory({ user }: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: analyses, isLoading } = useQuery({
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

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (deletingId) return;

    const confirmed = window.confirm("Supprimer cette analyse ? Cette action est irréversible.");
    if (!confirmed) return;

    setDeletingId(id);
    try {
      const { error } = await supabase.from("analyses").delete().eq("id", id);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ["analyses"] });
      toast.success("Analyse supprimée");
      if (expandedId === id) setExpandedId(null);
    } catch (err: any) {
      toast.error("Erreur lors de la suppression : " + (err.message || "Erreur inconnue"));
    } finally {
      setDeletingId(null);
    }
  };

  if (isLoading) return null;

  if (!user) {
    return (
      <Card className="p-8 shadow-lg glass-card text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="p-3 rounded-xl bg-muted">
            <Lock className="w-5 h-5 text-muted-foreground" />
          </div>
          <p className="text-sm text-muted-foreground">Connectez-vous pour voir et sauvegarder votre historique d'analyses.</p>
        </div>
      </Card>
    );
  }

  if (!analyses?.length) return (
    <Card className="p-8 shadow-lg glass-card text-center">
      <p className="text-sm text-muted-foreground">Aucune analyse pour le moment. Lancez votre première analyse !</p>
    </Card>
  );

  return (
    <Card className="p-6 shadow-lg glass-card">
      <div className="flex items-center gap-2 mb-4">
        <History className="w-5 h-5 text-muted-foreground" />
        <h2 className="text-lg font-semibold text-foreground">Historique des analyses</h2>
        <span className="ml-auto text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
          {analyses.length} analyse{analyses.length > 1 ? "s" : ""}
        </span>
      </div>

      {/* Desktop table view */}
      <div className="overflow-auto max-h-[500px] history-scroll hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Aperçu</TableHead>
              <TableHead>Mots</TableHead>
              <TableHead>Risque</TableHead>
              <TableHead>Score</TableHead>
              <TableHead className="w-16"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {analyses.map((a) => {
              const isOpen = expandedId === a.id;
              const level = a.risk_level as keyof typeof levelIcons;
              return (
                <Fragment key={a.id}>
                  <TableRow
                    onClick={() => setExpandedId(isOpen ? null : a.id)}
                    className="cursor-pointer hover:bg-muted/40 transition-colors select-none"
                  >
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {format(new Date(a.created_at), "dd MMM yyyy HH:mm", { locale: fr })}
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground italic">
                      {a.text_content.slice(0, 60)}…
                    </TableCell>
                    <TableCell className="text-sm">{a.word_count}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        {levelIcons[level]}
                        <span className="text-sm">{levelLabels[level]}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm font-medium">{a.score}%</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <button
                          className="delete-btn"
                          onClick={(e) => handleDelete(a.id, e)}
                          disabled={deletingId === a.id}
                          title="Supprimer cette analyse"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
                      </div>
                    </TableCell>
                  </TableRow>
                  {isOpen && (
                    <TableRow>
                      <TableCell colSpan={6} className={`py-4 px-6 bg-muted/20 border-l-4 ${levelColors[level]}`}>
                        <div className="space-y-3">
                          <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">{a.text_content}</p>
                          {a.details && (a.details as string[]).length > 0 && (
                            <div className="mt-3 pt-3 border-t border-border/40">
                              <p className="text-xs font-medium text-muted-foreground mb-2">Détails de l'analyse :</p>
                              <ul className="space-y-1">
                                {(a.details as string[]).map((d, i) => (
                                  <li key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-muted-foreground/40 shrink-0" />
                                    {d}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Mobile card view */}
      <div className="sm:hidden space-y-3 max-h-[500px] overflow-auto history-scroll">
        {analyses.map((a) => {
          const isOpen = expandedId === a.id;
          const level = a.risk_level as keyof typeof levelIcons;
          return (
            <div
              key={a.id}
              className="history-mobile-card"
              onClick={() => setExpandedId(isOpen ? null : a.id)}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">
                  {format(new Date(a.created_at), "dd MMM yyyy HH:mm", { locale: fr })}
                </span>
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-semibold ${
                    level === "danger" ? "text-danger" : level === "warning" ? "text-warning" : "text-success"
                  }`}>{a.score}%</span>
                  <button
                    className="p-1 rounded text-muted-foreground hover:text-danger transition-colors"
                    onClick={(e) => handleDelete(a.id, e)}
                    disabled={deletingId === a.id}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-sm text-muted-foreground italic truncate mb-2">
                {a.text_content.slice(0, 80)}…
              </p>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  {levelIcons[level]}
                  <span className="text-xs">{levelLabels[level]}</span>
                </div>
                <span className="text-xs text-muted-foreground">{a.word_count} mots</span>
              </div>
              {isOpen && (
                <div className="mt-3 pt-3 border-t border-border/40">
                  <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap">{a.text_content}</p>
                  {a.details && (a.details as string[]).length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {(a.details as string[]).map((d, i) => (
                        <li key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                          <span className="mt-1 w-1.5 h-1.5 rounded-full bg-muted-foreground/40 shrink-0" />
                          {d}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
