<template>
  <div class="cocina">
    <header class="cocina__header">
      <div class="cocina__titulos">
        <h1>Cocina</h1>
        <!-- Quien tiene varias sucursales elige cuál ver -->
        <div v-if="sucursales.length > 1" class="cocina__sucursales">
          <button
            v-for="s in sucursales" :key="s.id"
            class="cocina__sucursal" :class="{ 'cocina__sucursal--activa': s.id === sucursalId }"
            @click="cambiarSucursal(s.id)"
          >{{ s.nombre }}</button>
        </div>
        <span v-else class="cocina__sucursal-nombre">{{ sucursalActual?.nombre }}</span>
      </div>
      <div class="cocina__derecha">
        <span class="cocina__contador">
          {{ pedidosCocina.length }} pedido{{ pedidosCocina.length !== 1 ? 's' : '' }}
        </span>
        <button v-if="puedeVender" class="cocina__nav" @click="router.push('/pos')">Ir al POS</button>
        <button v-else class="cocina__nav" @click="salir">Salir</button>
      </div>
    </header>

    <p v-if="!usaCocina" class="cocina__aviso">
      {{ sucursalActual?.nombre }} está configurada sin pantalla de cocina: los pedidos se marcan listos desde caja.
    </p>

    <div v-if="!pedidosCocina.length" class="cocina__vacio">
      <p>No hay pedidos pendientes 🎉</p>
    </div>

    <div v-else class="cocina__grid">
      <div
        v-for="pedido in pedidosCocina"
        :key="pedido.id"
        class="ticket"
        :class="'ticket--' + urgencia(pedido)"
        :style="{
          transform: `translateY(-${swipeOffsets[pedido.id] || 0}px)`,
          opacity: 1 - (swipeOffsets[pedido.id] || 0) / 180
        }"
        @touchstart="onTouchStart($event, pedido.id)"
        @touchmove="onTouchMove($event, pedido.id)"
        @touchend="onTouchEnd(pedido.id)"
      >
        <div class="ticket__head">
          <div class="ticket__head-izq">
            <span class="ticket__cliente">{{ pedido.cliente }}</span>
            <span v-if="tieneAlgoNuevo(pedido)" class="ticket__badge-nuevo">🆕 Se agregó algo</span>
          </div>
          <span class="ticket__tipo">{{ { local: 'Comer acá', domicilio: 'A domicilio' }[pedido.tipoOrden] || 'Para llevar' }}</span>
        </div>

        <span class="ticket__tiempo" :class="'ticket__tiempo--' + urgencia(pedido)">
          Hace {{ minutosDesde(pedido) }} min
        </span>

        <div class="ticket__productos">
          <!-- Solo lo que prepara cocina: bebidas y postres los entrega caja -->
          <div
            v-for="(prod, i) in productosDeCocina(pedido)"
            :key="i"
            class="ticket__producto"
            :class="{ 'ticket__producto--nuevo': prod.cantidadNueva > 0 }"
          >
            <span class="ticket__producto-nombre">
              {{ prod.cantidad }}x {{ prod.nombre }}
              <span v-if="prod.cantidadNueva > 0" class="producto-badge-nuevo">+{{ prod.cantidadNueva }} nuevo</span>
            </span>
            <span v-if="notaProducto(prod)" class="ticket__producto-nota">📝 {{ notaProducto(prod) }}</span>
          </div>
        </div>

        <p v-if="pedido.comentario" class="ticket__comentario">💬 {{ pedido.comentario }}</p>

        <button class="ticket__listo" @click="marcarListo(pedido.id)">
          ✓ Listo
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, reactive, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { signOut } from 'firebase/auth'
import { auth } from '../../firebase.js'
import { onSnapshot, orderBy, query, updateDoc } from 'firebase/firestore'
import { useNegocio, limpiarSesion } from '../../composables/useNegocio.js'
import { vaACocina, pedidoNecesitaCocina } from '../../utils/cocina.js'

const router = useRouter()
// Pedidos de la sucursal de esta tablet (ver composables/useNegocio.js)
const { sucursales, sucursalId, sucursalActual, usaCocina, puedeVender, elegirSucursal, colSucursal, docSucursal } = useNegocio()

function cambiarSucursal(id) {
  if (id === sucursalId.value) return
  elegirSucursal(id)
  window.location.reload()
}

async function salir() {
  try { await signOut(auth) } finally {
    limpiarSesion()
    router.replace('/login')
  }
}

const pedidos = ref([])
let unsubscribe = null

// ── Reloj para el indicador de tiempo (se recalcula cada 15s) ──
const ahora = ref(Date.now())
let intervaloReloj = null

onMounted(() => {
  const q = query(colSucursal('pedidos'), orderBy('fecha', 'asc'))
  unsubscribe = onSnapshot(q, (snap) => {
    pedidos.value = snap.docs.map(d => ({ id: d.id, ...d.data() }))
  })
  intervaloReloj = setInterval(() => { ahora.value = Date.now() }, 15000)
})

onUnmounted(() => {
  if (unsubscribe) unsubscribe()
  clearInterval(intervaloReloj)
})

// Pedidos que la cocina todavía tiene que preparar, del más viejo al más nuevo
// (mismos estados que ya usa el botón "Listo" en Activos). Los pedidos de
// solo bebidas/postres no aparecen: esos los despacha caja directo.
const pedidosCocina = computed(() =>
  pedidos.value.filter(p =>
    (p.estado === 'nuevo' || p.estado === 'guardado') && pedidoNecesitaCocina(p)
  )
)

// Productos del ticket que cocina tiene que preparar (sin bebidas/postres).
// Solo se ocultan en pantalla: el pedido en Firebase queda completo.
function productosDeCocina(pedido) {
  return (pedido.productos || []).filter(vaACocina)
}

function minutosDesde(pedido) {
  if (!pedido.fecha?.toDate) return 0
  return Math.max(0, Math.floor((ahora.value - pedido.fecha.toDate().getTime()) / 60000))
}

// Umbrales de urgencia en minutos — ajustalos según qué tan rápido se mueva tu cocina
const UMBRAL_ALERTA = 5
const UMBRAL_CRITICO = 12

function urgencia(pedido) {
  const m = minutosDesde(pedido)
  if (m >= UMBRAL_CRITICO) return 'critico'
  if (m >= UMBRAL_ALERTA) return 'alerta'
  return 'normal'
}

function notaProducto(prod) {
  const partes = []
  if (prod.extras?.length) {
    partes.push(
      prod.extras.map(e => (e.cantidad > 1 ? `${e.cantidad}x ${e.nombre}` : e.nombre)).join(', ')
    )
  }
  if (prod.comentario) partes.push(prod.comentario)
  return partes.join(' · ')
}

// ¿Este pedido tiene algo recién agregado después de que ya se había
// marcado "listo" una vez? (ver cantidadNueva, que se calcula en POS.vue
// al editar un pedido que cocina ya había terminado)
function tieneAlgoNuevo(pedido) {
  return (pedido.productos || []).some(p => p.cantidadNueva > 0)
}

// Misma acción que el botón "Listo" de Activos: cambia el estado en
// Firestore y, de paso, limpia las marcas de "cantidadNueva" — así, si
// más tarde se vuelve a agregar algo a este mismo pedido, solo se
// resalta lo que sea nuevo DESDE AHORA, no lo de la vez anterior.
function marcarListo(id) {
  const pedido = pedidos.value.find(p => p.id === id)
  const productosLimpios = (pedido?.productos || []).map(p => {
    const { cantidadNueva, ...resto } = p
    return resto
  })
  // Sin await: el ticket sale de la pantalla al instante y el cambio se
  // manda al servidor por detrás (si no hay internet, queda en cola).
  updateDoc(docSucursal('pedidos', id), { estado: 'listo', productos: productosLimpios })
    .catch(e => console.error('No se pudo marcar como listo:', e))
}

// ── Deslizar hacia arriba para marcar listo (además del botón) ──
const swipeOffsets = reactive({})
const swipeStartY = reactive({})

function onTouchStart(e, id) {
  swipeStartY[id] = e.touches[0].clientY
}
function onTouchMove(e, id) {
  if (swipeStartY[id] == null) return
  const delta = swipeStartY[id] - e.touches[0].clientY
  swipeOffsets[id] = Math.max(0, Math.min(delta, 100))
}
function onTouchEnd(id) {
  if ((swipeOffsets[id] || 0) > 70) marcarListo(id)
  swipeStartY[id] = null
  swipeOffsets[id] = 0
}
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap');

/* Neutraliza la tipografía global (Amatic SC / 24px en *) solo dentro de esta pantalla,
   igual que ya hacemos en POSPage.vue — sin tocar el archivo global. */
.cocina, .cocina * { font-family: 'Plus Jakarta Sans', sans-serif !important; }

.cocina {
  min-height: 100vh;
  background: #fdf8f2;
  padding: 20px;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.cocina__header {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 20px;
}
.cocina__header h1 { font-size: 24px; font-weight: 800; color: #2c1a0e; margin: 0; }
.cocina__header { gap: 12px; flex-wrap: wrap; }
.cocina__titulos { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.cocina__sucursal-nombre { font-size: 15px; font-weight: 700; color: #8a7362; }
.cocina__sucursales { display: flex; gap: 4px; padding: 4px; background: #efe7de; border-radius: 12px; }
.cocina__sucursal {
  height: 34px; padding: 0 12px; border: none; border-radius: 9px; cursor: pointer;
  background: transparent; color: #8a7362; font-size: 13.5px; font-weight: 700;
}
.cocina__sucursal--activa { background: #ffffff; color: #2c1a0e; box-shadow: 0 1px 3px rgba(44,26,14,0.12); }
.cocina__derecha { display: flex; align-items: center; gap: 8px; }
.cocina__aviso {
  margin: 0 0 16px; padding: 12px 16px; border-radius: 12px;
  background: #fdf3e1; color: #8a5a00; font-size: 14px; font-weight: 600;
}
.cocina__nav {
  height: 36px; padding: 0 14px; border-radius: 999px; cursor: pointer;
  border: 1.5px solid #f0e4d8; background: #2c1a0e; color: #ffffff; font-size: 13.5px; font-weight: 700;
}
.cocina__contador {
  font-size: 14px; font-weight: 700; color: #8a7362;
  background: white; border: 1.5px solid #f0e4d8; padding: 6px 14px; border-radius: 999px;
}

.cocina__vacio {
  display: flex; align-items: center; justify-content: center;
  height: 60vh; color: #b3a394; font-size: 18px; font-weight: 600;
}

.cocina__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.ticket {
  background: white; border-radius: 18px; padding: 18px;
  border-left: 6px solid #3aa65a;
  box-shadow: 0 2px 10px rgba(44,26,14,0.06);
  display: flex; flex-direction: column; gap: 12px;
  transition: transform 0.1s, opacity 0.1s;
  touch-action: pan-y;
}
.ticket--alerta { border-left-color: #e8a521; }
.ticket--critico { border-left-color: #cc0000; }

.ticket__head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ticket__head-izq { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ticket__cliente { font-size: 18px; font-weight: 800; color: #2c1a0e; }
.ticket__tipo {
  font-size: 11.5px; font-weight: 700; color: #8a7362;
  background: #f7efe6; padding: 4px 10px; border-radius: 999px; white-space: nowrap;
}
.ticket__badge-nuevo {
  font-size: 11px; font-weight: 800; color: white;
  background: #3a9bd5; padding: 4px 10px; border-radius: 999px; white-space: nowrap;
}

.ticket__tiempo {
  align-self: flex-start; font-size: 12.5px; font-weight: 800;
  padding: 4px 10px; border-radius: 999px;
  background: rgba(58,166,90,0.12); color: #2f8c4a;
}
.ticket__tiempo--alerta { background: rgba(232,165,33,0.18); color: #a86e00; }
.ticket__tiempo--critico { background: rgba(204,0,0,0.1); color: #cc0000; }

.ticket__productos { display: flex; flex-direction: column; gap: 8px; }
.ticket__producto { display: flex; flex-direction: column; gap: 2px; border-radius: 8px; }
.ticket__producto--nuevo {
  background: rgba(58,155,213,0.08);
  padding: 6px 8px;
  margin: -6px -8px;
}
.ticket__producto-nombre { font-size: 16px; font-weight: 700; color: #2c1a0e; }
.ticket__producto-nota { font-size: 13px; font-weight: 600; color: #e8621a; }
.producto-badge-nuevo {
  display: inline-block;
  margin-left: 6px;
  font-size: 11px; font-weight: 800; color: #3a9bd5;
  background: rgba(58,155,213,0.14);
  padding: 2px 8px; border-radius: 999px;
  vertical-align: middle;
}

.ticket__comentario {
  font-size: 13px; font-weight: 600; color: #8a7362; margin: 0;
  background: #f7efe6; padding: 8px 10px; border-radius: 8px;
}

.ticket__listo {
  margin-top: 4px; padding: 16px; border: none; border-radius: 12px;
  background: #2c1a0e; color: white; font-size: 16px; font-weight: 800;
  cursor: pointer;
}
.ticket__listo:active { background: #e8621a; }

@media (max-width: 680px) {
  .cocina__grid { grid-template-columns: 1fr; }
}
</style>
