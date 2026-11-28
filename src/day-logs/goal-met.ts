// PS5: meta batida = toque ou passos >= meta guardada no dia (calculado na leitura).
export const goalMet = (
  marked: boolean,
  steps: number | null,
  goal: number | null,
) => marked || (steps !== null && goal !== null && steps >= goal);
