import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { GitCompareArrows, ShieldCheck, AlertTriangle, XCircle } from "lucide-react";
import AnimatedCounter from "@/components/AnimatedCounter";

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\sàâäéèêëïîôùûüÿçœæ]/g, " ")
    .split(/\s+/)
    .filter(w => w.length > 2);
}

function getNGrams(words: string[], n: number): Set<string> {
  const grams = new Set<string>();
  for (let i = 0; i <= words.length - n; i++) {
    grams.add(words.slice(i, i + n).join(" "));
  }
  return grams;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  const intersection = new Set([...a].filter(x => b.has(x)));
  const union = new Set([...a, ...b]);
  if (union.size === 0) return 0;
  return (intersection.size / union.size) * 100;
}

function computeSimilarity(textA: string, textB: string): { score: number; details: string[] } {
  const wordsA = tokenize(textA);
  const wordsB = tokenize(textB);

  if (wordsA.length < 5 || wordsB.length < 5) {
    return { score: 0, details: ["Les textes sont trop courts pour une analyse fiable."] };
  }

  // Compute Jaccard on bigrams and trigrams
  const bigramsA = getNGrams(wordsA, 2);
  const bigramsB = getNGrams(wordsB, 2);
  const trigramsA = getNGrams(wordsA, 3);
  const trigramsB = getNGrams(wordsB, 3);

  const bigramSim = jaccardSimilarity(bigramsA, bigramsB);
  const trigramSim = jaccardSimilarity(trigramsA, trigramsB);

  // Word overlap
  const setA = new Set(wordsA);
  const setB = new Set(wordsB);
  const wordOverlap = jaccardSimilarity(setA, setB);

  // Weighted average
  const score = Math.round(wordOverlap * 0.3 + bigramSim * 0.4 + trigramSim * 0.3);

  const details: string[] = [];
  details.push(`Vocabulaire commun : ${Math.round(wordOverlap)}%`);
  details.push(`Similarité bigrammes : ${Math.round(bigramSim)}%`);
  details.push(`Similarité trigrammes : ${Math.round(trigramSim)}%`);
  details.push(`Texte A : ${wordsA.length} mots | Texte B : ${wordsB.length} mots`);

  return { score: Math.min(score, 100), details };
}

export default function TextComparer() {
  const [textA, setTextA] = useState("");
  const [textB, setTextB] = useState("");
  const [result, setResult] = useState<{ score: number; details: string[] } | null>(null);

  const handleCompare = () => {
    if (!textA.trim() || !textB.trim()) return;
    setResult(computeSimilarity(textA, textB));
  };

  const getLevel = (score: number) => {
    if (score > 60) return "danger";
    if (score > 30) return "warning";
    return "safe";
  };

  const levelConfig = {
    safe: { icon: ShieldCheck, colorClass: "text-success", bgClass: "bg-success/10", progressClass: "[&>div]:bg-success" },
    warning: { icon: AlertTriangle, colorClass: "text-warning", bgClass: "bg-warning/10", progressClass: "[&>div]:bg-warning" },
    danger: { icon: XCircle, colorClass: "text-danger", bgClass: "bg-danger/10", progressClass: "[&>div]:bg-danger" },
  };

  const level = result ? getLevel(result.score) : null;
  const config = level ? levelConfig[level] : null;
  const Icon = config?.icon;

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-6">
      <Card className="p-6 shadow-lg glass-card">
        <div className="flex items-center gap-2 mb-4">
          <GitCompareArrows className="w-5 h-5" style={{ color: "hsl(var(--primary))" }} />
          <h2 className="text-base font-semibold text-foreground">Comparaison de textes</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Comparez deux textes pour détecter les similarités (analyse locale, sans IA).
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Texte A</label>
            <Textarea
              value={textA}
              onChange={e => setTextA(e.target.value)}
              placeholder="Collez le premier texte…"
              className="min-h-[140px] resize-y text-sm"
            />
            <span className="text-xs text-muted-foreground mt-1 block">
              {textA.trim().split(/\s+/).filter(Boolean).length} mots
            </span>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Texte B</label>
            <Textarea
              value={textB}
              onChange={e => setTextB(e.target.value)}
              placeholder="Collez le second texte…"
              className="min-h-[140px] resize-y text-sm"
            />
            <span className="text-xs text-muted-foreground mt-1 block">
              {textB.trim().split(/\s+/).filter(Boolean).length} mots
            </span>
          </div>
        </div>

        <Button
          onClick={handleCompare}
          disabled={!textA.trim() || !textB.trim()}
          className="w-full gradient-btn gap-2"
          size="lg"
        >
          <GitCompareArrows className="w-4 h-4" />
          Comparer
        </Button>
      </Card>

      {result && config && Icon && (
        <Card className="p-6 shadow-lg glass-card animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="flex items-start gap-4 mb-5">
            <div className={`p-3 rounded-xl ${config.bgClass}`}>
              <Icon className={`w-6 h-6 ${config.colorClass}`} />
            </div>
            <div className="flex-1">
              <h3 className={`text-lg font-semibold ${config.colorClass}`}>
                Similarité : <AnimatedCounter value={result.score} />
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                {result.score > 60
                  ? "Les textes sont très similaires."
                  : result.score > 30
                  ? "Des similarités notables ont été détectées."
                  : "Les textes semblent différents."}
              </p>
            </div>
          </div>

          <Progress value={result.score} className={`h-2 mb-5 ${config.progressClass}`} />

          <ul className="space-y-2">
            {result.details.map((detail, i) => (
              <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-muted-foreground/40 shrink-0" />
                {detail}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
