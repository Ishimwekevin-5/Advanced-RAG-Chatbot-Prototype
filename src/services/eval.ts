/**
 * Simple implementation of BLEU and ROUGE-L for evaluation
 */

export interface EvalMetrics {
  bleu: number;
  rougeL: number;
}

function getNGrams(text: string, n: number): Set<string> {
  const words = text.toLowerCase().split(/\W+/).filter(Boolean);
  const ngrams = new Set<string>();
  for (let i = 0; i <= words.length - n; i++) {
    ngrams.add(words.slice(i, i + n).join(" "));
  }
  return ngrams;
}

export function calculateBLEU(reference: string, candidate: string): number {
  if (!reference || !candidate) return 0;
  
  const ref1 = getNGrams(reference, 1);
  const cand1 = getNGrams(candidate, 1);
  
  let matches = 0;
  cand1.forEach(gram => {
    if (ref1.has(gram)) matches++;
  });
  
  return cand1.size > 0 ? matches / cand1.size : 0;
}

export function calculateROUGEL(reference: string, candidate: string): number {
  if (!reference || !candidate) return 0;
  
  const refWords = reference.toLowerCase().split(/\W+/).filter(Boolean);
  const candWords = candidate.toLowerCase().split(/\W+/).filter(Boolean);
  
  const lcs = (a: string[], b: string[]): number => {
    const matrix = Array(a.length + 1).fill(0).map(() => Array(b.length + 1).fill(0));
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        if (a[i - 1] === b[j - 1]) {
          matrix[i][j] = matrix[i - 1][j - 1] + 1;
        } else {
          matrix[i][j] = Math.max(matrix[i - 1][j], matrix[i][j - 1]);
        }
      }
    }
    return matrix[a.length][b.length];
  };

  const lcsLen = lcs(refWords, candWords);
  const precision = lcsLen / candWords.length;
  const recall = lcsLen / refWords.length;
  
  if (precision + recall === 0) return 0;
  return (2 * precision * recall) / (precision + recall);
}

export function evaluateResponse(reference: string, candidate: string): EvalMetrics {
  return {
    bleu: calculateBLEU(reference, candidate),
    rougeL: calculateROUGEL(reference, candidate),
  };
}
