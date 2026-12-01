// ── Cobros de un turno ──
// Lista de lo que se cobró en el turno, pedido por pedido. Sirve para
// revisar la caja cuando no cuadra: muestra cada cobro, marca los que
// parecen repetidos y aparte los pedidos cancelados que se habían cobrado
// (esos no cuentan en la caja: si el dinero no se devolvió, sobra).

function aFecha(f) {
  if (f?.toDate) return f.toDate()
  if (f instanceof Date) return f
  return null
}

export function efectivoDe(p) {
  if (p.totalEfectivo != null) return Number(p.totalEfectivo) || 0
  return p.metodoPago === 'efectivo' ? Number(p.montoPagado) || 0 : 0
}
export function tarjetaDe(p) {
  if (p.totalTarjeta != null) return Number(p.totalTarjeta) || 0
  return p.metodoPago === 'tarjeta' ? Number(p.montoPagado) || 0 : 0
}

const productosClave = p => (p.productos || [])
  .map(x => `${x.nombre}x${x.cantidad}`).sort().join('|')

// pedidos: los del turno (incluidos cancelados)
export function cobrosDelTurno(pedidos) {
  const cobrados = pedidos
    .map(p => ({
      id: p.id,
      numero: p.numero || null,
      cliente: p.cliente || 'Sin nombre',
      fecha: aFecha(p.fecha),
      efectivo: efectivoDe(p),
      tarjeta: tarjetaDe(p),
      total: Number(p.total) || 0,
      cancelado: p.estado === 'cancelado',
      clave: productosClave(p)
    }))
    .filter(c => c.efectivo + c.tarjeta > 0)
    .sort((a, b) => (a.fecha || 0) - (b.fecha || 0))

  const validos = cobrados.filter(c => !c.cancelado)

  // ¿Parece repetido? Mismos productos y mismo total que otro cobro hecho
  // a menos de 15 minutos (típico de un pedido guardado dos veces)
  for (const c of validos) {
    c.posibleRepetido = validos.some(o => o !== c &&
      o.clave === c.clave && o.total === c.total &&
      c.fecha && o.fecha && Math.abs(c.fecha - o.fecha) <= 15 * 60 * 1000)
  }

  return {
    cobros: validos,
    canceladosConPago: cobrados.filter(c => c.cancelado),
    totalEfectivo: validos.reduce((s, c) => s + c.efectivo, 0),
    totalTarjeta: validos.reduce((s, c) => s + c.tarjeta, 0)
  }
}

// Versión corta para guardar en el cierre del turno (historial)
export function cobrosParaGuardar(pedidos) {
  const { cobros, canceladosConPago } = cobrosDelTurno(pedidos)
  const corto = c => ({
    numero: c.numero, cliente: c.cliente,
    hora: c.fecha ? c.fecha.toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' }) : '',
    efectivo: c.efectivo, tarjeta: c.tarjeta
  })
  return {
    cobros: cobros.map(c => ({ ...corto(c), ...(c.posibleRepetido ? { posibleRepetido: true } : {}) })),
    canceladosConPago: canceladosConPago.map(corto)
  }
}
