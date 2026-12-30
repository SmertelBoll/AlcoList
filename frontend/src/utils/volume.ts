// "750 ml", "4.5 l". `scale`: the largest of the numbers shown together, so all of them get its unit.
export const formatVolume = (ml: number, lang: string, t: (key: string) => string, scale = ml) => {
  if (scale < 1000) return `${Math.round(ml)} ${t("entry.ml")}`;
  const litres = ml / 1000;
  const digits = litres >= 100 ? 0 : 1;
  let text: string;
  try {
    text = litres.toLocaleString(lang, { maximumFractionDigits: digits });
  } catch {
    text = String(Number(litres.toFixed(digits)));
  }
  return `${text} ${t("stats.litre")}`;
};
