/** Zero is the backward-compatible local sentinel for no entered measurement. */
export const validWeight = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n>=25 && n<=300;
export const validHeight = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n>=100 && n<=245;

export function recordedBodyValues(steps: number, weight: number, height: number, strideFactor: number) {
  return {
    bmi: validWeight(weight) && validHeight(height) ? weight/((height/100)**2) : null,
    meters: validHeight(height) ? Math.round(steps * height * strideFactor/100) : null,
    kcal: validWeight(weight) ? Math.max(0,Math.round(steps * (0.04+(weight-70)*0.00062))) : null,
  };
}
