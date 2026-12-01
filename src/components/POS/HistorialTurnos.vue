<template>
  <div class="hist">

    <header class="hist__header">
      <button class="hist__volver" @click="router.push('/pos')">
        <svg class="hist__volver-icono" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
        <span class="hist__volver-texto">Volver al POS</span>
      </button>
      <h1 class="hist__titulo">Historial de turnos</h1>
      <div class="hist__spacer"></div>
    </header>

    <main class="hist__main">

      <!-- Sucursal (solo quien ve más de una) -->
      <div v-if="sucursales.length > 1" class="hist__filtro" role="radiogroup" aria-label="Sucursal">
        <button
          class="hist__filtro-op" :class="{ 'hist__filtro-op--activa': filtro === 'todas' }"
          role="radio" :aria-checked="filtro === 'todas'" @click="cambiarFiltro('todas')"
        >Todas</button>
        <button
          v-for="s in sucursalesColor" :key="s.id"
          class="hist__filtro-op" :class="{ 'hist__filtro-op--activa': filtro === s.id }"
          role="radio" :aria-checked="filtro === s.id" @click="cambiarFiltro(s.id)"
        >
          <span class="hist__filtro-punto" :style="{ background: s.color }"></span>{{ s.nombre }}
        </button>
      </div>

      <!-- Turnos / Gráficas -->
      <div class="hist__vistas" role="tablist">
        <button
          class="hist__vista" :class="{ 'hist__vista--activa': vista === 'turnos' }"
          role="tab" :aria-selected="vista === 'turnos'" @click="cambiarVista('turnos')"
        >Turnos</button>
        <button
          class="hist__vista" :class="{ 'hist__vista--activa': vista === 'graficas' }"
          role="tab" :aria-selected="vista === 'graficas'" @click="cambiarVista('graficas')"
        >Gráficas</button>
      </div>

      <!-- Resumen de todos los turnos cerrados -->
      <section v-if="vista === 'turnos'" class="resumen">
        <div class="resumen__card resumen__card--destacado">
          <span class="resumen__label">Total vendido</span>
          <span class="resumen__valor">Q{{ fmt(totalGeneral) }}</span>
          <span class="resumen__nota">
            {{ turnosFiltrados.length }} {{ turnosFiltrados.length === 1 ? 'turno cerrado' : 'turnos cerrados' }}
          </span>
        </div>
        <div class="resumen__card">
          <span class="resumen__label">Ventas en efectivo</span>
          <span class="resumen__valor">Q{{ fmt(totalEfectivoGeneral) }}</span>
        </div>
        <div class="resumen__card">
          <span class="resumen__label">Ventas con tarjeta</span>
          <span class="resumen__valor">Q{{ fmt(totalTarjetaGeneral) }}</span>
        </div>
        <div class="resumen__card">
          <span class="resumen__label">Gastos</span>
          <span class="resumen__valor" :class="{ 'resumen__valor--gasto': totalGastosGeneral > 0 }">
            Q{{ fmt(totalGastosGeneral) }}
          </span>
        </div>
      </section>

      <div v-if="cargando" class="hist__estado">
        <p class="hist__estado-titulo">Cargando turnos…</p>
      </div>

      <!-- Si Firebase da un error, se muestra (antes se veía como "no hay turnos") -->
      <div v-else-if="errorCarga" class="hist__estado hist__estado--error">
        <p class="hist__estado-titulo">No se pudieron cargar los turnos</p>
        <p class="hist__estado-texto">Revisa la conexión de la tablet e intenta otra vez.</p>
        <p class="hist__estado-detalle">Detalle: {{ errorCarga }}</p>
        <button class="hist__reintentar" @click="recargar">Reintentar</button>
      </div>

      <!-- Respuesta vacía de la caché de la tablet: todavía falta la del servidor -->
      <div v-else-if="turnosFiltrados.length === 0 && soloCache" class="hist__estado">
        <p class="hist__estado-titulo">Conectando con el servidor…</p>
        <p class="hist__estado-texto">Si esto no cambia en unos segundos, revisa el internet de la tablet.</p>
      </div>

      <div v-else-if="turnosFiltrados.length === 0" class="hist__estado">
        <p class="hist__estado-titulo">Aún no hay turnos cerrados</p>
        <p class="hist__estado-texto">Cuando cierres tu primer turno, su resumen aparecerá aquí.</p>
      </div>

      <template v-else>
        <p v-if="soloCache" class="hist__aviso-cache">
          Mostrando lo guardado en esta tablet; se actualiza solo cuando vuelva la conexión.
        </p>

        <GraficasVentas
          v-if="vista === 'graficas'"
          :turnos="turnosFiltrados"
          :sucursales="sucursalesColor"
          :comparar="filtro === 'todas' && sucursales.length > 1"
        />

        <template v-else>
        <h2 class="hist__seccion">Turnos cerrados</h2>

        <div class="turnos-lista">
          <article v-for="t in turnosVista" :key="t.id" class="turno">

            <!-- Fecha, horario y total -->
            <div class="turno__head">
              <div class="turno__fechas">
                <h3 class="turno__fecha">{{ formatFecha(t.fechaApertura) }}</h3>
                <span v-if="filtro === 'todas' && sucursales.length > 1" class="turno__sucursal">
                  <span class="hist__filtro-punto" :style="{ background: colorDe(t.sucursalId) }"></span>{{ nombreSucursal(t.sucursalId) }}
                </span>
                <p class="turno__horas">
                  {{ rangoHoras(t) }}
                  <span v-if="duracion(t)" class="turno__duracion">· {{ duracion(t) }}</span>
                </p>
              </div>
              <div class="turno__total">
                <span class="turno__total-label">Total vendido</span>
                <span class="turno__total-valor">Q{{ fmt(t.totalVentas || 0) }}</span>
              </div>
            </div>

            <!-- Desglose -->
            <div class="turno__stats">
              <div class="turno__stat">
                <span class="turno__stat-label">Fondo inicial</span>
                <span class="turno__stat-valor">Q{{ fmt(t.fondoInicial || 0) }}</span>
              </div>
              <div class="turno__stat">
                <span class="turno__stat-label">Ventas en efectivo</span>
                <span class="turno__stat-valor">Q{{ fmt(t.ventasEfectivo || 0) }}</span>
              </div>
              <div class="turno__stat">
                <span class="turno__stat-label">Ventas con tarjeta</span>
                <span class="turno__stat-valor">Q{{ fmt(t.ventasTarjeta || 0) }}</span>
              </div>
              <div class="turno__stat">
                <span class="turno__stat-label">Gastos</span>
                <span class="turno__stat-valor" :class="{ 'turno__stat-valor--gasto': t.gastosTotal > 0 }">
                  {{ t.gastosTotal > 0 ? `−Q${fmt(t.gastosTotal)}` : 'Q0' }}
                </span>
              </div>
              <div class="turno__stat">
                <span class="turno__stat-label">Pedidos</span>
                <span class="turno__stat-valor">{{ t.cantidadPedidos || 0 }}</span>
              </div>
            </div>

            <!-- Cuadre de caja -->
            <div class="turno__caja" :class="`turno__caja--${t.caja.tipo}`">
              <div class="turno__caja-datos">
                <span class="turno__caja-dato">
                  Debía haber <span class="turno__caja-num">Q{{ fmt(t.caja.esperado) }}</span>
                </span>
                <span class="turno__caja-dato">
                  Contado
                  <span class="turno__caja-num">{{ t.caja.contado === null ? '—' : `Q${fmt(t.caja.contado)}` }}</span>
                </span>
              </div>
              <span class="turno__caja-estado">{{ t.caja.texto }}</span>
            </div>

            <!-- Cobro por cobro (para revisar si la caja no cuadró) -->
            <div v-if="t.resumen?.cobros?.length" class="turno__gastos">
              <button class="turno__gastos-toggle" @click="toggleCobros(t.id)">
                <span class="turno__gastos-toggle-texto">
                  {{ cobrosAbiertos.has(t.id) ? 'Ocultar cobros' : `Ver cobros (${t.resumen.cobros.length})` }}
                  <template v-if="t.resumen.cobros.some(c => c.posibleRepetido)"> · hay posibles repetidos</template>
                </span>
                <svg
                  class="turno__gastos-chevron"
                  :class="{ 'turno__gastos-chevron--abierto': cobrosAbiertos.has(t.id) }"
                  viewBox="0 0 24 24" aria-hidden="true"
                ><path d="M6 9l6 6 6-6" /></svg>
              </button>
              <ul v-if="cobrosAbiertos.has(t.id)" class="turno__gastos-lista">
                <li
                  v-for="(c, i) in t.resumen.cobros" :key="i"
                  class="turno__gasto" :class="{ 'turno__gasto--repetido': c.posibleRepetido }"
                >
                  <span class="turno__gasto-concepto">
                    {{ c.numero ? `#${String(c.numero).padStart(3, '0')} · ` : '' }}{{ c.cliente }}
                    <span v-if="c.posibleRepetido" class="turno__repetido">¿Repetido?</span>
                  </span>
                  <span class="turno__gasto-hora">{{ c.hora }}</span>
                  <span class="turno__cobro-monto">
                    <template v-if="c.efectivo">Q{{ fmt(c.efectivo) }} ef.</template>
                    <template v-if="c.efectivo && c.tarjeta"> · </template>
                    <template v-if="c.tarjeta">Q{{ fmt(c.tarjeta) }} tarj.</template>
                  </span>
                </li>
                <li v-for="(c, i) in t.resumen.canceladosConPago || []" :key="`x${i}`" class="turno__gasto turno__gasto--cancelado">
                  <span class="turno__gasto-concepto">
                    {{ c.numero ? `#${String(c.numero).padStart(3, '0')} · ` : '' }}{{ c.cliente }}
                    <span class="turno__repetido">Cancelado, no cuenta</span>
                  </span>
                  <span class="turno__gasto-hora">{{ c.hora }}</span>
                  <span class="turno__cobro-monto">Q{{ fmt((c.efectivo || 0) + (c.tarjeta || 0)) }}</span>
                </li>
              </ul>
            </div>

            <!-- Detalle de gastos -->
            <div v-if="t.gastos?.length" class="turno__gastos">
              <button class="turno__gastos-toggle" @click="toggleGastos(t.id)">
                <span class="turno__gastos-toggle-texto">
                  {{ gastosAbiertos.has(t.id) ? 'Ocultar gastos' : `Ver gastos (${t.gastos.length})` }}
                </span>
                <svg
                  class="turno__gastos-chevron"
                  :class="{ 'turno__gastos-chevron--abierto': gastosAbiertos.has(t.id) }"
                  viewBox="0 0 24 24" aria-hidden="true"
                ><path d="M6 9l6 6 6-6" /></svg>
              </button>
              <ul v-if="gastosAbiertos.has(t.id)" class="turno__gastos-lista">
                <li v-for="g in gastosOrdenados(t)" :key="g.id" class="turno__gasto">
                  <span class="turno__gasto-concepto">{{ g.concepto }}</span>
                  <span class="turno__gasto-hora">{{ formatHora(g.fecha) }}</span>
                  <span class="turno__gasto-monto">−Q{{ fmt(g.monto) }}</span>
                </li>
              </ul>
            </div>

          </article>
        </div>
        </template>
      </template>

    </main>
  </div>
</template>

<script setup>
import { ref, computed, watch, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import GraficasVentas from './GraficasVentas.vue'
import { onSnapshot, query, where } from 'firebase/firestore'
import { useNegocio } from '../../composables/useNegocio.js'
import { conColores } from '../../utils/estadisticas.js'

const router = useRouter()
const turnos = ref([])

// ── Sucursales ──
// El dueño ve todas; un encargado, solo las suyas (ver useNegocio.js)
const { sucursales, negocioId, colSucursal } = useNegocio()
const sucursalesColor = computed(() => conColores(sucursales.value))
const colorDe = id => sucursalesColor.value.find(s => s.id === id)?.color || '#b3a394'
const nombreSucursal = id => sucursalesColor.value.find(s => s.id === id)?.nombre || 'Sucursal'

function leerFiltro() {
  try { return localStorage.getItem(`historial-sucursal:${negocioId.value}`) || 'todas' } catch { return 'todas' }
}
const filtroGuardado = ref(leerFiltro())
// Si la sucursal guardada ya no existe (o no es suya), vuelve a "Todas"
const filtro = computed(() =>
  filtroGuardado.value === 'todas' || sucursales.value.some(s => s.id === filtroGuardado.value)
    ? filtroGuardado.value
    : 'todas'
)
function cambiarFiltro(id) {
  filtroGuardado.value = id
  try { localStorage.setItem(`historial-sucursal:${negocioId.value}`, id) } catch { /* sin almacenamiento */ }
}

const turnosFiltrados = computed(() =>
  filtro.value === 'todas' ? turnos.value : turnos.value.filter(t => t.sucursalId === filtro.value)
)

// ── Turnos / Gráficas ──
// La pestaña se recuerda en esta tablet (si no se puede, empieza en Turnos)
function leerVista() {
  try { return localStorage.getItem('historial-vista') === 'graficas' ? 'graficas' : 'turnos' } catch { return 'turnos' }
}
const vista = ref(leerVista())
function cambiarVista(v) {
  vista.value = v
  try { localStorage.setItem('historial-vista', v) } catch { /* sin almacenamiento: no pasa nada */ }
}
const cargando = ref(true)

// ── Formato ──
// Separador de miles al estilo de Guatemala: Q2,919
function fmt(n) {
  return (Number(n) || 0).toLocaleString('es-GT', { maximumFractionDigits: 2 })
}

function aFecha(f) {
  if (f?.toDate) return f.toDate()
  if (f instanceof Date) return f
  return null
}

function formatFecha(f) {
  const d = aFecha(f)
  if (!d) return '—'
  const texto = d.toLocaleDateString('es-GT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

function formatHora(f) {
  const d = aFecha(f)
  return d ? d.toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' }) : '—'
}

// "03:22 p. m. – 11:40 p. m.". Si el turno cerró otro día, se indica cuál:
// "03:22 p. m. – vie 6 nov, 12:07 p. m."
function rangoHoras(t) {
  const ini = aFecha(t.fechaApertura)
  const fin = aFecha(t.fechaCierre)
  if (!ini || !fin) return `${formatHora(t.fechaApertura)} – ${formatHora(t.fechaCierre)}`
  if (ini.toDateString() === fin.toDateString()) return `${formatHora(ini)} – ${formatHora(fin)}`
  const dia = fin.toLocaleDateString('es-GT', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')
  return `${formatHora(ini)} – ${dia}, ${formatHora(fin)}`
}

function duracion(t) {
  const ini = aFecha(t.fechaApertura)
  const fin = aFecha(t.fechaCierre)
  if (!ini || !fin) return ''
  const min = Math.max(0, Math.round((fin - ini) / 60000))
  const h = Math.floor(min / 60)
  const m = min % 60
  return h ? `${h} h ${m} min` : `${m} min`
}

// ── Gastos ──
function totalGastosDe(t) {
  if (typeof t.totalGastos === 'number') return t.totalGastos
  return (t.gastos || []).reduce((s, g) => s + (Number(g.monto) || 0), 0)
}

function gastosOrdenados(t) {
  return [...(t.gastos || [])].sort((a, b) => (aFecha(a.fecha) || 0) - (aFecha(b.fecha) || 0))
}

const cobrosAbiertos = ref(new Set())
function toggleCobros(id) {
  const s = new Set(cobrosAbiertos.value)
  s.has(id) ? s.delete(id) : s.add(id)
  cobrosAbiertos.value = s
}

const gastosAbiertos = ref(new Set())
function toggleGastos(id) {
  const s = new Set(gastosAbiertos.value)
  s.has(id) ? s.delete(id) : s.add(id)
  gastosAbiertos.value = s
}

// ── Cuadre de caja ──
// Lo que debía haber en caja: los cierres nuevos lo guardan; para los
// viejos se calcula (fondo + ventas en efectivo − gastos).
function esperadoDe(t) {
  if (typeof t.efectivoEsperado === 'number') return t.efectivoEsperado
  return (t.fondoInicial || 0) + (t.ventasEfectivo || 0) - totalGastosDe(t)
}

function cuadreDe(t) {
  const esperado = esperadoDe(t)
  const contado = t.efectivoContado
  // Sin conteo: los cierres nuevos guardan null si no se contó. Los viejos
  // guardaban "contado 0, diferencia 0" aunque debía haber efectivo, lo cual
  // es imposible si de verdad se contó (la diferencia habría sido negativa).
  const sinConteo = contado === null || contado === undefined ||
    (contado === 0 && (t.diferencia || 0) === 0 && esperado > 0)
  if (sinConteo) return { tipo: 'sin-conteo', texto: 'Sin conteo registrado', esperado, contado: null }

  const diferencia = typeof t.diferencia === 'number' ? t.diferencia : contado - esperado
  if (diferencia === 0) return { tipo: 'ok', texto: 'Cuadrado', esperado, contado }
  if (diferencia < 0) return { tipo: 'falta', texto: `Faltó Q${fmt(Math.abs(diferencia))}`, esperado, contado }
  return { tipo: 'sobra', texto: `Sobró Q${fmt(diferencia)}`, esperado, contado }
}

const turnosVista = computed(() =>
  turnosFiltrados.value.map(t => ({ ...t, gastosTotal: totalGastosDe(t), caja: cuadreDe(t) }))
)

// ── Totales generales ──
const totalEfectivoGeneral = computed(() =>
  turnosFiltrados.value.reduce((s, t) => s + (t.ventasEfectivo || 0), 0)
)
const totalTarjetaGeneral = computed(() =>
  turnosFiltrados.value.reduce((s, t) => s + (t.ventasTarjeta || 0), 0)
)
const totalGeneral = computed(() =>
  totalEfectivoGeneral.value + totalTarjetaGeneral.value
)
const totalGastosGeneral = computed(() =>
  turnosFiltrados.value.reduce((s, t) => s + totalGastosDe(t), 0)
)

// ── Carga desde Firebase ──
const errorCarga = ref('')   // mensaje de error de Firebase, si lo hay
const soloCache = ref(false) // true mientras solo tenemos lo guardado en la tablet

// Un listener por sucursal (el dueño, 3; un encargado, la suya). Cada
// turno se marca con su sucursal, que sale de la ruta en Firebase.
let unsubs = []
const porSucursal = ref({})   // { sucursalId: { turnos, fromCache, listo } }

function detener() {
  unsubs.forEach(u => u())
  unsubs = []
}

function escuchar() {
  detener()
  porSucursal.value = {}
  const ids = sucursales.value.map(s => s.id)
  if (!ids.length) { cargando.value = false; return }

  ids.forEach(id => {
    // Sin orderBy en la consulta: se ordena aquí, en la tablet. Así la consulta
    // no depende de un índice compuesto en Firebase (igual que en el POS).
    const q = query(colSucursal('turnos', id), where('abierto', '==', false))
    // includeMetadataChanges: avisa también cuando llega la respuesta del
    // servidor, no solo la de la caché de la tablet.
    unsubs.push(onSnapshot(q, { includeMetadataChanges: true }, (snap) => {
      porSucursal.value = {
        ...porSucursal.value,
        [id]: {
          turnos: snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }), sucursalId: id })),
          fromCache: snap.metadata.fromCache,
          listo: true
        }
      }
      errorCarga.value = ''
    }, (err) => {
      console.error(`Error cargando turnos de ${id}:`, err)
      errorCarga.value = err?.code || err?.message || 'error desconocido'
      cargando.value = false
    }))
  })
}

// Junta los turnos de todas las sucursales cuando ya respondieron todas
watch(porSucursal, (v) => {
  const partes = Object.values(v)
  if (partes.length < sucursales.value.length || partes.some(p => !p.listo)) return
  turnos.value = partes.flatMap(p => p.turnos)
    .sort((a, b) => (aFecha(b.fechaCierre) || 0) - (aFecha(a.fechaCierre) || 0))
  soloCache.value = partes.some(p => p.fromCache)
  cargando.value = false
})

function recargar() {
  cargando.value = true
  errorCarga.value = ''
  escuchar()
}

// Arranca, y vuelve a escuchar si cambian las sucursales (ej. el dueño agrega una)
watch(() => sucursales.value.map(s => s.id).join(','), escuchar, { immediate: true })

onUnmounted(detener)
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

/* Igual que en el POS: neutraliza la fuente global (Amatic SC / 24px) solo
   dentro de esta pantalla. Cada texto lleva su propio font-size. */
.hist, .hist * { font-family: 'Plus Jakarta Sans', sans-serif !important; box-sizing: border-box; }

.hist {
  min-height: 100vh; background: #f7f4f0;
  -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;
}

/* ── Barra superior ── */
.hist__header {
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
  background: #1a0e06; padding: 0 16px; height: 60px;
  position: sticky; top: 0; z-index: 10;
}
.hist__volver {
  justify-self: start; display: inline-flex; align-items: center; gap: 6px;
  height: 38px; padding: 0 14px 0 10px; border-radius: 10px; border: none;
  background: rgba(255,255,255,0.08); color: rgba(255,255,255,0.85); cursor: pointer;
  transition: background 0.12s;
}
.hist__volver:hover { background: rgba(255,255,255,0.14); }
.hist__volver-icono {
  width: 18px; height: 18px; fill: none; stroke: currentColor;
  stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round;
}
.hist__volver-texto { font-size: 14px; font-weight: 700; }
.hist__titulo { margin: 0; font-size: 17px; font-weight: 800; color: #ffffff; }

.hist__main { padding: 24px; max-width: 1100px; margin: 0 auto; }

/* ── Filtro de sucursal ── */
.hist__filtro {
  display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px;
}
.hist__filtro-op {
  display: inline-flex; align-items: center; gap: 7px;
  height: 40px; padding: 0 16px; border-radius: 999px; cursor: pointer;
  border: 1.5px solid #e6dacd; background: #ffffff; color: #6b5444; font-size: 14px; font-weight: 700;
}
.hist__filtro-op--activa { border-color: #2c1a0e; background: #2c1a0e; color: #ffffff; }
.hist__filtro-punto { display: inline-block; width: 10px; height: 10px; border-radius: 3px; flex-shrink: 0; }
.turno__sucursal {
  display: inline-flex; align-items: center; gap: 6px; margin-top: 4px;
  font-size: 13px; font-weight: 700; color: #6b5444;
}

/* ── Pestañas Turnos / Gráficas ── */
.hist__vistas {
  display: flex; gap: 4px; padding: 4px; margin-bottom: 20px;
  background: #ffffff; border: 1px solid #efe6dc; border-radius: 14px;
}
.hist__vista {
  flex: 1; height: 42px; border: none; border-radius: 10px; cursor: pointer;
  background: transparent; color: #8a7362; font-size: 15px; font-weight: 700;
}
.hist__vista--activa { background: #2c1a0e; color: #ffffff; }

/* ── Resumen general ── */
.resumen {
  display: grid; grid-template-columns: 1.3fr 1fr 1fr 1fr; gap: 14px; margin-bottom: 28px;
}
.resumen__card {
  background: #ffffff; border: 1px solid #efe6dc; border-radius: 16px;
  padding: 18px 20px; display: flex; flex-direction: column; gap: 4px;
  box-shadow: 0 1px 2px rgba(44,26,14,0.04);
}
.resumen__label {
  font-size: 11.5px; font-weight: 800; color: #b3a394;
  text-transform: uppercase; letter-spacing: 0.07em;
}
.resumen__valor {
  font-size: 28px; font-weight: 800; color: #2c1a0e; line-height: 1.15;
  font-variant-numeric: tabular-nums; letter-spacing: -0.01em;
}
.resumen__valor--gasto { color: #b3261e; }
.resumen__nota { font-size: 12.5px; font-weight: 600; color: #a3948a; }
.resumen__card--destacado { background: #2c1a0e; border-color: #2c1a0e; }
.resumen__card--destacado .resumen__label { color: rgba(255,255,255,0.55); }
.resumen__card--destacado .resumen__valor { color: #f5a623; font-size: 32px; }
.resumen__card--destacado .resumen__nota { color: rgba(255,255,255,0.5); }

/* ── Estados ── */
.hist__estado { text-align: center; padding: 72px 16px; }
.hist__estado-titulo { margin: 0; font-size: 18px; font-weight: 800; color: #6b5444; }
.hist__estado-texto { margin: 6px 0 0; font-size: 14px; font-weight: 500; color: #a3948a; }

.hist__estado-detalle {
  margin: 10px 0 0; font-size: 12.5px; font-weight: 600; color: #b30000;
  font-variant-numeric: tabular-nums;
}
.hist__reintentar {
  margin-top: 16px; height: 44px; padding: 0 22px; border-radius: 12px; border: none;
  background: #2c1a0e; color: #ffffff; font-size: 14.5px; font-weight: 800; cursor: pointer;
}
.hist__aviso-cache {
  margin: -12px 0 16px; padding: 10px 14px; border-radius: 10px;
  background: #fdf3e1; font-size: 13px; font-weight: 600; color: #8a5a00;
}

.hist__seccion {
  margin: 0 0 12px; font-size: 12px; font-weight: 800; color: #b3a394;
  text-transform: uppercase; letter-spacing: 0.07em;
}

/* ── Turno ── */
.turnos-lista { display: flex; flex-direction: column; gap: 14px; }
.turno {
  background: #ffffff; border: 1px solid #efe6dc; border-radius: 18px;
  padding: 20px 22px; display: flex; flex-direction: column; gap: 16px;
  box-shadow: 0 1px 2px rgba(44,26,14,0.04), 0 6px 18px rgba(44,26,14,0.04);
}

.turno__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.turno__fechas { min-width: 0; }
.turno__fecha { margin: 0; font-size: 17px; font-weight: 800; color: #2c1a0e; }
.turno__horas { margin: 3px 0 0; font-size: 13.5px; font-weight: 600; color: #8a7362; }
.turno__duracion { font-size: 13.5px; font-weight: 500; color: #b3a394; }
.turno__total { display: flex; flex-direction: column; align-items: flex-end; gap: 1px; flex-shrink: 0; }
.turno__total-label {
  font-size: 11px; font-weight: 800; color: #b3a394;
  text-transform: uppercase; letter-spacing: 0.07em;
}
.turno__total-valor {
  font-size: 28px; font-weight: 800; color: #e8621a; line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.turno__stats {
  display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px;
  padding: 14px 0; border-top: 1px solid #f2ebe3; border-bottom: 1px solid #f2ebe3;
}
.turno__stat { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.turno__stat-label { font-size: 12px; font-weight: 600; color: #a3948a; }
.turno__stat-valor { font-size: 17px; font-weight: 700; color: #2c1a0e; font-variant-numeric: tabular-nums; }
.turno__stat-valor--gasto { color: #b3261e; }

/* Cuadre de caja */
.turno__caja {
  display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
  border-radius: 12px; padding: 12px 16px;
}
.turno__caja-datos { display: flex; gap: 20px; flex-wrap: wrap; }
.turno__caja-dato { font-size: 13.5px; font-weight: 600; color: #6b5444; }
.turno__caja-num { font-size: 14.5px; font-weight: 800; color: #2c1a0e; margin-left: 4px; font-variant-numeric: tabular-nums; }
.turno__caja-estado {
  font-size: 13px; font-weight: 800; padding: 5px 12px; border-radius: 999px; white-space: nowrap;
}
.turno__caja--ok         { background: rgba(47,140,74,0.07); }
.turno__caja--ok .turno__caja-estado { background: rgba(47,140,74,0.14); color: #24733b; }
.turno__caja--falta      { background: rgba(204,0,0,0.05); }
.turno__caja--falta .turno__caja-estado { background: rgba(204,0,0,0.1); color: #b30000; }
.turno__caja--sobra      { background: #fdf6e8; }
.turno__caja--sobra .turno__caja-estado { background: #fbe9c6; color: #8a5a00; }
.turno__caja--sin-conteo { background: #faf6f1; }
.turno__caja--sin-conteo .turno__caja-estado { background: #f0e8df; color: #8a7362; }

/* Detalle de gastos */
.turno__gastos { margin-top: -4px; }
.turno__gastos-toggle {
  display: inline-flex; align-items: center; gap: 4px;
  border: none; background: transparent; cursor: pointer; padding: 4px 6px 4px 0;
  color: #e8621a;
}
.turno__gastos-toggle-texto { font-size: 13.5px; font-weight: 700; }
.turno__gastos-chevron {
  width: 16px; height: 16px; fill: none; stroke: currentColor;
  stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; transition: transform 0.15s;
}
.turno__gastos-chevron--abierto { transform: rotate(180deg); }
.turno__gastos-lista {
  list-style: none; margin: 8px 0 0; padding: 4px 14px;
  background: #faf6f1; border-radius: 12px;
}
.turno__gasto {
  display: grid; grid-template-columns: 1fr auto auto; gap: 16px; align-items: baseline;
  padding: 9px 0; border-bottom: 1px solid #f0e6da;
}
.turno__gasto:last-child { border-bottom: none; }
.turno__gasto--repetido { background: #fdf6e8; }
.turno__gasto--cancelado { opacity: 0.7; }
.turno__repetido { margin-left: 6px; padding: 2px 7px; border-radius: 999px; background: #fbe9c6; color: #8a5a00; font-size: 11px; font-weight: 800; }
.turno__cobro-monto { font-size: 13.5px; font-weight: 800; color: #2c1a0e; font-variant-numeric: tabular-nums; white-space: nowrap; }
.turno__gasto-concepto { font-size: 14px; font-weight: 700; color: #2c1a0e; }
.turno__gasto-hora { font-size: 12.5px; font-weight: 500; color: #a3948a; }
.turno__gasto-monto { font-size: 14px; font-weight: 800; color: #b3261e; font-variant-numeric: tabular-nums; }

@media (max-width: 900px) {
  .resumen { grid-template-columns: 1fr 1fr; }
  .turno__stats { grid-template-columns: repeat(3, 1fr); row-gap: 14px; }
}
@media (max-width: 600px) {
  .hist__header { grid-template-columns: auto 1fr; gap: 10px; }
  .hist__spacer { display: none; }
  .hist__titulo { font-size: 15px; text-align: right; }
  .hist__main { padding: 14px; }
  .turno { padding: 16px; }
  .turno__head { flex-direction: column; }
  .turno__total { align-items: flex-start; }
  .turno__stats { grid-template-columns: 1fr 1fr; }
}
</style>
