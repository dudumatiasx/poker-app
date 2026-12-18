// Format check only. Preserve leading zeros, the country prefix and email casing.
export function validPixKey(input: string) {
  const value = input.trim();
  if (!value || value.length > 128 || /[\p{Cc}\p{Cf}]/u.test(value)) return false;
  return (
    /^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/.test(value) ||
    /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value) ||
    (/^\+?[\d ()./-]+$/.test(value) && /^\d{10,14}$/.test(value.replace(/\D/g, '')))
  );
}
