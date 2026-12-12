export function formatToday(date = new Date()): string {
  const text = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}
