// ── Dinero en efectivo ──

// Billetes de Guatemala que normalmente entrega un cliente
const BILLETES = [5, 10, 20, 50, 100, 200]

// Redondea a centavos (evita cosas como 16.666666)
export function redondear(monto) {
  return Math.round((Number(monto) || 0) * 100) / 100
}

// Montos con los que probablemente va a pagar el cliente: el exacto y el
// siguiente múltiplo de cada billete. Ej. Q33 → 33, 35, 40, 50, 100.
export function sugerenciasEfectivo(monto, cuantas = 5) {
  const m = redondear(monto)
  if (m <= 0) return []
  const montos = new Set([m])
  for (const b of BILLETES) montos.add(Math.ceil(m / b) * b)
  return [...montos].filter(v => v >= m).sort((a, b) => a - b).slice(0, cuantas)
}
