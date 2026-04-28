import { useEffect, useRef } from "react";

interface Props { isDark: boolean; }

export default function AnimatedBackground({ isDark }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    cancelAnimationFrame(animRef.current);

    if (isDark) {
      // ── PARTICULES CONNECTÉES denses (mode sombre) ──
      const count = Math.floor((canvas.width * canvas.height) / 12000);
      const pts = Array.from({ length: Math.max(count, 60) }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.8,
        vy: (Math.random() - 0.5) * 0.8,
        r: Math.random() * 1.5 + 1,
      }));

      const draw = () => {
        // Fond sombre bleu-nuit
        ctx.fillStyle = "#060c1c";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Mettre à jour positions
        pts.forEach(p => {
          p.x += p.vx; p.y += p.vy;
          if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
          if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        });

        // Dessiner les lignes entre points proches
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            const dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < 100) {
              const alpha = (1 - d / 100) * 0.6;
              ctx.strokeStyle = `rgba(29,158,117,${alpha})`;
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.moveTo(pts[i].x, pts[i].y);
              ctx.lineTo(pts[j].x, pts[j].y);
              ctx.stroke();
            }
          }
        }

        // Dessiner les points
        pts.forEach(p => {
          ctx.fillStyle = "rgba(93,202,165,0.9)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        });

        animRef.current = requestAnimationFrame(draw);
      };
      draw();

    } else {
      // ── VAGUES FLUIDES (mode clair) ──
      let t = 0;
      const draw = () => {
        const W = canvas.width, H = canvas.height;
        ctx.clearRect(0, 0, W, H);

        // Fond blanc légèrement teinté violet
        ctx.fillStyle = "#f8f5ff";
        ctx.fillRect(0, 0, W, H);

        const waves: [string, number, number, number][] = [
          ["rgba(83,74,183,0.15)", 0, 1, 0.32],
          ["rgba(127,119,221,0.12)", 1, 1.3, 0.25],
          ["rgba(175,169,236,0.10)", 2, 0.8, 0.20],
          ["rgba(209,205,248,0.08)", 3, 1.1, 0.15],
        ];

        waves.forEach(([col, off, spd, amp]) => {
          ctx.beginPath();
          ctx.moveTo(0, H);
          for (let x = 0; x <= W; x += 4) {
            const y = H * 0.6
              + Math.sin((x / W) * Math.PI * 3 + t * spd + off) * H * amp
              + Math.sin((x / W) * Math.PI * 6 + t * 0.6 + off) * H * amp * 0.4;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(W, H);
          ctx.closePath();
          ctx.fillStyle = col;
          ctx.fill();
        });

        t += 0.007;
        animRef.current = requestAnimationFrame(draw);
      };
      draw();
    }

    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener("resize", resize);
    };
  }, [isDark]);

  return (
    <canvas
      ref={canvasRef}
      style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}
    />
  );
}
