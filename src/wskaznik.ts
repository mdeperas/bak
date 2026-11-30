export const ulamekPierscienia = (minelo: number, czas: number) => (czas > 0 ? Math.min(1, Math.max(0, 1 - minelo / czas)) : 0);
