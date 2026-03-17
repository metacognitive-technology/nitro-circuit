// Audio disabled — all functions are intentional no-ops.
export function useCarAudio() {
  return {
    start: () => {},
    update: (_speed: number, _maxSpeed: number, _braking: boolean, _boosting: boolean) => {},
    stop: () => {},
  };
}
