/**
 * Browser-side real Neural Transformer AI Detector (ONNX Runtime WebAssembly).
 *
 * Loads `@huggingface/transformers@3.5.1` dynamically at runtime from jsDelivr CDN
 * (so Next.js / Netlify Functions NEVER bundle native `onnxruntime-node` binaries),
 * and runs the pretrained MIT-licensed 125M-parameter RoBERTa classifier:
 *   `onnx-community/tmr-ai-text-detector-ONNX` (base: Oxidane/tmr-ai-text-detector,
 *   RAID Benchmark 99.28%–99.85% AUROC, id2label: { "0": "human", "1": "ai" }).
 *
 * Weights (~125 MB INT8 `q8`) are cached persistently in the browser CacheStorage API
 * after first load. If offline, blocked by network policy, or timed out, returns `null`
 * gracefully so the deterministic v3 linguistic engine completes without error.
 */

export const NEURAL_AI_MODEL_ID = "onnx-community/tmr-ai-text-detector-ONNX";
export const SECONDARY_NEURAL_AI_MODEL_ID =
  "onnx-community/e5-small-lora-ai-generated-detector-ONNX";
export const TRANSFORMERS_CDN_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/dist/transformers.min.js";

export type NeuralAiProgressCallback = (message: string) => void;

export interface NeuralWindowScorerResult {
  /** Probability in [0, 1] that each input text window is AI-generated, or null if skipped/failed */
  probs: Array<number | null>;
  modelId: string;
  usedNeural: boolean;
}

export type NeuralWindowScorer = (
  texts: string[],
  onProgress?: NeuralAiProgressCallback
) => Promise<NeuralWindowScorerResult>;

export interface ClassificationOutputItem {
  label?: string;
  score?: number;
}

export type TextClassificationPipelineLike = (
  input: string | string[],
  options?: Record<string, unknown>
) => Promise<ClassificationOutputItem | ClassificationOutputItem[] | ClassificationOutputItem[][]>;

let cachedPipelinePromise: Promise<TextClassificationPipelineLike | null> | null = null;
let cachedSecondaryPipelinePromise: Promise<TextClassificationPipelineLike | null> | null = null;
let cachedPipelineReady = false;
let lastLoadFailureAt = 0;
const RETRY_COOLDOWN_MS = 60_000;

/**
 * Calibrated Turnitin-Strict Dual-Neural Fusion:
 * Combines primary TMR-RoBERTa (125M, 99.3% RAID AUROC) with secondary E5-Small-LoRA (33M).
 * Keeps Human FPR near 0% (human texts score < 0.50 on E5 and < 0.10 on TMR), while catching
 * modern Claude/GPT-5 paragraphs that either neural architecture detects.
 */
export function fuseDualNeuralProbs(
  primaryProb: number | null,
  secondaryProb: number | null
): number | null {
  if (primaryProb === null && secondaryProb === null) return null;
  if (primaryProb === null) {
    // E5-Small-LoRA fallback only triggers on high confidence (>= 0.80) to keep Human FPR near 0%
    return secondaryProb! >= 0.80 ? secondaryProb! : Math.max(0, (secondaryProb! - 0.55) * 1.1);
  }
  if (secondaryProb === null) return primaryProb;
  // When primary TMR-RoBERTa (99.3% RAID AUROC, 1% FPR) clearly sees Human (<= 0.15), trust it!
  if (primaryProb <= 0.15) {
    return primaryProb;
  }
  if (primaryProb >= 0.55) {
    return secondaryProb >= 0.70 ? Math.max(primaryProb, secondaryProb) : primaryProb;
  }
  // Borderline zone (0.15..0.55): let E5-Small-LoRA break the tie when strongly confident (>= 0.72)
  if (secondaryProb >= 0.72) {
    return Math.min(0.95, 0.40 * primaryProb + 0.60 * secondaryProb);
  }
  return primaryProb;
}

export function createDualNeuralScorerFromPipelines(
  primaryPipe: TextClassificationPipelineLike,
  secondaryPipe: TextClassificationPipelineLike | null
): NeuralWindowScorer {
  const primaryScorer = createNeuralScorerFromPipeline(primaryPipe, NEURAL_AI_MODEL_ID);
  const secondaryScorer = secondaryPipe
    ? createNeuralScorerFromPipeline(secondaryPipe, SECONDARY_NEURAL_AI_MODEL_ID)
    : null;

  return async (texts: string[], onProgress?: NeuralAiProgressCallback) => {
    const pRes = await primaryScorer(texts, onProgress);
    if (!secondaryScorer) return pRes;
    const sRes = await secondaryScorer(texts);
    const probs = texts.map((_, i) =>
      fuseDualNeuralProbs(pRes.probs[i] ?? null, sRes.probs[i] ?? null)
    );
    return {
      probs,
      modelId: `${NEURAL_AI_MODEL_ID}+${SECONDARY_NEURAL_AI_MODEL_ID}`,
      usedNeural: pRes.usedNeural || sRes.usedNeural,
    };
  };
}

/**
 * Extract P(ai) from a Hugging Face text-classification output item or top_k list.
 * Supports TMR-RoBERTa (`"ai"` / `"human"`), RoBERTa-OpenAI (`"Fake"` / `"Real"`),
 * and generic `LABEL_1` / `LABEL_0` conventions.
 */
export function extractAiProbFromClassifierOutput(
  output: ClassificationOutputItem | ClassificationOutputItem[] | null | undefined
): number | null {
  if (!output) return null;
  const items: ClassificationOutputItem[] = Array.isArray(output) ? output : [output];
  if (items.length === 0) return null;

  let aiScore: number | null = null;
  let humanScore: number | null = null;

  for (const item of items) {
    const lbl = String(item?.label ?? "").trim().toLowerCase();
    const score = typeof item?.score === "number" && Number.isFinite(item.score) ? item.score : null;
    if (score === null) continue;

    if (
      lbl === "ai" ||
      lbl === "fake" ||
      lbl === "generated" ||
      lbl === "machine" ||
      lbl === "chatgpt" ||
      lbl === "llm" ||
      lbl === "label_1" ||
      lbl === "1"
    ) {
      aiScore = score;
    } else if (
      lbl === "human" ||
      lbl === "real" ||
      lbl === "original" ||
      lbl === "label_0" ||
      lbl === "0"
    ) {
      humanScore = score;
    }
  }

  if (aiScore !== null && humanScore !== null) {
    const sum = aiScore + humanScore;
    return sum > 0 ? Math.max(0, Math.min(1, aiScore / sum)) : Math.max(0, Math.min(1, aiScore));
  }
  if (aiScore !== null) return Math.max(0, Math.min(1, aiScore));
  if (humanScore !== null) return Math.max(0, Math.min(1, 1 - humanScore));
  return null;
}

/**
 * Truncate a passage safely to <= 340 words (~460 RoBERTa BPE tokens) so it fits
 * comfortably inside TMR-RoBERTa's 512-token position window without throwing.
 */
export function truncateForTransformerWindow(text: string, maxWords = 340): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(" ");
  return words.slice(0, maxWords).join(" ");
}

/**
 * Wraps any Transformers.js `text-classification` pipeline (Browser WASM or Node ONNX)
 * into a safe `NeuralWindowScorer` with per-window truncation and error isolation.
 */
export function createNeuralScorerFromPipeline(
  pipe: TextClassificationPipelineLike,
  modelId = NEURAL_AI_MODEL_ID
): NeuralWindowScorer {
  return async (texts: string[], onProgress?: NeuralAiProgressCallback) => {
    if (texts.length === 0) {
      return { probs: [], modelId, usedNeural: true };
    }
    const probs: Array<number | null> = new Array(texts.length).fill(null);
    let anyScored = false;

    for (let i = 0; i < texts.length; i += 1) {
      const snippet = truncateForTransformerWindow(texts[i] ?? "", 340);
      if (snippet.split(/\s+/).length < 12) {
        probs[i] = null;
        continue;
      }
      if (onProgress && (i === 0 || i % 3 === 0)) {
        onProgress(`Đang chấm AI bằng Neural Transformer (${i + 1}/${texts.length} đoạn)...`);
      }
      try {
        const raw = await pipe(snippet, { top_k: 2, truncation: true, max_length: 512 });
        const item = Array.isArray(raw) && Array.isArray(raw[0])
          ? (raw[0] as ClassificationOutputItem[])
          : (raw as ClassificationOutputItem | ClassificationOutputItem[]);
        const p = extractAiProbFromClassifierOutput(item);
        probs[i] = p;
        if (p !== null) anyScored = true;
      } catch {
        probs[i] = null;
      }
    }

    return { probs, modelId, usedNeural: anyScored };
  };
}

function isRealBrowserRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof document !== "undefined" &&
    typeof WebAssembly !== "undefined" &&
    typeof navigator !== "undefined" &&
    navigator.onLine !== false
  );
}

async function importTransformersFromCdn(): Promise<Record<string, unknown>> {
  // Native ESM dynamic import with webpackIgnore: 100% CSP-compliant (zero `new Function` / `unsafe-eval`),
  // and completely excluded from Next.js / Netlify server bundles.
  const cdnUrl: string = TRANSFORMERS_CDN_URL;
  return (await import(/* webpackIgnore: true */ cdnUrl)) as Record<string, unknown>;
}

async function loadBrowserNeuralPipeline(
  onProgress?: NeuralAiProgressCallback
): Promise<TextClassificationPipelineLike | null> {
  if (!isRealBrowserRuntime()) return null;
  if (cachedPipelinePromise) return cachedPipelinePromise;
  if (Date.now() - lastLoadFailureAt < RETRY_COOLDOWN_MS) return null;

  cachedPipelinePromise = (async () => {
    try {
      onProgress?.("Đang khởi tạo mô hình Neural AI (TMR-RoBERTa ONNX)...");
      const mod = await importTransformersFromCdn();

      const env = mod.env as Record<string, unknown> | undefined;
      if (env) {
        env.allowLocalModels = false;
        env.useBrowserCache = true;
      }

      const pipelineFn = mod.pipeline as
        | ((
            task: string,
            model: string,
            options?: Record<string, unknown>
          ) => Promise<TextClassificationPipelineLike>)
        | undefined;

      if (typeof pipelineFn !== "function") {
        throw new Error("Transformers.js pipeline loader unavailable");
      }

      const pipe = await pipelineFn("text-classification", NEURAL_AI_MODEL_ID, {
        dtype: "q8",
        progress_callback: (ev: { status?: string; progress?: number }) => {
          if (!onProgress) return;
          if (ev?.status === "progress" && typeof ev.progress === "number") {
            const pct = Math.max(1, Math.min(99, Math.round(ev.progress)));
            onProgress(`Đang tải mô hình Neural AI vào bộ nhớ trình duyệt (${pct}%)...`);
          } else if (ev?.status === "ready") {
            onProgress("Mô hình Neural AI TMR-RoBERTa đã sẵn sàng.");
          }
        },
      });

      cachedPipelineReady = true;
      return pipe;
    } catch (err) {
      if (typeof console !== "undefined") {
        console.warn("[AssignMart Neural AI] Primary ONNX load failed:", err);
      }
      lastLoadFailureAt = Date.now();
      cachedPipelinePromise = null;
      cachedPipelineReady = false;
      return null;
    }
  })();

  return cachedPipelinePromise;
}

async function loadBrowserSecondaryPipeline(): Promise<TextClassificationPipelineLike | null> {
  if (!isRealBrowserRuntime()) return null;
  if (cachedSecondaryPipelinePromise) return cachedSecondaryPipelinePromise;
  cachedSecondaryPipelinePromise = (async () => {
    try {
      const mod = await importTransformersFromCdn();
      const env = mod.env as Record<string, unknown> | undefined;
      if (env) {
        env.allowLocalModels = false;
        env.useBrowserCache = true;
      }
      const pipelineFn = mod.pipeline as
        | ((
            task: string,
            model: string,
            options?: Record<string, unknown>
          ) => Promise<TextClassificationPipelineLike>)
        | undefined;
      if (typeof pipelineFn !== "function") return null;
      return await pipelineFn("text-classification", SECONDARY_NEURAL_AI_MODEL_ID, {
        dtype: "q8",
      });
    } catch {
      cachedSecondaryPipelinePromise = null;
      return null;
    }
  })();
  return cachedSecondaryPipelinePromise;
}

export function isBrowserNeuralModelReady(): boolean {
  return cachedPipelineReady;
}

/**
 * Starts downloading & caching TMR-RoBERTa + E5-Small-LoRA in the background (e.g., when user picks
 * an English file) so both neural models are warm in CacheStorage by the time they click Scan.
 */
export function prewarmBrowserNeuralAi(): void {
  if (!isRealBrowserRuntime()) return;
  if (!cachedPipelineReady && !cachedPipelinePromise) {
    void loadBrowserNeuralPipeline();
  }
  if (!cachedSecondaryPipelinePromise) {
    void loadBrowserSecondaryPipeline();
  }
}

/**
 * Browser-safe dual-neural scorer (TMR-RoBERTa 125M + E5-Small-LoRA 33M) with bounded timeout.
 * First cold download gets up to 75s (cached permanently in CacheStorage afterwards);
 * warm inference gets 12s.
 */
export async function scoreWindowsWithBrowserNeuralAi(
  texts: string[],
  onProgress?: NeuralAiProgressCallback,
  timeoutMs?: number
): Promise<NeuralWindowScorerResult> {
  if (!isRealBrowserRuntime() || texts.length === 0) {
    return {
      probs: new Array(texts.length).fill(null),
      modelId: NEURAL_AI_MODEL_ID,
      usedNeural: false,
    };
  }

  const budget = timeoutMs ?? (cachedPipelineReady ? 12_000 : 75_000);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), budget);
  });

  try {
    const [pipe, secondaryPipe] = await Promise.all([
      Promise.race([loadBrowserNeuralPipeline(onProgress), timeoutPromise]),
      Promise.race([loadBrowserSecondaryPipeline(), new Promise<null>((r) => setTimeout(() => r(null), Math.min(budget, 25_000)))]),
    ]);
    if (timer) clearTimeout(timer);
    if (!pipe && !secondaryPipe) {
      return {
        probs: new Array(texts.length).fill(null),
        modelId: NEURAL_AI_MODEL_ID,
        usedNeural: false,
      };
    }

    const scorer = pipe
      ? createDualNeuralScorerFromPipelines(pipe, secondaryPipe)
      : createNeuralScorerFromPipeline(secondaryPipe!, SECONDARY_NEURAL_AI_MODEL_ID);
    const runBudget = Math.min(90_000, Math.max(12_000, texts.length * 1_400));
    let inferTimer: ReturnType<typeof setTimeout> | null = null;
    const inferTimeout = new Promise<NeuralWindowScorerResult>((resolve) => {
      inferTimer = setTimeout(
        () =>
          resolve({
            probs: new Array(texts.length).fill(null),
            modelId: NEURAL_AI_MODEL_ID,
            usedNeural: false,
          }),
        runBudget
      );
    });

    const result = await Promise.race([scorer(texts, onProgress), inferTimeout]);
    if (inferTimer) clearTimeout(inferTimer);
    return result;
  } catch {
    if (timer) clearTimeout(timer);
    return {
      probs: new Array(texts.length).fill(null),
      modelId: NEURAL_AI_MODEL_ID,
      usedNeural: false,
    };
  }
}
