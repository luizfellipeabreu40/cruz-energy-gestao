/** Série fictícia de 730 dias terminando em 2026-11-11, só para a demonstração. */
export const DEMO_SERIES_END = "2026-11-11";
export const DEMO_SERIES_DAYS = 730;

export function demoDailyEnergy(indexFromOldest: number): number {
  const today = DEMO_SERIES_DAYS - 1;
  if (indexFromOldest === today) return 195.72;
  if (indexFromOldest === today - 1) return 140;
  if (indexFromOldest >= today - 29 && indexFromOldest <= today - 2) return 144.84;
  if (indexFromOldest >= today - 59 && indexFromOldest <= today - 30) return 110;
  if (indexFromOldest >= today - 364) return 123.18;
  return 100;
}

export function demoGenerationSeries(): { date: string; energyKwh: number }[] {
  const end = Date.parse(`${DEMO_SERIES_END}T00:00:00Z`);
  return Array.from({ length: DEMO_SERIES_DAYS }, (_, index) => {
    const date = new Date(end - (DEMO_SERIES_DAYS - 1 - index) * 86_400_000).toISOString().slice(0, 10);
    return { date, energyKwh: demoDailyEnergy(index) };
  });
}

/** Variação percentual da janela recente contra a janela anterior do mesmo tamanho. */
export function periodChange(points: { date: string; energyKwh: number }[], days: number): number | null {
  if (!points.length || days < 1) return null;
  const end = points.reduce((max, point) => (point.date > max ? point.date : max), points[0].date);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  const sum = (olderDays: number, newerDays: number) => {
    const from = endMs - olderDays * 86_400_000;
    const to = endMs - newerDays * 86_400_000;
    return points.reduce((total, point) => {
      const ms = Date.parse(`${point.date.slice(0, 10)}T00:00:00Z`);
      return ms > from && ms <= to ? total + point.energyKwh : total;
    }, 0);
  };
  const current = sum(days, 0);
  const previous = sum(days * 2, days);
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}
