# Bancame / Vueltito — guía para Claude

App personal de gastos y flujo de fondos de Bautista (La Plata, Argentina).
Deploy: Vercel (flujo-app-one.vercel.app). Datos y login: Supabase.
Idioma de la UI y de los mensajes: español rioplatense, informal y corto.

## Stack
- React, todo en `src/App.jsx` (un solo archivo grande).
- Supabase (`@supabase/supabase-js`): auth con mail + contraseña y una fila por usuario con `{ cfg, movs }`.
- Copia local en `localStorage` ("flujo:v2").
- Se usa desde un iPhone: todo tiene que andar bien en pantallas chicas y en Safari.

## Cómo piensa la app (no romper esto)
- **Período de caja por sueldo** (`cfg.diaCobro`, `cfg.mesPorSueldo`, `DIA_CORTE`, `periodoDe()`). Si cobrás el 28,
  noviembre va del 28/10 al 27/11: el sueldo del 28/10 paga noviembre. `mesDeHoy()` devuelve el período, no el mes calendario.
  En el período en curso el sueldo se da por cobrado (lo tiene `saldoHoy`) solo si ajustaste el saldo con el banco desde el inicio del período (3 días de margen, `cfg.ultimoAjuste`); si no, figura en "falta entrar". Vale aunque se le haya corregido el monto ese mes.
- **Letra grande** (`localStorage bz:letra`, Ajustes o la entrada): agranda los textos chicos (reglas `html.grande`) y oscurece los grises de `T`. Es por celular, no se guarda en Supabase.
- **Flujo de fondos por vencimiento.** Un gasto con tarjeta va al mes en que vence el resumen,
  que es cuando sale la plata. La compra puede ser de otro mes. `mesDePago()` decide eso con los ciclos de la tarjeta.
- **Ciclos de tarjeta** (`medio.ciclos = [{cierre, vto, estimado?}]`). Los reales vienen de los resúmenes.
  Los estimados se calculan con `siguienteCiclo()`. Siempre hay uno por fecha de cierre (`normalizarCiclos()`).
  Una tarjeta puede tener dos vencimientos en el mismo mes: es real y hay que avisarlo, no "corregirlo".
- **Resumen importado** (`cfg.resumenes["medio|YYYY-MM"] = true`). Ese mes, los recurrentes de esa tarjeta
  dejan de estimar y mandan los movimientos reales. Nunca contar dos veces.
- **Resúmenes vencidos del mes en curso se dan por pagados** (`tarjetasVencidasEnMes`, `cfg.autoPagado`).
  `cfg.saldoHoy` es el saldo real de la cuenta, que ya los tiene descontados.
- **Personas** (Sol, Betty, Fede…): los gastos compartidos generan cuenta corriente. Al final del mes queda un
  neto por persona, solo de ese mes: lo de meses anteriores no se arrastra (salvo `cfg.arrastrarPersonas`). Las claves `per|Nombre` en `cfg.aplicados` y `cfg.ajustes` no cuelgan de ningún movimiento: no limpiarlas.
- **Ajustes puntuales** (`cfg.ajustes[mes][id]`) y **aplicados** (`cfg.aplicados[mes][id]`): marcar algo como pagado
  o cobrado mueve la caja una sola vez y se puede revertir.
- **Préstamos** pueden ajustar por `fija`, `inflacion` o `sueldo` (`mv.ajustaPor`).
- **Anotador de gastos** (pestaña "Gastos", `cfg.anotador`): libreta del día a día por fecha de compra.
  Es independiente: no toca `movs` ni la proyección. La lista completa del flujo (Movimientos) se abre desde ahí.
  Excepción: lo compartido con una persona pasa solo al flujo (`sincronizarCompartidos`, `autoFlujo` + `firma`) para que se vea en Personas;
  editarlo o borrarlo en Gastos actualiza el movimiento. Si después viene en un resumen importado, manda el resumen.
- **Saldo vivo**: anotar un gasto en efectivo/débito baja `saldoHoy` en el momento (`restoCaja` guarda cuánto, para revertir).
  "Ajustar con el banco" pone el saldo real y la diferencia queda como "Gastos sin anotar" (`sinAnotar`).
- **Reintegros en Gastos**: el gasto del anotador puede llevar `devPct`/`devTope`/`devDestino` ("tarjeta" o "caja")/`devMes`. Liquidar e importar resumen
  se los pasan al movimiento (el motor los calcula con `devolucionDe`). El texto de Siri entiende "reintegro del 25% (tope X) a la primer cuota / a la caja".
- **Editar una tarjeta** (Mis medios de pago) conserva sus ciclos y demás datos. Si a una tarjeta le falta el ciclo de un mes con resumen importado,
  la carga lo rearma hacia atrás como estimado (`completarCiclosPerdidos`).
- **Lo que pagó otra persona** (`pagadoPor: "otro"`): no importa con qué pagó; se elige cuándo se lo devolvés (`devolverEn` en Gastos,
  chips en el form). Va al período de sueldo (`periodoDe`), nunca al mes calendario. En Gastos `pct` es la parte de la otra persona;
  en el flujo, si pagó otro, `pct` es la tuya (`pctAlFlujo` al liquidar).
- **Liquidar** (`liquidarAnotador`): pasa gastos del anotador a `movs` (efectivo como ya pagado: ajuste 0 + aplicado 0;
  tarjeta a su resumen; compartidos con persona). El gasto queda con `mov` y no se puede volver a liquidar ni editar desde el anotador.
- **Hoy por sueldo** (`NavSueldo`, `ListaSueldos`, `ComoSale`, `TarjetaDetalle`, `ProximosSueldos`): se mira un sueldo por vez (‹ ›, lista);
  la proyección se calcula siempre a 12 sueldos. Falta pagar / falta cobrar tienen botones para marcar al toque (usan `ajustar`, `pagarVarios`, `liquidar`).
  Gastos también se mira por sueldo, con "Lo que viene en este sueldo" (sale de `filas`) y filtros por tipo. Menú: Hoy · Gastos · Personas · Más.
- **Hoy simple** (`PanelSueldo` + `Apartados`, `Comprometido`, `ProximoParaGastar`): en el sueldo en curso el número grande es "Hoy tenés" (`saldoHoy`, lo real) y abajo la cuenta "Cómo llegás al X": + te falta cobrar − te falta pagar ± sobres (neto) = libre para gastar (`libre`; abre `DesgloseSueldo`). Cada total es la suma exacta de lo que lista al abrirlo (con botón para marcar); lo que no cierra va a "Otros ajustes". Lo no seguro va aparte, sin sumar. No mezclar real y planeado en un mismo número. En los sueldos que vienen el número grande sigue siendo "para gastar".
  Abajo: lo apartado, lo comprometido (tarjetas y fijos que faltan en este sueldo y los del próximo; cada tarjeta se abre ahí y lleva a `TarjetaDetalle`;
  el buscador busca en todas y suma) y lo que vas a tener desde el próximo sueldo (saldo de ese período + estimaciones en efectivo). Las barras (`ProximosSueldos`, "Lo que te sobra en cada sueldo") van siempre visibles, justo debajo del número grande; la de hoy = libre (sin lo a confirmar). El resto, en "Ver detalle por sueldo".
- **De dónde sale** (`DesgloseSueldo`, botón "¿De dónde sale?" en el número grande de Hoy y de cada sueldo): en la cuenta hoy (o lo que arrastrás) + lo que falta entrar − lo que falta salir = el número. En el sueldo en curso cada cosa se marca ahí. Las tarjetas se abren en el lugar. Los reintegros se ven ahí, en Falta cobrar (si van a la cuenta) y en el detalle de la tarjeta.
- **A confirmar** (`porConfirmarDe`): en el sueldo en curso, lo que entra y no es seguro (ingresos que no son fijos, ni de un sobre, ni del trabajo —sueldo/aguinaldo/bono, `ES_COBRO_SEGURO`—, reintegros a la caja, lo que te pasa una persona) NO cuenta en "Podés gastar" (ni en el ritmo del día ni en el aviso de "no alcanza") hasta que lo marcás. Se muestra aparte ("+X si entra lo pendiente"). El motor y los sueldos que vienen siguen contándolo.
- **Reintegro por defecto**: con tarjeta va al resumen y con la 1.ª cuota (`destinoDevDe`); con efectivo, a la caja.
- **Sueldos que vienen** se ven igual de simples que hoy (para gastar, `Apartados` y `Comprometido` de ese sueldo con `mk`); los cerrados y "Ver detalle" muestran todo (ComoSale, barras, "Todo el sueldo").
- **Para gastar / te sobra** (`estimadoDiaADia`): cada sueldo se muestra con dos números y siempre con esos nombres. "Para gastar" = te sobra + el día a día estimado en efectivo (es el número grande, también al mirar un sueldo que viene). "Te sobra" = el saldo al final del período (las barras).
- **Apartados** (`mv.apartado`, `mv.apartadoNombre`, `estadoApartados`): sobres. Un gasto con `apartado` es pasar plata al sobre; un ingreso, sacarla para pagar algo.
  El motor los cuenta igual que siempre; solo se muestran aparte (no en Falta pagar/cobrar). Se dan por hechos los de sueldos cerrados y los marcados (ajuste 0) en el actual.
- **Panel del sueldo** (`PanelSueldo` en Hoy): libre para gastar = saldo − falta pagar + falta cobrar, por día hasta el fin del período,
  con la regla de vencimientos.
- **Paquetes de cambios** (`aplicarCambiosPaquete`, Ajustes → "Aplicar un paquete de cambios"): JSON
  `{id, titulo, origen, cambios: [{op, …, motivo}]}` con ops editar/terminar/borrar/agregar/ciclo/resumen/ajuste/anotar.
  Cada cambio queda en `cfg.registro` y el id en `cfg.paquetes` (no se aplica dos veces). `anotar` suma un gasto al anotador
  sin duplicar (mismo id, o misma fecha + monto + nombre) y solo baja `saldoHoy` si la fecha es posterior a `cfg.ultimoAjuste`.
- **Importar resumen** (`aplicarResumenImportado`, `planGastosResumen`): sirve también para resúmenes viejos, ya vencidos y pagados
  (no cambian el saldo). Si ya hay un resumen más nuevo de esa tarjeta, no se pisan las fechas siguientes ni tasa/deuda.
  Las compras nuevas del ciclo (cuota 1, sin impuestos) se cruzan con Gastos: lo anotado queda vinculado (`mov`) y le pasa
  persona/categoría al movimiento; lo no anotado se suma a Gastos ya en el flujo. En Gastos, lo que está en el flujo muestra la categoría del movimiento.
  Un cargo del resumen que es un fijo tuyo (mismo medio, monto ±2% o mismo nombre ±25%: `fijoParecido`) hereda del fijo persona/pct/categoría/nombre (`deFijo`);
  la carga lo aplica también a lo ya importado de este sueldo en adelante. Importar guarda cfg y movs juntos (si no, se perdían las compras al recargar).
- **Mercado Pago** (`api/mp.js`, función de Vercel, solo lectura): sugiere en Gastos los pagos hechos desde la cuenta.
  La clave va en Vercel (`MP_ACCESS_TOKEN`) y solo responde al dueño (`MP_OWNER_UID`); nunca en el código ni en el chat.
  `sugerenciasMP` no repite lo ya anotado ni lo descartado (`cfg.mpVistos`).
- **Mercado Pago, compras con tarjeta y transferencias** (`api/mp.js`): se combinan dos fuentes. La búsqueda de pagos trae compras con crédito
  (el pagador viene oculto: sirve todo pago aprobado cuyo cobrador no es el dueño) y las transferencias a bancos pagadas con tarjeta, que MP guarda como
  `account_fund` con tarjeta (cobrador = dueño) + un `payout` en el reporte: si hay un `payout` del mismo monto se emparejan y queda UN gasto con el total cobrado; lo normal es que no haya (esas transferencias no pasan por el saldo), y la carga se sugiere igual.
  El reporte de la cuenta (`release_report`) trae lo que sale del saldo; cada movimiento viene dos veces (`reserve_for_x` y `x`), se deja uno.
  Los `payout` sueltos (pases a bancos, casi siempre a cuentas propias) no se sugieren salvo que se toque "Ver". El cliente pide un reporte nuevo cada ~50 min (`localStorage mp:pedido`).
  Cada tarjeta (últimos 4) se asocia una vez a un medio de pago (`cfg.mpTarjetas`); las compras con crédito no tocan `saldoHoy`.
- **Comprobantes por Atajo** (`esComprobante`, `interpretarComprobante`): el Atajo "leer imagen gasto" (hoja de compartir, imágenes y PDF) lee el texto de una captura/comprobante
  de Mercado Pago o MODO y lo manda a la bandeja; la app arma el gasto (monto, comercio, fecha, tarjeta/banco, cuotas). Si el comprobante no dice con qué se pagó,
  se supone la única tarjeta asociada a MP y queda una nota, o no toca el saldo. `supabase/atajo_comprobantes.sql` amplía el largo del texto (1500).
- **Meta de ahorro** (`cfg.meta`, `estadoMeta`): lee `reservasUsd` y las compras de dólares programadas (`tipo: "ahorro"`); no cambia la proyección.
- **Presupuestos** (`cfg.presupuestos = [{k: "cat:…" | "txt:…" | "med:efectivo", monto}]`): topes por sueldo sobre lo anotado en Gastos (solo la parte propia). `med:efectivo` = todo lo pagado en efectivo o débito.
- **Crédito de la casa** (Más → "Crédito de la casa", `CreditoCasa`, `coefHogar`, `cronoHogar`, `cuotaIndexadaEn`): Procrear por Hog.Ar (min(CVS, CER·1,00165) por mes) o Casa Propia (min(CER, 0,9·CVS), opcional cada 6 meses) con estimaciones mensuales. Un préstamo recurrente con `mv.indexa` toma la cuota de cada mes del cronograma en `montoEnMes`; sin `indexa` nada cambia. `cfg.creditoCasa` guarda el formulario.
- **Índices reales** (`api/indices.js`, función de Vercel, datos públicos de apis.datos.gob.ar, sin claves): CER y CVS mensuales. Busca las series por nombre (o `SERIE_CER`/`SERIE_CVS` en Vercel). Con `creditoCasa.auto` la app los vuelve a traer cada 7 días y actualiza `indexa` (Hog.Ar: promedio 3 meses; Casa Propia: 12).
- **Escenarios** (`cfg.escenarios`) son una capa ficticia: nunca tocan los movimientos reales.

## Reglas de trabajo
- Trabajar siempre en una rama y abrir PR. Nunca push directo a `main`: es la app que se usa todos los días.
- Antes de entregar: el build tiene que pasar y hay que probar el motor (`proyectar`) contra un backup real
  si hay uno disponible. Comparar los meses antes y después del cambio.
- Cambios de datos guardados: siempre con migración al cargar (la sección de limpieza del `useEffect` de carga),
  sin perder datos y sin tocar `saldoHoy` salvo para revertir efectos huérfanos.
- No meter datos personales en el código (montos, nombres, fechas de tarjetas de Bautista).
- Si se entrega un archivo, entregarlo completo y no fragmentos.

## Pendientes / ideas
- Pantalla para poner contraseña nueva desde "Me olvidé la contraseña" (manejar el evento `PASSWORD_RECOVERY`).
- Vista "por fecha de compra" en Movs (además de la de mes de pago).
- Separar `App.jsx` en módulos (motor / componentes) y sumar tests del motor.
- Evitar que Supabase pause el proyecto por inactividad.
