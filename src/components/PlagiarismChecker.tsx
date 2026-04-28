import { useState, useRef, useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Search, ShieldCheck, AlertTriangle, XCircle, Lock, BookOpen,
  Upload, FileText, X, Download, Copy, Check, LogIn
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { documentsReference } from "@/data/documents";
import { toast } from "sonner";
import AnimatedCounter from "@/components/AnimatedCounter";
import type { User } from "@supabase/supabase-js";

type Result = {
  score: number;
  level: "safe" | "warning" | "danger";
  message: string;
  details: string[];
  matched_sources?: { title: string; author: string; similarity: number }[];
  flagged_passages?: { text: string; source: string }[];
};

const levelConfig = {
  safe:    { icon: ShieldCheck,   colorClass: "text-success",  bgClass: "bg-success/10",  progressClass: "[&>div]:bg-success" },
  warning: { icon: AlertTriangle, colorClass: "text-warning",  bgClass: "bg-warning/10",  progressClass: "[&>div]:bg-warning" },
  danger:  { icon: XCircle,       colorClass: "text-danger",   bgClass: "bg-danger/10",   progressClass: "[&>div]:bg-danger"  },
};

const ACCEPTED_EXT = ".pdf,.docx,.doc,.txt,.md,.odt";
const MAX_CHARS = 15000;
const FREE_LIMIT = 3;
const FREE_USAGE_KEY = "plagiaguard_free_analyses";

function getFreeUsage(): number {
  return parseInt(localStorage.getItem(FREE_USAGE_KEY) || "0", 10);
}
function incrementFreeUsage(): void {
  localStorage.setItem(FREE_USAGE_KEY, String(getFreeUsage() + 1));
}

const LOADING_STEPS = [
  "Lecture du texte…",
  "Analyse linguistique…",
  "Recherche de sources…",
  "Génération du rapport…",
];

interface Props {
  user: User | null;
  onRequestAuth?: () => void;
}

export default function PlagiarismChecker({ user, onRequestAuth }: Props) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [freeUsage, setFreeUsage] = useState(getFreeUsage);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const isLimitReached = !user && freeUsage >= FREE_LIMIT;
  const remainingFree = Math.max(0, FREE_LIMIT - freeUsage);

  // ── Keyboard shortcut: Ctrl+Enter to analyze ──
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && text.trim() && !isAnalyzing) {
        e.preventDefault();
        handleAnalyze();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [text, isAnalyzing]);

  // ── Loading step progression ──
  useEffect(() => {
    if (!isAnalyzing) { setLoadingStep(0); return; }
    const interval = setInterval(() => {
      setLoadingStep(prev => Math.min(prev + 1, LOADING_STEPS.length - 1));
    }, 2000);
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  // ── File upload ──
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFile(file);

    try {
      let extracted = "";
      if (file.type === "text/plain" || file.type === "text/markdown" || file.name.endsWith(".md")) {
        extracted = await file.text();
      } else if (
        file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
        file.name.endsWith(".docx")
      ) {
        const mammoth = await import("mammoth");
        const arrayBuffer = await file.arrayBuffer();
        const res = await mammoth.extractRawText({ arrayBuffer });
        extracted = res.value;
      } else if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        const pages: string[] = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          pages.push(content.items.map((item: any) => item.str).join(" "));
        }
        extracted = pages.join("\n\n");
      } else {
        extracted = await file.text();
      }
      const trimmed = extracted.trim();
      if (trimmed.length > MAX_CHARS) {
        toast.warning(`Le texte a été tronqué à ${MAX_CHARS.toLocaleString()} caractères.`);
      }
      setText(trimmed.slice(0, MAX_CHARS));
      toast.success("Fichier importé avec succès");
    } catch (err: any) {
      toast.error("Erreur lors de la lecture du fichier.");
      console.error(err);
    }
  };

  const removeFile = () => {
    setUploadedFile(null);
    setText("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // ── Analysis ──
  const handleAnalyze = useCallback(async () => {
    if (!text.trim()) return;

    // Enforce free limit for visitors
    if (!user && getFreeUsage() >= FREE_LIMIT) {
      setFreeUsage(getFreeUsage());
      toast.error("Limite atteinte ! Connectez-vous pour continuer.");
      return;
    }

    setIsAnalyzing(true);
    setResult(null);
    setLoadingStep(0);

    try {
      const docsContext = documentsReference
        .map(d => `--- "${d.title}" (${d.author}) ---\n${d.content}`)
        .join("\n\n");

      const prompt = `Tu es un expert en détection de plagiat avec une connaissance exhaustive de TOUTES les sources existantes : livres, romans, articles Wikipedia, sites web, blogs, journaux, encyclopédies, cours académiques, forums, réseaux sociaux, et toute publication en ligne ou imprimée.

RÈGLES STRICTES :
- Si le texte est copié mot pour mot depuis n'importe quelle source (Wikipedia, site web, livre, article...), le score DOIT être entre 90 et 100.
- Si le texte est très fortement inspiré d'une source existante avec légères modifications, le score doit être entre 70 et 90.
- Si le texte ressemble à une source connue mais reformulé, le score doit être entre 40 et 70.
- Score bas (0-30) = texte clairement original et personnel.
- Tu dois détecter : extraits de Wikipedia, articles de presse, textes littéraires, contenus de sites web, cours, rapports, etc.
- Nomme toujours la source précisément (ex: "Article Wikipedia sur l'intelligence artificielle", "Harry Potter à l'école des sorciers de J.K. Rowling").
- Ne fais jamais confiance au fait que le texte semble bien écrit — un plagiat peut être parfaitement écrit.

DOCUMENTS DE RÉFÉRENCE LOCAUX :
${docsContext}

TEXTE À ANALYSER :
${text}

Analyse ce texte avec la plus grande rigueur. Réponds UNIQUEMENT en JSON valide sans aucun texte avant ou après :
{
  "score": <0-100>,
  "level": <"safe" si score < 30, "warning" si 30-60, "danger" si > 60>,
  "message": <phrase courte et précise indiquant la source si détectée>,
  "details": [<2-4 observations précises expliquant pourquoi c'est ou non du plagiat>],
  "matched_sources": [{ "title": <titre exact de la source>, "author": <auteur ou site web>, "similarity": <0-100> }],
  "flagged_passages": [{ "text": <extrait exact du texte analysé qui est plagié (max 80 caractères)>, "source": <source correspondante> }]
}`;

      const apiKey = import.meta.env.VITE_GROQ_API_KEY;
      if (!apiKey) throw new Error("Clé API Groq manquante dans le .env (VITE_GROQ_API_KEY)");

      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          max_tokens: 1200,
          temperature: 0.1,
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error?.message || `Erreur API Groq (${response.status})`);
      }

      const data = await response.json();
      const raw = data.choices[0].message.content.replace(/```json|```/g, "").trim();
      const analysis: Result = JSON.parse(raw);
      setResult(analysis);
      toast.success("Analyse terminée !");

      // Track free usage for visitors
      if (!user) {
        incrementFreeUsage();
        setFreeUsage(getFreeUsage());
      }

      if (user) {
        const words = text.trim().split(/\s+/).filter(Boolean);
        await supabase.from("analyses").insert({
          text_content: text,
          word_count: words.length,
          score: analysis.score,
          risk_level: analysis.level,
          message: analysis.message,
          details: analysis.details,
          user_id: user.id,
        });
        queryClient.invalidateQueries({ queryKey: ["analyses"] });
      }
    } catch (err: any) {
      toast.error(err.message || "Une erreur inattendue s'est produite.");
      setResult({
        score: 0, level: "safe",
        message: "Erreur lors de l'analyse.",
        details: [err.message || "Une erreur inattendue s'est produite."],
      });
    } finally {
      setIsAnalyzing(false);
    }
  }, [text, user, queryClient]);

  // ── Copy results ──
  const handleCopy = async () => {
    if (!result) return;
    const lines = [
      `PlagiaGuard — Résultat d'analyse`,
      `Score : ${result.score}% (${result.level === "safe" ? "Faible" : result.level === "warning" ? "Modéré" : "Élevé"})`,
      `Verdict : ${result.message}`,
      `\nDétails :`,
      ...result.details.map(d => `• ${d}`),
    ];
    if (result.matched_sources?.length) {
      lines.push(`\nSources :`);
      result.matched_sources.forEach(s => lines.push(`• ${s.title} (${s.author}) — ${s.similarity}%`));
    }
    await navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    toast.success("Résultats copiés !");
    setTimeout(() => setCopied(false), 2000);
  };

  // ── PDF Export ──
  const handleExportPDF = async () => {
    if (!result) return;
    setIsExporting(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();
      const margin = 18;
      const maxW = pageW - margin * 2;
      let y = 20;

      const addText = (txt: string, size: number, bold = false, color: [number,number,number] = [30,30,30]) => {
        doc.setFontSize(size);
        doc.setFont("helvetica", bold ? "bold" : "normal");
        doc.setTextColor(...color);
        const lines = doc.splitTextToSize(txt, maxW);
        doc.text(lines, margin, y);
        y += lines.length * size * 0.4 + 2;
      };

      doc.setFillColor(0, 255, 198);
      doc.rect(0, 0, pageW, 12, "F");
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(255, 255, 255);
      doc.text("PlagiaGuard — Rapport d'analyse", margin, 8);
      y = 22;

      addText(new Date().toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" }), 9, false, [120,120,120]);
      y += 2;

      const levelColors: Record<string, [number,number,number]> = {
        safe: [34, 197, 94], warning: [234, 179, 8], danger: [239, 68, 68],
      };
      const levelLabels: Record<string, string> = {
        safe: "✓ Faible risque", warning: "⚠ Risque modéré", danger: "✗ Risque élevé",
      };

      addText("Score de plagiat", 13, true);
      const scoreColor = levelColors[result.level];
      doc.setFillColor(...scoreColor);
      doc.roundedRect(margin, y, 50, 14, 3, 3, "F");
      doc.setFontSize(18);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(255, 255, 255);
      doc.text(`${result.score}%`, margin + 25, y + 9.5, { align: "center" });
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(levelLabels[result.level], margin + 55, y + 9);
      y += 22;

      addText("Résultat", 12, true);
      addText(result.message, 10, false, [60,60,60]);
      y += 3;

      addText("Observations", 12, true);
      result.details.forEach(d => addText(`• ${d}`, 10, false, [60,60,60]));
      y += 3;

      if (result.matched_sources?.length) {
        addText("Sources correspondantes", 12, true);
        result.matched_sources.forEach(src => {
          const c: [number,number,number] = src.similarity > 60 ? [239,68,68] : src.similarity > 30 ? [234,179,8] : [34,197,94];
          addText(`${src.title} — ${src.author}`, 10, false, [40,40,40]);
          doc.setFontSize(9);
          doc.setFont("helvetica", "italic");
          doc.setTextColor(...c);
          doc.text(`Similarité : ${src.similarity}%`, margin + 4, y);
          y += 6;
        });
        y += 2;
      }

      if (text.trim().length > 0) {
        addText("Texte analysé (extrait)", 12, true);
        const excerpt = text.trim().slice(0, 600) + (text.trim().length > 600 ? "…" : "");
        addText(excerpt, 9, false, [100,100,100]);
      }

      doc.setFillColor(245, 245, 245);
      const ph = doc.internal.pageSize.getHeight();
      doc.rect(0, ph - 12, pageW, 12, "F");
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(160, 160, 160);
      doc.text("Généré par PlagiaGuard", margin, ph - 4);
      doc.text(`Page 1`, pageW - margin, ph - 4, { align: "right" });

      doc.save(`plagiaGuard-rapport-${Date.now()}.pdf`);
      toast.success("Rapport PDF exporté !");
    } catch (err) {
      console.error("Erreur export PDF:", err);
      toast.error("Erreur lors de l'export PDF.");
    } finally {
      setIsExporting(false);
    }
  };

  // ── Highlight flagged passages ──
  const renderHighlightedText = () => {
    if (!result?.flagged_passages?.length) return null;
    let highlightedText = text;
    const parts: { text: string; flagged: boolean; source?: string }[] = [];
    const passages = result.flagged_passages
      .filter(p => p.text && p.text.length > 5)
      .sort((a, b) => {
        const idxA = highlightedText.toLowerCase().indexOf(a.text.toLowerCase());
        const idxB = highlightedText.toLowerCase().indexOf(b.text.toLowerCase());
        return idxA - idxB;
      });

    let lastIndex = 0;
    for (const passage of passages) {
      const idx = highlightedText.toLowerCase().indexOf(passage.text.toLowerCase(), lastIndex);
      if (idx === -1) continue;
      if (idx > lastIndex) {
        parts.push({ text: highlightedText.slice(lastIndex, idx), flagged: false });
      }
      parts.push({ text: highlightedText.slice(idx, idx + passage.text.length), flagged: true, source: passage.source });
      lastIndex = idx + passage.text.length;
    }
    if (lastIndex < highlightedText.length) {
      parts.push({ text: highlightedText.slice(lastIndex), flagged: false });
    }

    if (parts.length === 0) return null;

    return (
      <div className="mt-4 pt-4 border-t border-border/40">
        <p className="text-xs font-medium text-muted-foreground mb-2">Passages détectés :</p>
        <div className="highlighted-text p-3 rounded-lg bg-muted/20 max-h-[200px] overflow-auto">
          {parts.map((part, i) =>
            part.flagged ? (
              <span key={i} className={`highlight-${result.level === "danger" ? "danger" : "warning"}`} title={`Source : ${part.source}`}>
                {part.text}
              </span>
            ) : (
              <span key={i}>{part.text}</span>
            )
          )}
        </div>
      </div>
    );
  };

  const config = result ? levelConfig[result.level] : null;
  const Icon = config?.icon;

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-6">
      <Card className="p-6 shadow-lg glass-card">
        {/* File upload zone */}
        <div
          className={`upload-zone mb-4 ${isDragging ? "drag-active" : ""}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
          onDragEnter={() => setIsDragging(true)}
          onDragLeave={() => setIsDragging(false)}
          onDrop={e => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files[0];
            if (file && fileInputRef.current) {
              const dt = new DataTransfer();
              dt.items.add(file);
              fileInputRef.current.files = dt.files;
              handleFileChange({ target: fileInputRef.current } as any);
            }
          }}
        >
          <input ref={fileInputRef} type="file" accept={ACCEPTED_EXT} className="hidden" onChange={handleFileChange} />
          {uploadedFile ? (
            <div className="flex items-center gap-3 w-full">
              <FileText className="w-5 h-5 shrink-0" style={{ color: "hsl(var(--primary))" }} />
              <span className="text-sm font-medium flex-1 truncate">{uploadedFile.name}</span>
              <button onClick={e => { e.stopPropagation(); removeFile(); }} className="p-1 rounded-full hover:bg-muted transition">
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
          ) : (
            <>
              <Upload className="w-6 h-6 text-muted-foreground upload-icon" />
              <p className="text-sm text-muted-foreground text-center">
                <span className="font-medium" style={{ color: "hsl(var(--primary))" }}>Importer un fichier</span> ou glisser-déposer
              </p>
              <p className="text-xs text-muted-foreground/60">PDF, DOCX, DOC, TXT, MD, ODT</p>
            </>
          )}
        </div>

        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, MAX_CHARS))}
          placeholder="Collez ou tapez votre texte ici pour détecter un éventuel plagiat…"
          className="min-h-[160px] resize-y text-base leading-relaxed border-none shadow-none focus-visible:ring-0 p-0 placeholder:text-muted-foreground/50"
        />

        {/* Character progress bar */}
        {text.length > 0 && (
          <div className="mt-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-muted-foreground">
                {text.trim().split(/\s+/).filter(Boolean).length} mots
              </span>
              <span className={`text-xs font-medium tabular-nums ${
                text.length >= MAX_CHARS ? "text-danger" :
                text.length >= MAX_CHARS * 0.85 ? "text-warning" :
                "text-muted-foreground"
              }`}>
                {text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-muted/50 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min((text.length / MAX_CHARS) * 100, 100)}%`,
                  background: text.length >= MAX_CHARS
                    ? "hsl(var(--danger, 0 84% 60%))"
                    : text.length >= MAX_CHARS * 0.85
                    ? "hsl(var(--warning, 38 92% 50%))"
                    : "linear-gradient(90deg, #00FFC6, #00A3FF)",
                }}
              />
            </div>
          </div>
        )}

        {/* Loading steps */}
        {isAnalyzing && (
          <div className="loading-steps mt-4">
            {LOADING_STEPS.map((step, i) => (
              <div key={i} className={`loading-step ${i < loadingStep ? "done" : i === loadingStep ? "active" : ""}`}>
                <div className="loading-dot" />
                <span>{step}</span>
                {i < loadingStep && <Check className="w-3.5 h-3.5 text-success ml-auto" />}
              </div>
            ))}
          </div>
        )}

        {/* Free limit banner for visitors */}
        {isLimitReached && (
          <div className="mt-4 p-4 rounded-xl bg-primary/5 border border-primary/20 text-center space-y-3">
            <div className="flex items-center justify-center gap-2">
              <Lock className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-foreground">Limite gratuite atteinte</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Vous avez utilisé vos {FREE_LIMIT} analyses gratuites. Connectez-vous pour continuer à analyser vos textes sans limite.
            </p>
            {onRequestAuth && (
              <Button onClick={onRequestAuth} size="sm" className="gap-2 gradient-btn">
                <LogIn className="w-3.5 h-3.5" />
                Se connecter
              </Button>
            )}
          </div>
        )}

        <div className="flex items-center justify-between mt-4 pt-4 border-t border-border/40">
          <div className="flex items-center gap-3">
            {text.length === 0 && (
              <span className="text-sm text-muted-foreground/50">
                {MAX_CHARS.toLocaleString()} caractères max
              </span>
            )}
            {!user && !isLimitReached && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground/60">
                <Lock className="w-3 h-3" />
                {remainingFree} analyse{remainingFree > 1 ? "s" : ""} gratuite{remainingFree > 1 ? "s" : ""} restante{remainingFree > 1 ? "s" : ""}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="kbd hidden sm:inline-flex">Ctrl+↵</span>
            <Button
              onClick={handleAnalyze}
              disabled={!text.trim() || isAnalyzing || isLimitReached}
              size="lg"
              className="gap-2 px-6 gradient-btn"
            >
              <Search className="w-4 h-4" />
              {isAnalyzing ? "Analyse…" : "Analyser"}
            </Button>
          </div>
        </div>
      </Card>

      {result && config && Icon && (
        <Card className="p-6 shadow-lg glass-card animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="result-stagger">
            <div className="flex items-start gap-4 mb-5">
              <div className={`p-3 rounded-xl ${config.bgClass}`}>
                <Icon className={`w-6 h-6 ${config.colorClass}`} />
              </div>
              <div className="flex-1">
                <h3 className={`text-lg font-semibold ${config.colorClass}`}>{result.message}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Score de risque : <AnimatedCounter value={result.score} />
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button variant="outline" size="sm" onClick={handleCopy} className="gap-1.5 text-xs">
                  {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copié" : "Copier"}
                </Button>
                <Button variant="outline" size="sm" onClick={handleExportPDF} disabled={isExporting} className="gap-1.5 text-xs">
                  <Download className="w-3.5 h-3.5" />
                  {isExporting ? "Export…" : "PDF"}
                </Button>
              </div>
            </div>

            <Progress value={result.score} className={`h-2 mb-5 ${config.progressClass}`} />

            <ul className="space-y-2 mb-4">
              {result.details.map((detail, i) => (
                <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-muted-foreground/40 shrink-0" />
                  {detail}
                </li>
              ))}
            </ul>

            {result.matched_sources && result.matched_sources.length > 0 && (
              <div className="mt-4 pt-4 border-t border-border/40">
                <p className="text-xs font-medium text-muted-foreground mb-3 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  Sources correspondantes détectées
                </p>
                <div className="space-y-2">
                  {result.matched_sources.map((src, i) => (
                    <div key={i} className="flex items-center justify-between bg-muted/40 rounded-lg px-3 py-2">
                      <div>
                        <p className="text-sm font-medium text-foreground">{src.title}</p>
                        <p className="text-xs text-muted-foreground">{src.author}</p>
                      </div>
                      <span className={`text-sm font-semibold ${src.similarity > 60 ? "text-danger" : src.similarity > 30 ? "text-warning" : "text-success"}`}>
                        {src.similarity}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {renderHighlightedText()}
          </div>
        </Card>
      )}
    </div>
  );
}
