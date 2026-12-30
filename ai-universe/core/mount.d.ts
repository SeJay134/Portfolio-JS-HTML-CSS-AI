export interface Universe {
  select(name: string | null): void;
  setCovered(value: boolean): void;
  toggleMotion(): void;
  dispose(): void;
}
export function mountUniverse(host: HTMLElement, options: {
  embedded: boolean;
  onMotionChange(paused: boolean): void;
  onSelectionChange(name: string | null): void;
}): Promise<Universe>;
