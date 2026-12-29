import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@supabase/supabase-js";

/* ===================== TOKENS ===================== */
const T = {
  tinta: "#0E2B25",   // pino profundo: texto y acciones primarias
  suave: "#576A64",
  tenue: "#8A9992",
  papel: "#EEF1EB",
  card: "#FFFFFF",
  linea: "#DCE2D9",
  eje: "#CFD8CD",     // el hilo de la línea de tiempo
  verde: "#17714F",
  rojo: "#A93B28",
  ambar: "#A8761A",
  ambarBg: "#FAF0DA",
  rojoBg: "#FAE7E3",
  verdeBg: "#E4F0EA",
};

// Letra grande y más contraste, para quien ve poco. Se elige en Ajustes (o en la entrada)
// y queda guardado en ese celular. Agranda los textos chicos y oscurece los grises.
const LETRA_GRANDE = (() => { try { return localStorage.getItem("bz:letra") === "1"; } catch (e) { return false; } })();
if (LETRA_GRANDE) {
  Object.assign(T, { suave: "#33443F", tenue: "#4A5B55", linea: "#B7C2B4" });
  try { document.documentElement.classList.add("grande"); } catch (e) { /* sin DOM */ }
}
const cambiarLetraGrande = (si) => {
  try { localStorage.setItem("bz:letra", si ? "1" : "0"); } catch (e) { /* sin storage */ }
  window.location.reload();
};
const ESCALA_GRANDE = [[9.5, 12.5], [10, 13], [10.5, 13.5], [11, 14], [11.5, 14.5], [12, 15], [12.5, 15.5],
  [13, 16], [13.5, 16.5], [14, 17], [14.5, 17.5], [15, 18], [15.5, 18.5], [16, 19], [16.5, 19.5], [17, 20], [18, 21]]
  .map(([a, b]) => `html.grande .bz [style*="font-size: ${a}px"] { font-size: ${b}px !important; }`).join("\n");

const CSS = `
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  .bz { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        color: ${T.tinta}; background: ${T.papel}; min-height: 100vh; }
  .bz .num { font-variant-numeric: tabular-nums; letter-spacing: -0.015em; font-feature-settings: "tnum" 1; }
  .bz .plata { font-variant-numeric: tabular-nums; letter-spacing: -0.03em; font-weight: 660; }
  .bz .hero { font-size: 42px; line-height: 1.02; letter-spacing: -0.038em; font-weight: 680; }
  .bz .eyebrow { font-size: 13px; color: ${T.suave}; }
  /* La línea de tiempo: un hilo continuo del que cuelgan los meses */
  .bz .eje { position: relative; padding-left: 22px; }
  .bz .eje::before { content: ""; position: absolute; left: 4px; top: 14px; bottom: 14px;
        width: 2px; background: ${T.eje}; border-radius: 2px; }
  .bz .nodo { position: relative; }
  .bz .nodo::before { content: ""; position: absolute; left: -22px; top: 20px; width: 10px; height: 10px;
        border-radius: 50%; background: ${T.card}; border: 2px solid ${T.eje}; }
  .bz .nodo.rojo::before { border-color: ${T.rojo}; background: ${T.rojo}; }
  .bz .nodo.ahora::before { border-color: ${T.tinta}; background: ${T.tinta};
        box-shadow: 0 0 0 4px ${T.papel}; }
  .bz .traza { height: 3px; border-radius: 3px; background: ${T.eje}; }
  .bz .sube { animation: sube .45s cubic-bezier(.22,1,.36,1) both; }
  @keyframes sube { from { opacity: 0; transform: translateY(9px); } to { opacity: 1; transform: none; } }
  .bz .ritmo { height: 7px; border-radius: 99px; background: rgba(234,240,236,.16); overflow: hidden; }
  .bz .ritmo > i { display: block; height: 100%; border-radius: 99px;
        animation: crece .6s cubic-bezier(.22,1,.36,1) both; }
  @keyframes crece { from { transform: scaleX(0); transform-origin: left; } to { transform: none; } }
  @media (prefers-reduced-motion: reduce) { .bz * { animation: none !important; transition: none !important; } }
  .bz button { font-family: inherit; cursor: pointer; border: none; background: none; color: inherit; padding: 0; }
  .bz input, .bz select, .bz textarea {
        font-family: inherit; font-size: 16px; color: ${T.tinta}; background: ${T.card};
        border: 1px solid ${T.linea}; border-radius: 10px; padding: 11px 12px; width: 100%; outline: none; }
  .bz input:focus, .bz select:focus { border-color: ${T.tinta}; outline: none;
        box-shadow: 0 0 0 3px rgba(14,43,37,.09); }
  .bz button:focus-visible { outline: 2px solid ${T.tinta}; outline-offset: 2px; border-radius: 8px; }
  .bz .chip { border: 1px solid ${T.linea}; background: ${T.card}; border-radius: 999px;
        transition: background .12s ease, border-color .12s ease;
        padding: 8px 13px; font-size: 14px; white-space: nowrap; }
  .bz .chip.on { background: ${T.tinta}; color: #fff; border-color: ${T.tinta}; }
  .bz .chip.sm { padding: 6px 11px; font-size: 13px; }
  .bz .lbl { font-size: 12.5px; color: ${T.suave}; margin-bottom: 6px; display: block; }
  .bz .card { background: ${T.card}; border: 1px solid ${T.linea}; border-radius: 15px; }
  /* El héroe no es una tarjeta más: no tiene borde y flota apenas */
  /* El héroe es la única superficie oscura: crea el punto de tensión de la pantalla */
  .bz .cima { background: ${T.tinta}; color: #EAF0EC; border-radius: 21px;
        box-shadow: 0 10px 30px -14px rgba(14,43,37,.55); }
  .bz .cimaClara { background: ${T.card}; border-radius: 19px; box-shadow: 0 1px 2px rgba(14,43,37,.05),
        0 8px 24px -12px rgba(14,43,37,.16); }
  /* Los avisos van embebidos, no en tarjeta con borde */
  .bz .aviso { border-radius: 13px; padding: 13px 15px; font-size: 13px; line-height: 1.55; }
  .bz .scroll::-webkit-scrollbar { display: none; }
  .bz .scroll { -ms-overflow-style: none; scrollbar-width: none; }
  .bz .btn { padding: 15px; border-radius: 13px; font-size: 16px; font-weight: 620; width: 100%;
        transition: opacity .12s ease;
        background: ${T.tinta}; color: #fff; }
  .bz .btn.ghost { background: ${T.card}; color: ${T.tinta}; border: 1px solid ${T.linea}; }
  .bz .btn.peligro { background: ${T.rojo}; color: #fff; }
  @media (prefers-reduced-motion: no-preference) { .bz .grow { transition: width .3s ease; } }
  /* Letra grande */
  html.grande .bz .eyebrow, html.grande .bz .aviso { font-size: 16px; }
  html.grande .bz .lbl { font-size: 15.5px; }
  html.grande .bz .chip { font-size: 16.5px; }
  html.grande .bz .chip.sm { font-size: 15.5px; }
  html.grande .bz .btn { font-size: 18px; }
  html.grande .bz input, html.grande .bz textarea, html.grande .bz select { font-size: 18px; }
  html.grande .bz ::placeholder { color: #5B6B65; opacity: 1; }
  ${ESCALA_GRANDE}
`;

/* ===================== MEDIOS DE PAGO ===================== */
// Una cuenta nueva NO hereda las tarjetas de nadie: arranca solo con efectivo.
const MEDIOS_NUEVO = [
  { id: "efectivo", nombre: "Efectivo / débito", corto: "Efvo", cierre: 0, vto: 0 },
];

// Solo se usan junto con la semilla de ejemplo
const MEDIOS_INI = [
  { id: "icbc", nombre: "Visa ICBC Signature", corto: "ICBC", cierre: 23, vto: 6, ciclos: [
    { cierre: "2026-07-23", vto: "2026-08-04" },
    { cierre: "2026-08-20", vto: "2026-09-01" },
    { cierre: "2026-09-24", vto: "2026-10-06" },
  ] },
  { id: "hipo", nombre: "Visa Hipotecario", corto: "Hipo", cierre: 30, vto: 9, ciclos: [
    { cierre: "2026-07-30", vto: "2026-08-07" },
    { cierre: "2026-08-27", vto: "2026-09-04" },
    { cierre: "2026-10-01", vto: "2026-10-09" },
  ] },
  { id: "bna", nombre: "Visa Banco Nación", corto: "BNA", cierre: 30, vto: 14, ciclos: [
    { cierre: "2026-08-27", vto: "2026-09-09" },
    { cierre: "2026-10-01", vto: "2026-10-14" },
  ] },
  { id: "master", nombre: "Mastercard ICBC", corto: "Master", cierre: 30, vto: 15, ciclos: [
    { cierre: "2026-07-30", vto: "2026-08-12" },
    { cierre: "2026-08-27", vto: "2026-09-09" },
    { cierre: "2026-10-01", vto: "2026-10-15" },
  ] },
  { id: "efectivo", nombre: "Efectivo / débito", corto: "Efvo", cierre: 0, vto: 0 },
];

const SEED = [
  {"tipo": "ingreso", "detalle": "Sueldo neto", "monto": 3100000, "medio": "efectivo", "recurrente": true, "id": "s1"},
  {"tipo": "ingreso", "detalle": "Aguinaldo", "monto": 3100000, "medio": "efectivo", "recurrente": true, "meses": [1, 7], "id": "s2"},
  {"tipo": "ingreso", "detalle": "Extra por permanencia", "monto": 300000, "medio": "efectivo", "mesInicio": "2026-10", "cuotas": 1, "id": "s3"},
  {"tipo": "gasto", "detalle": "Préstamo prendario (auto)", "monto": 265000, "medio": "efectivo", "recurrente": true, "id": "s4", "categoria": "Préstamos"},
  {"tipo": "gasto", "detalle": "Préstamo personal (casa)", "monto": 49000, "medio": "efectivo", "recurrente": true, "id": "s5", "categoria": "Préstamos"},
  {"tipo": "gasto", "detalle": "Psicología", "monto": 320000, "medio": "efectivo", "recurrente": true, "id": "s6", "categoria": "Salud"},
  {"tipo": "gasto", "detalle": "Gimnasio", "monto": 55000, "medio": "efectivo", "recurrente": true, "id": "s7", "categoria": "Deporte"},
  {"tipo": "gasto", "detalle": "Básquet", "monto": 30000, "medio": "efectivo", "recurrente": true, "id": "s8", "categoria": "Deporte"},
  {"tipo": "gasto", "detalle": "Almuerzos de trabajo", "monto": 100000, "medio": "efectivo", "recurrente": true, "id": "s9", "categoria": "Alimentación"},
  {"tipo": "gasto", "detalle": "Madacom internet", "medio": "icbc", "recurrente": true, "monto": 35880, "id": "s10", "categoria": "Vivienda y servicios"},
  {"tipo": "gasto", "detalle": "Combustible", "medio": "icbc", "recurrente": true, "monto": 25000, "id": "s11", "categoria": "Transporte y nafta"},
  {"tipo": "gasto", "detalle": "Gastos del día a día", "medio": "icbc", "recurrente": true, "monto": 266488, "id": "s12", "categoria": "Otros"},
  {"tipo": "gasto", "detalle": "Apple + Google", "medio": "icbc", "recurrente": true, "montoUsd": 33.98, "moneda": "USD", "id": "s13", "categoria": "Suscripciones"},
  {"tipo": "gasto", "detalle": "Claro", "medio": "hipo", "recurrente": true, "monto": 65612, "id": "s14", "categoria": "Vivienda y servicios"},
  {"tipo": "gasto", "detalle": "Edelap", "medio": "hipo", "recurrente": true, "monto": 36485, "id": "s15", "categoria": "Vivienda y servicios"},
  {"tipo": "gasto", "detalle": "Telepase", "medio": "hipo", "recurrente": true, "monto": 9580, "id": "s16", "categoria": "Transporte y nafta"},
  {"tipo": "gasto", "detalle": "Spotify", "medio": "hipo", "recurrente": true, "monto": 8413, "id": "s17", "categoria": "Suscripciones"},
  {"tipo": "gasto", "detalle": "Seguro BHN", "medio": "hipo", "recurrente": true, "monto": 17234, "persona": "A confirmar", "pct": 1.0, "id": "s18", "categoria": "Seguros"},
  {"tipo": "gasto", "detalle": "Netflix", "medio": "hipo", "recurrente": true, "montoUsd": 13.56, "moneda": "USD", "id": "s19", "categoria": "Suscripciones"},
  {"tipo": "gasto", "detalle": "Disco", "medio": "bna", "recurrente": true, "monto": 150000, "id": "s20", "categoria": "Alimentación"},
  {"tipo": "gasto", "detalle": "Shell", "medio": "bna", "recurrente": true, "monto": 79990, "id": "s21", "categoria": "Transporte y nafta"},
  {"tipo": "gasto", "detalle": "Seguro Federación Patronal", "medio": "master", "recurrente": true, "monto": 101955, "persona": "Betty", "pct": 1.0, "id": "s22", "categoria": "Seguros"},
  {"tipo": "gasto", "detalle": "Federación Patronal (resto)", "medio": "master", "recurrente": true, "monto": 136918, "id": "s23", "categoria": "Seguros"},
  {"tipo": "gasto", "detalle": "Rappi", "medio": "master", "recurrente": true, "monto": 14880, "id": "s24", "categoria": "Alimentación"},
  {"tipo": "gasto", "detalle": "PlayStation", "medio": "master", "recurrente": true, "montoUsd": 11.99, "moneda": "USD", "id": "s25", "categoria": "Suscripciones"},
  {"tipo": "gasto", "detalle": "Despegar", "monto": 37905.96, "medio": "icbc", "cuotas": 12, "mesInicio": "2026-02", "id": "s26", "categoria": "Viajes"},
  {"tipo": "gasto", "detalle": "Almundo", "monto": 483870.36, "medio": "icbc", "cuotas": 12, "mesInicio": "2026-03", "id": "s27", "categoria": "Viajes"},
  {"tipo": "gasto", "detalle": "Mercadolibre", "monto": 102528, "medio": "icbc", "cuotas": 12, "mesInicio": "2026-05", "id": "s28", "categoria": "Hogar y compras"},
  {"tipo": "gasto", "detalle": "Run", "monto": 25309.98, "medio": "icbc", "cuotas": 6, "mesInicio": "2026-06", "id": "s29", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Run", "monto": 6409.98, "medio": "icbc", "cuotas": 6, "mesInicio": "2026-06", "id": "s30", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Perfumsnow", "monto": 131949.96, "medio": "icbc", "cuotas": 6, "mesInicio": "2026-07", "id": "s31", "categoria": "Cuidado personal"},
  {"tipo": "gasto", "detalle": "Nike La Plata", "monto": 227997.96, "medio": "icbc", "cuotas": 6, "mesInicio": "2026-07", "persona": "Betty", "pct": 0.4737, "id": "s32", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Gaona", "monto": 61492.5, "medio": "icbc", "cuotas": 9, "mesInicio": "2026-07", "id": "s33", "categoria": "Hogar y compras"},
  {"tipo": "gasto", "detalle": "Perfumeriaspigmento", "monto": 223519.92, "medio": "icbc", "cuotas": 24, "mesInicio": "2026-07", "id": "s34", "categoria": "Otros"},
  {"tipo": "gasto", "detalle": "Simplicity La Plata", "monto": 31498.98, "medio": "icbc", "cuotas": 3, "mesInicio": "2026-08", "id": "s35", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Kingofkings", "monto": 98994, "medio": "icbc", "cuotas": 3, "mesInicio": "2026-08", "id": "s36", "categoria": "Otros"},
  {"tipo": "gasto", "detalle": "Confeccionesseman", "monto": 69990, "medio": "icbc", "cuotas": 6, "mesInicio": "2026-08", "id": "s37", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Kevingston", "monto": 123999.96, "medio": "icbc", "cuotas": 6, "mesInicio": "2026-08", "id": "s38", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Seven Electronics", "monto": 80888.04, "medio": "icbc", "cuotas": 3, "mesInicio": "2026-09", "id": "s39", "categoria": "Hogar y compras"},
  {"tipo": "gasto", "detalle": "Thebrandschoi", "monto": 57325.02, "medio": "icbc", "cuotas": 3, "mesInicio": "2026-09", "id": "s40", "categoria": "Otros"},
  {"tipo": "gasto", "detalle": "Opensports", "monto": 20000.04, "medio": "icbc", "cuotas": 3, "mesInicio": "2026-09", "id": "s41", "categoria": "Otros"},
  {"tipo": "gasto", "detalle": "Iey", "monto": 35991.0, "medio": "icbc", "cuotas": 6, "mesInicio": "2026-09", "id": "s42", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Blossomfragancias", "monto": 114000, "medio": "icbc", "cuotas": 3, "mesInicio": "2026-09", "id": "s43", "persona": "Federico Catenazzi", "pct": 0.5, "categoria": "Cuidado personal"},
  {"tipo": "gasto", "detalle": "Vertical Skisnow (Compra Nueva)", "monto": 171932.4, "medio": "icbc", "cuotas": 3, "mesInicio": "2026-10", "excepcional": true, "id": "s44", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Vertical Skisnow (Compra Nueva)", "monto": 21999, "medio": "icbc", "cuotas": 3, "mesInicio": "2026-10", "excepcional": true, "id": "s45", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Fiambreriaale (Compra Nueva)", "monto": 26852.5, "medio": "icbc", "cuotas": 2, "mesInicio": "2026-10", "id": "s46", "categoria": "Otros"},
  {"tipo": "gasto", "detalle": "Bidcom", "monto": 759769.92, "medio": "master", "cuotas": 18, "mesInicio": "2025-06", "id": "s47", "categoria": "Hogar y compras"},
  {"tipo": "gasto", "detalle": "Bidcom", "monto": 78723.72, "medio": "master", "cuotas": 18, "mesInicio": "2025-12", "id": "s48", "categoria": "Hogar y compras"},
  {"tipo": "gasto", "detalle": "Despegar", "monto": 204613.56, "medio": "master", "cuotas": 12, "mesInicio": "2026-02", "id": "s49", "categoria": "Viajes"},
  {"tipo": "gasto", "detalle": "Despegar", "monto": 52397.28, "medio": "master", "cuotas": 12, "mesInicio": "2026-02", "id": "s50", "categoria": "Viajes"},
  {"tipo": "gasto", "detalle": "Despegar", "monto": 171326.16, "medio": "master", "cuotas": 12, "mesInicio": "2026-02", "id": "s51", "categoria": "Viajes"},
  {"tipo": "gasto", "detalle": "Www.Fravega.Com", "monto": 18749.16, "medio": "master", "cuotas": 12, "mesInicio": "2026-03", "id": "s52", "categoria": "Otros"},
  {"tipo": "gasto", "detalle": "Shop Gallery Mendoza", "monto": 70099.98, "medio": "master", "cuotas": 6, "mesInicio": "2026-07", "id": "s53", "categoria": "Viajes"},
  {"tipo": "gasto", "detalle": "Alfisjeans", "monto": 78900, "medio": "master", "cuotas": 3, "mesInicio": "2026-08", "id": "s54", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Visaur", "monto": 2599998.9, "medio": "bna", "cuotas": 30, "mesInicio": "2025-02", "id": "s55", "categoria": "Viajes"},
  {"tipo": "gasto", "detalle": "Home Sweet S.A.", "monto": 74263.92, "medio": "bna", "cuotas": 24, "mesInicio": "2025-06", "id": "s56", "categoria": "Hogar y compras"},
  {"tipo": "gasto", "detalle": "Consumiblesds", "monto": 8870.94, "medio": "bna", "cuotas": 18, "mesInicio": "2026-02", "id": "s57", "categoria": "Hogar y compras"},
  {"tipo": "gasto", "detalle": "Consumiblesds", "monto": 44457.84, "medio": "bna", "cuotas": 18, "mesInicio": "2026-02", "id": "s58", "categoria": "Hogar y compras"},
  {"tipo": "gasto", "detalle": "Perfumeria Pigmento", "monto": 47758.5, "medio": "bna", "cuotas": 18, "mesInicio": "2026-03", "id": "s59", "categoria": "Otros"},
  {"tipo": "gasto", "detalle": "Perfumeria Pigmento", "monto": 126984.6, "medio": "bna", "cuotas": 18, "mesInicio": "2026-05", "id": "s60", "categoria": "Otros"},
  {"tipo": "gasto", "detalle": "Simplicity La Plata", "monto": 43144.92, "medio": "bna", "cuotas": 12, "mesInicio": "2026-05", "id": "s61", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Perfumeria Pigmento", "monto": 52423.56, "medio": "bna", "cuotas": 18, "mesInicio": "2026-07", "id": "s62", "categoria": "Otros"},
  {"tipo": "gasto", "detalle": "Busplus", "monto": 25200, "medio": "bna", "cuotas": 3, "mesInicio": "2026-09", "id": "s63", "categoria": "Transporte y nafta"},
  {"tipo": "gasto", "detalle": "Busplus", "monto": 28980, "medio": "bna", "cuotas": 3, "mesInicio": "2026-09", "id": "s64", "categoria": "Transporte y nafta"},
  {"tipo": "gasto", "detalle": "Gadnic", "monto": 47187.9, "medio": "hipo", "cuotas": 15, "mesInicio": "2025-10", "id": "s65", "categoria": "Hogar y compras"},
  {"tipo": "gasto", "detalle": "Mercadolibre", "monto": 49128.66, "medio": "hipo", "cuotas": 6, "mesInicio": "2026-05", "id": "s66", "categoria": "Hogar y compras"},
  {"tipo": "gasto", "detalle": "Viaje: nafta, Ubers, Patagonia, comidas", "monto": 450385, "medio": "icbc", "mesInicio": "2026-10", "cuotas": 1, "persona": "Sol", "pct": 0.5, "excepcional": true, "id": "s67", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Viaje: Airbnb Bariloche", "montoUsd": 105, "moneda": "USD", "medio": "icbc", "mesInicio": "2026-10", "cuotas": 1, "persona": "Sol", "pct": 0.5, "excepcional": true, "id": "s68", "categoria": "Viajes"},
  {"tipo": "gasto", "detalle": "Bariloche: 23 consumos en 1 pago", "monto": 1079779, "medio": "efectivo", "mesInicio": "2026-10", "cuotas": 1, "persona": "Sol", "pct": 0.5, "pagadoPor": "otro", "excepcional": true, "id": "s69", "categoria": "Viajes"},
  {"tipo": "gasto", "detalle": "Aerolíneas Maestro EZE", "monto": 68970, "medio": "efectivo", "mesInicio": "2026-10", "cuotas": 1, "persona": "Sol", "pct": 0.5, "pagadoPor": "otro", "excepcional": true, "id": "s70", "categoria": "Viajes"},
  {"tipo": "gasto", "detalle": "Catedral Alta Patagonia (pases Bariloche)", "monto": 334000, "medio": "efectivo", "mesInicio": "2026-10", "cuotas": 6, "persona": "Sol", "pct": 0.5, "pagadoPor": "otro", "excepcional": true, "id": "s71", "categoria": "Indumentaria"},
  {"tipo": "gasto", "detalle": "Villa La Angostura: alojamiento, pases, escuela y equipos", "monto": 1980000, "medio": "efectivo", "mesInicio": "2026-10", "cuotas": 11, "persona": "Sol", "pct": 0.5, "pagadoPor": "otro", "excepcional": true, "id": "s72", "categoria": "Viajes"}
];

/* ===================== FECHAS ===================== */
const MESN = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const idxMes = (mk) => +mk.slice(0, 4) * 12 + (+mk.slice(5, 7) - 1);
const mesDeIdx = (n) => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
const sumaMes = (mk, n) => mesDeIdx(idxMes(mk) + n);
const distMes = (a, b) => idxMes(b) - idxMes(a);
const etiqMes = (mk) => `${MESN[+mk.slice(5, 7) - 1]} ${mk.slice(2, 4)}`;
const etiqMesLargo = (mk) => `${MESN[+mk.slice(5, 7) - 1]} 20${mk.slice(2, 4)}`;
// Período de caja. Si cobrás el sueldo el día X, todo lo que pasa desde el X de un mes
// es del mes siguiente: el sueldo del 28/10 paga noviembre, y noviembre arranca el 28/10.
// DIA_CORTE = 0 vuelve a meses calendario (cfg.mesPorSueldo = false).
let DIA_CORTE = 0;
function fijarPeriodo(cfg) {
  DIA_CORTE = cfg && cfg.mesPorSueldo !== false ? Math.min(28, Math.max(0, Math.round(+cfg.diaCobro || 0))) : 0;
}
// Fecha local (no UTC): a las 22 h de Argentina, UTC ya es el día siguiente.
const fechaLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
// A qué período de caja pertenece una fecha YYYY-MM-DD
const periodoDe = (iso) => {
  const t = String(iso || "");
  const mk = t.slice(0, 7);
  if (!DIA_CORTE || !/^\d{4}-\d{2}-\d{2}/.test(t)) return mk;
  return +t.slice(8, 10) >= DIA_CORTE ? sumaMes(mk, 1) : mk;
};
const mesDeHoy = () => periodoDe(fechaLocal());
// Período en que se cargó un movimiento, sacado de su id ("m" + milisegundos).
// Sirve para que un recurrente no cuente en meses anteriores a su alta.
const mesAltaDeId = (id) => {
  const r = /^m(\d{13})$/.exec(String(id || ""));
  if (!r) return null;
  const d = new Date(+r[1]);
  if (isNaN(d)) return null;
  return periodoDe(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
};
const hoyISO = () => fechaLocal();
// Nombre corto de un período: "sueldo de nov" (el período 2026-12 arranca con el sueldo del 28/11)
function nombreSueldo(mk) {
  return DIA_CORTE ? `sueldo de ${MESN[+sumaMes(mk, -1).slice(5, 7) - 1]}` : etiqMesLargo(mk);
}
// Cuándo le devolvés algo que pagó otra persona: este período o los que siguen (nunca uno ya cerrado)
const opcionesDevolver = (fecha) => {
  const base = periodoDe(fecha || hoyISO());
  const ini = idxMes(base) < idxMes(mesDeHoy()) ? mesDeHoy() : base;
  return [0, 1, 2, 3].map((k) => sumaMes(ini, k));
};
// En Gastos, pct es siempre la parte de la otra persona. En el flujo, si pagó la otra persona,
// pct es TU parte (lo que le debés). La cuenta es la misma en los dos sentidos.
const pctAlFlujo = (g) => {
  const p = Math.min(1, Math.max(0, isFinite(+g.pct) ? +g.pct : 0.5));
  return g.pagadoPor === "otro" ? Math.round((1 - p) * 10000) / 10000 : p;
};

const plata = (n, d = 0) =>
  (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d });
const corta = (n) => {
  const a = Math.abs(n), s = n < 0 ? "-" : "";
  if (a >= 1e6) return s + "$" + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + "M";
  if (a >= 1000) return s + "$" + Math.round(a / 1000) + "k";
  return plata(n);
};

/* ===================== LECTOR DE RESÚMENES ===================== */
// Lector de resúmenes de tarjeta argentinos.
// Hallazgo clave: el resumen NO lo arma el banco, lo arma el procesador (Prisma/Visa
// o Mastercard). Por eso alcanzan DOS moldes para cubrir casi todas las tarjetas.

const RMESES = { ene:1, feb:2, mar:3, abr:4, may:5, jun:6, jul:7, ago:8, sep:9, set:9, oct:10, nov:11, dic:12 };
const RMESL = { enero:1, febrero:2, marzo:3, abril:4, mayo:5, junio:6, julio:7,
               agosto:8, septiembre:9, setiembre:9, octubre:10, noviembre:11, diciembre:12 };

const rnum = (s) => {
  if (!s) return 0;
  const neg = /-\s*$/.test(s) || /^\s*-/.test(s);
  const v = parseFloat(String(s).replace(/[^\d.,-]/g, "").replace(/\./g, "").replace(",", "."));
  return isNaN(v) ? 0 : (neg ? -Math.abs(v) : v);
};

// "20 Ago 26" | "20-Ago-26" | "20 ago. 26" | "20.08.26" | "30-12-24"
function rFecha(txt) {
  if (!txt) return null;
  let m = txt.match(/(\d{1,2})[\s\-.]+([A-Za-zÁ-úá-ú]{3,10})\.?[\s\-.]+(\d{2,4})/);
  if (m) {
    const mes = RMESES[m[2].toLowerCase().slice(0, 3)];
    if (mes) return riso(+m[1], mes, +m[3]);
  }
  m = txt.match(/(\d{1,2})[.\-\/](\d{1,2})[.\-\/](\d{2,4})/);
  if (m) return riso(+m[1], +m[2], +m[3]);
  return null;
}
const riso = (d, m, y) => {
  y = y < 100 ? 2000 + y : y;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

// Fecha que acompaña a una etiqueta: en la misma línea, o abajo en la misma columna.
// El Hipotecario pone "VTO. ANTERIOR … PROXIMO CIERRE" y en la línea de abajo
// "09 Oct 26 … 26 Nov 26": la buena es la que está debajo de la etiqueta, no la primera.
const RFECHA_G = /\d{1,2}[\s\-.]+[A-Za-zÁ-úá-ú]{3,10}\.?[\s\-.]+\d{2,4}|\d{1,2}[.\-\/]\d{1,2}[.\-\/]\d{2,4}/g;
function rFechaEtiqueta(t, re) {
  const lineas = t.split("\n");
  for (let i = 0; i < lineas.length; i++) {
    const m = lineas[i].match(re);
    if (!m) continue;
    const resto = lineas[i].slice(m.index + m[0].length).replace(/^[\s:.]+/, "");
    const f = rFecha(resto.slice(0, 20));
    if (f) return f;
    for (let j = i + 1; j <= i + 2 && j < lineas.length; j++) {
      const cerca = [...lineas[j].matchAll(RFECHA_G)]
        .map((x) => ({ f: rFecha(x[0]), d: Math.abs(x.index - m.index) }))
        .filter((x) => x.f && x.d <= 25)
        .sort((a, b) => a.d - b.d);
      if (cerca.length) return cerca[0].f;
    }
  }
  return null;
}

function rCiclos(t) {
  const b = (re) => { const m = t.match(re); return m ? rFecha(m[1]) : null; };
  const c = {
    cierre:    b(/CIERRE\s+ACTUAL:?\s*([^\n$]{6,20})/i) || b(/ESTADO DE CUENTA AL:?\s*([^\n$]{6,20})/i)
             || b(/\bCIERRE\s+(\d{1,2}[\s\-][A-Za-z]{3,4}[\s\-]\d{2})/i),
    vto:       b(/VENCIMIENTO\s+ACTUAL:?\s*([^\n$]{6,20})/i)
             || b(/VENCIMIENTO\s+(\d{1,2}\s+[A-Za-z]{3,4}\s+\d{2})/i)
             || b(/VENCIMIENTO\s+SALDO[^\n]*(?:\n[^\n]*){0,2}\n\s*(\d{1,2}\s+[A-Za-z]{3,4}\.?\s+\d{2})\s+\d/i),
    proxCierre: rFechaEtiqueta(t, /PROX(?:IMO)?\.?[ \t]*CIERRE/i),
    proxVto:    rFechaEtiqueta(t, /PROX(?:IMO)?\.?[ \t]*(?:VTO|VENCIMIENTO)\.?/i),
  };
  // Fechas que no pueden ser: mejor ninguna que una mala (se guardan como ciclos reales)
  if (c.cierre && c.vto && c.vto <= c.cierre) c.vto = null;
  if (c.proxCierre && c.cierre && c.proxCierre <= c.cierre) { c.proxCierre = null; c.proxVto = null; }
  if (c.proxVto && c.proxVto <= (c.proxCierre || c.vto || "")) c.proxVto = null;
  return c;
}

function rEmisor(t) {
  const T = t.toUpperCase();
  const banco = /HIPOTECARIO/.test(T) ? "Banco Hipotecario"
    : /BANCO NACION|BANCO DE LA NACION|\bBNA\b|NACION EFECTIVO/.test(T) ? "Banco Nación"
    : /BANCO\s*\n?\s*PROVINCIA|PROVINCIA NET|BIP M/.test(T) ? "Banco Provincia"
    : /ICBC/.test(T) ? "ICBC" : "Desconocido";
  const marca = /MASTERCARD|MASTCLI/.test(T) ? "Mastercard" : "Visa";
  return { banco, marca, molde: marca === "Mastercard" ? "mastercard" : "visa" };
}

// Ruido: impuestos, pagos, totales — no son consumos del usuario
const RRUIDO = /IMPUESTO DE SELLOS|IIBB|IVA RG|DB\.RG|DEV\.?IMP|PERCEP|SU PAGO|SALDO ANTERIOR|SALDO ACTUAL|PAGO MINIMO|Total Consumos|TOTAL TITULAR|COM\.POR MANT|MEMBRESIA|LIMITES|CUOTAS A VENCER|Cuotas a vencer|TNA|TEM|Plan V/i;

// Un detalle de verdad tiene alguna palabra que no sea un mes ("26 Nov 26" o "-,--" no son compras)
const rEsMes = (w) => {
  const x = w.toLowerCase();
  return !!RMESES[x.slice(0, 3)] && (x.length === 3 || Object.keys(RMESL).some((n) => n.startsWith(x)));
};
const rTienePalabra = (det) => (det.match(/[A-Za-zÁ-úá-ú]{3,}/g) || []).some((w) => !rEsMes(w));

function rMovs(t, molde, ref) {
  const anioRef = ref ? +ref.slice(0, 4) : null;
  const out = [];
  const creditos = [];   // anulaciones y bonificaciones dentro de los consumos
  let mesCtx = null, anioCtx = null;

  for (const raw of t.split("\n")) {
    const l = raw.replace(/\s+$/, "");
    if (!l.trim() || RRUIDO.test(l)) continue;

    // ICBC agrupa por mes: "26 Enero 07 006463 * DESPEGAR C.08/12  3.158,83"
    // A veces el mes viene abreviado: "26 Setiem. 01 ..." / "26 Agosto 21 ..."
    let cab = l.match(/^\s*(\d{2})\s+([A-Za-z]{3,10})\.?\s+/);
    if (cab) {
      const w = cab[2].toLowerCase();
      const esMes = RMESES[w.slice(0, 3)] && Object.keys(RMESL).some((n) => n.startsWith(w));
      // "05 Nov 26" en la cabecera del Hipotecario es una fecha, no el año 2005
      const anio = 2000 + +cab[1];
      const anioOk = !anioRef || (anio >= anioRef - 4 && anio <= anioRef + 1);
      if (esMes && anioOk) { anioCtx = anio; mesCtx = RMESES[w.slice(0, 3)]; }
      else cab = null;
    }

    // Cuotas: "C.08/12" | "Cuota 18/18" | "16/18"
    // "C.08/12" | "Cuota 18/18" | "16/18" suelto (Mastercard) — con o sin comprobante en el medio
    const cuo = l.match(/(?:C\.|Cuota\s+)(\d{1,2})\s*\/\s*(\d{1,2})/i)
             || l.match(/\s(\d{1,2})\/(\d{1,2})\s+(?:\d{4,7}\s+)?[\d.,]+\s*$/);

    // Importes al final de la línea
    const imps = l.match(/-?\d[\d.]*,\d{2}-?/g);
    if (!imps || !imps.length) continue;

    let f = null;
    if (cab) {
      const d = l.slice(cab[0].length).match(/^\s*(\d{1,2})\s/);
      if (d && mesCtx) f = riso(+d[1], mesCtx, anioCtx);
    } else {
      f = rFecha(l.slice(0, 26));
      if (!f && mesCtx) {
        const d = l.match(/^\s{2,}(\d{1,2})\s+\d{3,}/);
        if (d) f = riso(+d[1], mesCtx, anioCtx);
      }
    }
    if (!f) continue;

    // Detalle: sin fecha, sin comprobante, sin cuotas, sin importes
    let det = l
      .replace(/^\s*\d{2}\s+[A-Za-zÁ-ú]+\.?\s+/i, "")
      .replace(/^\s*[\d\-.\/A-Za-z]{6,14}\s+/, "")
      .replace(/^\s*\d{4,7}\s*[*K]?\s+/, "")
      .replace(/(?:C\.|Cuota\s+)?\b\d{1,2}\s*\/\s*\d{1,2}\b/i, "")
      .replace(/-?\d[\d.]*,\d{2}-?/g, "")
      .replace(/\s{2,}/g, " ").trim();
    det = det.replace(/^\**\s*/, "").replace(/\s*\*+$/, "").trim();
    det = det.replace(/\s+\d{5}\s*$/, "").trim();          // comprobante al final (Mastercard)
    det = det.replace(/^\d{1,2}\s+\d{4,7}\s*[*K]?\s+/, "").trim();  // "07 006463 *" (ICBC)
    det = det.replace(/\s+\d{6,}\s*$/, "").trim();          // referencias largas
    if (!det || det.length < 3 || !rTienePalabra(det)) continue;

    // Dólares: si hay dos importes y el último es chico, el consumo es en USD
    let monto = rnum(imps[imps.length - 1]), usd = null;
    if (imps.length >= 2 && /USD|U\$S/i.test(l)) { usd = rnum(imps[imps.length - 1]); monto = 0; }
    else if (/USD/i.test(det) && monto < 1000) { usd = monto; monto = 0; }
    if (monto < 0) {
      // Los pagos y la devolución de impuestos no son consumos. Las anulaciones y
      // bonificaciones de un comercio sí: las cruzamos con su compra más abajo.
      // Ojo: "MERPAGO*..." contiene PAGO; los pagos de verdad dicen "SU PAGO"
      if (!/SU PAGO|PAGO EN|DEV\.?\s*IMP|SALDO|PERCEP/i.test(l)) creditos.push({ det, monto: -monto });
      continue;
    }
    if (!monto && !usd) continue;

    out.push({
      fecha: f,
      detalle: det.slice(0, 46),
      monto: usd ? 0 : monto,
      montoUsd: usd,
      cuota: cuo ? +cuo[1] : 1,
      cuotas: cuo ? +cuo[2] : 1,
    });
  }
  // Cruce de créditos: "MERCADOLIBRE 9.990 / MERCADOLIBRE 9.990-" se anulan;
  // "BONIF. CONSUMO DIMAWOL 4.960-" le baja el importe a la compra de DIMAWOL.
  const pal = (x) => x.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/)
    .filter((w) => w.length >= 4 && !/^(bonif|consumo|merpago|anulacion|devol)/.test(w));
  creditos.forEach((c) => {
    const pc = pal(c.det);
    const cand = out.filter((m) => !m._anulado && m.monto > 0 && pal(m.detalle).some((w) => pc.includes(w)));
    if (!cand.length) return;
    const igual = cand.find((m) => Math.abs(m.monto - c.monto) < 1);
    if (igual) { igual._anulado = true; return; }
    const m = cand[cand.length - 1];
    if (m.cuotas > 1) m.bonif = (m.bonif || 0) + c.monto;   // en cuotas: va como reintegro único
    else if (m.monto > c.monto) m.monto = Math.round((m.monto - c.monto) * 100) / 100;
  });
  return out.filter((m) => !m._anulado);
}

// El resumen declara su propio total: lo usamos para autoverificar
function rTotal(t) {
  const m = [...t.matchAll(/Total Consumos[^\n]*?(\d[\d.]*,\d{2})/gi)];
  if (m.length) return m.reduce((a, x) => a + rnum(x[1]), 0);
  const m2 = t.match(/TOTAL TITULAR[^\n]*?(\d[\d.]*,\d{2})/i);
  return m2 ? rnum(m2[1]) : null;
}

// La TNA de financiación y el pago mínimo están en el resumen: son la base del comparador.
// Cuidado: los resúmenes traen la tasa en pesos Y la de dólares, y hay que quedarse con la de pesos.
function rFinanciero(t) {
  const lineas = t.split("\n");
  const enDolares = (l) => /U\$S|USD|d[oó]lar/i.test(l);

  // Juntamos todas las TNA que NO estén en un contexto de dólares y nos quedamos con la mayor:
  // en Argentina la tasa en pesos siempre supera holgadamente a la de dólares.
  const tasas = [];
  lineas.forEach((l) => {
    [...l.matchAll(/TNA\s*(?:Fija)?\s*:?\s*\$?\s*([\d.]+,\d+)/gi)].forEach((m) => {
      const antes = l.slice(0, m.index);
      const desp = l.slice(m.index, m.index + 40);
      if (!enDolares(desp) && !/U\$S\s*$/.test(antes)) tasas.push(rnum(m[1]));
    });
  });
  const tna = tasas.length ? Math.max(...tasas.filter((x) => x > 0 && x < 400)) : null;

  const buscar = (re) => {
    for (const l of lineas) {
      const m = l.match(re);
      if (m) return rnum(m[1]);
    }
    return null;
  };
  return {
    tna: tna || null,
    tem: tna ? Math.round((Math.pow(1 + tna / 100 / 12, 1) - 1) * 100 * 1000) / 1000 : null,
    pagoMinimo: buscar(/PAGO\s*M[IÍ]NIMO[^\d]{0,20}([\d.]+,\d{2})/i)
              || buscar(/PAGO MINIMO\s+([\d.]+,\d{2})/i),
    saldo: buscar(/LA SUMA DE\s*\$?\s*([\d.]+,\d{2})/i)
         || buscar(/SALDO\s*ACTUAL[^\d]{0,20}([\d.]+,\d{2})/i),
  };
}

function leerResumen(texto) {
  const em = rEmisor(texto);
  const ciclos = rCiclos(texto);
  const ref = ciclos.cierre;
  // Fuera de la ventana razonable (más de 4 años antes del cierre o después) no es un consumo
  const movs = rMovs(texto, em.molde, ref).filter((m) => !ref
    || (m.fecha >= `${+ref.slice(0, 4) - 4}${ref.slice(4)}` && m.fecha <= sumaDias(ref, 31)));
  const dec = rTotal(texto);
  // "Total Consumos" no incluye intereses ni IVA: para controlar, sumamos solo las compras
  const suma = movs.filter((m) => !esCargoResumen(m.detalle))
    .reduce((a, m) => a + m.monto - (m.bonif || 0), 0);
  return {
    ...em, ciclos, movs, fin: rFinanciero(texto),
    control: { declarado: dec, sumado: Math.round(suma * 100) / 100,
               dif: dec ? Math.round((suma - dec) * 100) / 100 : null },
  };
}




/* ===================== DEUDAS ENTRE USUARIOS ===================== */
const ESTADOS = {
  pendiente:   { nombre: "Esperando respuesta", color: "ambar" },
  aceptada:    { nombre: "Aceptada",            color: "tinta" },
  rechazada:   { nombre: "Rechazada",           color: "rojo" },
  dice_pagada: { nombre: "Dice que pagó",       color: "ambar" },
  saldada:     { nombre: "Saldada",             color: "verde" },
};
const ABIERTAS = ["pendiente", "aceptada", "dice_pagada"];

// Buscar a alguien por su @usuario. El mail queda privado.
async function buscarUsuario(handle) {
  const h = String(handle || "").trim().replace(/^@/, "").toLowerCase();
  if (h.length < 2) return null;
  const { data, error } = await sb.from("perfiles")
    .select("id, usuario, nombre").ilike("usuario", h).limit(1);
  if (error || !data || !data.length) return null;
  return data[0];
}

async function traerDeudas(uid) {
  const { data, error } = await sb.from("deudas")
    .select("*").or(`acreedor.eq.${uid},deudor.eq.${uid}`)
    .order("creado", { ascending: false }).limit(400);
  if (error) throw error;
  return data || [];
}

// Neto por persona: positivo = te deben, negativo = debés
function netoPorPersona(deudas, uid, perfiles) {
  const m = {};
  (deudas || []).filter((d) => ABIERTAS.includes(d.estado)).forEach((d) => {
    const otro = d.acreedor === uid ? d.deudor : d.acreedor;
    const signo = d.acreedor === uid ? 1 : -1;
    if (!m[otro]) m[otro] = { id: otro, neto: 0, items: [],
      nombre: (perfiles && perfiles[otro]) || "alguien" };
    m[otro].neto += signo * (+d.monto || 0);
    m[otro].items.push(d);
  });
  return Object.values(m).sort((a, b) => Math.abs(b.neto) - Math.abs(a.neto));
}

// Lo que necesita atención mía: deudas que me cargaron y no respondí,
// o pagos que me avisaron y no confirmé.
function requierenAccion(deudas, uid) {
  return (deudas || []).filter((d) =>
    (d.deudor === uid && d.estado === "pendiente") ||
    (d.acreedor === uid && d.estado === "dice_pagada"));
}

/* ===================== COTIZACIONES EN VIVO ===================== */
// Dos APIs públicas gratuitas, sin clave:
//  · ArgentinaDatos (MIT) → tasas de plazo fijo de cada banco, reportadas al BCRA
//  · data912 → precios de acciones, CEDEARs y bonos del mercado argentino
const API_TASAS = "https://api.argentinadatos.com/v1/finanzas/tasas/plazoFijo";
const API_MERCADO = {
  accion: "https://data912.com/live/arg_stocks",
  cedear: "https://data912.com/live/arg_cedears",
  bono:   "https://data912.com/live/arg_bonds",
};

// Cache en el navegador: las cotizaciones no cambian tanto como para pedirlas a cada rato
function cacheLeer(clave, minutos) {
  try {
    const raw = localStorage.getItem("coti:" + clave);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (Date.now() - d.t >= minutos * 60000) return null;
    return d.v;
  } catch (e) { return null; }
}
function cacheGuardar(clave, v) {
  try { localStorage.setItem("coti:" + clave, JSON.stringify({ t: Date.now(), v })); } catch (e) { /* lleno */ }
}

// UVA diaria del BCRA. Devuelve [{fecha, valor}] ordenado por fecha.
async function traerUva() {
  const cache = cacheLeer("uva", 360);
  if (cache) return cache;
  const r = await fetch("https://api.argentinadatos.com/v1/finanzas/indices/uva");
  if (!r.ok) throw new Error("uva");
  const d = await r.json();
  const l = (Array.isArray(d) ? d : [])
    .filter((x) => x && /^\d{4}-\d{2}-\d{2}/.test(x.fecha) && +x.valor > 0)
    .map((x) => ({ fecha: x.fecha.slice(0, 10), valor: +x.valor }))
    .sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
    .slice(-500);                    // con el último año y pico alcanza
  cacheGuardar("uva", l);
  return l;
}
// Elige la UVA "del día 10" más nueva publicada (el BCRA la anticipa unas semanas)
function uvaDelDia10(lista) {
  const d10 = (lista || []).filter((x) => x.fecha.slice(8, 10) === "10");
  const u = d10.length ? d10[d10.length - 1] : (lista || [])[(lista || []).length - 1];
  return u ? { mes: u.fecha.slice(0, 7), valor: Math.round(u.valor * 100) / 100, fecha: u.fecha } : null;
}
// Inflación mensual publicada por el INDEC, como fracción: { "2026-08": 0.019 }
async function traerInflacion() {
  const cache = cacheLeer("inflacion", 720);
  if (cache) return cache;
  const r = await fetch("https://api.argentinadatos.com/v1/finanzas/indices/inflacion");
  if (!r.ok) throw new Error("inflacion");
  const d = await r.json();
  const m = {};
  (Array.isArray(d) ? d : []).forEach((x) => {
    if (x && /^\d{4}-\d{2}/.test(x.fecha) && isFinite(+x.valor)) m[x.fecha.slice(0, 7)] = +x.valor / 100;
  });
  cacheGuardar("inflacion", m);
  return m;
}

async function traerTasas() {
  const cache = cacheLeer("tasas", 720);          // 12 h: las tasas se mueven poco
  if (cache) return cache;
  const r = await fetch(API_TASAS);
  if (!r.ok) throw new Error("tasas");
  const d = await r.json();
  const lista = (Array.isArray(d) ? d : [])
    .filter((x) => x && x.entidad && (x.tnaClientes || x.tnaNoClientes))
    .map((x) => ({
      entidad: x.entidad,
      // La API devuelve la TNA en tanto por uno (0,32) o en porcentaje (32) según la fuente
      tna: normTna(x.tnaClientes || x.tnaNoClientes),
    }))
    .filter((x) => x.tna > 0 && x.tna < 300)
    .sort((a, b) => b.tna - a.tna);
  cacheGuardar("tasas", lista);
  return lista;
}
// Para buscar sin importar mayúsculas ni tildes
const normBusca = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const normTna = (v) => { const n = +v || 0; return n > 0 && n < 3 ? n * 100 : n; };

async function traerPrecios(tipo) {
  const url = API_MERCADO[tipo];
  if (!url) return {};
  const cache = cacheLeer("mkt:" + tipo, 30);     // 30 min
  if (cache) return cache;
  const r = await fetch(url);
  if (!r.ok) throw new Error("mercado");
  const d = await r.json();
  const mapa = {};
  (Array.isArray(d) ? d : []).forEach((x) => {
    const t = (x.symbol || x.ticker || "").toUpperCase();
    const p = +x.c || +x.close || +x.px_ask || +x.last || 0;
    if (t && p > 0) mapa[t] = p;
  });
  cacheGuardar("mkt:" + tipo, mapa);
  return mapa;
}

/* ===================== INVERSIONES ===================== */
const TIPOS_INV = [
  { id: "plazofijo", nombre: "Plazo fijo",  moneda: "ARS", rinde: true },
  { id: "remunerada", nombre: "Cuenta remunerada", moneda: "ARS", rinde: true },
  { id: "accion",    nombre: "Acción",      moneda: "ARS" },
  { id: "cedear",    nombre: "CEDEAR",      moneda: "ARS" },
  { id: "bono",      nombre: "Bono",        moneda: "ARS" },
  { id: "fci",       nombre: "Fondo común", moneda: "ARS" },
  { id: "cripto",    nombre: "Cripto",      moneda: "USD" },
];
// Los dólares NO son un tipo más: viven en cfg.reservasUsd, alimentados por las compras
// marcadas como ahorro. Si estuvieran también acá, el patrimonio los contaría dos veces.

// Papeles que se operan en el mercado argentino, para no tipear a mano
const PAPELES = {
  accion: ["GGAL", "YPFD", "PAMP", "BMA", "TXAR", "ALUA", "CEPU", "EDN", "LOMA", "SUPV",
           "TGSU2", "TGNO4", "CRES", "BBAR", "COME", "TRAN", "VALO", "MIRG", "IRSA", "BYMA",
           "CVH", "HARG", "METR", "AGRO", "CADO"],
  cedear: ["AAPL", "TSLA", "MSFT", "AMZN", "GOOGL", "NVDA", "META", "NFLX", "KO", "MELI",
           "DISN", "JNJ", "PG", "WMT", "XOM", "BABA", "SPY", "QQQ", "AMD", "PYPL", "SBUX",
           "V", "MA", "JPM", "BRKB", "PFE", "INTC", "GOLD", "VIST"],
  bono:   ["AL30", "AL35", "AL41", "GD30", "GD35", "GD38", "GD41", "GD46", "AE38",
           "TX26", "TX28", "TZX26", "TZX27", "BPOA7", "BPOB7", "BPOC7", "TO26", "PBA25"],
  cripto: ["BTC", "ETH", "USDT", "USDC", "DAI", "SOL", "BNB", "ADA", "DOGE", "XRP"],
};

// Interés simple devengado: el plazo fijo argentino no capitaliza dentro del plazo
function valorInversion(iv, tc) {
  if (!iv) return 0;
  const c = +iv.cantidad;
  const cant = isFinite(c) && c > 0 ? c : 0;
  if (iv.tipo === "plazofijo" || iv.tipo === "remunerada") {
    const capital = cant;
    const fechaOk = (f) => {
      if (!f) return null;
      const d = new Date(f + "T12:00:00");
      return isNaN(d.getTime()) ? null : d;
    };
    const desde = fechaOk(iv.fecha);
    const dias = desde ? Math.max(0, Math.floor((Date.now() - desde) / 86400000)) : 0;
    const vto = fechaOk(iv.vence);
    const tope = iv.tipo === "plazofijo" && vto && desde
      ? Math.max(0, Math.floor((vto - desde) / 86400000))
      : dias;
    const d = Math.min(dias, isFinite(tope) && tope > 0 ? tope : dias);
    const tna = isFinite(+iv.tna) ? +iv.tna : 0;
    const v = capital * (1 + (tna / 100) * ((isFinite(d) ? d : 0) / 365));
    return isFinite(v) ? v : 0;
  }
  const precio = +iv.precioActual || +iv.precioCompra || 0;
  const v = cant * precio * (iv.moneda === "USD" ? (+tc || 0) : 1);
  return isFinite(v) ? v : 0;
}

function resumenInversiones(lista, tc) {
  const l = lista || [];
  const total = l.reduce((a, x) => a + valorInversion(x, tc), 0);
  const porTipo = {};
  l.forEach((x) => {
    const t = (TIPOS_INV.find((y) => y.id === x.tipo) || {}).nombre || "Otros";
    porTipo[t] = (porTipo[t] || 0) + valorInversion(x, tc);
  });
  const invertido = l.reduce((a, x) => {
    const base = (+x.cantidad || 0) * (+x.precioCompra || 0);
    return a + (x.tipo === "plazofijo" || x.tipo === "remunerada"
      ? (+x.cantidad || 0)
      : (x.moneda === "USD" ? base * tc : base));
  }, 0);
  return { total, porTipo, invertido, resultado: total - invertido };
}

const BANCOS = [
  "Galicia", "Santander", "BBVA", "Nación", "Provincia", "Macro", "ICBC", "HSBC",
  "Credicoop", "Patagonia", "Supervielle", "Ciudad", "Hipotecario", "Comafi", "Itaú",
  "Brubank", "Uala", "Naranja X", "Mercado Pago", "Personal Pay", "Otro",
];
const MARCAS = ["Visa", "Mastercard", "Amex", "Cabal"];

// Adivinar la categoría por el texto ahorra un campo entero en la carga
// Los resúmenes traen basura del procesador: MERPAGO*, DLO*, códigos de referencia.
// Un diccionario resuelve casi todo sin IA: gratis, instantáneo y sin inventar nada.
const PREFIJOS = /^(MERPAGO|MERCADOPAGO|MP|DLO|PVS|CP|DEBIN|PEDIDOSYA|RAPIPAGO|TIENDANUBE|EBANX|DL)\s*[*.\-]\s*/i;

const COMERCIOS = {
  rappiargsas: "Rappi", rappi: "Rappi", pedidosya: "PedidosYa",
  meli: "Mercado Libre", mercadolibre: "Mercado Libre", ebanxsa: "Ebanx",
  fpatronal: "Federación Patronal", "fed patronal": "Federación Patronal", federa: "Federación Patronal",
  playstation: "PlayStation", "apple.com": "Apple", google: "Google",
  netflix: "Netflix", spotify: "Spotify", disney: "Disney+", hbo: "HBO Max",
  claro: "Claro", movistar: "Movistar", madacom: "Madacom", telepase: "Telepase",
  edelap: "Edelap", edenor: "Edenor", edesur: "Edesur", "bhn seguros": "Seguro BHN", bhn: "Seguro BHN",
  shell: "Shell", ypf: "YPF", axion: "Axion",
  disco: "Disco", coto: "Coto", carrefour: "Carrefour", jumbo: "Jumbo", "super juan": "Super Juan",
  nike: "Nike", adidasargenti: "Adidas", adidas: "Adidas", kevingston: "Kevingston",
  "las pepas": "Las Pepas", portsaid: "Portsaid", simplicity: "Simplicity",
  despegar: "Despegar", almundo: "Almundo", aerolineas: "Aerolíneas Argentinas",
  bidcom: "Bidcom", fravega: "Frávega", garbarino: "Garbarino", musimundo: "Musimundo",
  cinemalaplata: "Cine La Plata", cuspide: "Cúspide", buscalibreargenti: "Buscalibre",
  gadnic: "Gadnic", "seven electronics": "Seven Electronics",
  farmacia: "Farmacia", drugstorekapr: "Drugstore", kiosco: "Kiosco",
  alfisjeans: "Alfis Jeans", "get the look": "Get The Look", "casa tomada": "Casa Tomada",
  pigmento: "Perfumería Pigmento", perfumeria: "Perfumería", perfumsnow: "Perfum Snow",
  parfumerie: "Perfumería", opensports: "Open Sports", thebrandschoi: "The Brand's Choice",
  "las margaritas": "Las Margaritas", "home sweet": "Home Sweet", visaur: "Visaur",
  consumiblesds: "Consumibles", "shop gallery": "Shop Gallery", blossomfragancias: "Blossom",
  busplus: "BusPlus", tune: "Tune", kingofkings: "King of Kings",
  vegahernan: "Vega Hernán", gaona: "Gaona", florysol: "Florysol", pimpollo: "Pimpollo",
};

// "MERPAGO*FPATRONAL04351" -> "Federación Patronal"
function limpiarComercio(txt) {
  let t = String(txt || "").trim().replace(PREFIJOS, "").replace(/\s{2,}/g, " ").trim();

  const bajo = t.toLowerCase();
  for (const [clave, nombre] of Object.entries(COMERCIOS))
    if (bajo.includes(clave)) return nombre;

  // Solo lo que es CLARAMENTE un código: no queremos borrar el nombre del comercio.
  t = t.replace(/\s*[\/#]{1,2}\d{6,}.*$/, "");           // //4040486240026
  t = t.replace(/\s+\d{5,}\b/g, "");                      // " 368058701"
  t = t.replace(/\s*\([^)]*\)\s*$/, "");                  // "(USA,USD, )"
  t = t.replace(/\s+[A-Za-z]{2,}\d[A-Za-z0-9]{4,}\b/g, ""); // MVGMK6T7VUSD
  t = t.replace(/\s+(SRL|SA|SAS|S\.A\.?)[\s\-].*$/i, "");
  t = t.replace(/\d{2,}$/, "");                             // "LOOK233" -> "LOOK"
  t = t.replace(/^(WWW\.|HTTPS?:\/\/)/i, "").replace(/\.(COM\.AR|COM|AR)\b/i, "");
  t = t.replace(/[*\-\/.]+$/, "").replace(/\s{2,}/g, " ").trim();

  if (!t) return String(txt || "").trim();

  const SIGLAS = /^(sa|srl|sas|bhn|ypf|icbc|bna|usa|usd|ars)$/i;
  return t.toLowerCase().split(" ").filter(Boolean).map((p) =>
    SIGLAS.test(p) ? p.toUpperCase() : p.charAt(0).toUpperCase() + p.slice(1)
  ).join(" ").trim();
}

const PISTAS = {
  "Alimentación": ["super", "disco", "coto", "carrefour", "jumbo", "chino", "verdu", "carnice",
    "panade", "almacen", "dietetica", "vea ", "super juan", "kiosco", "pastas", "granja"],
  "Gastronomía y salidas": ["rappi", "pedidosya", "pedidos ya", "delivery", "mcdonald", "burger",
    "pizza", "bar", "cerveza", "boliche", "resto", "cine", "teatro", "birra", "cafe", "heladeria",
    "parrilla", "sushi", "cinema"],
  "Transporte y nafta": ["uber", "cabify", "didi", "sube", "taxi", "remis", "telepase", "peaje",
    "estaciona", "shell", "ypf", "axion", "puma", "nafta", "combustible", "gnc", "cochera"],
  "Vivienda y servicios": ["edelap", "edenor", "edesur", "camuzzi", "metrogas", "absa", "aysa",
    "expensas", "alquiler", "abl", "arba", "municipal"],
  "Suscripciones": ["netflix", "spotify", "disney", "hbo", "max ", "apple", "google", "youtube",
    "prime", "claro", "personal", "movistar", "internet", "madacom", "playstation", "chatgpt",
    "openai", "icloud", "telecom", "flow"],
  "Salud": ["farmacia", "osde", "swiss", "medic", "dentista", "kinesio", "psico", "laboratorio",
    "optica", "drugstore"],
  "Indumentaria": ["nike", "adidas", "zara", "ropa", "zapatilla", "remera", "campera", "jeans",
    "kevingston", "pepas", "portsaid", "simplicity", "indumentaria", "calzado", "sport"],
  "Deporte": ["gimnasio", "gym", "basquet", "futbol", "padel", "tenis", "club", "natacion"],
  "Cuidado personal": ["perfumeria", "peluqueria", "barberia", "cosmetic", "fragancia", "perfum"],
  "Hogar y compras": ["easy", "sodimac", "ferrete", "mueble", "deco", "limpieza", "bazar",
    "mercadolibre", "mercado libre", "fravega", "garbarino", "musimundo", "bidcom", "electro"],
  "Viajes": ["vuelo", "aerolineas", "latam", "hotel", "airbnb", "pasaje", "despegar", "almundo",
    "turismo", "excursion"],
  "Préstamos": ["prestamo", "prendario", "hipotecar", "cuota del prestamo"],
  "Seguros": ["seguro", "patronal", "bhn", "sancor", "rivadavia", "poliza"],
  "Educación": ["curso", "facultad", "libro", "capacita", "ingles", "universidad", "cuspide",
    "buscalibre", "libreria"],
};
function adivinarCategoria(texto) {
  const t = (texto || "").toLowerCase();
  if (!t.trim()) return "Otros";
  for (const [cat, pistas] of Object.entries(PISTAS))
    if (pistas.some((p) => t.includes(p))) return cat;
  return "Otros";
}

const CATEGORIAS = [
  "Alimentación", "Gastronomía y salidas", "Transporte y nafta", "Vivienda y servicios",
  "Salud", "Indumentaria", "Suscripciones", "Deporte", "Cuidado personal",
  "Hogar y compras", "Viajes", "Préstamos", "Seguros", "Educación", "Otros",
];

/* ===================== COTIZACIONES ===================== */
const FUENTES = [
  { id: "blue", nombre: "Blue" },
  { id: "oficial", nombre: "Oficial" },
  { id: "bolsa", nombre: "MEP" },
  { id: "cripto", nombre: "Cripto" },
];

async function traerCotizacion(fuente) {
  const r = await fetch(`https://dolarapi.com/v1/dolares/${fuente}`, { cache: "no-store" });
  if (!r.ok) throw new Error("no responde");
  const d = await r.json();
  if (!d || !d.venta) throw new Error("respuesta rara");
  return { compra: d.compra, venta: d.venta, fecha: d.fechaActualizacion || new Date().toISOString() };
}

// Devuelve la cotizacion viva, con lo ultimo conocido como respaldo.
function useCotizacion(fuente, activo) {
  const [coti, setCoti] = useState(() => {
    try { const c = JSON.parse(localStorage.getItem("flujo:coti") || "null"); return c; } catch (e) { return null; }
  });
  const [estado, setEstado] = useState("");

  const refrescar = useCallback(async () => {
    if (!activo) return;
    setEstado("buscando");
    try {
      const c = await traerCotizacion(fuente);
      const dato = { ...c, fuente, traido: Date.now() };
      setCoti(dato); setEstado("ok");
      try { localStorage.setItem("flujo:coti", JSON.stringify(dato)); } catch (e) {}
    } catch (e) { setEstado("error"); }
  }, [fuente, activo]);

  useEffect(() => {
    if (!activo) return;
    const viejo = !coti || coti.fuente !== fuente || Date.now() - (coti.traido || 0) > 30 * 60 * 1000;
    if (viejo) refrescar();
  }, [fuente, activo, refrescar]);

  return { coti, estado, refrescar };
}

/* ===================== MOTOR ===================== */
// Devuelve el mes en que se PAGA una compra hecha en `fecha` con `medio`.
// Los bancos no cierran un dia fijo del mes: arman el calendario a mano, casi siempre
// respetando el dia de la semana. Por eso usamos los ciclos REALES que carga el usuario
// desde su resumen, y solo estimamos mas alla del ultimo conocido.
function ciclosDe(m) {
  return (m.ciclos || []).slice().sort((a, b) => (a.cierre < b.cierre ? -1 : 1));
}

// Un ciclo por fecha de cierre: el real le gana al estimado. Y un estimado que cae
// a menos de 10 días de un ciclo real es ese mismo ciclo mal estimado: se va.
// Sin esto, el mismo ciclo quedaba guardado varias veces.
function normalizarCiclos(m) {
  if (!m || !Array.isArray(m.ciclos)) return m;
  const por = {};
  m.ciclos.forEach((c) => {
    if (!c || !c.cierre || !c.vto) return;
    const p = por[c.cierre];
    if (!p || (p.estimado && !c.estimado)) por[c.cierre] = c;
  });
  const todos = Object.values(por);
  const reales = todos.filter((c) => !c.estimado);
  const cerca = (a, b) => Math.abs(new Date(a + "T12:00:00") - new Date(b + "T12:00:00")) < 10 * 86400000;
  const lista = todos.filter((c) => !c.estimado || !reales.some((r) => cerca(r.cierre, c.cierre)));
  return { ...m, ciclos: lista.sort((a, b) => (a.cierre < b.cierre ? -1 : 1)) };
}

// Tarjetas cuyo resumen de este mes ya venció: si pagás el total, esa plata ya salió
// y tu saldo de hoy ya la tiene descontada. Solo aplica al mes en curso.
function tarjetasVencidasEnMes(medios, mk) {
  const hoy = hoyISO();
  const out = {};
  if (mk !== mesDeHoy()) return out;
  (medios || []).forEach((md) => {
    if (!md || md.id === "efectivo") return;
    const cs = ciclosDe(md).filter((c) => c && c.vto && periodoDe(c.vto) === mk);
    if (cs.length && cs.every((c) => c.vto < hoy)) out[md.id] = true;
  });
  return out;
}

// Estima el siguiente ciclo respetando el dia de la semana del ultimo real.
function siguienteCiclo(ult) {
  const av = (iso) => {
    const d = new Date(iso + "T12:00:00");
    const mesOrig = d.getMonth();
    d.setDate(d.getDate() + 28);              // 4 semanas: mismo dia de semana
    if (d.getMonth() === mesOrig) d.setDate(d.getDate() + 7);  // si no cambio de mes, 5 semanas
    return d.toISOString().slice(0, 10);
  };
  return { cierre: av(ult.cierre), vto: av(ult.vto), estimado: true };
}

// El ciclo anterior, estimado igual que siguienteCiclo pero hacia atrás
function cicloAnterior(pri) {
  const re = (iso) => {
    const d = new Date(iso + "T12:00:00");
    const mesOrig = d.getMonth();
    d.setDate(d.getDate() - 28);
    if (d.getMonth() === mesOrig) d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  };
  return { cierre: re(pri.cierre), vto: re(pri.vto), estimado: true };
}

// Si una tarjeta tiene resumen importado de un mes pero ningún ciclo que venza en ese mes,
// se le perdieron fechas (pasaba al editarla en "Mis medios de pago"). Se rearman hacia atrás
// desde el primer ciclo que queda, como estimadas, para que ese resumen no caiga en otro mes.
function completarCiclosPerdidos(m, resumenes) {
  if (!m || m.id === "efectivo" || !Array.isArray(m.ciclos) || !m.ciclos.length) return m;
  const meses = Object.keys(resumenes || {})
    .filter((k) => resumenes[k] && k.startsWith(m.id + "|")).map((k) => k.slice(m.id.length + 1)).sort();
  if (!meses.length) return m;
  const cs = ciclosDe(m).filter((c) => c && c.cierre && c.vto);
  if (!cs.length) return m;
  const tiene = (mk) => cs.some((c) => periodoDe(c.vto) === mk);
  const desde = meses.find((mk) => !tiene(mk) && mk < periodoDe(cs[0].vto));
  if (!desde) return m;
  const nuevos = [];
  let pri = cs[0];
  for (let i = 0; i < 24 && periodoDe(pri.vto) > desde; i++) {
    pri = cicloAnterior(pri);
    nuevos.push(pri);
  }
  return nuevos.length ? normalizarCiclos({ ...m, ciclos: [...nuevos, ...cs] }) : m;
}

// Primer ciclo tentativo cuando la tarjeta no tiene ninguno cargado
function cicloTentativo(m, desdeISO) {
  const d = new Date(desdeISO + "T12:00:00");
  const c = new Date(d.getFullYear(), d.getMonth(), Math.min(m.cierre || 25, 28), 12);
  if (c < d) c.setMonth(c.getMonth() + 1);
  const v = new Date(c);
  if ((m.vto || 10) <= (m.cierre || 25)) v.setMonth(v.getMonth() + 1);
  v.setDate(Math.min(m.vto || 10, 28));
  return { cierre: c.toISOString().slice(0, 10), vto: v.toISOString().slice(0, 10), estimado: true };
}

function cicloParaFecha(m, fechaISO) {
  const cs = ciclosDe(m).filter((c) => c && c.cierre && c.vto);
  if (!cs.length) return null;
  for (const c of cs) if (fechaISO <= c.cierre) return c;
  let ult = cs[cs.length - 1];
  for (let i = 0; i < 48; i++) {              // estiramos hasta 4 años
    ult = siguienteCiclo(ult);
    if (fechaISO <= ult.cierre) return ult;
  }
  return ult;
}

function mesDePago(fecha, medioId, medios) {
  const m = (medios || []).find((x) => x.id === medioId);
  const d = new Date((fecha || "") + "T12:00:00");
  if (isNaN(d.getTime())) return mesDeHoy();
  if (!m || m.id === "efectivo") return periodoDe(String(fecha).slice(0, 10));

  const c = cicloParaFecha(m, fecha);
  if (c) return periodoDe(c.vto);

  // Sin ciclos cargados: caemos al dia fijo del mes
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const cierreReal = Math.min(m.cierre || 30, ultimo);
  let n = d.getFullYear() * 12 + d.getMonth();
  if (d.getDate() > cierreReal) n += 1;
  if ((m.vto || 10) <= (m.cierre || 30)) n += 1;
  return mesDeIdx(n);
}

// Tarjetas cuyo ultimo ciclo real ya cerro: hay que pedirle al usuario el proximo.
function tarjetasSinActualizar(medios, hoy) {
  return medios.filter((m) => {
    if (m.id === "efectivo") return false;
    const cs = ciclosDe(m);
    if (!cs.length) return true;                       // recién creada
    return cs[cs.length - 1].cierre < hoy;             // el último que conocemos ya cerró
  });
}

// Ciclos guardados como estimación, que conviene confirmar contra el resumen
function ciclosEstimados(medios) {
  const out = [];
  medios.forEach((m) => (m.ciclos || []).forEach((c) => { if (c.estimado) out.push({ m, c }); }));
  return out;
}

// Cuánto pesa un movimiento en un mes dado (0 si no aplica).
// Un gasto recurrente en tarjeta se consume un mes y se PAGA al siguiente cierre.
// Sin esto, Netflix de septiembre aparecía en septiembre en vez de en el resumen
// que se paga en octubre, y el mes en curso mostraba tarjetas ya saldadas.
function mesConsumo(mv, mkPago, medios) {
  if (!mv.recurrente || !mv.medio || mv.medio === "efectivo") return mkPago;
  // Tomamos el 15 como día típico del débito automático
  for (let k = 0; k <= 2; k++) {
    const cand = sumaMes(mkPago, -k);
    if (mesDePago(cand + "-15", mv.medio, medios) === mkPago) return cand;
  }
  return sumaMes(mkPago, -1);
}

// ===== Crédito de la casa (Procrear) ajustado por Hog.Ar o Casa Propia =====
// h = { base, mesBase, nroBase, plazo, tna, modo: "hogar"|"casapropia", cer, cvs, semestral }
//   base: la cuota que pagás en mesBase (período de sueldo), y es la cuota número nroBase de plazo.
//   cer y cvs: lo que estimás por mes, en % (inflación y salarios).
// Hog.Ar: cada mes la cuota sube lo que suben los salarios (CVS), con tope en la inflación (CER) + 2% anual.
// Casa Propia: lo menor entre la inflación y el 90% de la suba de salarios (promedios de 12 meses:
//   con una estimación pareja, el promedio es el mismo número). Puede ajustar cada 6 meses.
function coefHogar(h) {
  const cer = (+h.cer || 0) / 100;
  const cvs = (+h.cvs || 0) / 100;
  if (h.modo === "casapropia") return 1 + Math.min(cer, 0.9 * cvs);
  return Math.min(1 + cvs, (1 + cer) * 1.00165);
}
function saldoCapital(cuota, restantes, tna) {
  if (restantes <= 0) return 0;
  const i = (+tna || 0) / 100 / 12;
  if (!i) return cuota * restantes;
  return cuota * (1 - Math.pow(1 + i, -restantes)) / i;
}
// Cronograma desde mesBase: una fila por cuota que queda
function cronoHogar(h, meses) {
  const filas = [];
  if (!h || !(+h.base > 0) || !/^\d{4}-\d{2}$/.test(h.mesBase || "")) return filas;
  const plazo = Math.max(1, +h.plazo || 1);
  const nro0 = Math.max(1, +h.nroBase || 1);
  const c = coefHogar(h);
  const cer = 1 + (+h.cer || 0) / 100;
  let cuota = +h.base;
  let acum = 1;     // lo que se fue juntando en los meses sin ajuste (semestral)
  let inf = 1;
  for (let k = 0; k < meses; k++) {
    const nro = nro0 + k;
    if (nro > plazo) break;
    let aplicado = 1;
    if (k > 0) {
      inf *= cer;
      acum *= c;
      if (!(h.modo === "casapropia" && h.semestral) || k % 6 === 0) { aplicado = acum; cuota *= acum; acum = 1; }
    }
    filas.push({ k, nro, mk: sumaMes(h.mesBase, k), coef: aplicado, cuota, saldo: saldoCapital(cuota, plazo - nro, h.tna), inf });
  }
  return filas;
}
function cuotaIndexadaEn(h, mk) {
  if (!h || !/^\d{4}-\d{2}$/.test(h.mesBase || "")) return null;
  const k = distMes(h.mesBase, mk);
  if (k < 0) return +h.base || 0;
  if ((+h.nroBase || 1) + k > (+h.plazo || 1)) return 0;
  const f = cronoHogar(h, k + 1);
  return f.length ? f[f.length - 1].cuota : 0;
}

function montoEnMes(mv, mkPedido, tc, medios) {
  // Cobrás el 28 pero esa plata es del mes que viene: el ingreso se corre un mes
  // para quedar al lado de los gastos que va a pagar.
  // Con período de caja por sueldo esto ya está resuelto: no se corre dos veces.
  const mk = !DIA_CORTE && mv.paraMes === "siguiente" ? sumaMes(mkPedido, -1) : mkPedido;
  // Un importe negativo no tiene sentido en este modelo y contaminaba los totales:
  // lo tratamos como cero en vez de dejar que reste.
  const num = (v) => {
    const n = typeof v === "number" && isFinite(v) ? v : parseFloat(v);
    return isFinite(n) && n > 0 ? n : 0;
  };
  const base = mv.tipo === "ahorro" ? num(mv.montoUsd) * (num(mv.tcCompra) || tc)
             : mv.moneda === "USD" ? num(mv.montoUsd) * tc
             : num(mv.monto);
  if (!base) return 0;
  if (mv.recurrente) {
    // Las reglas (meses, desde, hasta) se evalúan sobre el mes en que se CONSUME,
    // no sobre el mes en que se paga.
    const mc = medios ? mesConsumo(mv, mk, medios) : mk;
    if (mv.meses && mv.meses.length && !mv.meses.includes(+mc.slice(5, 7))) return 0;
    if (mv.desde && idxMes(mc) < idxMes(mv.desde)) return 0;
    if (mv.hasta && idxMes(mc) > idxMes(mv.hasta)) return 0;
    // Préstamo indexado (crédito de la casa): la cuota de cada mes sale del cronograma
    if (mv.indexa) { const v = cuotaIndexadaEn(mv.indexa, mc); return v == null ? base : v; }
    return base;
  }
  // Sin mes de inicio no se puede ubicar: lo ignoramos en vez de romper la app.
  if (!mv.mesInicio || !/^\d{4}-\d{2}$/.test(mv.mesInicio)) return 0;
  const n = Math.max(1, mv.cuotas || 1);
  const k = distMes(mv.mesInicio, mk);
  // `monto` es el TOTAL de la compra; el motor lo reparte en las cuotas.
  return k >= 0 && k < n ? base / n : 0;
}

function nroCuota(mv, mk) {
  if (mv.recurrente || !mv.mesInicio) return null;
  return distMes(mv.mesInicio, !DIA_CORTE && mv.paraMes === "siguiente" ? sumaMes(mk, -1) : mk) + 1;
}

// Deja todo el mes en cero: sirve para dar por saldado el mes en curso.
function ajustesEnCero(movs, mk, tc, medios) {
  const o = {};
  movs.forEach((mv) => { if (montoEnMes(mv, mk, tc, medios) > 0) o[mv.id] = 0; });
  return o;
}

// Un recurrente en un mes está ESTIMADO o CONFIRMADO.
// Confirmado = ya sabemos el número real, sea igual o distinto al estimado.
function estaConfirmado(cfg, mk, id) {
  return !!((cfg.confirmados || {})[mk] || {})[id];
}
// Los automáticos (suscripciones, seguros, servicios) se debitan solos y casi
// nunca cambian. Los variables (nafta, súper) son una apuesta hasta que pasan.
const esAuto = (mv) => mv.recurrente && mv.auto !== false;
const esSueldo = (mv) => mv.id === "in_sueldo" || mv.esSueldo === true || /sueldo/i.test(mv.detalle || "");

// El mes en curso y los que ya pasaron se arman SOLO con lo que cargaste.
// Las bolsas estimadas (nafta, súper, gastos varios) valen de acá en adelante.
const mesCerradoOEnCurso = (mk) => idxMes(mk) <= idxMes(mesDeHoy());
// Una bolsa es un recurrente variable que ADEMÁS cargás a mano gasto por gasto.
// Si no lo cargás a mano (la psicología, los almuerzos), cuenta siempre: es real.
const esEstimacion = (mv) =>
  mv.recurrente && mv.tipo !== "ingreso" && mv.auto === false && mv.manual !== false;

// Los estimados VARIABLES de un mes (nafta, súper) con lo que ya les comieron
// los gastos reales que apuntan a ellos. Es lo que ofrecemos al cargar a mano.
// Reintegros del banco: "gastás X con la tarjeta Y y te devuelven Z%, con tope".
// El crédito entra en el resumen, así que baja lo que pagás de esa tarjeta.
// Si solo cargás el tope, se toma como un reintegro fijo.
// En el form: si no elegiste, con tarjeta el reintegro va al resumen; con efectivo, a la caja
function destinoDevDe(f) {
  if (f.devDestino === "tarjeta" || f.devDestino === "caja") return f.devDestino;
  return f.medio && f.medio !== "efectivo" ? "tarjeta" : "caja";
}

function devolucionDe(mv, tc, medios, mk) {
  if (!mv || mv.tipo !== "gasto" || mv.pagadoPor === "otro") return 0;
  const pct = +mv.devPct || 0, tope = +mv.devTope || 0;
  if (pct <= 0 && tope <= 0) return 0;
  const aCaja = (mv.devDestino || "caja") !== "tarjeta";
  // A la caja te lo acreditan el mismo día; al resumen, recién en el siguiente.
  const cuando = mv.devMes || (aCaja ? "mismo" : "siguiente");
  const mo = sumaMes(mk, cuando === "mismo" ? 0 : -1);
  let bruto;
  if (mv.recurrente) {
    bruto = montoEnMes(mv, mo, tc, medios);
  } else {
    // Si cae en la caja, el reloj es el DÍA DE LA COMPRA. Si cae en el resumen,
    // es el mes en que se paga esa tarjeta: son dos momentos distintos.
    const ref = aCaja
      ? ((mv.fecha || mv.fechaCompra) ? periodoDe(String(mv.fecha || mv.fechaCompra).slice(0, 10)) : mv.mesInicio)
      : mv.mesInicio;
    if (!ref || !/^\d{4}-\d{2}$/.test(ref) || distMes(ref, mo) !== 0) return 0;
    // Se calcula sobre el TOTAL de la compra y se acredita una sola vez
    bruto = mv.moneda === "USD" ? (+mv.montoUsd || 0) * tc : (+mv.monto || 0);
  }
  if (!bruto || bruto <= 0) return 0;
  const d = pct > 0 ? Math.min(bruto * pct / 100, tope > 0 ? tope : Infinity) : tope;
  return isFinite(d) && d > 0 ? d : 0;
}

function estimadosDelMes(movs, cfg, medios, mk) {
  const aj = (cfg.ajustes && cfg.ajustes[mk]) || {};
  const consumido = {};
  (movs || []).forEach((mv) => {
    if (mv.recurrente || !mv.consume) return;
    const v = montoEnMes(mv, mk, cfg.tc, medios);
    if (v > 0) consumido[mv.consume] = (consumido[mv.consume] || 0) + v;
  });
  if (mesCerradoOEnCurso(mk)) return [];
  return (movs || [])
    .filter(esEstimacion)
    .map((mv) => {
      const tocado = Object.prototype.hasOwnProperty.call(aj, mv.id);
      const base = tocado ? aj[mv.id] : montoEnMes(mv, mk, cfg.tc, medios);
      const usado = consumido[mv.id] || 0;
      return { mv, base, usado, queda: Math.max(0, base - usado) };
    })
    .filter((x) => x.base > 0);
}

// Lo que un mes deja con cada persona (+ te deben, − les debés), con la misma
// lógica que la proyección. Se usa para arrastrar lo que no se saldó en meses
// que ya pasaron y no aparecen en la proyección.
function saldosPersonasMes(arr, mk, cfg, medios) {
  const aj = (cfg.ajustes && cfg.ajustes[mk]) || {};
  const apl = (cfg.aplicados && cfg.aplicados[mk]) || {};
  const conResumen = cfg.resumenes || {};
  const saldos = {};
  (arr || []).forEach((mv) => {
    if (!mv.persona || mv.tipo === "ingreso" || mv.tipo === "ahorro") return;
    if (mv.recurrente && mv.medio && mv.medio !== "efectivo" && conResumen[mv.medio + "|" + mk]) return;
    const base = montoEnMes(mv, mk, cfg.tc, medios);
    const tocado = Object.prototype.hasOwnProperty.call(aj, mv.id);
    if (esEstimacion(mv) && !tocado && mesCerradoOEnCurso(mk)) return;
    let m = tocado ? aj[mv.id] : base;
    if (mv.pagadoPor === "otro") {
      if (!m) return;
      const pct = mv.pct != null && isFinite(+mv.pct) ? Math.min(1, Math.max(0, +mv.pct)) : 1;
      saldos[mv.persona] = (saldos[mv.persona] || 0) - m * pct;
      return;
    }
    // Pagado de tu caja: la parte de la otra persona te la sigue debiendo
    if (!m && tocado && apl[mv.id]) m = base;
    const p = isFinite(+mv.pct) ? Math.min(1, Math.max(0, +mv.pct)) : 0;
    if (m > 0 && p > 0) saldos[mv.persona] = (saldos[mv.persona] || 0) + m * p;
  });
  return saldos;
}

// Lo que se liquidó con cada persona en un mes ("Ya me lo pasó" / "Ya se lo pasé").
// + = te lo pasaron, − = se lo pasaste.
function liquidadoPersonas(cfg, mk) {
  const aj = (cfg.ajustes && cfg.ajustes[mk]) || {};
  const r = {};
  Object.keys(aj).forEach((k) => { if (k.startsWith("per|")) r[k.slice(4)] = +aj[k] || 0; });
  return r;
}

// Lo que quedó sin saldar con cada persona desde que la app lleva la cuenta
// (cfg.personasDesde) hasta el mes anterior a "hasta".
function arrastrePersonas(arr, cfg, medios, hasta) {
  const ini = cfg.personasDesde;
  const r = {};
  if (!ini || !/^\d{4}-\d{2}$/.test(ini) || ini >= hasta) return r;
  for (let mk = ini, g = 0; mk < hasta && g < 240; mk = sumaMes(mk, 1), g++) {
    const s = saldosPersonasMes(arr, mk, cfg, medios);
    const l = liquidadoPersonas(cfg, mk);
    new Set([...Object.keys(s), ...Object.keys(l)]).forEach((p) => {
      r[p] = (r[p] || 0) + (s[p] || 0) - (l[p] || 0);
    });
  }
  Object.keys(r).forEach((p) => { if (Math.abs(r[p]) < 1) delete r[p]; });
  return r;
}

function proyectar(cfg, movs, medios, meses, extra) {
  fijarPeriodo(cfg);
  const arr = extra ? [...movs, extra] : movs;
  // Meses de los que YA tenemos el resumen real de una tarjeta. Para esos, los
  // recurrentes de esa tarjeta dejan de estimar: manda el dato del resumen.
  const conResumen = cfg.resumenes || {};
  const desde = cfg.desdeMes || mesDeHoy();
  const filas = [];
  // Cada mes muestra solo lo de ese mes con cada persona: lo que quedó de meses que ya
  // pasaron no se arrastra (se supone saldado por fuera). Se puede volver a prender con
  // cfg.arrastrarPersonas = true.
  const arrastre = cfg.arrastrarPersonas ? arrastrePersonas(arr, cfg, medios, desde) : {};
  for (let i = 0; i < meses; i++) {
    const mk = sumaMes(desde, i);
    const infl = Math.pow(1 + (cfg.ajuste || 0), i);
    const porMedio = {};
    const items = [];
    const reint = [];
    const deudas = [];
    // Cuenta corriente con cada persona: + es a mi favor, − es lo que le debo.
    // Al final del mes se cruzan las dos puntas y sale UN solo movimiento.
    const saldos = {};
    let ingresos = 0, excepcional = 0, ahorro = 0, usdComprados = 0;

    const aj = (cfg.ajustes && cfg.ajustes[mk]) || {};
    const apl = (cfg.aplicados && cfg.aplicados[mk]) || {};
    // Resúmenes de este mes que ya vencieron: se dan por pagados (salvo que lo apagues)
    const vencidas = cfg.autoPagado === false ? {} : tarjetasVencidasEnMes(medios, mk);
    // Gastos reales cargados a mano que se comen la estimación de un recurrente
    // variable. Los juntamos antes para poder descontárselos abajo.
    const consumido = {};
    arr.forEach((mv) => {
      if (mv.recurrente || !mv.consume) return;
      const v = montoEnMes(mv, mk, cfg.tc, medios);
      if (v > 0) consumido[mv.consume] = (consumido[mv.consume] || 0) + v;
    });
    arr.forEach((mv) => {
      // Un recurrente de tarjeta es una ESTIMACIÓN: si ya importamos el resumen
      // real de ese mes, se calla y deja hablar a los movimientos de verdad.
      if (mv.recurrente && mv.medio && mv.medio !== "efectivo" && conResumen[mv.medio + "|" + mk]) return;
      const base = montoEnMes(mv, mk, cfg.tc, medios);
      const tocado = Object.prototype.hasOwnProperty.call(aj, mv.id);
      // Una estimación no tiene nada que hacer en un mes que ya viviste
      if (esEstimacion(mv) && !tocado && mesCerradoOEnCurso(mk)) return;
      const confirmado = mv.recurrente ? estaConfirmado(cfg, mk, mv.id) : true;
      // Ajuste puntual: este mes vale otra cosa (0 = ya pagado o no aplica).
      let m = tocado ? aj[mv.id] : base;
      if (mv.recurrente) m *= infl;
      // Ya cargaste el gasto real: la estimación se corre para no contar dos veces.
      const usado = consumido[mv.id] || 0;
      if (usado > 0 && m > 0) m = Math.max(0, m - usado);
      if (!m) {
        // Lo pagaste de tu caja y era compartido: la parte de la otra persona
        // te la sigue debiendo aunque el gasto ya esté saldado.
        if (tocado && apl[mv.id] && mv.pagadoPor !== "otro" && mv.persona && base > 0
            && mv.tipo !== "ingreso" && mv.tipo !== "ahorro") {
          const pp = isFinite(+mv.pct) ? Math.min(1, Math.max(0, +mv.pct)) : 0;
          if (pp > 0) {
            saldos[mv.persona] = (saldos[mv.persona] || 0) + base * pp;
            reint.push({ persona: mv.persona, monto: base * pp, detalle: mv.detalle });
          }
        }
        // Lo dejamos visible para poder revertirlo o ver que quedó cubierto.
        if (usado > 0 && base > 0)
          items.push({ mv, monto: 0, base, usado, saldado: true, cubierto: true, cuota: nroCuota(mv, mk) });
        else if (tocado && base > 0)
          items.push({ mv, monto: 0, base, saldado: true, cuota: nroCuota(mv, mk) });
        return;
      }
      // El resumen de esta tarjeta ya venció este mes: la plata ya salió de tu cuenta.
      // Queda visible como saldado. Si era compartido, la otra parte te la siguen debiendo.
      if (vencidas[mv.medio] && mv.tipo !== "ingreso" && mv.tipo !== "ahorro"
          && mv.pagadoPor !== "otro") {
        const pv = mv.persona && isFinite(+mv.pct) ? Math.min(1, Math.max(0, +mv.pct)) : 0;
        if (pv > 0) {
          saldos[mv.persona] = (saldos[mv.persona] || 0) + m * pv;
          reint.push({ persona: mv.persona, monto: m * pv, detalle: mv.detalle });
        }
        items.push({ mv, monto: 0, base: m, saldado: true, autoPagado: true, cuota: nroCuota(mv, mk) });
        return;
      }
      // El sueldo de este período ya lo cobraste (es lo que lo abre) y tu saldo de hoy ya lo tiene.
      // Vale aunque le hayas corregido el monto este mes. Si lo marcaste "Ya lo cobré", ya quedó saldado arriba.
      // Solo si ajustaste el saldo con el banco desde que arrancó el período (con 3 días de margen por
      // si el sueldo entró antes por un fin de semana): si no, tu saldo todavía no lo tiene y falta entrar.
      if (DIA_CORTE && mk === mesDeHoy() && mv.tipo === "ingreso" && esSueldo(mv)
          && (mv.recurrente || String(mv.fecha || "").slice(0, 10) <= hoyISO())
          && (!cfg.ultimoAjuste || cfg.ultimoAjuste >= sumaDias(rangoDelPeriodo(mk, cfg.diaCobro).ini, -3))) {
        items.push({ mv, monto: 0, base: m, ingreso: true, saldado: true, autoCobrado: true });
        return;
      }
      if (mv.tipo === "ingreso") {
        ingresos += m;
        items.push({ mv, monto: m, ingreso: true });
        return;
      }
      if (mv.tipo === "ahorro") {
        // No es un gasto: la plata sale de la caja en pesos y entra a tus reservas.
        const tcc = mv.tcCompra || cfg.tc;
        const pesos = tocado ? m : (mv.montoUsd || 0) * tcc;
        porMedio.efectivo = (porMedio.efectivo || 0) + pesos;
        ahorro += pesos;
        usdComprados += pesos / tcc;
        items.push({ mv, monto: pesos, usd: pesos / tcc, ahorro: true, cuota: nroCuota(mv, mk) });
        return;
      }
      if (mv.pagadoPor === "otro") {
        // Lo puso otra persona con su plata: a vos te toca solo tu parte.
        // No sale de la caja acá: entra a la cuenta corriente con esa persona
        // y recién al final del mes se transfiere el neto.
        // El porcentaje tiene que vivir entre 0 y 1: fuera de ahí generaba deudas negativas
        const pct = mv.pct != null && isFinite(+mv.pct) ? Math.min(1, Math.max(0, +mv.pct)) : 1;
        const mio = m * pct;
        items.push({ mv, monto: mio, cuota: nroCuota(mv, mk), deuda: true });
        if (mv.persona) {
          saldos[mv.persona] = (saldos[mv.persona] || 0) - mio;
          deudas.push({ persona: mv.persona, monto: mio, detalle: mv.detalle });
        } else {
          // Sin persona no hay a quién cruzarle nada: sale de la caja y listo.
          porMedio.efectivo = (porMedio.efectivo || 0) + mio;
        }
        if (mv.excepcional) excepcional += mio;
        return;
      }
      // Lo pusiste vos. Si la plata YA salió antes de cargarlo (soloDeuda), no vuelve
      // a descontarse: lo único vivo es lo que te tienen que devolver.
      if (!mv.soloDeuda) porMedio[mv.medio] = (porMedio[mv.medio] || 0) + m;
      const p = mv.persona && isFinite(+mv.pct) ? Math.min(1, Math.max(0, +mv.pct)) : 0;
      if (p > 0) {
        saldos[mv.persona] = (saldos[mv.persona] || 0) + m * p;
        reint.push({ persona: mv.persona, monto: m * p, detalle: mv.detalle });
      }
      items.push({ mv, monto: m, cuota: nroCuota(mv, mk),
                   soloDeuda: !!mv.soloDeuda, usado,
                   credito: p > 0 ? m * p : 0,
                   estimado: mv.recurrente && !confirmado,
                   auto: esAuto(mv),
                   desvio: mv.recurrente && confirmado && tocado ? m - base : 0 });
      if (mv.excepcional && !mv.soloDeuda) excepcional += m;
    });

    // Reintegros del banco: se acreditan en el resumen de su tarjeta
    const devPorMedio = {};
    let totalDev = 0, devCaja = 0;
    arr.forEach((mv) => {
      const d = devolucionDe(mv, cfg.tc, medios, mk);
      if (d <= 0) return;
      // El reintegro lleva su propia clave: marcarlo como cobrado no tiene que
      // tocar el gasto que lo generó.
      const devKey = "dev|" + mv.id;
      const tocadoDev = Object.prototype.hasOwnProperty.call(aj, devKey);
      const monto = tocadoDev ? aj[devKey] : d;
      const aCaja = (mv.devDestino || "caja") !== "tarjeta";
      const medioDev = aCaja ? null : (mv.medio || "efectivo");
      // Un reintegro en un resumen que ya venció ya está aplicado: no lo restamos de nuevo
      if (!aCaja && vencidas[medioDev] && !tocadoDev) {
        items.push({ mv, monto: 0, base: d, devolucion: true, devKey, aCaja, medioDev, saldado: true });
        return;
      }
      if (!monto) {
        items.push({ mv, monto: 0, base: d, devolucion: true, devKey, aCaja, medioDev, saldado: true });
        return;
      }
      totalDev += monto;
      // Lo normal es que el banco te lo acredite en la caja de ahorro: es plata
      // que entra. Solo si lo aclarás, baja el resumen de la tarjeta.
      if (!aCaja) {
        devPorMedio[medioDev] = (devPorMedio[medioDev] || 0) + monto;
      } else {
        devCaja += monto;
        ingresos += monto;
      }
      items.push({ mv, monto, devolucion: true, devKey, aCaja, medioDev });
    });

    // Se cruzan las dos puntas y queda UN número por persona.
    // Negativo = le transferís. Positivo = te transfiere.
    // A eso se le suma lo que viene sin saldar de antes (solo el primer mes) y se
    // le resta lo que ya se liquidó este mes. neto = lo que FALTA mover.
    const liq = liquidadoPersonas(cfg, mk);
    const arr0 = i === 0 ? arrastre : {};
    const netos = [...new Set([...Object.keys(saldos), ...Object.keys(arr0), ...Object.keys(liq)])]
      .map((persona) => {
        const mes = saldos[persona] || 0, vieneDe = arr0[persona] || 0, ya = liq[persona] || 0;
        return { persona, neto: Math.round(mes + vieneDe - ya), mes: Math.round(mes),
                 arrastre: Math.round(vieneDe), liquidado: Math.round(ya) };
      })
      .filter((x) => x.neto !== 0 || x.liquidado !== 0)
      .sort((a, b) => Math.abs(b.neto) - Math.abs(a.neto));
    netos.forEach((x) => {
      if (x.neto < 0) porMedio.efectivo = (porMedio.efectivo || 0) - x.neto;
    });

    Object.keys(porMedio).forEach((k) => {
      if (k !== "efectivo") porMedio[k] *= 1 + (cfg.sellos || 0);
    });
    // El reintegro es un crédito: no paga sellos, así que se resta después
    Object.keys(devPorMedio).forEach((k) => {
      porMedio[k] = (porMedio[k] || 0) - devPorMedio[k];
    });
    let tarjetas = 0;
    Object.keys(porMedio).forEach((k) => { if (k !== "efectivo") tarjetas += porMedio[k]; });
    const efvo = porMedio["efectivo"] || 0;
    const totalReint = netos.reduce((a, x) => a + Math.max(0, x.neto), 0);
    const totalDeudas = netos.reduce((a, x) => a + Math.max(0, -x.neto), 0);
    const totIng = ingresos + totalReint;
    const egresos = tarjetas + efvo;
    filas.push({
      mk, ingresos: totIng, egresos, tarjetas, efvo, reint, totalReint,
      deudas, netos, totalDeudas, totalDev, devCaja, devPorMedio, excepcional, ahorro, usdComprados,
      porMedio, items, resultado: totIng - egresos,
    });
  }
  let s = cfg.saldoHoy;
  let usd = cfg.reservasUsd || 0;
  filas.forEach((f) => {
    s += f.resultado; f.saldo = s;
    usd += f.usdComprados; f.reservasUsd = usd;
    f.patrimonio = s + usd * cfg.tc;
  });
  return filas;
}

/* ===================== ESCENARIOS (capa ficticia) ===================== */
// Un escenario NUNCA toca tus movimientos: toma la proyección real, le saca lo que
// reemplaza y le suma lo suyo. Todo vive en cfg.escenarios.

// Inflación mensual por tramos: cada tasa vale desde su mes hasta el próximo tramo.
const INFL_BASE = [
  { desde: "2026-07", tasa: 0.018 },   // jul y ago-26: supuesto, editalo
  { desde: "2026-09", tasa: 0.018 },
  { desde: "2026-10", tasa: 0.017 },
  { desde: "2026-11", tasa: 0.016 },
  { desde: "2026-12", tasa: 0.018 },
  { desde: "2027-01", tasa: 0.017 },
  { desde: "2027-02", tasa: 0.016 },
  { desde: "2027-03", tasa: 0.015 },
  { desde: "2028-01", tasa: 0.011 },
  { desde: "2029-01", tasa: 0.0085 },
  { desde: "2030-01", tasa: 0.0075 },
  { desde: "2031-01", tasa: 0.0065 },
];

// Arma las funciones de inflación, índice de precios y UVA para un juego de supuestos.
// base = mes de los "pesos de hoy" (índice 1). uva = { mes, valor } conocido.
// real = { "2026-08": 0.019, ... } inflación ya publicada: le gana a cualquier supuesto.
// ajuste = { mult, shockMes, shockPct }: para los casos optimista / pesimista.
function crearMacro(tramosIn, base, uvaAncla, real, ajuste) {
  const tramos = (tramosIn && tramosIn.length ? tramosIn : INFL_BASE)
    .filter((t) => t && /^\d{4}-\d{2}$/.test(t.desde))
    .slice().sort((a, b) => (a.desde < b.desde ? -1 : 1));
  const cInf = {}, cIdx = {}, cUva = {};
  const b = base || mesDeHoy();
  const aj = ajuste || {};
  const infl = (mk) => {
    if (cInf[mk] != null) return cInf[mk];
    if (real && real[mk] != null && isFinite(+real[mk])) return (cInf[mk] = +real[mk]);
    let t = tramos.length ? +tramos[0].tasa || 0 : 0;
    for (const x of tramos) { if (x.desde <= mk) t = +x.tasa || 0; else break; }
    // El caso solo mueve el futuro: lo que ya pasó no se reescribe
    if (mk > b && aj.mult != null && isFinite(+aj.mult)) t *= +aj.mult;
    if (aj.shockMes && mk === aj.shockMes) t += +aj.shockPct || 0;
    return (cInf[mk] = t);
  };
  // índice(b) = 1 · índice(m) = índice(m-1) × (1 + inflación de m)
  const idx = (mk) => {
    if (cIdx[mk] != null) return cIdx[mk];
    const d = distMes(b, mk);
    let v = 1;
    if (d > 0) for (let i = 1; i <= d; i++) v *= 1 + infl(sumaMes(b, i));
    if (d < 0) for (let i = 0; i > d; i--) v /= 1 + infl(sumaMes(b, i));
    return (cIdx[mk] = v);
  };
  // UVA(t) = UVA(t-1) × (1 + inflación de t-2)
  const ua = uvaAncla && uvaAncla.mes ? uvaAncla : { mes: b, valor: 1 };
  const uva = (mk) => {
    if (cUva[mk] != null) return cUva[mk];
    const d = distMes(ua.mes, mk);
    let v = +ua.valor || 1;
    if (d > 0) for (let i = 1; i <= d; i++) v *= 1 + infl(sumaMes(ua.mes, i - 2));
    if (d < 0) for (let i = 0; i > d; i--) v /= 1 + infl(sumaMes(ua.mes, i - 2));
    return (cUva[mk] = v);
  };
  return { infl, idx, uva, base: b };
}

// Préstamo en sistema francés, en UVA (o en pesos si uva === false), con IVA sobre intereses.
function cronogramaPrestamo(p, macro) {
  if (!p || !(+p.monto > 0) || !(+p.cuotas > 0)) return [];
  const n = Math.round(+p.cuotas);
  const r = (+p.tna || 0) / 12;
  const iva = p.iva != null ? +p.iva : 0.21;
  const enUva = p.uva !== false;
  const u = (mk) => (enUva ? macro.uva(mk) : 1);
  const u0 = u(p.desembolso || sumaMes(p.primera, -1));
  let saldo = +p.monto / u0;
  const pura = r > 0 ? (saldo * r) / (1 - Math.pow(1 + r, -n)) : saldo / n;
  const out = [];
  for (let k = 1; k <= n; k++) {
    const mk = sumaMes(p.primera, k - 1);
    const interes = saldo * r;
    const amort = Math.min(saldo, pura - interes);
    const ivaU = interes * iva;
    saldo = Math.max(0, saldo - amort);
    const uv = u(mk);
    out.push({
      k, mk, uva: uv,
      cuota: (amort + interes + ivaU) * uv,
      interes: interes * uv, iva: ivaU * uv, amort: amort * uv,
      saldoPost: saldo * uv,
    });
  }
  return out;
}

// Cuánto rinde un mes el instrumento donde está el fondo (multiplicador sobre el saldo).
function rendimientoMes(inst, macro, mk) {
  const t = (inst && inst.tipo) || "pfuva";
  const tna = inst && inst.tna != null ? +inst.tna : 0.01;
  if (t === "pfuva") return (macro.uva(mk) / macro.uva(sumaMes(mk, -1))) * (1 + tna / 12);
  if (t === "pf" || t === "fci") return 1 + tna / 12;
  if (t === "mep") return 1 + (inst && inst.dev != null ? +inst.dev : 0);
  return 1;   // "ninguno": el colchón queda quieto
}

// Valor de un ítem del escenario en un mes.
function valorItemEsc(it, mk, macro) {
  if (!it || !(+it.monto > 0)) return 0;
  if (it.desde && mk < it.desde) return 0;
  if (it.hasta && mk > it.hasta) return 0;
  if (it.meses && it.meses.length && !it.meses.includes(+mk.slice(5, 7))) return 0;
  const m = +it.monto;
  if (it.ajuste === "inflacion") return m * macro.idx(mk);
  if (it.ajuste === "periodico" && it.primerAjuste) {
    const cada = Math.max(1, +it.cada || 6);
    const d = distMes(it.primerAjuste, mk);
    if (d < 0) return m;
    const ult = sumaMes(it.primerAjuste, Math.floor(d / cada) * cada);
    return m * macro.idx(sumaMes(ult, -1));   // cubre la inflación hasta el mes anterior al ajuste
  }
  return m;
}

// Sueldo del escenario mes a mes. El neto es el de "hoy" (mes base). Cada ajuste cubre
// la inflación desde el último mes cubierto hasta "rezago" meses antes del mes del ajuste.
// Con rezago 3, el ajuste de marzo cubre hasta diciembre: ventanas parejas de 6 meses.
function sueldoEscenario(s, macro, desde, meses) {
  const out = {};
  if (!s || !(+s.neto > 0)) return out;
  let v = +s.neto;
  let cubierto = s.ultimoCubierto || sumaMes(macro.base, -2);
  const ajustes = (s.ajustes && s.ajustes.length ? s.ajustes : [3, 9]).map(Number);
  const fin = sumaMes(desde, meses - 1);
  for (let mk = sumaMes(macro.base, 1); mk <= fin; mk = sumaMes(mk, 1)) {
    if (ajustes.includes(+mk.slice(5, 7))) {
      const hasta = sumaMes(mk, -Math.max(1, +s.rezago || 3));
      let fac = 1;
      for (let j = sumaMes(cubierto, 1); j <= hasta; j = sumaMes(j, 1)) fac *= 1 + macro.infl(j);
      // cobertura 1 = empata la inflación; 0,85 = el sueldo pierde contra los precios
      const cob = s.cobertura != null && isFinite(+s.cobertura) ? +s.cobertura : 1;
      v *= 1 + (fac - 1) * cob;
      if (hasta > cubierto) cubierto = hasta;
    }
    if (s.meritoMes && mk === s.meritoMes && +s.meritoPct) v *= 1 + +s.meritoPct / 100;
    out[mk] = v;
  }
  return out;
}

const macroDeEscenario = (esc, base) =>
  crearMacro(esc && esc.inflacion, base || (esc && esc.base), esc && esc.uva,
             esc && esc.inflacionReal, esc && esc.ajusteMacro);

// ¿Y si sale mejor o peor? Dos casos editables que se aplican encima de tus supuestos.
const CASOS_DEF = {
  optimista: { nombre: "Optimista", inflMult: 0.7, cobertura: 1, shockMes: "", shockPct: 0,
               devMult: 0.7, tasaMult: 0.8 },
  pesimista: { nombre: "Pesimista", inflMult: 1.5, cobertura: 0.85, shockMes: "2027-11", shockPct: 0.06,
               devMult: 1.8, tasaMult: 1.3 },
};
const casosDe = (esc) => ({
  optimista: { ...CASOS_DEF.optimista, ...((esc && esc.casos && esc.casos.optimista) || {}) },
  pesimista: { ...CASOS_DEF.pesimista, ...((esc && esc.casos && esc.casos.pesimista) || {}) },
});
// Ajusta un instrumento según el caso: el dólar y las tasas acompañan (o no) a la inflación
function instrumentoEnCaso(inst, caso) {
  if (!inst || !caso) return inst;
  if (inst.tipo === "mep") return { ...inst, dev: (+inst.dev || 0) * (+caso.devMult || 1) };
  if (inst.tipo === "pf" || inst.tipo === "fci") return { ...inst, tna: (+inst.tna || 0) * (+caso.tasaMult || 1) };
  return inst;
}
function aplicarCaso(esc, caso) {
  if (!esc || !caso) return esc;
  const f = esc.fondo || {};
  return {
    ...esc,
    ajusteMacro: { mult: +caso.inflMult || 1, shockMes: caso.shockMes || "", shockPct: +caso.shockPct || 0 },
    sueldo: { ...(esc.sueldo || {}), cobertura: caso.cobertura != null ? +caso.cobertura : 1 },
    fondo: { ...f, instrumento: instrumentoEnCaso(f.instrumento || { tipo: "pfuva", tna: 0.01 }, caso) },
  };
}

// Métricas para comparar casos, todas en pesos de hoy
function metricasEscenario(res) {
  const fs = res.filas;
  const peor = fs.reduce((a, b) => (b.queda / b.ix < a.queda / a.ix ? b : a), fs[0]);
  const cuotaMax = fs.reduce((a, b) => (b.cuotaEsc / b.ix > a.cuotaEsc / a.ix ? b : a), fs[0]);
  const ult = fs[fs.length - 1];
  return {
    cancelado: res.cancelado,
    peorMes: peor.mk, peorQueda: peor.queda / peor.ix,
    enRojo: fs.filter((x) => x.queda < 0).length,
    cuotaMax: cuotaMax.cuotaEsc / cuotaMax.ix, cuotaMaxMes: cuotaMax.mk,
    ahorroFinal: ult.ahorro / ult.ix, intIvaHoy: res.intIvaHoy,
  };
}

// Tus gastos fijos reales (y los préstamos que se indexan, como el de ANSES) acompañan
// la inflación de a saltos: cada N meses, alineados con los meses en que ajusta tu sueldo.
function configFijos(esc, movs) {
  const f = esc.fijos || {};
  const modo = f.modo || (esc.fijosConInflacion === false ? "fijo" : "periodico");
  const cada = Math.max(1, Math.min(12, +f.cada || 3));
  const ancla = +(((esc.sueldo || {}).ajustes || [3])[0] || 3);
  // Cómo ajusta cada préstamo: lo que elegiste en este escenario manda; si no,
  // lo que dice el préstamo; si no, la lista vieja (o por el nombre, como ANSES).
  const reales = (movs || []).filter((m) => m.tipo === "gasto" && m.categoria === "Préstamos" && m.recurrente);
  const porEsc = f.ajustes || {};
  const tipoDe = {};
  reales.forEach((m) => {
    let t = porEsc[m.id];
    if (!t) t = m.ajustaPor;
    if (!t) t = Array.isArray(f.prestamos) ? (f.prestamos.includes(m.id) ? "inflacion" : "fija")
      : (/anses|personal/i.test(m.detalle || "") ? "inflacion" : "fija");
    tipoDe[m.id] = t;
  });
  const prestamos = reales.filter((m) => tipoDe[m.id] === "inflacion").map((m) => m.id);
  const hogar = reales.filter((m) => tipoDe[m.id] === "sueldo").map((m) => m.id);
  return { modo, cada, ancla, prestamos, hogar, tipoDe };
}
const mesesDeAjuste = (fc) =>
  MESN.map((n, i) => ((((i + 1 - fc.ancla) % fc.cada) + fc.cada) % fc.cada === 0 ? n : null)).filter(Boolean);
// Cuánto subieron tus fijos en un mes: la inflación acumulada hasta el mes anterior al último ajuste
function factorFijos(fc, mk, macro) {
  if (fc.modo !== "periodico") return 1;
  for (let d = 0; d < fc.cada; d++) {
    const m = sumaMes(mk, -d);
    if (m <= macro.base) return 1;
    if ((((+m.slice(5, 7) - fc.ancla) % fc.cada) + fc.cada) % fc.cada === 0) return macro.idx(sumaMes(m, -1));
  }
  return 1;
}

const esPrestamoOCuota = (mv) =>
  mv && mv.tipo === "gasto" &&
  (mv.categoria === "Préstamos" || (!mv.recurrente && (+mv.cuotas || 1) > 1));

// El corazón: la proyección de un escenario, mes a mes.
function proyectarEscenario(esc, cfg, movs, medios, opts) {
  const o = opts || {};
  const desde = esc.desde || sumaMes(mesDeHoy(), 1);
  const meses = Math.max(1, Math.min(120, +esc.meses || 60));
  const macro = macroDeEscenario(esc);
  const sellos = cfg.sellos || 0;

  // 1) Tu flujo real, sin lo que el escenario reemplaza
  const s = esc.sueldo || {};
  const fuera = new Set([...(esc.quitar || []), ...(s.activo !== false ? (s.quitar || []) : [])]);
  const base = o.base || proyectar({ ...cfg, desdeMes: desde, ajuste: 0, saldoHoy: 0, reservasUsd: 0 },
    (movs || []).filter((m) => !fuera.has(m.id)), medios, meses, null);

  // 2) Lo propio del escenario
  const sueldo = s.activo !== false ? sueldoEscenario(s, macro, desde, meses) : {};
  const crono = cronogramaPrestamo(esc.prestamo, macro);
  const cuotaDe = {}; crono.forEach((c) => { cuotaDe[c.mk] = c; });
  const f = esc.fondo || {};
  const p = esc.prestamo || {};
  const inst = f.instrumento || { tipo: "pfuva", tna: 0.01 };
  const penal = (k) => (k <= (+p.penalidadHasta || 0) ? +p.penalidad || 0 : 0);
  const autoCancel = o.sinCancelar ? false : p.autoCancelar !== false;

  const fc = configFijos(esc, movs);
  let fondo = +f.inicial || 0;
  let libreAc = +esc.inicial || 0;
  let cancelado = null;
  let intIvaHoy = 0, intIvaNom = 0;
  const filas = [];

  for (let i = 0; i < meses; i++) {
    const mk = sumaMes(desde, i);
    const r = base[i];
    const ix = macro.idx(mk);

    // Préstamos y cuotas reales (con sellos si son de tarjeta), y tus fijos reales
    let prest = 0, fijos = 0, prestAj = 0, prestSue = 0;
    r.items.forEach((it) => {
      if (it.ingreso || it.ahorro || it.devolucion || it.deuda || it.soloDeuda || !it.monto) return;
      const conSellos = it.monto * (it.mv.medio && it.mv.medio !== "efectivo" ? 1 + sellos : 1);
      if (esPrestamoOCuota(it.mv)) {
        prest += conSellos;
        if (fc.prestamos.includes(it.mv.id)) prestAj += conSellos;
        else if (fc.hogar.includes(it.mv.id)) prestSue += conSellos;
      } else if (it.mv.recurrente) {
        // Lo que te devuelve otra persona (Betty, etc.) sube igual, así que ajustamos solo tu parte
        fijos += conSellos - (it.credito || 0);
      }
    });
    const facFijos = factorFijos(fc, mk, macro);

    // Ingresos
    let entra = r.ingresos;
    const sue = sueldo[mk] || 0;
    const aguin = s.activo !== false && (s.mesesAguinaldo || [6, 12]).includes(+mk.slice(5, 7))
      ? sue * ((+s.aguinaldo || 0) + (+s.bono || 0)) : 0;
    entra += sue + aguin;
    const extras = (f.extras || []).filter((x) => x.mes === mk && +x.monto > 0)
      .reduce((a, x) => a + +x.monto * ix, 0);
    entra += extras;

    // Gastos: lo real que no es préstamo/cuota + ítems del escenario
    let gastos = r.egresos - prest;
    gastos += fijos * (facFijos - 1);
    prest += prestAj * (facFijos - 1);
    // HogAr: la cuota acompaña a los sueldos, mes a mes. Si el escenario no
    // simula tu sueldo, sigue a la inflación.
    if (prestSue) {
      // La cuota de hoy va con el sueldo de hoy: sube lo mismo que sube tu sueldo desde acá
      const s0 = s.activo !== false ? +s.neto || 0 : 0;
      const facSue = s0 > 0 && sueldo[mk] > 0 ? sueldo[mk] / s0 : ix;
      prest += prestSue * (facSue - 1);
    }
    let prestEsc = 0;
    const det = [];
    (esc.items || []).forEach((it) => {
      const v = valorItemEsc(it, mk, macro);
      if (!v) return;
      if (it.tipo === "ingreso") { entra += v; return; }
      if (it.clase === "prestamo") prestEsc += v; else gastos += v;
      det.push({ nombre: it.nombre, v });
    });
    prest += prestEsc;

    // Préstamo del escenario
    const c = cuotaDe[mk];
    const cuotaEsc = c && !cancelado ? c.cuota : 0;
    if (c && !cancelado) {
      intIvaNom += c.interes + c.iva;
      intIvaHoy += (c.interes + c.iva) / ix;
    }

    const queda = entra - gastos - prest - cuotaEsc;

    // Fondo: primero rinde lo que ya había, después entra lo de este mes
    let separa = 0;
    if (f.desde && mk >= f.desde) separa += (+f.aporte || 0) * (f.aporteSube === false ? 1 : ix);
    if (aguin && f.aguinaldoDesde && mk >= f.aguinaldoDesde) separa += aguin * (+f.pctAguinaldo || 0);
    separa += extras;
    fondo = fondo * rendimientoMes(inst, macro, mk) + separa;

    // Cancelación automática
    let cancelacion = 0;
    const colchon = (+p.colchon || 0) * ix;
    if (c && !cancelado && autoCancel && c.k >= (+p.cancelarDesde || 1) && c.saldoPost > 0) {
      const necesita = c.saldoPost * (1 + penal(c.k));
      if (fondo >= necesita + colchon) {
        cancelacion = necesita;
        fondo -= necesita;
        cancelado = { k: c.k, mk, monto: necesita, penalidad: c.saldoPost * penal(c.k),
                      colchon: fondo, colchonHoy: fondo / ix };
        intIvaHoy += (c.saldoPost * penal(c.k)) / ix;
        intIvaNom += c.saldoPost * penal(c.k);
      }
    }

    const libre = queda - separa;
    libreAc += libre;
    filas.push({
      mk, ix, entra, gastos, prest, cuotaEsc, queda, separa, libre,
      fondo, libreAc, ahorro: fondo + libreAc, cancelacion,
      cuotaK: c && (!cancelado || cancelado.mk === mk) ? c.k : null, saldoPrestamo: c && !cancelado ? c.saldoPost : (c && cancelado && cancelado.mk === mk ? 0 : null),
      sueldo: sue, aguinaldo: aguin, detalle: det,
    });
  }

  // Ahorro al cierre de cada año (o del último mes)
  const anual = [];
  filas.forEach((x, i) => {
    if (x.mk.slice(5) === "12" || i === filas.length - 1)
      anual.push({ anio: x.mk.slice(0, 4), mk: x.mk, ahorro: x.ahorro, ahorroHoy: x.ahorro / x.ix });
  });

  return { filas, cancelado, anual, intIvaHoy, intIvaNom, crono, macro, baseReal: base };
}

// Cuánta plata extra haría falta para cancelar en ciertas cuotas (sin cancelación automática)
function faltanteParaCancelar(esc, cfg, movs, medios, cuotas, baseReal) {
  const sin = proyectarEscenario(esc, cfg, movs, medios, { sinCancelar: true, base: baseReal });
  const p = esc.prestamo || {};
  return (cuotas || [15, 18, 24, 30, 36]).map((k) => {
    const c = sin.crono[k - 1];
    if (!c) return null;
    const fila = sin.filas.find((x) => x.mk === c.mk);
    if (!fila) return null;
    const pen = k <= (+p.penalidadHasta || 0) ? +p.penalidad || 0 : 0;
    const necesita = c.saldoPost * (1 + pen) + (+p.colchon || 0) * fila.ix;
    const falta = Math.max(0, necesita - fila.fondo);
    return { k, mk: c.mk, saldo: c.saldoPost, fondo: fila.fondo, necesita, falta, faltaHoy: falta / fila.ix };
  }).filter(Boolean);
}

// El escenario "Territory Titanium 2023", armado con tus supuestos.
// Busca tus movimientos por nombre para saber qué reemplazar.
function escenarioTerritory(movs) {
  const buscar = (re, id) => {
    const m = (movs || []).find((x) => x.id === id) ||
              (movs || []).find((x) => x.recurrente && re.test(x.detalle || ""));
    return m ? m.id : null;
  };
  const quitar = [
    buscar(/d[ií]a a d[ií]a/i, "tc_diaadia"), buscar(/^disco/i, "tc_disco"),
    buscar(/^shell/i, "tc_shell"), buscar(/^combustible/i, "tc_comb"),
    buscar(/almuerzos/i, "fx_almuerzos"), buscar(/^telepase/i, "tc_telepase"),
    buscar(/patronal \(resto\)/i, "tc_fedpat"),
  ].filter(Boolean);
  const sueldoQuitar = (movs || []).filter((m) => m.tipo === "ingreso" &&
    (m.id === "in_sueldo" || /sueldo|aguin|extra de dic/i.test(m.detalle || ""))).map((m) => m.id);
  const bolsa = (nombre, monto, modo, desde) =>
    ({ id: "b" + nombre.slice(0, 4).toLowerCase() + monto, tipo: "gasto", nombre, monto,
       desde, ajuste: "inflacion", bolsa: true, modo });
  return {
    id: "esc" + Date.now(),
    nombre: "Territory Titanium 2023",
    activo: true,
    base: "2026-09",
    desde: "2026-11",
    meses: 60,
    inicial: 0,
    inflacion: INFL_BASE.map((x) => ({ ...x })),
    uva: { mes: "2026-10", valor: 2150.5 },
    sueldo: {
      activo: true, neto: 3100000, ajustes: [3, 9], ultimoCubierto: "2026-06", rezago: 3,
      meritoPct: 0, meritoMes: "", aguinaldo: 0.516, bono: 0.452, mesesAguinaldo: [6, 12],
      quitar: sueldoQuitar,
    },
    prestamo: {
      nombre: "Prendario UVA Territory", monto: 18400000, tna: 0.20, cuotas: 60, iva: 0.21, uva: true,
      desembolso: "2026-10", primera: "2026-11",
      penalidad: 0.04, penalidadHasta: 14, cancelarDesde: 15, colchon: 1000000, autoCancelar: true,
    },
    quitar,
    items: [
      bolsa("Súper", 210000, "reinicia", "2026-11"),
      bolsa("Almuerzos y viandas", 100000, "reinicia", "2026-11"),
      bolsa("Salidas y juntadas", 108000, "reinicia", "2026-11"),
      bolsa("Nafta", 100000, "reinicia", "2026-11"),
      bolsa("Uber y Telepase", 40000, "reinicia", "2026-11"),
      bolsa("Farmacia y salud", 70000, "reinicia", "2026-11"),
      bolsa("Peluquería", 30000, "reinicia", "2026-11"),
      bolsa("Leña", 29000, "acumula", "2026-10"),
      bolsa("Otros / esporádicos", 40000, "reinicia", "2026-11"),
      bolsa("Ropa", 100000, "acumula", "2027-05"),
      { id: "fpresto", tipo: "gasto", nombre: "Federación Patronal (resto)", monto: 136918,
        desde: "2026-11", ajuste: "periodico", cada: 6, primerAjuste: "2027-04" },
    ],
    fondo: {
      inicial: 0, aporte: 200000, aporteSube: true, desde: "2027-03",
      pctAguinaldo: 0.5, aguinaldoDesde: "2027-06",
      instrumento: { tipo: "pfuva", tna: 0.01 },
      extras: [
        { id: "x1", nombre: "Plata de mi familia", monto: 0, mes: "2027-03" },
        { id: "x2", nombre: "Otro ingreso", monto: 0, mes: "2027-06" },
      ],
    },
  };
}

/* ===================== SIMULADOR DE INVERSIONES ===================== */
const INSTRUMENTOS = [
  { id: "pf",     nombre: "Plazo fijo",       campo: "tna", def: 0.28 },
  { id: "pfuva",  nombre: "Plazo fijo UVA",   campo: "tna", def: 0.01 },
  { id: "fci",    nombre: "FCI money market", campo: "tna", def: 0.25 },
  { id: "mep",    nombre: "Dólar MEP",        campo: "dev", def: 0.015 },
  { id: "cancelar", nombre: "Cancelar el préstamo antes" },
];

// Una simulación: arranca con "inicial" y suma "aporte" al final de cada mes.
function simularInstrumento(sim, inst, macro) {
  const desde = sim.desde || sumaMes(mesDeHoy(), 1);
  const n = Math.max(1, Math.min(120, +sim.meses || 12));
  let v = +sim.inicial || 0;
  let puesto = v, puestoHoy = v / macro.idx(sumaMes(desde, -1));
  const tc0 = +sim.tcMep || 0;
  let tc = tc0;
  const filas = [];
  for (let i = 0; i < n; i++) {
    const mk = sumaMes(desde, i);
    const ix = macro.idx(mk);
    v *= rendimientoMes(inst, macro, mk);
    if (inst.tipo === "mep") tc *= 1 + (+inst.dev || 0);
    const ap = (+sim.aporte || 0) * (sim.aporteSube ? ix : 1);
    v += ap; puesto += ap; puestoHoy += ap / ix;
    filas.push({ mk, valor: v, valorHoy: v / ix, puesto, puestoHoy,
                 ganancia: v - puesto, gananciaHoy: v / ix - puestoHoy,
                 usd: inst.tipo === "mep" && tc ? v / tc : null, tc });
  }
  return filas;
}

// "Cancelar antes": juntás la plata sin rendimiento y cancelás apenas alcanza.
// La ganancia es lo que te ahorrás en intereses + IVA (menos la penalidad), en pesos de hoy.
function simularCancelacion(sim, esc, macro) {
  if (!esc || !esc.prestamo) return null;
  const crono = cronogramaPrestamo(esc.prestamo, macro);
  const p = esc.prestamo;
  const desde = sim.desde || sumaMes(mesDeHoy(), 1);
  let pozo = +sim.inicial || 0;
  const n = Math.max(1, Math.min(120, +sim.meses || 12));
  for (let i = 0; i < n; i++) {
    const mk = sumaMes(desde, i);
    pozo += (+sim.aporte || 0) * (sim.aporteSube ? macro.idx(mk) : 1);
    const c = crono.find((x) => x.mk === mk);
    if (!c || c.saldoPost <= 0) continue;
    const pen = c.k <= (+p.penalidadHasta || 0) ? +p.penalidad || 0 : 0;
    if (pozo >= c.saldoPost * (1 + pen)) {
      const resto = crono.filter((x) => x.k > c.k);
      const ahorroHoy = resto.reduce((a, x) => a + (x.interes + x.iva) / macro.idx(x.mk), 0)
                      - (c.saldoPost * pen) / macro.idx(mk);
      return { k: c.k, mk, monto: c.saldoPost * (1 + pen), ahorroHoy, sobra: pozo - c.saldoPost * (1 + pen) };
    }
  }
  return { k: null, falta: true };
}

/* ===================== PLAN DE AHORRO CON LICITACIÓN (capa ficticia) ===================== */
// Un plan de ahorro (tipo Plan Óvalo) simulado encima de tu flujo. Igual que los escenarios,
// NUNCA toca tus movimientos: vive en cfg.planes. t = número de cuota; t = 1 es el mes "inicio".
const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
                      "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function planVacio() {
  return {
    id: "plan" + Date.now(), nombre: "Plan Ford → Territory", activo: true,
    inicio: "2026-10",
    vm: 64137920, pctFin: 0.8, cuotasPlan: 120, admin: 0.121,
    vida: 58860, vidaModo: "saldo",
    admision: 38803, admisionCuotas: 99,
    cuotaFija: 448711, fijaHasta: 13,
    integracion: 12827584, cuotasPagas: 98,
    ipc: 0.02, autoSuba: 0.02, inflModo: "fija",
    mAdj: 1, oferta: 16250000, sobrante: "baja",
    cronosVenta: 19000000, cronosPatente: 2500000, cronosEntrega: "acto", cronosSuba: 0,
    mesesRetiro: 2, gastosRetiro: 3000000,
    seguroNuevo: 150000, seguroViejo: 136918, naftaExtra: 20000, patenteNueva: 0,
    tope: 700000,
    rinde: "inflacion", inicialModo: "auto", inicial: 0,
    escenarioId: "",
  };
}

// Tu plan real: Territory SEL 70/30 en 84 cuotas con entrega pactada en cuota 3 (VIEL),
// retirando la Trend Híbrida. Tres planes iguales que solo cambian cuánto sube el auto
// por mes después de las cuotas fijas (y el Cronos acompaña esa suba).
function planesTerritoryVIEL() {
  const base = {
    inicio: "2026-10",
    vm: 48861930, pctFin: 0.7, cuotasPlan: 84, admin: 0.121,       // 0,0833% + IVA sobre la pura
    vida: 20000, vidaModo: "saldo",
    admision: 29561, admisionCuotas: 60,                              // 0,05% + IVA, cuotas 2 a 61
    cuotaFija: 409000, fijaHasta: 12,                                 // $409k final, fija hasta la 12 (se mantiene post swap)
    integracion: 14658579, cuotasPagas: 84,                           // 30% complementaria
    ipc: 0.017, inflModo: "fija",
    mAdj: 3, oferta: 19544772, sobrante: "baja",                      // 40% en cuota 3 (swap VIEL)
    // El Cronos lo toma VIEL como el 40%: cuenta en el mismo mes del acto
    cronosVenta: 23000000, cronosPatente: 0, cronosEntrega: "acto",
    mesesRetiro: 1,                                                   // pedido en dic, retiro en ene
    gastosRetiro: 3300000,                                            // cambio SEL → Híbrida
    seguroNuevo: 191918, seguroViejo: 136918, naftaExtra: 0, patenteNueva: 0,
    tope: 700000, rinde: "inflacion", inicialModo: "auto", inicial: 0, escenarioId: "",
  };
  return [["baja", 0.012], ["media", 0.017], ["alta", 0.025]].map(([n, a], k) => ({
    ...base, id: "plan" + Date.now() + k,
    nombre: "Territory Híbrida · auto +" + (a * 100).toFixed(1).replace(".", ",") + "%/mes",
    autoSuba: a, cronosSuba: a,
    activo: n === "media",   // solo uno prendido para que Hoy no lo cuente tres veces
  }));
}

// Los tres casos de licitación que querés tener a mano
const PRESETS_PLAN = [
  { id: "A", mAdj: 1, oferta: 16250000 },
  { id: "B", mAdj: 4, oferta: 18000000 },
  { id: "C", mAdj: 10, oferta: 19000000 },
];
const nombrePreset = (p, pr) => "Gano en " + MESES_LARGOS[+sumaMes(p.inicio, pr.mAdj - 1).slice(5, 7) - 1];

// El escenario del que sale tu flujo sin el plan: el que elegiste, o el primero, o los
// supuestos por defecto. Sin su préstamo, y con la inflación del plan (así todo está en la misma moneda).
function escenarioBasePlan(p, cfg, movs) {
  const lista = cfg.escenarios || [];
  const e0 = lista.find((x) => x.id === p.escenarioId) || lista[0] || escenarioTerritory(movs);
  const e = { ...e0, prestamo: null, ajusteMacro: null };
  if (p.inflModo !== "escenario") {
    e.inflacion = [{ desde: "2000-01", tasa: +p.ipc || 0 }];
    // Lo ya publicado sigue valiendo para el pasado; del plan en adelante manda tu supuesto
    const real = {};
    Object.entries(e0.inflacionReal || {}).forEach(([mk, v]) => { if (mk < p.inicio) real[mk] = v; });
    e.inflacionReal = real;
  }
  return e;
}

// Índices del plan con t = 1 → 1. ipc: precios en general. auto: valor móvil del auto.
function indicesPlan(p, macro) {
  if (p.inflModo === "escenario" && macro) {
    const m0 = macro.idx(p.inicio);
    const f = (t) => macro.idx(sumaMes(p.inicio, t - 1)) / m0;
    return { ipc: f, auto: f };
  }
  const i = +p.ipc || 0, a = +p.autoSuba || 0;
  return { ipc: (t) => Math.pow(1 + i, t - 1), auto: (t) => Math.pow(1 + a, t - 1) };
}

// Las cuotas del plan y todo lo que mueve el escenario mes a mes (sin tu flujo).
function calcularPlan(p, ix) {
  const N = Math.max(1, Math.round(+p.cuotasPagas || 1));
  const C = Math.max(1, Math.round(+p.cuotasPlan || 120));
  const pura = ((+p.vm || 0) * (+p.pctFin || 0)) / C;
  const admin = pura * (+p.admin || 0);
  const fijaHasta = Math.max(1, Math.round(+p.fijaHasta || 13));
  const mAdj = Math.max(1, Math.min(N, Math.round(+p.mAdj || 1)));
  // Las cuotas que adelantás se reparten entre las que quedan después de la fija (o del acto)
  const libres = Math.max(0, N - Math.max(mAdj, fijaHasta));
  let E = pura > 0 ? Math.floor(((+p.oferta || 0) - (+p.integracion || 0)) / pura + 1e-9) : 0;
  E = Math.max(0, Math.min(E, libres));
  const acorta = p.sobrante === "acorta";
  const factor = !acorta && libres > 0 ? 1 - E / libres : 1;
  const ultima = acorta ? N - E : N;
  const tRet = mAdj + Math.max(0, Math.round(+p.mesesRetiro || 0));
  const tCron = p.cronosEntrega === "retiro" ? tRet : mAdj;
  const H = Math.max(ultima, tRet, tCron);
  const ofertaNom = ((+p.integracion || 0) + E * pura) * ix.auto(mAdj);
  const cronosVenta = (+p.cronosVenta || 0) * Math.pow(1 + (+p.cronosSuba || 0), tCron - 1);
  const cronosNeto = cronosVenta - (+p.cronosPatente || 0);
  const vida0 = +p.vida || 0, adm0 = +p.admision || 0, admN = +p.admisionCuotas || 0;

  const filas = [];
  for (let t = 1; t <= H; t++) {
    const ia = ix.auto(t), ii = ix.ipc(t);
    let cuota = 0, det = null;
    if (t <= ultima && t > 1) {
      if (t <= fijaHasta) cuota = +p.cuotaFija || 0;
      else {
        const fx = t > mAdj ? factor : 1;
        const pu = pura * ia * fx;
        const ad = admin * ia;
        let vi;
        if (p.vidaModo === "constante") vi = vida0 * ia;
        else {
          // El seguro de vida se calcula sobre lo que te falta pagar
          const rem = t < mAdj ? C - t + 1 : (ultima - t + 1) * fx;
          vi = (vida0 * ia * rem) / C;
        }
        const am = t <= 1 + admN ? adm0 * ia : 0;
        cuota = pu + ad + vi + am;
        det = { pura: pu, admin: ad, vida: vi, admision: am };
      }
    }
    const oferta = t === mAdj ? ofertaNom : 0;
    const cronos = t === tCron ? cronosNeto : 0;
    const retiro = t === tRet ? (+p.gastosRetiro || 0) * ii : 0;
    const seguroNuevo = t >= tRet ? (+p.seguroNuevo || 0) * ii : 0;
    const seguroViejo = t >= tCron ? (+p.seguroViejo || 0) * ii : 0;
    const nafta = t >= tRet ? (+p.naftaExtra || 0) * ii : 0;
    const patente = t >= tRet ? (+p.patenteNueva || 0) * ii : 0;
    const neto = -cuota - oferta + cronos - retiro - seguroNuevo + seguroViejo - nafta - patente;
    const cuotaSegHoy = (cuota + seguroNuevo) / ii;
    filas.push({
      t, mk: sumaMes(p.inicio, t - 1), ia, ii, cuota, det, oferta, cronos, retiro,
      seguroNuevo, seguroViejo, nafta, patente, neto, cuotaSegHoy,
      pasaTope: +p.tope > 0 && cuotaSegHoy > +p.tope + 0.5,
      nro: t <= ultima ? t : null, esActo: t === mAdj, esRetiro: t === tRet,
    });
  }
  return { filas, pura, admin, E, factor, ultima, mAdj, tRet, tCron, H, N,
           ofertaNom, cronosVenta, cronosNeto, fijaHasta };
}

// Tu flujo SIN el plan, mes a mes, desde el mes de la cuota 1.
// Mientras dure el horizonte de Hoy, sale de Hoy (lo que tenés cargado, tal cual lo ves ahí).
// Después, del motor de escenarios (sueldo con aumentos, aguinaldo, fijos y bolsas que
// ajustan), sin su préstamo. Devuelve también el saldo con el que arrancás.
function flujoBasePlan(p, cfg, movs, medios, esc, meses) {
  const hoy = cfg.desdeMes || mesDeHoy();
  const ini = p.inicio;
  const fin = sumaMes(ini, meses - 1);
  const desdeEsc = esc.desde || sumaMes(hoy, 1);
  const trasHoy = sumaMes(hoy, Math.max(1, +cfg.horizonte || 6));      // primer mes que Hoy no muestra
  const corte = desdeEsc > trasHoy ? desdeEsc : trasHoy;                 // primer mes del escenario
  const out = {};

  // 1) Lo de Hoy, y hasta el mes previo al plan para saber con cuánto arrancás
  const realDesde = ini < hoy ? ini : hoy;
  const topeReal = corte <= fin ? sumaMes(corte, -1) : fin;
  const realHasta = topeReal > sumaMes(ini, -1) ? topeReal : sumaMes(ini, -1);
  let saldoAuto = +cfg.saldoHoy || 0;
  if (realHasta >= realDesde) {
    const n = distMes(realDesde, realHasta) + 1;
    const r = proyectar({ ...cfg, desdeMes: realDesde }, movs, medios, n, null);
    r.forEach((f) => {
      if (f.mk >= ini && f.mk < corte) out[f.mk] = { v: f.resultado, de: "hoy" };
      if (ini > hoy && f.mk === sumaMes(ini, -1)) saldoAuto = f.saldo;
    });
  }

  // 2) El escenario base
  if (corte <= fin) {
    const n = Math.min(120, distMes(desdeEsc, fin) + 1);
    const res = proyectarEscenario({ ...esc, meses: n }, cfg, movs, medios);
    let ult = null;
    res.filas.forEach((f) => { if (f.mk >= ini && f.mk >= corte) { out[f.mk] = { v: f.queda, de: "esc" }; ult = f; } });
    // Si el plan pasa los 120 meses del motor, estiramos el último mes con la inflación
    if (ult) for (let mk = sumaMes(ult.mk, 1); mk <= fin; mk = sumaMes(mk, 1))
      out[mk] = { v: ult.queda * (res.macro.idx(mk) / ult.ix), de: "esc" };
  }
  return { porMes: out, saldoAuto, corte };
}

// Lo pesado (tu flujo sin el plan) aparte, para no recalcularlo cada vez que tocás un número del plan.
function basePlan(p, cfg, movs, medios, meses) {
  const esc = escenarioBasePlan(p, cfg, movs);
  const n = meses || Math.min(120, Math.max(1, Math.round(+p.cuotasPagas || 1)) +
                                   Math.max(0, Math.round(+p.mesesRetiro || 0)));
  return { esc, macro: macroDeEscenario(esc), meses: n, ...flujoBasePlan(p, cfg, movs, medios, esc, n) };
}

// Todo junto: el plan, tu flujo y los dos saldos (con y sin el plan).
function simularPlan(p, base) {
  const ix = indicesPlan(p, base.macro);
  const plan = calcularPlan(p, ix);
  const saldoIni = p.inicialModo === "manual" ? +p.inicial || 0 : base.saldoAuto;
  let sin = saldoIni, con = saldoIni;
  plan.filas.forEach((f) => {
    // Tu ahorro rinde lo mismo que la inflación (PF UVA) o se queda quieto
    const r = p.rinde === "nada" ? 1 : ix.ipc(f.t) / ix.ipc(f.t - 1);
    const b = (base.porMes[f.mk] || {}).v || 0;
    sin = sin * r + b;
    con = con * r + b + f.neto;
    f.base = b; f.deBase = (base.porMes[f.mk] || {}).de || "";
    f.saldoSin = sin; f.saldoCon = con;
  });

  // Resumen
  const F = plan.filas;
  const acto = F[plan.mAdj - 1], ret = F[plan.tRet - 1], ult = F[plan.ultima - 1];
  const mismoMes = plan.tCron === plan.mAdj;
  const saleAhorro = mismoMes ? Math.max(0, plan.ofertaNom - plan.cronosNeto) : plan.ofertaNom;
  const sobra = mismoMes ? Math.max(0, plan.cronosNeto - plan.ofertaNom) : 0;
  const hasta = F.slice(0, Math.max(plan.tRet, plan.tCron));
  const faltaEn = hasta.find((f) => f.saldoCon < 0) || null;
  const faltaActo = acto.saldoCon < 0 ? acto : null;
  // Si quedás en rojo, ¿cuándo volvés a positivo?
  const recupera = faltaEn ? F.slice(faltaEn.t).find((f) => f.saldoCon >= 0) || null : null;
  const despues = F.slice(plan.tRet - 1);
  const minCon = despues.reduce((a, f) => (f.saldoCon / f.ii < a.saldoCon / a.ii ? f : a), despues[0]);
  const maxCS = F.reduce((a, f) => (f.cuotaSegHoy > a.cuotaSegHoy ? f : a), F[0]);
  const totalCuotasHoy = F.reduce((a, f) => a + f.cuota / f.ii, 0);
  const ofertaHoy = plan.ofertaNom / acto.ii;
  const fin = F[F.length - 1];
  return {
    ...plan, esc: base.esc, ix, saldoIni,
    resumen: {
      acto, ret, ult, saleAhorro, sobra, mismoMes, faltaEn, faltaActo, recupera,
      colchon: ret.saldoCon, colchonHoy: ret.saldoCon / ret.ii,
      minCon, minConHoy: minCon.saldoCon / minCon.ii,
      maxCS, sobreTope: F.filter((f) => f.pasaTope),
      totalCuotasHoy, ofertaHoy, retiroHoy: +p.gastosRetiro || 0,
      totalHoy: totalCuotasHoy + ofertaHoy,
      fin, finSinHoy: fin.saldoSin / fin.ii, finConHoy: fin.saldoCon / fin.ii,
    },
  };
}

/* ===================== SUPABASE ===================== */
const SUPABASE_URL = "https://xlgiwplfirizzmjgayzh.supabase.co";
const SUPABASE_KEY = "sb_publishable_0EJv3nmLutzCuosws_husg_lVLyBnVX";
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

const limpiarUsuario = (s) =>
  (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9_.]/g, "").slice(0, 20);

/* ===================== ACCESO ===================== */
function Acceso() {
  const [modo, setModo] = useState("entrar");
  const [mail, setMail] = useState("");
  const [pass, setPass] = useState("");
  const [usuario, setUsuario] = useState("");
  const [nombre, setNombre] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  const valido =
    modo === "entrar"
      ? mail.includes("@") && pass.length >= 6
      : mail.includes("@") && pass.length >= 6 && usuario.length >= 3 && nombre.trim();

  const entrar = async () => {
    setCargando(true); setError(""); setAviso("");
    try {
      if (modo === "entrar") {
        const { error } = await sb.auth.signInWithPassword({ email: mail.trim(), password: pass });
        if (error) throw error;
      } else if (modo === "crear") {
        const { data: existe } = await sb.from("perfiles").select("usuario").eq("usuario", usuario).maybeSingle();
        if (existe) throw new Error("Ese usuario ya está tomado. Probá otro.");
        const { data, error } = await sb.auth.signUp({ email: mail.trim(), password: pass });
        if (error) throw error;
        const uid = data.user && data.user.id;
        if (uid) {
          await sb.from("perfiles").insert({ id: uid, usuario, nombre: nombre.trim() });
          await sb.from("datos").insert({ id: uid, cfg: {}, movs: [] });
        }
        if (!data.session) setAviso("Te mandamos un mail para confirmar la cuenta.");
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(mail.trim(), { redirectTo: window.location.origin });
        if (error) throw error;
        setAviso("Si ese mail está registrado, te va a llegar un link para cambiar la contraseña.");
      }
    } catch (e) {
      const m = String(e.message || e);
      setError(
        m.includes("Invalid login") ? "Mail o contraseña incorrectos."
        : m.includes("already registered") ? "Ese mail ya tiene cuenta. Probá entrar."
        : m.includes("at least 6") ? "La contraseña necesita 6 caracteres como mínimo."
        : m
      );
    }
    setCargando(false);
  };

  return (
    <div className="bz" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 22 }}>
      <style>{CSS}</style>
      <div style={{ width: "100%", maxWidth: 380 }}>
        <div style={{ textAlign: "center", marginBottom: 30 }}>
          <div style={{ fontSize: 30, fontWeight: 680, letterSpacing: "-0.02em" }}>Bancame</div>
          <div style={{ fontSize: 13.5, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>
            Tus gastos, tus cuotas y lo que te deben, en un solo lugar.
          </div>
          <button onClick={() => cambiarLetraGrande(!LETRA_GRANDE)}
            style={{ marginTop: 12, fontSize: 14, fontWeight: 620, color: T.ambar, padding: "6px 10px" }}>
            {LETRA_GRANDE ? "Volver a la letra normal" : "Aa  Letra más grande"}
          </button>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: "flex", gap: 7, marginBottom: 18 }}>
            {[["entrar", "Entrar"], ["crear", "Crear cuenta"]].map(([v, n]) => (
              <button key={v} className={"chip" + (modo === v ? " on" : "")}
                onClick={() => { setModo(v); setError(""); setAviso(""); }}>{n}</button>
            ))}
          </div>

          {modo === "crear" && (
            <>
              <label className="lbl">Cómo te llamás</label>
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Tu nombre" />

              <label className="lbl" style={{ marginTop: 14 }}>Tu usuario</label>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 19, color: T.tenue }}>@</span>
                <input value={usuario} onChange={(e) => setUsuario(limpiarUsuario(e.target.value))} placeholder="jbblanco" />
              </div>
              <div style={{ fontSize: 12, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>
                Es tu nombre público. Con esto te van a encontrar para compartir gastos. Tu mail no lo ve nadie.
              </div>
            </>
          )}

          <label className="lbl" style={{ marginTop: modo === "crear" ? 14 : 0 }}>Mail</label>
          <input type="email" inputMode="email" autoCapitalize="none" value={mail}
            onChange={(e) => setMail(e.target.value)} placeholder="vos@mail.com" />

          {modo !== "olvide" && (
            <>
              <label className="lbl" style={{ marginTop: 14 }}>Contraseña</label>
              <input type="password" value={pass} onChange={(e) => setPass(e.target.value)}
                placeholder={modo === "crear" ? "Mínimo 6 caracteres" : ""} />
            </>
          )}

          {error && (
            <div style={{ marginTop: 14, padding: "10px 12px", background: T.rojoBg, borderRadius: 10,
                          fontSize: 13, color: T.rojo, lineHeight: 1.5 }}>{error}</div>
          )}
          {aviso && (
            <div style={{ marginTop: 14, padding: "10px 12px", background: T.ambarBg, borderRadius: 10,
                          fontSize: 13, lineHeight: 1.5 }}>{aviso}</div>
          )}

          <button
            className="btn"
            onClick={entrar}
            disabled={cargando || (modo !== "olvide" && !valido)}
            style={{ marginTop: 18, opacity: cargando || (modo !== "olvide" && !valido) ? 0.45 : 1 }}
          >
            {cargando ? "Un segundo…" : modo === "entrar" ? "Entrar" : modo === "crear" ? "Crear mi cuenta" : "Mandarme el link"}
          </button>

          {modo === "entrar" && (
            <button onClick={() => { setModo("olvide"); setError(""); }}
              style={{ marginTop: 14, width: "100%", fontSize: 13, color: T.suave }}>
              Me olvidé la contraseña
            </button>
          )}
          {modo === "olvide" && (
            <button onClick={() => { setModo("entrar"); setError(""); setAviso(""); }}
              style={{ marginTop: 14, width: "100%", fontSize: 13, color: T.suave }}>
              Volver
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ===================== CUENTA ===================== */
function Cuenta({ perfil, onCerrar, onSalir, estado }) {
  return (
    <div style={{ ...PANTALLA, background: T.papel, zIndex: 60, overflowY: "auto" }}>
      <div style={{ position: "sticky", top: 0, background: T.card, borderBottom: `1px solid ${T.linea}`,
                    padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 15.5, fontWeight: 620 }}>Mi cuenta</span>
        <button onClick={onCerrar} style={{ fontSize: 15, fontWeight: 620 }}>Listo</button>
      </div>
      <div style={{ padding: 16 }}>
        <div className="card" style={{ padding: 17 }}>
          <div style={{ fontSize: 22, fontWeight: 640 }}>{perfil ? perfil.nombre : "—"}</div>
          <div style={{ fontSize: 15, color: T.ambar, marginTop: 3, fontWeight: 600 }}>
            @{perfil ? perfil.usuario : "…"}
          </div>
          <div style={{ fontSize: 12.5, color: T.suave, marginTop: 12, lineHeight: 1.5 }}>
            Compartí tu usuario con quien quieras dividir gastos. Tu mail no lo ve nadie.
          </div>
        </div>

        <div className="card" style={{ padding: 15, marginTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
            <span style={{ color: T.suave }}>Tus datos</span>
            <span style={{ color: estado === "guardado" ? T.verde : estado === "error" ? T.rojo : T.suave }}>
              {estado === "guardando" ? "Guardando…" : estado === "error" ? "Sin conexión" : "Guardados en la nube"}
            </span>
          </div>
          <div style={{ fontSize: 12, color: T.suave, marginTop: 8, lineHeight: 1.5 }}>
            Se sincronizan solos. Podés entrar desde cualquier teléfono con tu mail y contraseña.
          </div>
        </div>

        <button className="btn ghost" style={{ marginTop: 20 }} onClick={onSalir}>Cerrar sesión</button>
      </div>
    </div>
  );
}

/* ===================== MIS TARJETAS ===================== */
function Medios({ medios, movs, onGuardar, onCerrar }) {
  const [edit, setEdit] = useState(null);

  const vacio = { id: "", nombre: "", banco: "Galicia", marca: "Visa", corto: "", cierre: 25, vto: 10 };
  const guardar = () => {
    const e = edit;
    if (!e.nombre.trim()) return;
    const id = e.id || "t" + Date.now();
    const orig = medios.find((x) => x.id === id) || {};
    const m = {
      // Lo que el form no muestra (ciclos reales, tasa, deuda…) se conserva tal cual
      ...orig,
      id, nombre: e.nombre.trim(),
      corto: (e.corto || e.nombre).trim().slice(0, 12),
      banco: e.banco, marca: e.marca,
      cierre: Math.min(31, Math.max(1, +e.cierre || 25)),
      vto: Math.min(28, Math.max(1, +e.vto || 10)),
    };
    // Si cambiaste los días, las fechas provisorias se vuelven a estimar; las reales quedan
    if (Array.isArray(orig.ciclos) && (m.cierre !== orig.cierre || m.vto !== orig.vto))
      m.ciclos = orig.ciclos.filter((c) => c && !c.estimado);
    onGuardar(medios.some((x) => x.id === id) ? medios.map((x) => (x.id === id ? m : x)) : [...medios, m]);
    setEdit(null);
  };
  const borrar = (m) => {
    const usados = movs.filter((x) => x.medio === m.id).length;
    if (usados && !confirm(
      `${m.nombre} tiene ${usados} movimientos. Si la borrás, esos movimientos quedan sin medio de pago. ¿Seguro?`)) return;
    if (!usados && !confirm(`¿Borrar ${m.nombre}?`)) return;
    onGuardar(medios.filter((x) => x.id !== m.id));
    setEdit(null);
  };

  return (
    <div style={{ ...PANTALLA, background: T.papel, zIndex: 70, overflowY: "auto" }}>
      <div style={{ position: "sticky", top: 0, background: T.card, borderBottom: `1px solid ${T.linea}`,
                    padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 15.5, fontWeight: 620 }}>Mis medios de pago</span>
        <button onClick={onCerrar} style={{ fontSize: 15, fontWeight: 620 }}>Listo</button>
      </div>

      <div style={{ padding: 16, paddingBottom: 40 }}>
        {medios.map((m) => {
          const usados = movs.filter((x) => x.medio === m.id).length;
          return (
            <button key={m.id} className="card"
              onClick={() => setEdit({ ...vacio, ...m })}
              style={{ width: "100%", textAlign: "left", padding: "13px 15px", marginBottom: 9 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontSize: 14.5, fontWeight: 600 }}>{m.nombre}</span>
                <span style={{ fontSize: 12, color: T.tenue }}>{usados} mov.</span>
              </div>
              <div style={{ fontSize: 12, color: T.suave, marginTop: 3 }}>
                {(() => {
                  if (m.id === "efectivo") return "No tiene ciclo de cierre";
                  const cs = (m.ciclos || []).slice().sort((a, b) => (a.cierre < b.cierre ? -1 : 1));
                  if (!cs.length) return "Sin fechas cargadas";
                  const u = cs[cs.length - 1];
                  return `Último cierre ${u.cierre.split("-").reverse().slice(0, 2).join("/")} · ` +
                         `vence ${u.vto.split("-").reverse().slice(0, 2).join("/")}` +
                         (u.estimado ? "  · estimado" : "");
                })()}
              </div>
              {(m.ciclos || []).some((c) => c.estimado) && (
                <div style={{ fontSize: 11.5, color: T.ambar, marginTop: 5 }}>
                  Tiene fechas provisorias sin confirmar
                </div>
              )}
            </button>
          );
        })}

        <button className="btn" style={{ marginTop: 8 }} onClick={() => setEdit({ ...vacio })}>
          Agregar una tarjeta
        </button>
      </div>

      {edit && (
        <div style={{ ...PANTALLA, background: T.papel, zIndex: 80, overflowY: "auto" }}>
          <div style={{ position: "sticky", top: 0, background: T.card, borderBottom: `1px solid ${T.linea}`,
                        padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button onClick={() => setEdit(null)} style={{ fontSize: 15, color: T.suave }}>Cancelar</button>
            <span style={{ fontSize: 15.5, fontWeight: 620 }}>{edit.id ? "Editar" : "Nueva tarjeta"}</span>
            <button onClick={guardar} style={{ fontSize: 15, fontWeight: 620,
                    color: edit.nombre.trim() ? T.tinta : T.tenue }}>Guardar</button>
          </div>
          <div style={{ padding: 16, paddingBottom: 40 }}>
            {edit.id === "efectivo" ? (
              <div style={{ fontSize: 13.5, color: T.suave, lineHeight: 1.6 }}>
                El efectivo y el débito no tienen ciclo de cierre: lo que gastás sale el mismo mes.
                Solo podés cambiarle el nombre.
              </div>
            ) : null}

            <label className="lbl" style={{ marginTop: 6 }}>Banco</label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {BANCOS.map((b) => (
                <button key={b} className={"chip sm" + (edit.banco === b ? " on" : "")}
                  onClick={() => setEdit({ ...edit, banco: b,
                    nombre: edit.nombre || `${edit.marca} ${b}`, corto: edit.corto || b })}>{b}</button>
              ))}
            </div>

            <label className="lbl" style={{ marginTop: 16 }}>Marca</label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {MARCAS.map((b) => (
                <button key={b} className={"chip sm" + (edit.marca === b ? " on" : "")}
                  onClick={() => setEdit({ ...edit, marca: b })}>{b}</button>
              ))}
            </div>

            <label className="lbl" style={{ marginTop: 16 }}>Cómo la querés llamar</label>
            <input value={edit.nombre} onChange={(e) => setEdit({ ...edit, nombre: e.target.value })}
              placeholder="Visa Galicia" />

            <label className="lbl" style={{ marginTop: 14 }}>Nombre corto (para los filtros)</label>
            <input value={edit.corto} onChange={(e) => setEdit({ ...edit, corto: e.target.value })}
              placeholder="Galicia" />

            {edit.id !== "efectivo" && (
              <>
                <label className="lbl" style={{ marginTop: 16 }}>Día de cierre del resumen</label>
                <input className="num" inputMode="numeric" value={edit.cierre}
                  onChange={(e) => setEdit({ ...edit, cierre: e.target.value.replace(/\D/g, "") })}
                  style={{ textAlign: "right" }} />

                <label className="lbl" style={{ marginTop: 14 }}>Día de vencimiento</label>
                <input className="num" inputMode="numeric" value={edit.vto}
                  onChange={(e) => setEdit({ ...edit, vto: e.target.value.replace(/\D/g, "") })}
                  style={{ textAlign: "right" }} />

                <div style={{ marginTop: 12, padding: "11px 13px", background: T.ambarBg,
                              borderRadius: 11, fontSize: 12.5, lineHeight: 1.6 }}>
                  Una compra hecha hasta el <b>{edit.cierre}</b> la pagás el <b>{edit.vto}</b> del mes siguiente.
                  Si comprás después del {edit.cierre}, se va un mes más. Estos días te los da tu banco,
                  fijate en el resumen.
                </div>
              </>
            )}

            {edit.id && edit.id !== "efectivo" && (
              <button className="btn peligro" style={{ marginTop: 24 }}
                onClick={() => borrar(edit)}>Borrar esta tarjeta</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ===================== ACTUALIZAR CICLOS ===================== */
// Ventana que aparece cuando el ultimo cierre cargado ya paso.
function ActualizarCiclos({ pendientes: pendIni, medios, onGuardar, onPostergar }) {
  // La lista se fija al abrir: al guardar una tarjeta deja de estar pendiente y la lista de afuera
  // se achica; si siguiéramos esa, el índice se pasaba de largo y la pantalla quedaba en blanco.
  const [pendientes] = useState(pendIni);
  const [i, setI] = useState(0);
  const m = medios.find((x) => x.id === (pendientes[i] || {}).id) || pendientes[i] || pendientes[0];
  const cs = (m.ciclos || []).slice().sort((a, b) => (a.cierre < b.cierre ? -1 : 1));
  const ult = cs[cs.length - 1];
  const sug = ult ? siguienteCiclo(ult) : cicloTentativo(m, hoyISO());
  const [cierre, setCierre] = useState(sug.cierre);
  const [vto, setVto] = useState(sug.vto);

  const guardar = (estimado) => {
    if (!cierre || !vto || vto < cierre) return;
    const nuevos = medios.map((x) =>
      x.id === m.id
        ? { ...x, ciclos: [...(x.ciclos || []), estimado ? { cierre, vto, estimado: true } : { cierre, vto }] }
        : x);
    onGuardar(nuevos);
    if (i + 1 >= pendientes.length) { onPostergar(); return; }
    if (i + 1 < pendientes.length) {
      const sig = medios.find((x) => x.id === pendientes[i + 1].id) || pendientes[i + 1];
      const c2 = (sig.ciclos || []).slice().sort((a, b) => (a.cierre < b.cierre ? -1 : 1));
      const s2 = c2.length ? siguienteCiclo(c2[c2.length - 1]) : { cierre: hoyISO(), vto: hoyISO() };
      setCierre(s2.cierre); setVto(s2.vto); setI(i + 1);
    }
  };

  const dia = (iso) => {
    if (!iso) return "";
    const d = new Date(iso + "T12:00:00");
    return ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][d.getDay()];
  };

  return (
    <div style={{ ...PANTALLA, background: "rgba(18,49,43,.45)", zIndex: 90,
                  display: "flex", alignItems: "flex-end" }}>
      <div className="bz" style={{ width: "100%", maxWidth: 470, margin: "0 auto",
            background: T.papel, borderRadius: "22px 22px 0 0", padding: 22,
            maxHeight: "calc(var(--vv-h, 100vh) * .92)", overflowY: "auto",
            boxShadow: "0 -8px 40px -12px rgba(14,43,37,.3)" }}>
        <div style={{ fontSize: 12, color: T.suave, marginBottom: 4 }}>
          {pendientes.length > 1 ? `Tarjeta ${i + 1} de ${pendientes.length}` : "Actualizá tu tarjeta"}
        </div>
        <div style={{ fontSize: 19, fontWeight: 660, marginBottom: 8 }}>Cerró {m.nombre}</div>
        <div style={{ fontSize: 13.5, color: T.suave, lineHeight: 1.6, marginBottom: 18 }}>
          Los bancos no cierran un día fijo: mueven la fecha todos los meses.
          Abrí tu último resumen y copiá <b>Próximo cierre</b> y <b>Próximo vencimiento</b>.
          Sin eso, las compras nuevas pueden caer en el mes equivocado.
        </div>

        {ult && (
          <div style={{ padding: "11px 13px", background: T.card, borderRadius: 11,
                        fontSize: 12.5, color: T.suave, marginBottom: 16, lineHeight: 1.6 }}>
            El último que cargaste cerró el <b>{ult.cierre.split("-").reverse().join("/")}</b> y
            venció el <b>{ult.vto.split("-").reverse().join("/")}</b>.
          </div>
        )}

        <label className="lbl">Próximo cierre</label>
        <input type="date" value={cierre} onChange={(e) => setCierre(e.target.value)} />
        {cierre && <div style={{ fontSize: 12, color: T.tenue, marginTop: 5 }}>Cae {dia(cierre)}</div>}

        <label className="lbl" style={{ marginTop: 15 }}>Próximo vencimiento</label>
        <input type="date" value={vto} onChange={(e) => setVto(e.target.value)} />
        {vto && <div style={{ fontSize: 12, color: T.tenue, marginTop: 5 }}>Cae {dia(vto)}</div>}

        {vto && cierre && vto < cierre && (
          <div style={{ marginTop: 12, padding: "10px 12px", background: T.rojoBg, borderRadius: 10,
                        fontSize: 12.5, color: T.rojo }}>
            El vencimiento tiene que ser posterior al cierre.
          </div>
        )}

        <div style={{ fontSize: 12, color: T.suave, marginTop: 14, lineHeight: 1.5 }}>
          Vienen precargados con una estimación a partir de tu último ciclo, respetando el día
          de la semana. Si tu resumen dice otra cosa, corregilo.
        </div>

        <button className="btn" style={{ marginTop: 18, opacity: vto >= cierre ? 1 : 0.45 }}
          onClick={() => guardar(false)}>
          {i + 1 < pendientes.length ? "Confirmo y sigo" : "Confirmo estas fechas"}
        </button>
        <button className="btn ghost" style={{ marginTop: 10, fontSize: 14.5, fontWeight: 500 }}
          onClick={() => guardar(true)}>
          No sé las fechas, usá la estimación
        </button>
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 8, lineHeight: 1.5, textAlign: "center" }}>
          Si elegís la estimación, la app sigue funcionando y te queda marcada como provisoria
          hasta que la confirmes con el resumen en la mano.
        </div>
        <button onClick={onPostergar}
          style={{ marginTop: 14, width: "100%", fontSize: 13, color: T.suave }}>
          Ahora no
        </button>
      </div>
    </div>
  );
}

// Nombre corto de una tarjeta sin cortarlo a la mitad ("Provinci" → "Provincia")
const nombreCortoMedio = (m) => {
  if (m.id === "efectivo") return "Efectivo";
  const c = m.corto || m.nombre || "";
  if (m.banco && m.banco !== "Otro" && c.length === 8 && m.banco.length > 8
      && m.banco.toLowerCase().startsWith(c.toLowerCase())) return m.banco;
  return c;
};

/* ===================== CARGA RÁPIDA ===================== */
// Un gasto en tres toques: monto, con qué lo pagaste, listo.
function Rapido({ medios, movs = [], cfg = {}, onGuardar, onDetallado, onImportar, onCerrar }) {
  const [monto, setMonto] = useState("");
  const [detalle, setDetalle] = useState("");
  const [medio, setMedio] = useState(medios[0]?.id || "efectivo");
  const [cuotas, setCuotas] = useState(1);
  const [consume, setConsume] = useState("");

  const n = parseInt(monto || "0", 10);
  const tecla = (t) => {
    if (t === "b") return setMonto(monto.slice(0, -1));
    if (t === "000") return setMonto(monto.length < 8 ? monto + "000" : monto);
    if (monto.length < 10) setMonto((monto === "0" ? "" : monto) + t);
  };
  const guardar = () => {
    if (n <= 0) return;
    onGuardar({
      id: "m" + Date.now(), tipo: "gasto", detalle: detalle.trim() || "Gasto",
      monto: n, moneda: "ARS", medio, cuotas, fecha: hoyISO(),
      mesInicio: mesDePago(hoyISO(), medio, medios),
      categoria: adivinarCategoria(detalle), recurrente: false, pagadoPor: "yo",
      ...(cuotas === 1 && consume ? { consume } : {}),
    });
    onCerrar();
  };
  const cat = adivinarCategoria(detalle);
  const catNom = cat !== "Otros" ? cat : null;
  const mesPago = mesDePago(hoyISO(), medio, medios);
  // Estimados variables de ese mes que todavía tienen saldo sin usar
  const candidatos = useMemo(
    () => (cuotas === 1 ? estimadosDelMes(movs, cfg, medios, mesPago).filter((x) => x.queda > 0) : []),
    [movs, cfg, medios, mesPago, cuotas]
  );
  const elegido = candidatos.find((x) => x.mv.id === consume);

  return (
    <div style={{ ...PANTALLA, background: T.papel, zIndex: 85,
                  display: "flex", flexDirection: "column" }}>
      {/* Arriba: botones de verdad (44 px de alto, fáciles de tocar), no textos sueltos */}
      <div style={{ padding: "10px 12px 4px", display: "flex", justifyContent: "space-between",
                    alignItems: "center", gap: 8 }}>
        <button onClick={onCerrar}
          style={{ minHeight: 44, padding: "0 13px", borderRadius: 22, fontSize: 15, color: T.tinta, whiteSpace: "nowrap",
                   background: T.card, border: `1px solid ${T.linea}` }}>Cancelar</button>
        {onImportar && n === 0 ? (
          <button onClick={onImportar}
            style={{ minHeight: 44, padding: "0 13px", borderRadius: 22, fontSize: 14.5, fontWeight: 600, whiteSpace: "nowrap",
                     color: T.ambar, background: T.ambarBg }}>Importar PDF</button>
        ) : (
          <span style={{ fontSize: 16, fontWeight: 650 }}>Nuevo gasto</span>
        )}
        <button onClick={onDetallado}
          style={{ minHeight: 44, padding: "0 13px", borderRadius: 22, fontSize: 15, fontWeight: 600, whiteSpace: "nowrap",
                   color: T.tinta, background: T.card, border: `1px solid ${T.linea}` }}>Más datos</button>
      </div>

      {/* El medio scrollea si no entra (letra grande, pantalla chica) y si sobra lugar queda centrado */}
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column",
                    padding: "0 20px", WebkitOverflowScrolling: "touch" }}>
      <div style={{ marginTop: "auto", marginBottom: "auto", paddingTop: 10, paddingBottom: 6 }}>
        <div className="plata" style={{ fontSize: 44, textAlign: "center", letterSpacing: "-0.04em",
              color: n > 0 ? T.tinta : T.suave, fontVariantNumeric: "tabular-nums" }}>
          {n > 0 ? plata(n) : "$0"}
        </div>
        {cuotas > 1 && n > 0 && (
          <div style={{ textAlign: "center", fontSize: 13, color: T.suave, marginTop: 6 }}>
            {cuotas} cuotas de <b className="num">{plata(Math.round(n / cuotas))}</b>
          </div>
        )}

        <input value={detalle} onChange={(e) => setDetalle(e.target.value)}
          placeholder="¿En qué? (opcional)"
          style={{ marginTop: 12, textAlign: "center", fontSize: 17, minHeight: 46,
                   background: T.card, border: `1px solid ${T.linea}`, borderRadius: 13 }} />
        {catNom && detalle.trim() && (
          <div style={{ textAlign: "center", fontSize: 13, color: T.suave, marginTop: 7 }}>
            lo guardo en {catNom}
          </div>
        )}

        {/* Con qué pagaste: todos a la vista (sin scroll escondido) y con el nombre completo */}
        <div style={{ display: "flex", gap: 7, flexWrap: "wrap", justifyContent: "center", marginTop: 12 }}>
          {medios.map((m) => (
            <button key={m.id} className={"chip" + (medio === m.id ? " on" : "")}
              style={{ minHeight: 42 }}
              onClick={() => setMedio(m.id)}>{nombreCortoMedio(m)}</button>
          ))}
        </div>

        {medio !== "efectivo" && (
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", justifyContent: "center", marginTop: 10 }}>
            {[1, 3, 6, 9, 12].map((c) => (
              <button key={c} className={"chip sm" + (cuotas === c ? " on" : "")}
                style={{ minHeight: 38, minWidth: c === 1 ? 0 : 44 }}
                onClick={() => setCuotas(c)}>{c === 1 ? "1 pago" : c}</button>
            ))}
            <span style={{ alignSelf: "center", fontSize: 13, color: T.suave }}>cuotas</span>
          </div>
        )}

        {n > 0 && candidatos.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 12, color: T.suave, textAlign: "center", marginBottom: 8 }}>
              ¿Es alguno de tus gastos estimados de {etiqMesLargo(mesPago)}?
            </div>
            <div className="scroll" style={{ display: "flex", gap: 6, overflowX: "auto",
                  paddingBottom: 3, justifyContent: candidatos.length < 3 ? "center" : "flex-start" }}>
              <button className={"chip sm" + (!consume ? " on" : "")}
                onClick={() => setConsume("")}>No, es aparte</button>
              {candidatos.map((x) => (
                <button key={x.mv.id} className={"chip sm" + (consume === x.mv.id ? " on" : "")}
                  onClick={() => setConsume(consume === x.mv.id ? "" : x.mv.id)}>
                  {x.mv.detalle} · quedan {corta(x.queda)}
                </button>
              ))}
            </div>
            {elegido && (
              <div style={{ fontSize: 12, color: T.suave, marginTop: 8, textAlign: "center",
                            lineHeight: 1.5 }}>
                {n >= elegido.queda
                  ? `Con esto queda cubierto: la estimación de ${elegido.mv.detalle} baja a cero.`
                  : `La estimación de ${elegido.mv.detalle} baja a ${plata(elegido.queda - n)}.`}
              </div>
            )}
          </div>
        )}

        <div style={{ fontSize: 13.5, color: T.tinta, marginTop: 10, textAlign: "center" }}>
          {medio === "efectivo" ? "Sale de tu caja ahora"
            : <>Lo pagás con el resumen de <b>{etiqMesLargo(mesPago)}</b></>}
        </div>
      </div>
      </div>

      {/* Abajo: teclado y Guardar, con aire para la barra del navegador y el borde del iPhone */}
      <div style={{ padding: "10px 12px", paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 7 }}>
          {["1","2","3","4","5","6","7","8","9","000","0","b"].map((t) => (
            <button key={t} onClick={() => tecla(t)}
              style={{ padding: "11px 0", minHeight: 48, fontSize: t === "b" ? 19 : 22, fontWeight: 500,
                       background: T.card, borderRadius: 13, border: `1px solid ${T.linea}` }}>
              {t === "b" ? "⌫" : t}
            </button>
          ))}
        </div>
        <button className="btn" style={{ marginTop: 10, opacity: n > 0 ? 1 : 0.4 }} onClick={guardar}>
          {n > 0 ? `Guardar ${plata(n)}` : "Guardar"}
        </button>
      </div>
    </div>
  );
}

/* ===================== IMPORTAR RESUMEN ===================== */
// pdf.js se carga desde CDN cuando hace falta: no engorda la app ni pide build especial.
async function cargarPdfJs() {
  if (window.pdfjsLib) return window.pdfjsLib;
  await new Promise((ok, err) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    s.onload = ok; s.onerror = () => err(new Error("No pude cargar el lector de PDF"));
    document.head.appendChild(s);
  });
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  return window.pdfjsLib;
}

// Reconstruye las líneas respetando la posición horizontal, como hace pdftotext -layout
async function textoDelPdf(file, pass) {
  const pdfjs = await cargarPdfJs();
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf, password: pass || undefined }).promise;
  let out = "";
  for (let p = 1; p <= doc.numPages; p++) {
    const c = await (await doc.getPage(p)).getTextContent();
    const filas = {};
    c.items.forEach((it) => {
      const y = Math.round(it.transform[5]);
      const x = Math.round(it.transform[4] / 4.7);
      (filas[y] = filas[y] || []).push({ x, t: it.str });
    });
    Object.keys(filas).sort((a, b) => b - a).forEach((y) => {
      let l = "";
      filas[y].sort((a, b) => a.x - b.x).forEach((it) => {
        while (l.length < it.x) l += " ";
        l += it.t;
      });
      out += l + "\n";
    });
  }
  return out;
}

// Aplica un resumen importado. Sirve para el último y para uno viejo (ya vencido y pagado):
// reemplaza lo cargado a mano, guarda las fechas del ciclo y suma a Gastos lo que no habías anotado.
// Si ya hay un resumen más nuevo de esa tarjeta, no pisa las fechas que vienen después ni los datos de la tarjeta.
function aplicarResumenImportado(cfg, movs, medios, d) {
  const { nuevos = [], ciclos, medioId, fin, cambios = [], aGastos = [], vincular = {}, relink = {} } = d;
  const porId = {};
  cambios.forEach((c) => { porId[c.id] = c; });
  const quedan = movs.flatMap((m) => {
    const c = porId[m.id];
    if (!c) return [m];
    if (c.accion === "borrar") return [];
    if (c.accion === "mover") return [{ ...m, mesInicio: c.mes }];
    if (c.accion === "truncar") {
      const n = Math.max(1, c.cuotas);
      const unit = m.moneda === "USD" ? null : (+m.montoCuota || (+m.monto || 0) / Math.max(1, m.cuotas || 1));
      const unitUsd = m.moneda === "USD" ? (+m.montoUsd || 0) / Math.max(1, m.cuotas || 1) : null;
      return [{ ...m, cuotas: n,
                ...(unit != null ? { monto: Math.round(unit * n) } : {}),
                ...(unitUsd != null ? { montoUsd: Math.round(unitUsd * n * 100) / 100 } : {}) }];
    }
    return [m];
  });
  const cfgN = { ...cfg };
  const mesRes = ciclos && ciclos.vto ? periodoDe(ciclos.vto) : null;
  const viejo = resumenMasNuevo(cfg.resumenes, medioId, mesRes);
  // Ese mes ya no se estima: tenemos el resumen real
  if (medioId && mesRes) cfgN.resumenes = { ...(cfg.resumenes || {}), [medioId + "|" + mesRes]: true };
  if (medioId && ((ciclos && (ciclos.cierre || ciclos.proxCierre)) || fin)) {
    const lista = medios.map((m) => {
      if (m.id !== medioId) return m;
      const cs = (m.ciclos || []).slice();
      [[ciclos && ciclos.cierre, ciclos && ciclos.vto, true],
       [ciclos && ciclos.proxCierre, ciclos && ciclos.proxVto, false]].forEach(([c, v, propio]) => {
        if (!c || !v) return;
        const j = cs.findIndex((x) => x.cierre === c);
        // El "próximo" que anunciaba un resumen viejo no pisa una fecha real que ya tenemos
        if (j >= 0 && !propio && viejo && !cs[j].estimado) return;
        if (j >= 0) cs[j] = { cierre: c, vto: v }; else cs.push({ cierre: c, vto: v });
      });
      // Tasa, mínimo y deuda de la tarjeta: solo del resumen más nuevo
      const datos = viejo ? {} : {
        tna: (fin && fin.tna) || m.tna, tem: (fin && fin.tem) || m.tem,
        pagoMinimo: (fin && fin.pagoMinimo) || m.pagoMinimo,
        saldo: (fin && fin.saldo) != null ? fin.saldo : m.saldo };
      return normalizarCiclos({ ...m, ciclos: cs, ...datos });
    });
    cfgN.medios = lista.length ? lista : MEDIOS_NUEVO;
  }
  // Gastos: lo que anotaste y ahora vino en el resumen queda en el flujo; lo que no anotaste se suma
  const anot = (cfg.anotador || []).map((g) => {
    if (vincular[g.id]) return { ...g, mov: vincular[g.id] };
    if (g.mov && relink[g.mov]) {
      // Ya vino en el resumen: desde acá manda el resumen, no lo que anotaste
      const { autoFlujo, firma, ...resto } = g;
      return { ...resto, mov: relink[g.mov] };
    }
    return g;
  });
  if (aGastos.length || Object.keys(vincular).length || Object.keys(relink).length)
    cfgN.anotador = [...anot, ...aGastos];
  return { cfg: cfgN, movs: [...quedan, ...nuevos] };
}

// ¿Hay dos líneas sueltas del resumen que sumen exactamente este valor?
function parQueSuma(valor, lineas) {
  if (!(valor > 0)) return null;
  for (let a = 0; a < lineas.length; a++)
    for (let b = a + 1; b < lineas.length; b++)
      if (Math.abs(lineas[a].v + lineas[b].v - valor) <= 1) return [lineas[a].i, lineas[b].i];
  return null;
}

// ¿Ya hay importado un resumen más nuevo de esta tarjeta?
function resumenMasNuevo(resumenes, medioId, mesRes) {
  if (!medioId || !mesRes) return false;
  return Object.keys(resumenes || {}).some((k) =>
    k.startsWith(medioId + "|") && k.slice(medioId.length + 1) > mesRes && resumenes[k]);
}

// Líneas de un resumen que no son compras: intereses, impuestos, cargos.
const esCargoResumen = (t) =>
  /intereses|\biva\b|impuesto|sellos|percep|comisi[oó]n|cargo|db\.?\s*rg|iibb|ganancias|bonif|seguro de vida|punitorio/i.test(t || "");

// Compras de un resumen frente a lo que anotaste en Gastos: las que anotaste quedan en el flujo,
// las que no anotaste se suman (ya liquidadas). Solo compras nuevas del ciclo (cuota 1), sin impuestos.
function planGastosResumen(res, medio, sel, anotador, tc) {
  const vacio = { nuevos: [], vincular: {}, ya: 0, total: 0 };
  if (!res || !medio) return vacio;
  const cierre = res.ciclos && res.ciclos.cierre;
  const desde = cierre ? sumaDias(cierre, -75) : null;
  const libres = (anotador || []).filter((g) => !g.medio || g.medio === medio);
  const usadas = new Set(), vincular = {}, nuevos = [];
  let ya = 0, total = 0;
  res.movs.forEach((m, i) => {
    if (!sel[i] || (m.cuota || 1) !== 1 || esCargoResumen(m.detalle) || !m.fecha) return;
    if ((desde && m.fecha < desde) || (cierre && m.fecha > cierre)) return;
    const n = Math.max(1, m.cuotas || 1);
    const usd = m.montoUsd ? Math.round(m.montoUsd * n * 100) / 100 : 0;
    const pesos = usd ? Math.round(usd * (tc || 0)) : Math.round((+m.monto || 0) * n);
    if (!(pesos > 0)) return;
    const pa = palabrasBusca(m.detalle + " " + limpiarComercio(m.detalle));
    let mejor = null, pm = -1;
    libres.forEach((g) => {
      if (usadas.has(g.id)) return;
      const d = diasEntre(g.fecha, m.fecha);
      if (d > 3) return;
      const dif = Math.abs((+g.monto || 0) - pesos);
      const nombre = palabrasBusca(g.detalle).some((w) => pa.some((q) => q.includes(w) || w.includes(q)));
      if (!(dif <= Math.max(1, pesos * 0.01) || (nombre && dif <= pesos * (usd ? 0.15 : 0.05)))) return;
      const p = (dif <= 1 ? 3 : 1) + (3 - d) + (nombre ? 2 : 0);
      if (p > pm) { pm = p; mejor = g; }
    });
    if (mejor) {
      usadas.add(mejor.id); ya++;
      if (!mejor.mov) vincular[mejor.id] = i;
      return;
    }
    nuevos.push({ i, pesos, usd }); total += pesos;
  });
  return { nuevos, vincular, ya, total };
}

const diasEntre = (a, b) => (a && b) ? Math.abs((new Date(a + "T12:00:00") - new Date(b + "T12:00:00")) / 86400000) : 99;
const palabrasBusca = (t) => normBusca(t).split(/[^a-z0-9]+/).filter((w) => w.length >= 3);

// ¿Esta compra real del resumen es el cargo de un fijo tuyo? Mismo medio y monto casi igual,
// o el mismo nombre con un monto parecido. Sirve para que el cargo real herede con quién lo
// compartís, la categoría y el nombre (ej. "Federación Patronal (de Betty)", Betty 100%).
function fijoParecido(movs, medio, mk, pesos, texto) {
  if (!(pesos > 0) || !medio) return null;
  const pa = palabrasBusca(texto || "");
  let mejor = null, pm = -Infinity;
  (movs || []).forEach((f) => {
    if (!f || !f.recurrente || f.tipo !== "gasto" || f.medio !== medio || f.moneda === "USD") return;
    if (mk && f.hasta && idxMes(mk) > idxMes(f.hasta) + 1) return;
    if (mk && f.desde && idxMes(mk) < idxMes(f.desde)) return;
    const base = +f.monto || 0;
    if (!(base > 0)) return;
    const dif = Math.abs(base - pesos) / base;
    const nombre = palabrasBusca(f.detalle || "").some((w) => pa.some((q) => q.includes(w) || w.includes(q)));
    if (!(dif <= 0.02 || (nombre && dif <= 0.25))) return;
    const pts = (dif <= 0.02 ? 3 : 0) + (nombre ? 2 : 0) - dif;
    if (pts > pm) { pm = pts; mejor = f; }
  });
  return mejor;
}

function ImportarResumen({ medios, movs, anotador = [], aprendido = {}, resumenes = {}, tc = 0, onImportar, onCerrar }) {
  const [etapa, setEtapa] = useState("elegir");   // elegir | leyendo | revisar
  const [error, setError] = useState("");
  const [pass, setPass] = useState("");
  const [pidePass, setPidePass] = useState(false);
  const [arch, setArch] = useState(null);
  const [res, setRes] = useState(null);
  const [sel, setSel] = useState({});
  const [medio, setMedio] = useState("");
  const [dudoso, setDudoso] = useState(false);

  const yaEsta = (m) => movs.some((x) =>
    x.detalleOrig === m.detalle && Math.round(x.montoCuota || 0) === Math.round(m.monto) && x.fechaCompra === m.fecha);
  const [reemplazar, setReemplazar] = useState(true);
  const [accion, setAccion] = useState({});   // id del gasto sin match -> "mover" | "borrar" | "dejar"

  // El resumen es la verdad de ese mes para esa tarjeta. Buscamos lo que ya
  // tenías cargado a mano en ese mes y tarjeta, y lo emparejamos con las líneas del
  // resumen para no contarlo dos veces (y no perder con quién lo compartiste).
  const mesRes = res && res.ciclos && res.ciclos.vto ? periodoDe(res.ciclos.vto) : null;
  const [aGastosOn, setAGastosOn] = useState(true);
  const dias = (a, b) => (a && b) ? Math.abs((new Date(a + "T12:00:00") - new Date(b + "T12:00:00")) / 86400000) : 99;
  const palabras = (t) => normBusca(t).split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  const plan = useMemo(() => {
    const vacio = { match: {}, sinMatch: [] };
    if (!res || !medio || !mesRes) return vacio;
    const porCuota = (x) => x.moneda === "USD"
      ? (+x.montoUsd || 0) / Math.max(1, x.cuotas || 1)
      : (+x.montoCuota || (+x.monto || 0) / Math.max(1, x.cuotas || 1));
    const cands = movs.filter((x) => x.tipo === "gasto" && !x.recurrente && x.medio === medio
      && x.pagadoPor !== "otro" && x.mesInicio && distMes(x.mesInicio, mesRes) >= 0
      && distMes(x.mesInicio, mesRes) < Math.max(1, x.cuotas || 1));
    // Todos los pares posibles con su puntaje; después se asignan de mejor a peor,
    // así un gasto que no cargaste no le "roba" la pareja a otro parecido.
    const pares = [];
    res.movs.forEach((m, i) => {
      if (yaEsta(m)) return;
      const usd = !!m.montoUsd, val = usd ? +m.montoUsd : +m.monto;
      const pa = palabras(m.detalle + " " + limpiarComercio(m.detalle));
      cands.forEach((x) => {
        if ((x.moneda === "USD") !== usd) return;
        const v = porCuota(x);
        const dif = Math.abs(v - val);
        const d = dias(x.fechaCompra || x.fecha, m.fecha);
        const nombre = palabras((x.detalleOrig || "") + " " + (x.detalle || "")).some((w) =>
          pa.some((q) => q.includes(w) || w.includes(q)));
        const exacto = dif <= (usd ? 0.01 : 1);
        const cerca = dif <= val * 0.005;
        // Importe distinto solo si el nombre coincide y la fecha es casi la misma
        const tolerable = nombre && d <= 3 && dif <= val * 0.05;
        if (!exacto && !cerca && !tolerable) return;
        if (d > 5 && !nombre) return;
        // Sin fecha cargada (gastos viejos en cuotas): alcanza con nombre + importe
        if (d > 45 && !(d === 99 && nombre && (exacto || cerca))) return;
        const p = (exacto ? 4 : cerca ? 2 : 0) + (d === 0 ? 4 : d <= 1 ? 3 : d <= 3 ? 2 : d <= 5 ? 1 : 0)
                + (nombre ? 2 : 0);
        pares.push({ i, x, p, d, dif });
      });
    });
    pares.sort((a, b) => b.p - a.p || a.d - b.d || a.dif - b.dif);
    const usados = new Set(), match = {};
    pares.forEach(({ i, x }) => {
      if (match[i] || usados.has(x.id)) return;
      match[i] = x; usados.add(x.id);
    });
    // Lo que cargaste para ese resumen pero el banco no trae
    const cierre = res.ciclos && res.ciclos.cierre;
    // Líneas del resumen que no se emparejaron con nada (para ver si algo cargado es la suma de dos)
    const sueltas = res.movs.map((m, i) => ({ i, v: m.montoUsd ? 0 : +m.monto || 0 }))
      .filter((x) => x.v > 0 && !match[x.i] && !yaEsta(res.movs[x.i]));
    const sinMatch = cands.filter((x) => !usados.has(x.id) && !x.detalleOrig).map((x) => {
      const fx = x.fechaCompra || x.fecha;
      // Si es posterior al cierre, va al próximo resumen. Si es anterior, debería estar
      // en este: seguramente figura con otro importe.
      const dentro = !!(fx && cierre && fx <= cierre);
      // Lo cargado en una línea que el banco trae en dos (ej. "Intereses + IVA")
      const suma = dentro && x.moneda !== "USD" ? parQueSuma(porCuota(x), sueltas) : null;
      return { ...x, _dentro: dentro, _suma: suma };
    });
    return { match, sinMatch };
  }, [res, medio, movs, mesRes]);

  const gastosPlan = useMemo(() => planGastosResumen(res, medio, sel, anotador, tc), [res, medio, sel, anotador, tc]);
  // Qué hacer con lo cargado que el banco no trae: lo que eligió el usuario o lo más probable
  const accionDe = (x) => accion[x.id] || (x._suma ? "borrar" : x._dentro ? "dejar" : "mover");
  const hoyImp = hoyISO();
  const vencido = !!(res && res.ciclos && res.ciclos.vto && res.ciclos.vto < hoyImp);
  const hayMasNuevo = resumenMasNuevo(resumenes, medio, mesRes);

  const procesar = async (file, clave) => {
    setEtapa("leyendo"); setError("");
    try {
      const txt = await textoDelPdf(file, clave);
      const r = leerResumen(txt);
      if (!r.movs.length) throw new Error("No encontré movimientos. ¿Es el resumen completo?");
      // Un banco puede tener varias tarjetas: hay que mirar banco Y marca, si no
      // un resumen de Mastercard cae en la Visa del mismo banco.
      // Ojo: no llamarla "clave", que es el parámetro con la contraseña del PDF
      const claveBanco = (r.banco || "").split(" ").pop().toLowerCase();   // "icbc", "nación", "provincia"
      const esMaster = (t) => /master|mc\b/i.test(t);
      const puntaje = (x) => {
        const n = ((x.nombre || "") + " " + (x.corto || "") + " " + (x.banco || "")).toLowerCase();
        let p = 0;
        if (claveBanco && claveBanco !== "desconocido" && n.includes(claveBanco)) p += 2;
        if (esMaster(n) === (r.marca === "Mastercard")) p += 3;       // la marca pesa más
        return p;
      };
      const candidatos = medios.filter((m) => m.id !== "efectivo");
      const mejor = candidatos.map((m) => ({ m, p: puntaje(m) })).sort((a, b) => b.p - a.p)[0];
      const auto = mejor && mejor.p >= 4 ? mejor.m : null;             // banco + marca, o nada
      setMedio(auto ? auto.id : "");
      setDudoso(!auto);
      const s = {};
      r.movs.forEach((m, i) => { s[i] = !yaEsta(m); });
      setAccion({});
      setRes(r); setSel(s); setEtapa("revisar"); setPidePass(false);
    } catch (e) {
      const msg = String(e && e.message);
      if (/password|contrase/i.test(msg)) { setPidePass(true); setEtapa("elegir"); setError("El PDF tiene contraseña. Suele ser tu DNI."); }
      else { setEtapa("elegir"); setError(msg || "No pude leer el archivo"); }
    }
  };

  const importar = () => {
    const mesPago = res.ciclos.vto ? periodoDe(res.ciclos.vto) : mesDeHoy();
    const cambios = [];   // { id, accion: "borrar" | "truncar" | "mover", cuotas? }
    const idDe = {}, relink = {};
    const anotPorLinea = {};
    Object.entries(gastosPlan.vincular).forEach(([gid, i]) => {
      const g = (anotador || []).find((x) => x.id === gid);
      if (g) anotPorLinea[i] = g;
    });
    const stamp = Date.now();
    const nuevos = res.movs.map((m, i) => [m, i]).filter(([, i]) => sel[i]).map(([m, i], k) => {
      const id = "imp" + stamp + "_" + k;
      idDe[i] = id;
      // El resumen muestra el valor de UNA cuota; la app guarda el total y lo reparte.
      const restantes = Math.max(1, m.cuotas - m.cuota + 1);
      const viejo = reemplazar ? plan.match[i] : null;
      if (viejo) {
        // El viejo queda solo con los meses anteriores a este resumen
        const antes = distMes(viejo.mesInicio, mesPago);
        cambios.push(antes > 0 ? { id: viejo.id, accion: "truncar", cuotas: antes } : { id: viejo.id, accion: "borrar" });
        if (!(antes > 0)) relink[viejo.id] = id;
      }
      // Lo que anotaste en Gastos: le pasa con quién lo compartiste, la categoría y el nombre
      const ag = !viejo && anotPorLinea[i];
      // Si es el cargo de un fijo tuyo (un seguro, un servicio), hereda del fijo
      const fijo = !viejo && !m.montoUsd && (m.cuota || 1) === 1 && (m.cuotas || 1) === 1
        ? fijoParecido(movs, medio, mesPago, +m.monto || 0, m.detalle + " " + limpiarComercio(m.detalle)) : null;
      const deFijo = fijo ? {
        ...(fijo.persona ? { persona: fijo.persona, pct: fijo.pct } : {}),
        ...(fijo.categoria ? { categoria: fijo.categoria } : {}),
        ...(fijo.detalle ? { detalle: fijo.detalle } : {}),
        deFijo: fijo.id,
      } : {};
      const deGastos = ag ? {
        ...(ag.persona ? { persona: ag.persona, pct: isFinite(+ag.pct) ? +ag.pct : 0.5 } : {}),
        ...(ag.categoria ? { categoria: ag.categoria } : {}),
        ...(ag.detalle ? { detalle: ag.detalle } : {}),
        ...(ag.pagadoPor !== "otro" && (+ag.devPct > 0 || +ag.devTope > 0)
          ? { ...(+ag.devPct > 0 ? { devPct: +ag.devPct } : {}), ...(+ag.devTope > 0 ? { devTope: +ag.devTope } : {}),
              devDestino: ag.devDestino === "caja" ? "caja" : "tarjeta",
              ...(ag.devMes ? { devMes: ag.devMes } : {}) } : {}),
      } : {};
      const hereda = viejo ? {
        ...(viejo.persona ? { persona: viejo.persona, pct: viejo.pct } : {}),
        ...(viejo.categoria ? { categoria: viejo.categoria } : {}),
        ...(viejo.excepcional ? { excepcional: true } : {}),
        ...(viejo.soloDeuda ? { soloDeuda: true } : {}),
        ...(viejo.consume && restantes === 1 ? { consume: viejo.consume } : {}),
        ...(viejo.devPct || viejo.devTope ? { devPct: viejo.devPct, devTope: viejo.devTope,
                                               devMes: viejo.devMes, devDestino: viejo.devDestino } : {}),
        // Si le pusiste un nombre propio, lo respetamos
        ...(viejo.detalle && !viejo.detalleOrig ? { detalle: viejo.detalle } : {}),
      } : {};
      return {
        id,
        tipo: "gasto",
        detalle: limpiarComercio(m.detalle),
        detalleOrig: m.detalle,
        fechaCompra: m.fecha,
        montoCuota: m.monto,
        monto: m.montoUsd ? 0 : Math.round(m.monto * restantes),
        montoUsd: m.montoUsd ? m.montoUsd * restantes : null,
        moneda: m.montoUsd ? "USD" : "ARS",
        medio, cuotas: restantes,
        mesInicio: mesPago,
        categoria: adivinarConAprendido(limpiarComercio(m.detalle) + " " + m.detalle, aprendido).cat,
        recurrente: false, pagadoPor: "yo",
        // Bonificación del comercio sobre una compra en cuotas: reintegro único en este resumen
        ...(m.bonif ? { devTope: Math.round(m.bonif), devDestino: "tarjeta", devMes: "mismo" } : {}),
        ...deFijo,
        ...deGastos,
        ...hereda,
      };
    });
    const porLinea = {};
    nuevos.forEach((x) => { porLinea[x.id] = x; });
    const aGastos = aGastosOn ? gastosPlan.nuevos.filter(({ i }) => idDe[i]).map(({ i, pesos, usd }) => {
      const m = res.movs[i], mv = porLinea[idDe[i]];
      return { id: "a" + idDe[i], fecha: m.fecha, monto: pesos, detalle: mv.detalle, medio,
               categoria: mv.categoria || "Otros", catManual: true,
               ...(m.cuotas > 1 ? { cuotas: m.cuotas } : {}),
               ...(mv.persona ? { persona: mv.persona, pct: mv.pct, pagadoPor: "yo" } : {}),
               ...(usd ? { nota: `U$S ${usd}` } : {}),
               mov: idDe[i], origen: "resumen", restoCaja: 0 };
    }) : [];
    const vincular = {};
    Object.entries(gastosPlan.vincular).forEach(([gid, i]) => { if (idDe[i]) vincular[gid] = idDe[i]; });
    if (reemplazar) plan.sinMatch.forEach((x) => {
      const a = accionDe(x);
      if (a === "borrar") cambios.push({ id: x.id, accion: "borrar" });
      if (a === "mover") cambios.push({ id: x.id, accion: "mover", mes: sumaMes(mesPago, 1) });
    });
    // Si el resumen trae fechas de ciclo, las guardamos: se acaba tener que cargarlas a mano
    onImportar({ nuevos, ciclos: res.ciclos, medioId: medio, fin: res.fin, cambios, aGastos, vincular, relink });
    onCerrar();
  };

  const marcados = Object.values(sel).filter(Boolean).length;
  const dif = res && res.control.dif;
  const cuadra = res && dif !== null && Math.abs(dif) < 1;

  return (
    <div style={{ ...PANTALLA, background: T.papel, zIndex: 88, overflowY: "auto" }}>
      <div style={{ position: "sticky", top: 0, background: T.card, borderBottom: `1px solid ${T.linea}`,
                    padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <button onClick={onCerrar} style={{ fontSize: 15, color: T.suave }}>Cancelar</button>
        <span style={{ fontSize: 15, fontWeight: 620 }}>Importar resumen</span>
        {etapa === "revisar"
          ? <button onClick={() => medio && marcados && importar()}
                    style={{ fontSize: 15, fontWeight: 620,
                    color: (marcados && medio) ? T.tinta : T.tenue }}>Importar</button>
          : <span style={{ width: 60 }} />}
      </div>

      <div style={{ padding: 16, paddingBottom: 40 }}>
        {etapa === "elegir" && (
          <>
            <div style={{ fontSize: 13.5, color: T.suave, lineHeight: 1.6, marginBottom: 16 }}>
              Subí el PDF del resumen que te manda el banco. Leo los consumos, las cuotas
              y las fechas de cierre. <b>El archivo no sale de tu teléfono.</b>
              <br /><br />
              Los gastos fijos que tengas cargados para esa tarjeta se usan para estimar los
              meses que todavía no tienen resumen. Cuando importás uno, ese mes pasa a usar
              los datos reales y la estimación se hace a un lado, así nada se cuenta dos veces.
            </div>
            {error && (
              <div className="aviso" style={{ background: T.rojoBg, color: T.rojo, marginBottom: 14 }}>{error}</div>
            )}
            {pidePass && (
              <>
                <label className="lbl">Contraseña del PDF</label>
                <input value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Suele ser tu DNI" />
                <button className="btn" style={{ marginTop: 12 }}
                  onClick={() => arch && procesar(arch, pass)}>Reintentar</button>
              </>
            )}
            <label className="btn" style={{ display: "block", textAlign: "center", cursor: "pointer" }}>
              Elegir el PDF
              <input type="file" accept="application/pdf" style={{ display: "none" }}
                onChange={(e) => { const f = e.target.files[0]; if (f) { setArch(f); procesar(f, pass); } }} />
            </label>
            <div style={{ fontSize: 12, color: T.tenue, marginTop: 14, lineHeight: 1.6 }}>
              Funciona con resúmenes Visa y Mastercard de bancos argentinos. Tiene que ser el PDF
              original, no una foto ni una captura.
            </div>
          </>
        )}

        {etapa === "leyendo" && (
          <div style={{ textAlign: "center", padding: "60px 0", color: T.suave, fontSize: 14 }}>
            Leyendo el resumen…
          </div>
        )}

        {etapa === "revisar" && res && (
          <>
            <div className="card" style={{ padding: 15, marginBottom: 14 }}>
              <div style={{ fontSize: 14.5, fontWeight: 620 }}>{res.banco} · {res.marca}</div>
              {res.ciclos.cierre && (
                <div style={{ fontSize: 12.5, color: T.suave, marginTop: 5, lineHeight: 1.6 }}>
                  Cerró el {res.ciclos.cierre.split("-").reverse().slice(0, 2).join("/")}
                  {res.ciclos.vto && ` y vence el ${res.ciclos.vto.split("-").reverse().slice(0, 2).join("/")}`}
                  {res.ciclos.proxCierre && (
                    <><br />Próximo cierre {res.ciclos.proxCierre.split("-").reverse().slice(0, 2).join("/")}
                    {res.ciclos.proxVto && `, vence ${res.ciclos.proxVto.split("-").reverse().slice(0, 2).join("/")}`}
                    {" — los guardo así no los cargás a mano"}</>
                  )}
                </div>
              )}
              <div className="aviso" style={{ marginTop: 11, padding: "9px 11px", fontSize: 12.5,
                    background: cuadra ? T.verdeBg : T.ambarBg, color: cuadra ? T.verde : T.ambar }}>
                {cuadra
                  ? `Los ${res.movs.length} movimientos suman exactamente el total del resumen.`
                  : `Ojo: lo que leí difiere ${plata(Math.abs(dif || 0))} del total declarado. Revisá antes de importar.`}
              </div>
            </div>

            <label className="lbl">¿A qué tarjeta van?</label>
            {dudoso && (
              <div className="aviso" style={{ background: T.ambarBg, color: T.ambar, marginBottom: 9 }}>
                No pude identificar la tarjeta con seguridad. Elegila vos antes de importar.
              </div>
            )}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
              {medios.filter((m) => m.id !== "efectivo").map((m) => (
                <button key={m.id} className={"chip sm" + (medio === m.id ? " on" : "")}
                  onClick={() => setMedio(m.id)}>{m.corto || m.nombre}</button>
              ))}
            </div>

            {medio && vencido && (
              <div className="aviso" style={{ marginBottom: 14, lineHeight: 1.55 }}>
                Este resumen ya venció ({ddmm(res.ciclos.vto)}): lo tomo como pagado y no cambia tu saldo de hoy.
                Queda en el historial y suma lo que realmente gastaste.
                {hayMasNuevo && " Como ya tenés uno más nuevo de esta tarjeta, no toco las fechas que vienen ni los datos de la tarjeta."}
              </div>
            )}

            {medio && (gastosPlan.nuevos.length > 0 || gastosPlan.ya > 0) && (
              <div className="card" style={{ padding: 15, marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 14, fontWeight: 620 }}>Sumar a Gastos lo que no anotaste</span>
                  {gastosPlan.nuevos.length > 0 && (
                    <button className={"chip sm" + (aGastosOn ? " on" : "")}
                      onClick={() => setAGastosOn(!aGastosOn)}>{aGastosOn ? "Sí" : "No"}</button>
                  )}
                </div>
                <div style={{ fontSize: 12.5, color: T.suave, marginTop: 6, lineHeight: 1.55 }}>
                  {gastosPlan.nuevos.length > 0
                    ? `${gastosPlan.nuevos.length} ${gastosPlan.nuevos.length === 1 ? "compra" : "compras"} por ${plata(gastosPlan.total)} van a Gastos con su fecha de compra, ya en el flujo.`
                    : "Todas las compras nuevas de este resumen ya estaban en Gastos."}
                  {gastosPlan.ya > 0 && ` ${gastosPlan.ya} ya ${gastosPlan.ya === 1 ? "estaba anotada" : "estaban anotadas"}: quedan en el flujo con lo que les pusiste (con quién, categoría).`}
                  {" "}Impuestos, intereses y cuotas de compras viejas no se suman.
                </div>
              </div>
            )}

            {medio && mesRes && (Object.keys(plan.match).length > 0 || plan.sinMatch.length > 0) && (
              <div className="card" style={{ padding: 15, marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 14, fontWeight: 620 }}>
                    Reemplazar lo cargado para este resumen
                    {res.ciclos.vto ? ` (vence ${ddmm(res.ciclos.vto)})` : ` (${etiqMesLargo(mesRes)})`}
                  </span>
                  <button className={"chip sm" + (reemplazar ? " on" : "")}
                    onClick={() => setReemplazar(!reemplazar)}>{reemplazar ? "Sí" : "No"}</button>
                </div>
                <div style={{ fontSize: 12.5, color: T.suave, marginTop: 6, lineHeight: 1.55 }}>
                  {reemplazar
                    ? "Las compras conservan su fecha (pueden ser del mes anterior); en el flujo cuentan cuando vence el resumen, que es cuando sale la plata. El resumen pasa a ser lo real de esta tarjeta en ese mes. Lo que cargaste a mano se reemplaza por la línea del banco, y se mantiene con quién lo compartiste, la categoría y el nombre que le pusiste."
                    : "Se agregan las líneas marcadas y no se toca nada de lo que ya cargaste. Ojo que puede quedar duplicado."}
                </div>
                {reemplazar && Object.keys(plan.match).length > 0 && (
                  <div style={{ fontSize: 12.5, marginTop: 10, lineHeight: 1.6 }}>
                    <b>{Object.keys(plan.match).length}</b> {Object.keys(plan.match).length === 1 ? "gasto cargado a mano coincide" : "gastos cargados a mano coinciden"} con el resumen
                    y {Object.keys(plan.match).length === 1 ? "se reemplaza" : "se reemplazan"} (los ves marcados abajo).
                  </div>
                )}
                {reemplazar && plan.sinMatch.length > 0 && (
                  <>
                    <div style={{ fontSize: 12.5, marginTop: 12, lineHeight: 1.55 }}>
                      <b>No los encontré en el resumen</b> ({plan.sinMatch.length}). ¿Qué hago con cada uno?
                    </div>
                    {plan.sinMatch.map((x) => (
                      <div key={x.id} style={{ borderTop: `1px solid ${T.linea}`, marginTop: 9, paddingTop: 9 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                          <span>{x.detalle}{x.persona ? ` · con ${x.persona}` : ""}</span>
                          <span className="num">{x.moneda === "USD" ? `USD ${x.montoUsd}` : plata(x.montoCuota || (x.monto || 0) / Math.max(1, x.cuotas || 1))}</span>
                        </div>
                        {x._suma ? (
                          <div style={{ fontSize: 11.5, color: T.verde, marginTop: 4, lineHeight: 1.45 }}>
                            Es {x._suma.map((i) => limpiarComercio(res.movs[i].detalle)).join(" + ")} del resumen:
                            lo borro para no contarlo dos veces.
                          </div>
                        ) : x._dentro && (
                          <div style={{ fontSize: 11.5, color: T.ambar, marginTop: 4, lineHeight: 1.45 }}>
                            Es de antes del cierre: si figura en el resumen con otro importe, borralo.
                          </div>
                        )}
                        <div style={{ display: "flex", gap: 6, marginTop: 7, flexWrap: "wrap" }}>
                          {[["mover", "Al próximo resumen"], ["dejar", "Dejarlo"], ["borrar", "Borrarlo"]].map(([v, n]) => (
                            <button key={v} className={"chip sm" + (accionDe(x) === v ? " on" : "")}
                              onClick={() => setAccion({ ...accion, [x.id]: v })}>{n}</button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline",
                          marginBottom: 9 }}>
              <span style={{ fontSize: 14.5, fontWeight: 620 }}>{marcados} de {res.movs.length}</span>
              <button onClick={() => {
                const todos = marcados < res.movs.length;
                const s = {}; res.movs.forEach((_, i) => { s[i] = todos; }); setSel(s);
              }} style={{ fontSize: 13, color: T.ambar, fontWeight: 600 }}>
                {marcados < res.movs.length ? "Marcar todos" : "Desmarcar todos"}
              </button>
            </div>

            <div className="card" style={{ overflow: "hidden" }}>
              {res.movs.map((m, i) => {
                const rep = yaEsta(m);
                const rest = Math.max(1, m.cuotas - m.cuota + 1);
                return (
                  <button key={i} onClick={() => setSel({ ...sel, [i]: !sel[i] })}
                    style={{ width: "100%", textAlign: "left", padding: "11px 14px",
                             borderTop: i ? `1px solid ${T.linea}` : "none",
                             display: "flex", gap: 11, alignItems: "flex-start",
                             opacity: sel[i] ? 1 : 0.45 }}>
                    <span style={{ marginTop: 2, fontSize: 15, color: sel[i] ? T.verde : T.tenue }}>
                      {sel[i] ? "●" : "○"}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", fontSize: 13.5, fontWeight: 560 }}>
                        {limpiarComercio(m.detalle)}
                      </span>
                      <span style={{ display: "block", fontSize: 11.5, color: T.tenue, marginTop: 2 }}>
                        {m.fecha.split("-").reverse().join("/")}
                        {m.cuotas > 1 && ` · cuota ${m.cuota} de ${m.cuotas} · quedan ${rest}`}
                        {rep && " · ya lo tenés cargado"}
                        {!rep && reemplazar && plan.match[i] && (
                          <span style={{ color: T.verde }}>
                            {` · reemplaza "${plan.match[i].detalle}"`}{plan.match[i].persona ? ` (con ${plan.match[i].persona})` : ""}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="num" style={{ fontSize: 13.5, whiteSpace: "nowrap" }}>
                      {m.montoUsd ? `USD ${m.montoUsd}` : plata(m.monto)}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ===================== PANTALLA INVERTIDO ===================== */
function Invertido({ cfg, setCfg, tc }) {
  const lista = cfg.inversiones || [];
  const usd = +cfg.reservasUsd || 0;
  const valorUsd = usd * tc;
  const [editUsd, setEditUsd] = useState(false);
  const [borrUsd, setBorrUsd] = useState("");
  const [edit, setEdit] = useState(null);
  const [estado, setEstado] = useState("");
  const [tasas, setTasas] = useState(null);
  const base = resumenInversiones(lista, tc);
  const r = { ...base, total: base.total + valorUsd,
              porTipo: valorUsd > 0 ? { Dólares: valorUsd, ...base.porTipo } : base.porTipo };

  // Trae los precios de mercado y actualiza solo lo que tenga ticker
  const actualizarPrecios = async () => {
    const conTicker = lista.filter((x) => x.ticker && API_MERCADO[x.tipo]);
    if (!conTicker.length) { setEstado("No tenés papeles con ticker para actualizar"); return; }
    setEstado("Buscando precios…");
    try {
      const tipos = [...new Set(conTicker.map((x) => x.tipo))];
      const mapas = {};
      for (const t of tipos) mapas[t] = await traerPrecios(t);
      let n = 0;
      const nueva = lista.map((x) => {
        const p = x.ticker && mapas[x.tipo] ? mapas[x.tipo][x.ticker.toUpperCase()] : null;
        if (!p) return x;
        n++;
        return { ...x, precioActual: p, precioFecha: hoyISO() };
      });
      setCfg({ ...cfg, inversiones: nueva });
      setEstado(n ? `Actualicé ${n} ${n === 1 ? "papel" : "papeles"}` : "No encontré esos tickers");
    } catch (e) {
      setEstado("No pude conectarme. Probá más tarde o cargá el precio a mano.");
    }
  };

  const cargarTasas = async () => {
    if (tasas) return;
    try { setTasas(await traerTasas()); } catch (e) { setTasas([]); }
  };

  const vacio = { tipo: "plazofijo", nombre: "", ticker: "", cantidad: "", precioCompra: "",
                  precioActual: "", moneda: "ARS", tna: "", fecha: hoyISO(), vence: "" };
  const guardar = () => {
    const e = edit;
    const tipo = TIPOS_INV.find((t) => t.id === e.tipo) || {};
    const iv = { ...e, id: e.id || "iv" + Date.now(),
                 nombre: (e.ticker || e.nombre || tipo.nombre || "").trim(),
                 moneda: e.moneda || tipo.moneda || "ARS" };
    setCfg({ ...cfg, inversiones: lista.some((x) => x.id === iv.id)
      ? lista.map((x) => (x.id === iv.id ? iv : x)) : [...lista, iv] });
    setEdit(null);
  };
  const borrar = (id) => {
    if (!confirm("¿Borrar esta inversión?")) return;
    setCfg({ ...cfg, inversiones: lista.filter((x) => x.id !== id) });
    setEdit(null);
  };

  const esRenta = edit && (edit.tipo === "plazofijo" || edit.tipo === "remunerada");
  const papeles = edit ? (PAPELES[edit.tipo] || []) : [];

  return (
    <div style={{ padding: 16, paddingBottom: 30 }}>
      <div className="cima sube" style={{ padding: "19px 19px 17px" }}>
        <div style={{ fontSize: 13, color: "rgba(234,240,236,.62)" }}>Tenés invertido</div>
        <div className="plata hero" style={{ marginTop: 6, color: "#FFFFFF" }}>{plata(r.total)}</div>
        {r.invertido > 0 && (
          <div style={{ fontSize: 13, marginTop: 9,
                        color: r.resultado >= 0 ? "#7FD6A8" : "#F0A896" }}>
            {r.resultado >= 0 ? "Ganaste " : "Perdiste "}
            <b className="num">{plata(Math.abs(r.resultado))}</b>
            <span style={{ color: "rgba(234,240,236,.55)" }}>
              {" "}sobre {plata(r.invertido)} puestos
            </span>
          </div>
        )}
      </div>

      <div className="card" style={{ padding: "13px 15px", marginTop: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ fontSize: 14.5, fontWeight: 600 }}>Dólares</span>
          <span className="num plata" style={{ fontSize: 15 }}>{plata(valorUsd)}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline",
                      marginTop: 3 }}>
          <span style={{ fontSize: 12, color: T.suave }}>
            USD {usd.toLocaleString("es-AR")} · a {plata(tc)} cada uno
          </span>
          <button onClick={() => { setBorrUsd(String(usd)); setEditUsd(!editUsd); }}
            style={{ fontSize: 12.5, color: T.ambar, fontWeight: 600 }}>
            {editUsd ? "Cancelar" : "Declarar los que tengo"}
          </button>
        </div>

        {editUsd && (
          <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${T.linea}` }}>
            <div style={{ fontSize: 12.5, color: T.suave, lineHeight: 1.55, marginBottom: 10 }}>
              Poné el <b>total</b> de dólares que tenés hoy. Esto no toca tus pesos: es para
              cargar los que ya tenías antes de usar la app. Si querés comprar dólares ahora,
              hacelo desde el <b>+</b> como ahorro, así te descuenta los pesos.
            </div>
            <input className="num" inputMode="decimal" value={borrUsd}
              onChange={(e) => setBorrUsd(e.target.value.replace(/[^\d.,]/g, ""))}
              style={{ textAlign: "right" }} placeholder="Ej: 3000" />
            <div style={{ fontSize: 12, color: T.suave, marginTop: 7 }}>
              Serían {plata((parseFloat(String(borrUsd).replace(",", ".")) || 0) * tc)} a la
              cotización de hoy.
            </div>
            <button className="btn" style={{ marginTop: 12 }}
              onClick={() => {
                const n = parseFloat(String(borrUsd).replace(",", ".")) || 0;
                setCfg({ ...cfg, reservasUsd: Math.max(0, Math.round(n * 100) / 100) });
                setEditUsd(false);
              }}>
              Guardar
            </button>
          </div>
        )}
      </div>

      {!lista.length && !usd && !editUsd && (
        <div className="aviso" style={{ background: T.ambarBg, marginTop: 14 }}>
          <div style={{ fontSize: 14.5, fontWeight: 620, marginBottom: 5 }}>Sumá lo que tenés guardado</div>
          Plazos fijos, acciones, CEDEARs, bonos, cripto o fondos. No se conecta con ningún
          broker: cargás vos cuánto tenés y a qué precio.
          <div style={{ marginTop: 9, fontWeight: 600 }}>
            Importante: esto NO va incluido en tu efectivo.
          </div>
          Si tenés $500.000 en la cuenta y además $300.000 en un plazo fijo, poné $500.000 como
          efectivo y el plazo fijo acá. Si lo sumás en los dos lados, la app cree que tenés
          $800.000 disponibles y te va a mentir.
        </div>
      )}

      {(lista.length > 0 || usd > 0) && (
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 12, lineHeight: 1.55 }}>
          Nada de esto cuenta como efectivo disponible: son cosas que tenés guardadas, no plata
          en la cuenta.
        </div>
      )}

      {lista.map((iv) => {
        const v = valorInversion(iv, tc);
        const tipo = (TIPOS_INV.find((t) => t.id === iv.tipo) || {}).nombre;
        const puesto = iv.tipo === "plazofijo" || iv.tipo === "remunerada"
          ? +iv.cantidad || 0
          : (+iv.cantidad || 0) * (+iv.precioCompra || 0) * (iv.moneda === "USD" ? tc : 1);
        const dif = v - puesto;
        return (
          <button key={iv.id} className="card" onClick={() => setEdit({ ...vacio, ...iv })}
            style={{ width: "100%", textAlign: "left", padding: "13px 15px", marginTop: 9 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontSize: 14.5, fontWeight: 600 }}>{iv.nombre || tipo}</span>
              <span className="num plata" style={{ fontSize: 15 }}>{plata(v)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 3 }}>
              <span style={{ fontSize: 12, color: T.suave }}>
                {tipo}
                {iv.cantidad && !esRentaTipo(iv.tipo) ? ` · ${iv.cantidad} ${iv.moneda === "USD" ? "u." : "nom."}` : ""}
                {iv.tna ? ` · ${iv.tna}% TNA` : ""}
                {iv.vence ? ` · vence ${iv.vence.split("-").reverse().slice(0, 2).join("/")}` : ""}
              </span>
              {puesto > 0 && Math.abs(dif) > 1 && (
                <span className="num" style={{ fontSize: 12, color: dif >= 0 ? T.verde : T.rojo }}>
                  {dif >= 0 ? "+" : ""}{corta(dif)}
                </span>
              )}
            </div>
          </button>
        );
      })}

      <button className="btn" style={{ marginTop: 14 }} onClick={() => setEdit({ ...vacio })}>
        Agregar una inversión
      </button>

      {lista.some((x) => x.ticker) && (
        <>
          <button className="btn ghost" style={{ marginTop: 10, fontSize: 14.5, fontWeight: 500 }}
            onClick={actualizarPrecios}>
            Actualizar precios del mercado
          </button>
          {estado && (
            <div style={{ fontSize: 12.5, color: T.suave, marginTop: 8, textAlign: "center" }}>
              {estado}
            </div>
          )}
        </>
      )}

      <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 14, lineHeight: 1.6 }}>
        Los precios vienen de data912 y las tasas de ArgentinaDatos, las dos gratuitas y sin clave.
        Pueden estar demoradas respecto del mercado. Esto no es asesoramiento financiero:
        es un registro de lo que tenés.
      </div>

      {edit && (
        <div style={{ ...PANTALLA, background: T.papel, zIndex: 80, overflowY: "auto" }}>
          <div style={{ position: "sticky", top: 0, background: T.card, borderBottom: `1px solid ${T.linea}`,
                        padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button onClick={() => setEdit(null)} style={{ fontSize: 15, color: T.suave }}>Cancelar</button>
            <span style={{ fontSize: 15, fontWeight: 620 }}>{edit.id ? "Editar" : "Nueva inversión"}</span>
            <button onClick={guardar} style={{ fontSize: 15, fontWeight: 620 }}>Guardar</button>
          </div>
          <div style={{ padding: 16, paddingBottom: 40 }}>
            <label className="lbl">¿Qué es?</label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {TIPOS_INV.map((t) => (
                <button key={t.id} className={"chip sm" + (edit.tipo === t.id ? " on" : "")}
                  onClick={() => setEdit({ ...edit, tipo: t.id, moneda: t.moneda, ticker: "" })}>
                  {t.nombre}
                </button>
              ))}
            </div>

            {papeles.length > 0 && (
              <>
                <label className="lbl" style={{ marginTop: 16 }}>¿Cuál?</label>
                <div className="scroll" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {papeles.map((p) => (
                    <button key={p} className={"chip sm" + (edit.ticker === p ? " on" : "")}
                      onClick={() => setEdit({ ...edit, ticker: p })}>{p}</button>
                  ))}
                </div>
                <input value={edit.ticker} onChange={(e) => setEdit({ ...edit, ticker: e.target.value.toUpperCase() })}
                  placeholder="O escribilo vos" style={{ marginTop: 9 }} />
              </>
            )}

            {esRenta ? (
              <>
                <label className="lbl" style={{ marginTop: 16 }}>Nombre (opcional)</label>
                <input value={edit.nombre} onChange={(e) => setEdit({ ...edit, nombre: e.target.value })}
                  placeholder={edit.tipo === "plazofijo" ? "Plazo fijo Galicia" : "Cuenta remunerada"} />

                <label className="lbl" style={{ marginTop: 14 }}>¿Cuánto pusiste?</label>
                <input className="num" inputMode="decimal" value={edit.cantidad}
                  onChange={(e) => setEdit({ ...edit, cantidad: e.target.value.replace(/[^\d]/g, "") })}
                  style={{ textAlign: "right" }} />

                <label className="lbl" style={{ marginTop: 14 }}>TNA (%)</label>
                <input className="num" inputMode="decimal" value={edit.tna}
                  onChange={(e) => setEdit({ ...edit, tna: e.target.value.replace(/[^\d.,]/g, "") })}
                  placeholder="Ej: 32" style={{ textAlign: "right" }} />

                {!tasas && (
                  <button onClick={cargarTasas}
                    style={{ marginTop: 9, fontSize: 13, color: T.ambar, fontWeight: 600 }}>
                    Traer las tasas de los bancos
                  </button>
                )}
                {tasas && tasas.length > 0 && (
                  <>
                    <div style={{ fontSize: 12, color: T.suave, marginTop: 11, marginBottom: 6 }}>
                      Tasas de hoy, según lo que cada banco le reporta al BCRA. Tocá una para usarla.
                    </div>
                    <div style={{ maxHeight: 190, overflowY: "auto",
                                  border: `1px solid ${T.linea}`, borderRadius: 12 }}>
                      {tasas.slice(0, 25).map((t, i) => (
                        <button key={t.entidad}
                          onClick={() => setEdit({ ...edit, tna: String(t.tna), nombre: edit.nombre || t.entidad })}
                          style={{ width: "100%", display: "flex", justifyContent: "space-between",
                                   padding: "10px 13px", textAlign: "left",
                                   background: String(t.tna) === String(edit.tna) ? T.verdeBg : "transparent",
                                   borderTop: i ? `1px solid ${T.linea}` : "none" }}>
                          <span style={{ fontSize: 13, minWidth: 0, overflow: "hidden",
                                         textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.entidad}</span>
                          <span className="num" style={{ fontSize: 13, fontWeight: 600, marginLeft: 10 }}>
                            {t.tna.toLocaleString("es-AR", { maximumFractionDigits: 2 })}%
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {tasas && !tasas.length && (
                  <div style={{ fontSize: 12.5, color: T.suave, marginTop: 9 }}>
                    No pude traer las tasas ahora. Cargala a mano.
                  </div>
                )}

                <label className="lbl" style={{ marginTop: 14 }}>¿Desde cuándo?</label>
                <input type="date" value={edit.fecha} onChange={(e) => setEdit({ ...edit, fecha: e.target.value })} />

                {edit.tipo === "plazofijo" && (
                  <>
                    <label className="lbl" style={{ marginTop: 14 }}>¿Cuándo vence?</label>
                    <input type="date" value={edit.vence} onChange={(e) => setEdit({ ...edit, vence: e.target.value })} />
                  </>
                )}
              </>
            ) : (
              <>
                {!papeles.length && (
                  <>
                    <label className="lbl" style={{ marginTop: 16 }}>Nombre</label>
                    <input value={edit.nombre} onChange={(e) => setEdit({ ...edit, nombre: e.target.value })} />
                  </>
                )}
                <label className="lbl" style={{ marginTop: 16 }}>
                  {edit.tipo === "dolares" ? "¿Cuántos dólares?" : "¿Cuántos tenés?"}
                </label>
                <input className="num" inputMode="decimal" value={edit.cantidad}
                  onChange={(e) => setEdit({ ...edit, cantidad: e.target.value.replace(/[^\d.,]/g, "") })}
                  style={{ textAlign: "right" }} />

                <label className="lbl" style={{ marginTop: 14 }}>
                  Precio al que compraste {edit.moneda === "USD" ? "(USD)" : "($)"}
                </label>
                <input className="num" inputMode="decimal" value={edit.precioCompra}
                  onChange={(e) => setEdit({ ...edit, precioCompra: e.target.value.replace(/[^\d.,]/g, "") })}
                  style={{ textAlign: "right" }} />

                <label className="lbl" style={{ marginTop: 14 }}>
                  Precio de hoy {edit.moneda === "USD" ? "(USD)" : "($)"}
                </label>
                <input className="num" inputMode="decimal" value={edit.precioActual}
                  onChange={(e) => setEdit({ ...edit, precioActual: e.target.value.replace(/[^\d.,]/g, "") })}
                  placeholder="Si lo dejás vacío, uso el de compra" style={{ textAlign: "right" }} />

                <div style={{ display: "flex", gap: 6, marginTop: 14 }}>
                  {["ARS", "USD"].map((m) => (
                    <button key={m} className={"chip sm" + (edit.moneda === m ? " on" : "")}
                      onClick={() => setEdit({ ...edit, moneda: m })}>
                      {m === "ARS" ? "En pesos" : "En dólares"}
                    </button>
                  ))}
                </div>
              </>
            )}

            {edit.cantidad > 0 && (
              <div className="card" style={{ padding: 13, marginTop: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
                  <span style={{ color: T.suave }}>Vale hoy</span>
                  <span className="num plata">{plata(valorInversion({ ...edit }, tc))}</span>
                </div>
              </div>
            )}

            {edit.id && (
              <button className="btn peligro" style={{ marginTop: 22 }}
                onClick={() => borrar(edit.id)}>Borrar</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
const esRentaTipo = (t) => t === "plazofijo" || t === "remunerada";

/* ===================== ¿PAGO TODO O EL MÍNIMO? ===================== */
function Financiar({ medios, cfg, onCerrar }) {
  const conDatos = medios.filter((m) => m.id !== "efectivo" && m.tna);
  const [sel, setSel] = useState(conDatos[0] ? conDatos[0].id : "");
  const m = medios.find((x) => x.id === sel);

  // La mejor tasa que el usuario ya tiene cargada; si no hay, un valor conservador
  const inv = (cfg.inversiones || []).filter((x) => x.tna);
  const mejor = inv.length ? Math.max(...inv.map((x) => +x.tna || 0)) : 0;
  const [tasaInv, setTasaInv] = useState(String(mejor || 30));
  const [mercado, setMercado] = useState(null);
  const traerMejor = async () => {
    try {
      const t = await traerTasas();
      if (t.length) { setMercado(t[0]); setTasaInv(String(t[0].tna)); }
      else setMercado({ entidad: "", tna: 0 });
    } catch (e) { setMercado({ entidad: "", tna: 0 }); }
  };

  const saldo = m ? +m.saldo || 0 : 0;
  const minimo = m ? +m.pagoMinimo || 0 : 0;
  const financiable = Math.max(0, saldo - minimo);
  const tnaCard = m ? +m.tna || 0 : 0;

  // Costo real de financiar: interés + IVA 21% sobre ese interés
  const temCard = tnaCard / 12 / 100;
  const costoMes = financiable * temCard * 1.21;
  const temInv = (+tasaInv || 0) / 12 / 100;
  const ganaMes = financiable * temInv;
  const neto = costoMes - ganaMes;

  if (!conDatos.length) {
    return (
      <div style={{ ...PANTALLA, background: T.papel, zIndex: 82, overflowY: "auto" }}>
        <div style={{ position: "sticky", top: 0, background: T.card, borderBottom: `1px solid ${T.linea}`,
                      padding: "14px 16px", display: "flex", justifyContent: "space-between" }}>
          <span style={{ fontSize: 15, fontWeight: 620 }}>¿Pago todo o el mínimo?</span>
          <button onClick={onCerrar} style={{ fontSize: 15, fontWeight: 620 }}>Listo</button>
        </div>
        <div style={{ padding: 16 }}>
          <div className="aviso" style={{ background: T.ambarBg }}>
            Para calcular esto necesito la tasa de financiación y el pago mínimo de tu tarjeta.
            Los dos vienen en el PDF del resumen: importalo desde el botón + y los levanto solos.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ ...PANTALLA, background: T.papel, zIndex: 82, overflowY: "auto" }}>
      <div style={{ position: "sticky", top: 0, background: T.card, borderBottom: `1px solid ${T.linea}`,
                    padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 15, fontWeight: 620 }}>¿Pago todo o el mínimo?</span>
        <button onClick={onCerrar} style={{ fontSize: 15, fontWeight: 620 }}>Listo</button>
      </div>

      <div style={{ padding: 16, paddingBottom: 40 }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
          {conDatos.map((x) => (
            <button key={x.id} className={"chip sm" + (sel === x.id ? " on" : "")}
              onClick={() => setSel(x.id)}>{x.corto || x.nombre}</button>
          ))}
        </div>

        <div className="cima" style={{ padding: "19px 19px 17px" }}>
          <div style={{ fontSize: 13, color: "rgba(234,240,236,.62)" }}>
            {neto > 0 ? "Financiar te cuesta por mes" : "Te conviene financiar, por mes"}
          </div>
          <div className="plata hero" style={{ marginTop: 6, fontSize: 36,
                color: neto > 0 ? "#F0A896" : "#7FD6A8" }}>
            {plata(Math.abs(neto))}
          </div>
          <div style={{ fontSize: 13.5, color: "rgba(234,240,236,.72)", marginTop: 10, lineHeight: 1.55 }}>
            {neto > 0
              ? `Pagá el resumen entero. Estirarlo te sale ${plata(Math.abs(neto))} más por mes de lo que ganás teniendo la plata invertida.`
              : `Con tu tasa de inversión conviene pagar el mínimo, pero es una diferencia chica: si te olvidás de pagar, se te da vuelta.`}
          </div>
        </div>

        <div className="card" style={{ padding: 15, marginTop: 14 }}>
          {[["Saldo del resumen", plata(saldo)],
            ["Pago mínimo", plata(minimo)],
            ["Quedaría financiado", plata(financiable)],
            ["Tasa de la tarjeta", tnaCard.toLocaleString("es-AR") + "% TNA"],
          ].map(([a, b]) => (
            <div key={a} style={{ display: "flex", justifyContent: "space-between",
                                  fontSize: 13.5, marginTop: 6 }}>
              <span style={{ color: T.suave }}>{a}</span>
              <span className="num">{b}</span>
            </div>
          ))}
        </div>

        <label className="lbl" style={{ marginTop: 18 }}>¿A qué tasa podés poner la plata? (TNA)</label>
        <input className="num" inputMode="decimal" value={tasaInv}
          onChange={(e) => setTasaInv(e.target.value.replace(/[^\d.,]/g, ""))}
          style={{ textAlign: "right" }} />
        <div style={{ fontSize: 12, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>
          {mercado && mercado.tna > 0
            ? `Puse ${mercado.tna.toLocaleString("es-AR", { maximumFractionDigits: 2 })}%, la mejor del mercado hoy (${mercado.entidad}).`
            : mejor > 0
              ? `Puse ${mejor}%, la mejor tasa que tenés cargada en Invertido.`
              : "Poné la tasa de tu cuenta remunerada o plazo fijo."}
        </div>
        {!mercado && (
          <button onClick={traerMejor}
            style={{ marginTop: 9, fontSize: 13, color: T.ambar, fontWeight: 600 }}>
            Usar la mejor tasa de plazo fijo de hoy
          </button>
        )}
        {mercado && !mercado.tna && (
          <div style={{ fontSize: 12.5, color: T.suave, marginTop: 8 }}>
            No pude traer las tasas ahora.
          </div>
        )}

        <div className="card" style={{ padding: 15, marginTop: 16 }}>
          <div style={{ fontSize: 13.5, fontWeight: 620, marginBottom: 9 }}>Cómo sale la cuenta</div>
          {[["Interés de la tarjeta, un mes", costoMes / 1.21],
            ["IVA sobre ese interés (21%)", costoMes - costoMes / 1.21],
            ["Lo que rendiría tu plata", -ganaMes]].map(([a, v]) => (
            <div key={a} style={{ display: "flex", justifyContent: "space-between",
                                  fontSize: 13, marginTop: 5 }}>
              <span style={{ color: T.suave }}>{a}</span>
              <span className="num" style={{ color: v < 0 ? T.verde : T.tinta }}>{plata(v)}</span>
            </div>
          ))}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14,
                        marginTop: 10, paddingTop: 10, borderTop: `1px solid ${T.linea}`, fontWeight: 620 }}>
            <span>Diferencia</span>
            <span className="num" style={{ color: neto > 0 ? T.rojo : T.verde }}>{plata(neto)}</span>
          </div>
        </div>

        <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 16, lineHeight: 1.6 }}>
          Cuenta simplificada de un mes, sin punitorios ni comisiones, y suponiendo que no
          gastás nada nuevo con esa tarjeta. Financiar dos meses seguidos suele salir bastante
          peor que el doble. No es asesoramiento financiero.
        </div>
      </div>
    </div>
  );
}

/* ===================== REPORTAR UN PROBLEMA ===================== */
// En un beta, el reporte tiene que costar 20 segundos o nadie lo manda.
function Reportar({ sesion, cfg, movs, medios, tab, onCerrar }) {
  const [tipo, setTipo] = useState("");
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState("");

  const TIPOS = [
    ["roto", "Algo no funciona"],
    ["numero", "Un número está mal"],
    ["confuso", "No entendí algo"],
    ["idea", "Se me ocurrió algo"],
  ];

  // Contexto técnico automático: el usuario no tiene que explicarlo
  const contexto = () => ({
    version: APP_VERSION,
    pantalla: tab,
    movimientos: movs.length,
    medios: medios.length,
    inversiones: (cfg.inversiones || []).length,
    horizonte: cfg.horizonte,
    tieneSaldo: (cfg.saldoHoy || 0) !== 0,
    navegador: typeof navigator !== "undefined" ? navigator.userAgent : "",
    pantallaPx: typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}` : "",
    cuando: new Date().toISOString(),
  });

  const enviar = async () => {
    if (!texto.trim()) return;
    setEstado("Enviando…");
    const cuerpo = {
      usuario: sesion && sesion.user ? sesion.user.id : null,
      tipo: tipo || "roto",
      texto: texto.trim(),
      contexto: contexto(),
    };
    try {
      const { error } = await sb.from("reportes").insert(cuerpo);
      if (error) throw error;
      setEstado("listo");
    } catch (e) {
      // Si la tabla no existe o no hay red, no perdemos el reporte
      try {
        await navigator.clipboard.writeText(
          `[${cuerpo.tipo}] ${cuerpo.texto}\n\n---\n${JSON.stringify(cuerpo.contexto, null, 1)}`
        );
        setEstado("copiado");
      } catch (e2) { setEstado("error"); }
    }
  };

  if (estado === "listo" || estado === "copiado") {
    return (
      <div style={{ ...PANTALLA, background: T.papel, zIndex: 92,
                    display: "flex", flexDirection: "column", justifyContent: "center", padding: 28 }}>
        <div style={{ fontSize: 34, marginBottom: 14 }}>✓</div>
        <div style={{ fontSize: 21, fontWeight: 660, letterSpacing: "-0.02em", marginBottom: 10 }}>
          {estado === "listo" ? "Gracias, me llegó" : "Copiado al portapapeles"}
        </div>
        <div style={{ fontSize: 14, color: T.suave, lineHeight: 1.6 }}>
          {estado === "listo"
            ? "Lo voy a revisar. Si necesito más detalle te escribo."
            : "No pude enviarlo desde acá, pero quedó copiado con todo el detalle técnico. Pegámelo por WhatsApp."}
        </div>
        <button className="btn" style={{ marginTop: 26 }} onClick={onCerrar}>Volver</button>
      </div>
    );
  }

  return (
    <div style={{ ...PANTALLA, background: T.papel, zIndex: 92, overflowY: "auto" }}>
      <div style={{ position: "sticky", top: 0, background: T.card, borderBottom: `1px solid ${T.linea}`,
                    padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <button onClick={onCerrar} style={{ fontSize: 15, color: T.suave }}>Cancelar</button>
        <span style={{ fontSize: 15, fontWeight: 620 }}>Contame qué pasó</span>
        <button onClick={enviar}
          style={{ fontSize: 15, fontWeight: 620, color: texto.trim() ? T.tinta : T.tenue }}>
          Enviar
        </button>
      </div>

      <div style={{ padding: 16, paddingBottom: 40 }}>
        <div style={{ fontSize: 13.5, color: T.suave, lineHeight: 1.6, marginBottom: 16 }}>
          Estoy probando la app con gente de confianza. Todo lo que me digas sirve,
          por chiquito que parezca.
        </div>

        <div style={{ display: "grid", gap: 8 }}>
          {TIPOS.map(([id, n]) => (
            <button key={id} onClick={() => setTipo(id)}
              style={{ padding: "13px 15px", textAlign: "left", borderRadius: 13,
                       border: `1px solid ${tipo === id ? T.tinta : T.linea}`,
                       background: tipo === id ? T.tinta : T.card,
                       color: tipo === id ? "#EAF0EC" : T.tinta,
                       fontSize: 14.5, fontWeight: tipo === id ? 620 : 500 }}>
              {n}
            </button>
          ))}
        </div>

        <label className="lbl" style={{ marginTop: 18 }}>Contame con tus palabras</label>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)}
          rows={5} placeholder="Ej: cargué un gasto con la Visa y me lo mandó a noviembre en vez de octubre"
          style={{ width: "100%", padding: 13, borderRadius: 12, border: `1px solid ${T.linea}`,
                   fontSize: 15, fontFamily: "inherit", background: T.card, resize: "vertical" }} />

        <div style={{ fontSize: 12, color: T.suave, marginTop: 12, lineHeight: 1.6 }}>
          Va lo que escribas acá, más la pantalla en la que estabas, la versión de la app y
          cuántos movimientos tenés cargados.
          <b> La app no manda tus gastos, tus montos ni tu saldo</b>, así que si necesitás poner
          un número para explicarme, ponelo vos.
        </div>

        {estado === "error" && (
          <div className="aviso" style={{ background: T.rojoBg, color: T.rojo, marginTop: 14 }}>
            No pude enviarlo ni copiarlo. Mandámelo por WhatsApp.
          </div>
        )}
      </div>
    </div>
  );
}

/* ===================== COMPARTIR UN GASTO ===================== */
// Cargar un gasto y mandarle la mitad a alguien, por @usuario.
function Compartir({ sesion, medios, onListo, onCerrar }) {
  const [monto, setMonto] = useState("");
  const [detalle, setDetalle] = useState("");
  const [medio, setMedio] = useState("efectivo");
  const [handle, setHandle] = useState("");
  const [encontrado, setEncontrado] = useState(null);
  const [buscando, setBuscando] = useState(false);
  const [pct, setPct] = useState(0.5);
  const [estado, setEstado] = useState("");

  const n = parseInt(monto || "0", 10);
  const suMitad = Math.round(n * pct);

  const buscar = async () => {
    setBuscando(true); setEncontrado(null); setEstado("");
    const u = await buscarUsuario(handle);
    setBuscando(false);
    if (!u) { setEstado("No encontré a nadie con ese usuario"); return; }
    if (sesion && sesion.user && u.id === sesion.user.id) {
      setEstado("Ese sos vos"); return;
    }
    setEncontrado(u);
  };

  const guardar = async () => {
    if (!n || !encontrado) return;
    setEstado("Guardando…");
    try {
      const { error } = await sb.from("deudas").insert({
        acreedor: sesion.user.id, deudor: encontrado.id,
        detalle: detalle.trim() || "Gasto compartido",
        monto: suMitad, total: n, moneda: "ARS",
        fecha: hoyISO(), medio, cuotas: 1, estado: "pendiente",
      });
      if (error) throw error;
      // El gasto entero queda como movimiento mío; la parte de la otra persona
      // vuelve como deuda, así no se cuenta dos veces.
      onListo({
        id: "c" + Date.now(), tipo: "gasto",
        detalle: detalle.trim() || "Gasto compartido",
        monto: n, moneda: "ARS", medio, cuotas: 1, fecha: hoyISO(),
        mesInicio: mesDePago(hoyISO(), medio, medios),
        categoria: adivinarCategoria(detalle), recurrente: false, pagadoPor: "yo",
        persona: "@" + encontrado.usuario, pct: 1 - pct, personaId: encontrado.id,
      });
      onCerrar();
    } catch (e) {
      setEstado("No pude guardarlo. ¿Corriste el SQL de deudas en Supabase?");
    }
  };

  return (
    <div style={{ ...PANTALLA, background: T.papel, zIndex: 86, overflowY: "auto" }}>
      <div style={{ position: "sticky", top: 0, background: T.card, borderBottom: `1px solid ${T.linea}`,
                    padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <button onClick={onCerrar} style={{ fontSize: 15, color: T.suave }}>Cancelar</button>
        <span style={{ fontSize: 15, fontWeight: 620 }}>Gasto compartido</span>
        <button onClick={guardar}
          style={{ fontSize: 15, fontWeight: 620, color: (n && encontrado) ? T.tinta : T.tenue }}>
          Guardar
        </button>
      </div>

      <div style={{ padding: 16, paddingBottom: 40 }}>
        <label className="lbl">¿Cuánto salió en total?</label>
        <input className="num" inputMode="numeric" value={monto}
          onChange={(e) => setMonto(e.target.value.replace(/[^\d]/g, ""))}
          style={{ textAlign: "right", fontSize: 22, fontWeight: 640 }} placeholder="0" />

        <label className="lbl" style={{ marginTop: 14 }}>¿En qué?</label>
        <input value={detalle} onChange={(e) => setDetalle(e.target.value)}
          placeholder="Súper, cena, nafta…" />

        <label className="lbl" style={{ marginTop: 14 }}>¿Cómo lo pagaste?</label>
        <div className="scroll" style={{ display: "flex", gap: 6, overflowX: "auto" }}>
          {medios.map((m) => (
            <button key={m.id} className={"chip sm" + (medio === m.id ? " on" : "")}
              onClick={() => setMedio(m.id)}>{m.corto || m.nombre}</button>
          ))}
        </div>

        <label className="lbl" style={{ marginTop: 18 }}>¿Con quién lo compartís?</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={handle} style={{ flex: 1 }}
            onChange={(e) => { setHandle(e.target.value.replace(/\s/g, "")); setEncontrado(null); }}
            placeholder="@usuario" autoCapitalize="none" autoCorrect="off" />
          <button onClick={buscar} className="chip" style={{ whiteSpace: "nowrap" }}>
            {buscando ? "..." : "Buscar"}
          </button>
        </div>

        {encontrado && (
          <div className="aviso" style={{ background: T.verdeBg, marginTop: 10 }}>
            <b>{encontrado.nombre || "@" + encontrado.usuario}</b> · @{encontrado.usuario}
          </div>
        )}
        {estado && !encontrado && (
          <div style={{ fontSize: 12.5, color: T.rojo, marginTop: 8 }}>{estado}</div>
        )}

        {n > 0 && (
          <>
            <label className="lbl" style={{ marginTop: 18 }}>¿Cómo lo dividen?</label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {[[0.5, "Mitad y mitad"], [0.3, "30% suyo"], [0.7, "70% suyo"], [1, "Todo suyo"]].map(([v, n2]) => (
                <button key={v} className={"chip sm" + (pct === v ? " on" : "")}
                  onClick={() => setPct(v)}>{n2}</button>
              ))}
            </div>
            <div className="card" style={{ padding: 14, marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
                <span style={{ color: T.suave }}>Ponés vos</span>
                <span className="num">{plata(n)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14.5,
                            marginTop: 7, fontWeight: 620 }}>
                <span>Te queda debiendo</span>
                <span className="num" style={{ color: T.verde }}>{plata(suMitad)}</span>
              </div>
            </div>
            <div style={{ fontSize: 12, color: T.suave, marginTop: 11, lineHeight: 1.55 }}>
              El gasto completo entra en tu flujo, y {encontrado ? "@" + encontrado.usuario : "la otra persona"} lo
              va a ver en su app para aceptarlo. Hasta que no lo salden, te lo voy a seguir recordando.
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ===================== PANTALLA PERSONAS (con deudas reales) ===================== */
function PersonasNube({ sesion, deudas, perfiles, onActualizar, onCompartir, cargando }) {
  const uid = sesion && sesion.user ? sesion.user.id : null;
  const [filtro, setFiltro] = useState("abiertas");
  const grupos = netoPorPersona(deudas, uid, perfiles);
  const meDeben = grupos.filter((g) => g.neto > 0).reduce((a, g) => a + g.neto, 0);
  const debo = grupos.filter((g) => g.neto < 0).reduce((a, g) => a - g.neto, 0);
  const accion = requierenAccion(deudas, uid);

  const cambiar = async (d, estado, extra) => {
    try {
      await sb.from("deudas").update({ estado, actualizado: new Date().toISOString(), ...(extra || {}) })
        .eq("id", d.id);
      onActualizar();
    } catch (e) { /* la pantalla se refresca igual */ }
  };

  const lista = (deudas || []).filter((d) =>
    filtro === "abiertas" ? ABIERTAS.includes(d.estado) : true);

  const nombreDe = (id) => perfiles[id] ? "@" + perfiles[id] : "alguien";

  return (
    <div style={{ padding: 16, paddingBottom: 30 }}>
      <div className="cima sube" style={{ padding: "19px 19px 17px" }}>
        <div style={{ fontSize: 13, color: "rgba(234,240,236,.62)" }}>
          {meDeben >= debo ? "Te deben" : "Debés"}
        </div>
        <div className="plata hero" style={{ marginTop: 6,
              color: meDeben >= debo ? "#7FD6A8" : "#F0A896" }}>
          {plata(Math.abs(meDeben - debo))}
        </div>
        <div style={{ fontSize: 13, color: "rgba(234,240,236,.65)", marginTop: 9 }}>
          Te deben <b className="num" style={{ color: "#fff" }}>{plata(meDeben)}</b>
          {"  ·  "}Debés <b className="num" style={{ color: "#fff" }}>{plata(debo)}</b>
        </div>
      </div>

      {accion.length > 0 && (
        <div className="aviso" style={{ background: T.ambarBg, marginTop: 13 }}>
          <b>Tenés {accion.length} {accion.length === 1 ? "cosa" : "cosas"} para responder.</b>
          {" "}Están marcadas abajo.
        </div>
      )}

      <button className="btn" style={{ marginTop: 13 }} onClick={onCompartir}>
        Compartir un gasto
      </button>

      {cargando && (
        <div style={{ fontSize: 13, color: T.suave, textAlign: "center", marginTop: 20 }}>
          Buscando…
        </div>
      )}

      {!cargando && !lista.length && (
        <div className="aviso" style={{ background: T.ambarBg, marginTop: 14 }}>
          <div style={{ fontSize: 14.5, fontWeight: 620, marginBottom: 5 }}>Todavía no hay nada</div>
          Cuando pongas plata por alguien —una cena, el súper, la nafta— cargalo acá con su
          @usuario. Le va a aparecer en su app para que lo acepte, y los dos van a ver la cuenta
          igual. Se salda cuando los dos están de acuerdo.
        </div>
      )}

      {grupos.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <div style={{ fontSize: 15.5, fontWeight: 620, marginBottom: 9 }}>Por persona</div>
          <div className="card" style={{ overflow: "hidden" }}>
            {grupos.map((g, i) => (
              <div key={g.id} style={{ display: "flex", justifyContent: "space-between",
                    padding: "12px 15px", borderTop: i ? `1px solid ${T.linea}` : "none" }}>
                <span>
                  <span style={{ display: "block", fontSize: 14, fontWeight: 560 }}>
                    {nombreDe(g.id)}
                  </span>
                  <span style={{ display: "block", fontSize: 11.5, color: T.tenue, marginTop: 2 }}>
                    {g.items.length} {g.items.length === 1 ? "gasto" : "gastos"} sin saldar
                  </span>
                </span>
                <span className="num plata" style={{ fontSize: 15,
                      color: g.neto >= 0 ? T.verde : T.rojo }}>
                  {g.neto >= 0 ? "" : "−"}{plata(Math.abs(g.neto))}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {lista.length > 0 && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline",
                        marginTop: 22, marginBottom: 9 }}>
            <span style={{ fontSize: 15.5, fontWeight: 620 }}>Detalle</span>
            <button onClick={() => setFiltro(filtro === "abiertas" ? "todas" : "abiertas")}
              style={{ fontSize: 13, color: T.ambar, fontWeight: 600 }}>
              {filtro === "abiertas" ? "Ver también las saldadas" : "Ver solo las abiertas"}
            </button>
          </div>

          {lista.map((d) => {
            const soyAcreedor = d.acreedor === uid;
            const otro = soyAcreedor ? d.deudor : d.acreedor;
            const est = ESTADOS[d.estado] || { nombre: d.estado, color: "tinta" };
            const col = { ambar: T.ambar, rojo: T.rojo, verde: T.verde, tinta: T.tinta }[est.color];
            const meToca = (!soyAcreedor && d.estado === "pendiente") ||
                           (soyAcreedor && d.estado === "dice_pagada");
            return (
              <div key={d.id} className="card"
                style={{ padding: 14, marginBottom: 9,
                         borderColor: meToca ? T.ambar : T.linea }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontSize: 14.5, fontWeight: 600 }}>{d.detalle}</span>
                  <span className="num plata" style={{ fontSize: 15,
                        color: soyAcreedor ? T.verde : T.rojo }}>
                    {soyAcreedor ? "" : "−"}{plata(+d.monto)}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: T.suave, marginTop: 3 }}>
                  {soyAcreedor ? `${nombreDe(otro)} te debe` : `Le debés a ${nombreDe(otro)}`}
                  {" · "}{String(d.fecha).split("-").reverse().slice(0, 2).join("/")}
                  {d.total ? ` · de ${plata(+d.total)} en total` : ""}
                </div>
                <div style={{ fontSize: 12, color: col, fontWeight: 600, marginTop: 5 }}>
                  {est.nombre}
                  {d.promesa ? ` · dice que paga el ${String(d.promesa).split("-").reverse().slice(0, 2).join("/")}` : ""}
                </div>

                {!soyAcreedor && d.estado === "pendiente" && (
                  <div style={{ display: "flex", gap: 8, marginTop: 11 }}>
                    <button className="chip sm" onClick={() => cambiar(d, "aceptada")}>Es correcto</button>
                    <button className="chip sm" onClick={() => cambiar(d, "rechazada")}>No es así</button>
                  </div>
                )}
                {!soyAcreedor && d.estado === "aceptada" && (
                  <div style={{ display: "flex", gap: 8, marginTop: 11, flexWrap: "wrap" }}>
                    <button className="chip sm" onClick={() => cambiar(d, "dice_pagada")}>Ya se lo pagué</button>
                    <button className="chip sm" onClick={() => {
                      const f = prompt("¿Qué día se lo vas a pagar? (AAAA-MM-DD)", hoyISO());
                      if (f) cambiar(d, "aceptada", { promesa: f });
                    }}>Le pago tal día</button>
                  </div>
                )}
                {soyAcreedor && d.estado === "dice_pagada" && (
                  <div style={{ display: "flex", gap: 8, marginTop: 11 }}>
                    <button className="chip sm" onClick={() => cambiar(d, "saldada")}>Sí, lo recibí</button>
                    <button className="chip sm" onClick={() => cambiar(d, "aceptada")}>Todavía no</button>
                  </div>
                )}
                {soyAcreedor && d.estado === "pendiente" && (
                  <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 9 }}>
                    Esperando que {nombreDe(otro)} lo acepte
                  </div>
                )}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

/* ===================== FORMULARIO DE MOVIMIENTO ===================== */
function FormMov({ inicial, medios, personas, onGuardar, onBorrar, onCerrar, tcRef = 1550, disponible = null,
                   movs = [], cfg = {} }) {
  const esNuevo = !inicial?.id;
  const [f, setF] = useState(() => ({
    tipo: "gasto",
    detalle: "",
    monto: "",
    montoUsd: "",
    moneda: "ARS",
    medio: "icbc",
    fecha: hoyISO(),
    tcCompra: "",
    categoria: "",
    cuotasRestantes: "",
    montoArs: "",
    ladoAhorro: "usd",
    cuotas: 1,
    recurrente: false,
    meses: [],
    persona: "",
    pct: 50,
    pagadoPor: "yo",
    excepcional: false,
    soloDeuda: false,
    consume: "",
    devPct: "",
    devTope: "",
    devMes: "",
    devDestino: "",
    manual: true,
    paraMes: "mismo",
    ...inicial,
    // Lo importado de un resumen trae la fecha en fechaCompra: sin esto se tomaba la de hoy
    fecha: String(inicial?.fecha || inicial?.fechaCompra || hoyISO()).slice(0, 10),
    monto: inicial?.monto ?? "",
    montoUsd: inicial?.montoUsd ?? "",
    pct: inicial?.pct != null ? Math.round(inicial.pct * 100) : 50,
    devolverEn: inicial?.pagadoPor === "otro" && !inicial?.recurrente ? (inicial.mesInicio || "") : "",
    // Al editar, las cuotas que quedan salen de "hasta": si no, guardar lo borraba
    cuotasRestantes: (() => {
      if (!inicial?.recurrente || !inicial?.hasta) return "";
      const base = inicial.desde && idxMes(inicial.desde) > idxMes(mesDeHoy()) ? inicial.desde : mesDeHoy();
      return idxMes(inicial.hasta) >= idxMes(base) ? String(idxMes(inicial.hasta) - idxMes(base) + 1) : "";
    })(),
    // Mes desde el que cuenta un recurrente (si arranca más adelante, por ejemplo en enero)
    desde: inicial?.desde && idxMes(inicial.desde) > idxMes(mesDeHoy()) ? inicial.desde : "",
    desdeTocado: false,
  }));
  // Primer mes en que cuenta el recurrente, para las cuentas de la pantalla
  const arranque = f.desde && idxMes(f.desde) > idxMes(mesDeHoy()) ? f.desde : mesDeHoy();
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const tcUsar = +f.tcCompra || tcRef;
  const usdFinal = f.tipo === "ahorro"
    ? ((f.ladoAhorro || "usd") === "usd" ? +f.montoUsd || 0 : (+f.montoArs || 0) / (tcUsar || 1))
    : 0;
  const pesosFinal = usdFinal * tcUsar;

  const valorOk = f.tipo === "ahorro" ? usdFinal > 0
                : f.moneda === "USD" ? +f.montoUsd > 0 : +f.monto > 0;
  const valido = valorOk && f.detalle.trim();

  // Cuanto sale de la caja en la PRIMERA cuota, para avisar si no alcanza
  const saleAhora = (() => {
    if (f.recurrente) return 0;
    const n = Math.max(1, +f.cuotas || 1);
    if (f.tipo === "ahorro") return pesosFinal / n;
    if (f.tipo === "ingreso") return 0;
    // Ya lo pagaste antes de cargarlo: no vuelve a salir plata de la caja.
    if (f.soloDeuda) return 0;
    const base = f.moneda === "USD" ? (+f.montoUsd || 0) * tcRef : +f.monto || 0;
    const mio = f.pagadoPor === "otro" ? base * ((+f.pct || 0) / 100) : base;
    return mio / n;
  })();
  const cae = f.recurrente ? null : mesDePago(f.fecha || hoyISO(), f.medio, medios);
  // Al editar algo que ya estaba cargado, ese monto ya está descontado de lo libre:
  // solo cuenta lo que agregás. Y si ya figura como pagado, no sale nada más.
  const yaDescontado = (() => {
    if (!inicial || !inicial.id || f.recurrente || inicial.tipo === "ingreso") return 0;
    const mk = mesDeHoy();
    const aj = ((cfg.ajustes || {})[mk]) || {};
    if (Object.prototype.hasOwnProperty.call(aj, inicial.id) && !aj[inicial.id]) return Infinity;
    if ((inicial.mesInicio || cae) !== mk) return 0;
    const n0 = Math.max(1, +inicial.cuotas || 1);
    const b0 = inicial.moneda === "USD" ? (+inicial.montoUsd || 0) * tcRef : +inicial.monto || 0;
    const m0 = inicial.pagadoPor === "otro" ? b0 * ((+inicial.pct || 0) <= 1 ? (+inicial.pct || 0) : (+inicial.pct || 0) / 100) : b0;
    return m0 / n0;
  })();
  const saleDeMas = Math.max(0, saleAhora - yaDescontado);
  const noAlcanza = disponible != null && cae === mesDeHoy() && saleDeMas > 0 && saleDeMas > disponible;

  const esIngreso = f.tipo === "ingreso";
  // Al editar algo que ya está en el flujo (por ejemplo, ponerle una persona a una compra del resumen),
  // si no cambiaste ni la fecha ni el medio, sigue en el mes en que estaba: no se recalcula.
  const original = useRef({ fecha: String(inicial?.fecha || inicial?.fechaCompra || "").slice(0, 10),
                            medio: inicial?.medio, mesInicio: inicial?.mesInicio });
  const mesPago = useMemo(() => {
    if (f.recurrente) return null;
    if (f.mesInicio && !f.fecha) return f.mesInicio;
    // Un ingreso entra el día que lo cobrás: no tiene tarjeta ni ciclo
    // (por período de sueldo: lo del 28/11 en adelante ya es del período siguiente)
    if (f.tipo === "ingreso") return periodoDe(f.fecha || hoyISO());
    if (f.pagadoPor === "otro") return f.devolverEn || opcionesDevolver(f.fecha)[0];
    const o = original.current;
    if (!esNuevo && o.mesInicio && f.fecha === o.fecha && f.medio === o.medio) return o.mesInicio;
    return mesDePago(f.fecha, f.medio, medios);
  }, [f.fecha, f.medio, f.recurrente, f.mesInicio, f.pagadoPor, f.tipo, f.devolverEn, medios, esNuevo]);

  // Estimados variables de ese mes que este gasto podría estar cubriendo
  const candidatos = useMemo(() => {
    if (f.recurrente || f.tipo !== "gasto" || !mesPago) return [];
    if (Math.max(1, +f.cuotas || 1) !== 1) return [];
    return estimadosDelMes(movs, cfg, medios, mesPago)
      .filter((x) => x.queda > 0 || x.mv.id === f.consume);
  }, [movs, cfg, medios, mesPago, f.recurrente, f.tipo, f.cuotas, f.consume]);

  const guardar = () => {
    if (!valido) return;
    if (noAlcanza && !confirm(
      `${esNuevo ? "Esto son" : "Con este cambio salen"} ${plata(saleDeMas)}${esNuevo ? "" : " más"} y hoy te quedan libres ${plata(disponible)}. ` +
      `Vas a quedar en ${plata(disponible - saleDeMas)}. ¿Lo cargo igual?`)) return;
    const mv = {
      id: f.id || "m" + Date.now(),
      tipo: f.tipo,
      detalle: f.detalle.trim(),
      medio: f.medio,
      moneda: f.moneda,
      excepcional: !!f.excepcional,
    };
    if (f.moneda === "USD") mv.montoUsd = +f.montoUsd;
    else mv.monto = +f.monto;
    if (f.recurrente) {
      mv.recurrente = true;
      if (f.auto === false) mv.auto = false;
      if (f.auto === false && f.manual === false) mv.manual = false;
      if (f.meses?.length) mv.meses = f.meses;
      // Desde cuándo cuenta: nunca antes de cargarlo. Si le cambiás los meses, el cambio
      // vale de acá en adelante; si no, los meses que ya pasaron aparecían como deuda.
      const hoyMk = mesDeHoy();
      const antes = (inicial && inicial.desde) || mesAltaDeId(inicial && inicial.id) || null;
      const mesesAntes = ((inicial && inicial.meses) || []).join(",");
      const cambiaMeses = !esNuevo && mesesAntes !== (f.meses || []).join(",");
      let desde = esNuevo ? hoyMk : antes;
      if (cambiaMeses && (!desde || idxMes(desde) < idxMes(hoyMk))) desde = hoyMk;
      // Si elegiste que arranque más adelante, manda eso
      if (f.desde && idxMes(f.desde) > idxMes(hoyMk)) desde = f.desde;
      else if (f.desdeTocado && !desde) desde = hoyMk;
      else if (f.desdeTocado && !f.desde && desde && idxMes(desde) > idxMes(hoyMk)) desde = hoyMk;
      if (desde) mv.desde = desde;
    } else {
      mv.cuotas = Math.max(1, +f.cuotas || 1);
      mv.mesInicio = mesPago;
      mv.fecha = f.fecha;
    }
    if (f.tipo === "ingreso" && f.paraMes === "siguiente") mv.paraMes = "siguiente";
    // Un ingreso siempre entra a tu caja, en un solo pago y sin repartir con nadie
    if (f.tipo === "ingreso") {
      mv.medio = "efectivo";
      if (!f.recurrente) mv.cuotas = 1;
    }
    if (f.persona && f.tipo !== "ingreso") { mv.persona = f.persona; mv.pct = (+f.pct || 0) / 100; }
    if (f.tipo === "gasto" && f.categoria) mv.categoria = f.categoria;
    // Cómo se ajusta la cuota de un préstamo (para proyectar en Simular)
    if (f.tipo === "gasto" && f.recurrente && f.categoria === "Préstamos" &&
        ["fija", "inflacion", "sueldo"].includes(f.ajustaPor)) mv.ajustaPor = f.ajustaPor;
    if (f.recurrente && +f.cuotasRestantes > 0)
      mv.hasta = sumaMes(arranque, +f.cuotasRestantes - 1);
    if (f.pagadoPor === "otro") mv.pagadoPor = "otro";
    // Solo tiene sentido si lo pusiste vos y hay alguien que te lo devuelve
    if (f.soloDeuda && f.pagadoPor !== "otro" && f.persona) mv.soloDeuda = true;
    // Se imputa contra un estimado del mes: solo para compras en un pago
    if (!f.recurrente && f.consume && Math.max(1, +f.cuotas || 1) === 1) mv.consume = f.consume;
    // Reintegro del banco por una promo
    if (f.tipo === "gasto" && f.pagadoPor !== "otro" && (+f.devPct > 0 || +f.devTope > 0)) {
      if (+f.devPct > 0) mv.devPct = +f.devPct;
      if (+f.devTope > 0) mv.devTope = +f.devTope;
      mv.devMes = f.devMes === "siguiente" ? "siguiente" : "mismo";
      mv.devDestino = destinoDevDe(f);
    }
    if (f.tipo === "ahorro") {
      mv.montoUsd = Math.round(usdFinal * 100) / 100;
      mv.tcCompra = tcUsar;
      mv.moneda = "USD";
      delete mv.monto;
    }
    onGuardar(mv);
  };

  return (
    <div style={{ ...PANTALLA, background: T.papel, zIndex: 50, overflowY: "auto" }}>
      <div style={{ position: "sticky", top: 0, background: T.card, borderBottom: `1px solid ${T.linea}`,
                    padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <button onClick={onCerrar} style={{ fontSize: 15, color: T.suave }}>Cancelar</button>
        <span style={{ fontSize: 15.5, fontWeight: 620 }}>{esNuevo ? "Nuevo movimiento" : "Editar"}</span>
        <button onClick={guardar} style={{ fontSize: 15, fontWeight: 620, color: valido ? T.tinta : T.tenue }}>
          Guardar
        </button>
      </div>

      {noAlcanza && (
        <div style={{ padding: "12px 16px", background: T.rojoBg, borderBottom: `1px solid ${T.linea}` }}>
          <div style={{ fontSize: 13, color: T.rojo, lineHeight: 1.55 }}>
            <b>Ojo:</b> {esNuevo ? "esto son" : "con este cambio salen"} {plata(saleDeMas)}{esNuevo ? "" : " más"} y hoy te quedan libres {plata(disponible)}.
            Te faltarían {plata(saleDeMas - disponible)}.
          </div>
        </div>
      )}
      <div style={{ padding: 16, paddingBottom: 40 }}>
        <div style={{ display: "flex", gap: 7, marginBottom: 16, flexWrap: "wrap" }}>
          {[["gasto", "Gasto"], ["ingreso", "Ingreso"], ["ahorro", "Compra de dólares"]].map(([v, n]) => (
            <button key={v} className={"chip" + (f.tipo === v ? " on" : "")}
              onClick={() => {
                set("tipo", v);
                if (v === "ahorro") { set("moneda", "USD"); set("medio", "efectivo"); }
                if (v === "ingreso") { set("medio", "efectivo"); set("cuotas", 1); set("persona", "");
                                       set("pagadoPor", "yo"); set("consume", ""); }
              }}>
              {n}
            </button>
          ))}
        </div>
        {f.tipo === "ahorro" && (
          <div style={{ marginBottom: 16, padding: "11px 13px", background: T.ambarBg,
                        borderRadius: 11, fontSize: 12.5, lineHeight: 1.55 }}>
            No es un gasto: la plata sale de tu caja en pesos y entra a tus reservas en dólares.
            Tu patrimonio no cambia.
          </div>
        )}

        {f.tipo === "ahorro" ? (
          <>
            <label className="lbl">A qué precio comprás el dólar</label>
            <input className="num" inputMode="decimal" value={f.tcCompra || ""}
              onChange={(e) => set("tcCompra", e.target.value.replace(/[^\d]/g, ""))}
              placeholder={String(Math.round(tcRef))} style={{ textAlign: "right" }} />

            <label className="lbl" style={{ marginTop: 15 }}>¿Cómo lo querés poner?</label>
            <div style={{ display: "flex", gap: 7, marginBottom: 10 }}>
              {[["usd", "Cuántos dólares"], ["ars", "Cuántos pesos"]].map(([v, n]) => (
                <button key={v} className={"chip" + ((f.ladoAhorro || "usd") === v ? " on" : "")}
                  onClick={() => set("ladoAhorro", v)}>{n}</button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="num" inputMode="decimal"
                value={(f.ladoAhorro || "usd") === "usd" ? f.montoUsd : f.montoArs}
                onChange={(e) => set((f.ladoAhorro || "usd") === "usd" ? "montoUsd" : "montoArs",
                                     e.target.value.replace(/[^\d.]/g, ""))}
                style={{ fontSize: 26, fontWeight: 600, textAlign: "right" }}
              />
              <div className="chip on" style={{ minWidth: 62, display: "flex", alignItems: "center",
                                                justifyContent: "center" }}>
                {(f.ladoAhorro || "usd") === "usd" ? "U$S" : "$"}
              </div>
            </div>
            {usdFinal > 0 && tcUsar > 0 && (
              <div style={{ marginTop: 11, padding: "11px 13px", background: T.papel, borderRadius: 11,
                            fontSize: 13, lineHeight: 1.6 }}>
                Salen <b className="num">{plata(pesosFinal)}</b> de tu caja y entran{" "}
                <b className="num">U$S {usdFinal.toFixed(2).replace(/\.00$/, "")}</b> a tus reservas.
              </div>
            )}
          </>
        ) : (
          <>
            <label className="lbl">
              {!f.recurrente && +f.cuotas > 1 ? "Monto total de la compra" : "Monto"}
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="num" inputMode="decimal"
                value={f.moneda === "USD" ? f.montoUsd : f.monto}
                onChange={(e) => set(f.moneda === "USD" ? "montoUsd" : "monto", e.target.value.replace(/[^\d.]/g, ""))}
                style={{ fontSize: 26, fontWeight: 600, textAlign: "right" }}
              />
              <button
                className={"chip" + (f.moneda === "USD" ? " on" : "")}
                onClick={() => set("moneda", f.moneda === "USD" ? "ARS" : "USD")}
                style={{ minWidth: 62 }}
              >
                {f.moneda === "USD" ? "U$S" : "$"}
              </button>
            </div>
          </>
        )}


        <label className="lbl" style={{ marginTop: 16 }}>Detalle</label>
        <input value={f.detalle} onChange={(e) => set("detalle", e.target.value)} placeholder="Comercio o concepto" />

        {f.tipo === "gasto" && (
          <>
            <label className="lbl" style={{ marginTop: 16 }}>¿Quién lo puso?</label>
            <div style={{ display: "flex", gap: 7 }}>
              <button className={"chip" + (f.pagadoPor === "yo" ? " on" : "")} onClick={() => set("pagadoPor", "yo")}>
                Yo
              </button>
              <button className={"chip" + (f.pagadoPor === "otro" ? " on" : "")}
                onClick={() => { set("pagadoPor", "otro"); set("soloDeuda", false); }}>
                Otra persona
              </button>
            </div>
            {f.pagadoPor === "otro" && (
              <div style={{ marginTop: 9, fontSize: 12.5, color: T.suave, lineHeight: 1.5 }}>
                Cargá el importe TOTAL del gasto y abajo el porcentaje que te toca a vos. Se lo transferís
                en el mes que elijas, no cuando cierra su tarjeta.
              </div>
            )}
          </>
        )}

        {f.pagadoPor === "yo" && !esIngreso && (
          <>
            <label className="lbl" style={{ marginTop: 16 }}>Medio de pago</label>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              {medios.map((m) => (
                <button key={m.id} className={"chip" + (f.medio === m.id ? " on" : "")} onClick={() => set("medio", m.id)}>
                  {m.corto}
                </button>
              ))}
            </div>
          </>
        )}

        {f.tipo === "ingreso" && (
          <>
            <label className="lbl" style={{ marginTop: 16 }}>¿De qué mes es esta plata?</label>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              <button className={"chip sm" + ((f.paraMes || "mismo") === "mismo" ? " on" : "")}
                onClick={() => set("paraMes", "mismo")}>Del mes que la cobro</button>
              <button className={"chip sm" + (f.paraMes === "siguiente" ? " on" : "")}
                onClick={() => set("paraMes", "siguiente")}>Del mes siguiente</button>
            </div>
            <div style={{ fontSize: 12, color: T.suave, marginTop: 8, lineHeight: 1.55 }}>
              {f.paraMes === "siguiente"
                ? "Cobrás a fin de mes y con eso pagás el mes que viene: la plata se muestra ahí, al lado de los gastos que cubre."
                : "La cobrás y la gastás en el mismo mes."}
            </div>
          </>
        )}

        <label className="lbl" style={{ marginTop: 18 }}>Frecuencia</label>
        <div style={{ display: "flex", gap: 7 }}>
          <button className={"chip" + (!f.recurrente ? " on" : "")} onClick={() => set("recurrente", false)}>
            {esIngreso ? "Una vez" : "Una compra"}
          </button>
          <button className={"chip" + (f.recurrente ? " on" : "")} onClick={() => set("recurrente", true)}>
            Todos los meses
          </button>
        </div>

        {f.recurrente && (
          <>
            <label className="lbl" style={{ marginTop: 16 }}>¿Cómo se comporta?</label>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              <button className={"chip sm" + (f.auto !== false ? " on" : "")}
                onClick={() => set("auto", true)}>Siempre igual</button>
              <button className={"chip sm" + (f.auto === false ? " on" : "")}
                onClick={() => set("auto", false)}>Varía cada mes</button>
            </div>
            <div style={{ fontSize: 12, color: T.suave, marginTop: 8, lineHeight: 1.55 }}>
              {esIngreso
                ? (f.auto === false
                    ? "Como horas extra o ventas: el monto cambia mes a mes. Cuando lo cobres, poné el importe real."
                    : "Como el sueldo o un alquiler que cobrás: entra todos los meses por el mismo monto.")
                : f.auto === false
                ? "Como la nafta o el súper: el monto cambia mes a mes, así que es una apuesta hasta que pasa."
                : "Como Netflix o un seguro: se debita solo y casi nunca cambia, así que lo vas a poder confirmar de a varios con un toque."}
            </div>

            {f.auto === false && !esIngreso && (
              <>
                <label className="lbl" style={{ marginTop: 16 }}>¿Cargás estos gastos a mano?</label>
                <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                  <button className={"chip sm" + (f.manual !== false ? " on" : "")}
                    onClick={() => set("manual", true)}>Sí, los cargo uno por uno</button>
                  <button className={"chip sm" + (f.manual === false ? " on" : "")}
                    onClick={() => set("manual", false)}>No, dejá el estimado</button>
                </div>
                <div style={{ fontSize: 12, color: T.suave, marginTop: 8, lineHeight: 1.55 }}>
                  {f.manual !== false
                    ? "Entonces en el mes en curso no aparece: manda lo que cargaste. Sirve solo para estimar los meses que vienen."
                    : "Entonces cuenta todos los meses, igual que un gasto fijo. Si algún mes no va, tocalo y ponelo en cero."}
                </div>
              </>
            )}
          </>
        )}

        {!f.recurrente ? (
          <>
            <label className="lbl" style={{ marginTop: 16 }}>
              {esIngreso ? "¿Cuándo la cobrás?" : "Fecha de la compra"}
            </label>
            <input type="date" value={f.fecha || hoyISO()} onChange={(e) => set("fecha", e.target.value)} />

            {!esIngreso && f.pagadoPor === "otro" && (
              <>
                <label className="lbl" style={{ marginTop: 16 }}>¿Cuándo se lo devolvés?</label>
                <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                  {opcionesDevolver(f.fecha).map((mk, k) => (
                    <button key={mk} className={"chip" + (mesPago === mk ? " on" : "")} onClick={() => set("devolverEn", mk)}>
                      {k === 0 ? "Este sueldo" : nombreSueldo(mk).replace(/^s/, "S")}
                    </button>
                  ))}
                </div>
              </>
            )}

            {esIngreso && mesPago && (
              <div style={{ marginTop: 14, padding: "11px 13px", background: T.verdeBg, borderRadius: 11,
                            fontSize: 13.5, lineHeight: 1.5 }}>
                Entra en tu caja en <b>{etiqMesLargo(mesPago)}</b>
                {f.paraMes === "siguiente" && <> y se usa para pagar <b>{etiqMesLargo(sumaMes(mesPago, 1))}</b></>}.
              </div>
            )}

            {!esIngreso && (<>
            <label className="lbl" style={{ marginTop: 16 }}>Cuotas</label>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap", alignItems: "center" }}>
              {[1, 3, 6, 9, 12, 18].map((n) => (
                <button key={n} className={"chip" + (+f.cuotas === n ? " on" : "")} onClick={() => set("cuotas", n)}>{n}</button>
              ))}
              <input
                className="num" inputMode="numeric" value={f.cuotas}
                onChange={(e) => set("cuotas", e.target.value.replace(/\D/g, ""))}
                style={{ width: 66, textAlign: "center", padding: "8px 6px" }}
              />
            </div>
            {mesPago && (
              <div style={{ marginTop: 14, padding: "11px 13px", background: T.ambarBg, borderRadius: 11, fontSize: 13.5, lineHeight: 1.5 }}>
                {f.pagadoPor === "otro" ? "Se lo devolvés con el " : "Primera cuota en "}
                <b>{f.pagadoPor === "otro" ? nombreSueldo(mesPago) : etiqMesLargo(mesPago)}</b>
                {+f.cuotas > 1 && (
                  <> · cuota de <b>{plata((f.moneda === "USD" ? +f.montoUsd * 1550 : +f.monto) / +f.cuotas)}</b></>
                )}
                {+f.cuotas > 1 && <> y la última en <b>{etiqMesLargo(sumaMes(mesPago, +f.cuotas - 1))}</b></>}.
                {idxMes(mesPago) < idxMes(mesDeHoy()) && (
                  <div style={{ marginTop: 6, color: T.rojo }}>
                    Ojo: ese mes ya pasó, así que no va a aparecer en la proyección.
                  </div>
                )}
              </div>
            )}
            </>)}
          </>
        ) : (
          <>
            <label className="lbl" style={{ marginTop: 16 }}>{esIngreso ? "¿Desde cuándo lo cobrás?" : "¿Desde cuándo lo pagás?"}</label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              {[0, 1, 2, 3, 4, 5].map((k) => {
                const mk = sumaMes(mesDeHoy(), k);
                const on = arranque === mk;
                return (
                  <button key={mk} className={"chip sm" + (on ? " on" : "")}
                    onClick={() => setF((p) => ({ ...p, desde: k === 0 ? "" : mk, desdeTocado: true }))}>
                    {k === 0 ? "Este mes" : etiqMesLargo(mk)}
                  </button>
                );
              })}
              <MesIn value={idxMes(arranque) > idxMes(sumaMes(mesDeHoy(), 5)) ? arranque : ""}
                onChange={(v) => v && setF((p) => ({ ...p, desde: idxMes(v) > idxMes(mesDeHoy()) ? v : "", desdeTocado: true }))} />
            </div>
            {arranque !== mesDeHoy() && (
              <div style={{ fontSize: 12, color: T.suave, marginTop: 7, lineHeight: 1.5 }}>
                Hasta {etiqMesLargo(sumaMes(arranque, -1))} no cuenta: arranca en <b>{etiqMesLargo(arranque)}</b>.
              </div>
            )}

            <label className="lbl" style={{ marginTop: 16 }}>
              {esIngreso ? "¿Por cuántos meses más? (vacío = no termina)" : "¿Cuántas cuotas le quedan? (vacío = no termina)"}
            </label>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap", alignItems: "center" }}>
              {[6, 12, 24, 36].map((n) => (
                <button key={n} className={"chip" + (+f.cuotasRestantes === n ? " on" : "")}
                  onClick={() => set("cuotasRestantes", n)}>{n}</button>
              ))}
              <input className="num" inputMode="numeric" value={f.cuotasRestantes}
                onChange={(e) => set("cuotasRestantes", e.target.value.replace(/\D/g, ""))}
                placeholder="—" style={{ width: 74, textAlign: "center", padding: "8px 6px" }} />
            </div>
            {+f.cuotasRestantes > 0 && (
              <div style={{ fontSize: 12.5, color: T.suave, marginTop: 7, lineHeight: 1.5 }}>
                Última en <b>{etiqMesLargo(sumaMes(arranque, +f.cuotasRestantes - 1))}</b>.{" "}
                {esIngreso ? "Así la app sabe hasta cuándo lo cobrás." : "Sirve para préstamos: así la app sabe cuándo dejás de pagarlo."}
              </div>
            )}

            <label className="lbl" style={{ marginTop: 16 }}>Solo en estos meses (vacío = todos)</label>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              {MESN.map((n, i) => (
                <button
                  key={n}
                  className={"chip sm" + (f.meses?.includes(i + 1) ? " on" : "")}
                  onClick={() => {
                    const s = new Set(f.meses || []);
                    s.has(i + 1) ? s.delete(i + 1) : s.add(i + 1);
                    set("meses", [...s].sort((a, b) => a - b));
                  }}
                >{n}</button>
              ))}
            </div>
            <div style={{ fontSize: 12, color: T.suave, marginTop: 7, lineHeight: 1.5 }}>
              Cuenta de {etiqMesLargo(arranque)} en adelante: los meses que ya pasaron no se tocan.
            </div>
          </>
        )}

        {f.tipo === "gasto" && (
          <>
            <label className="lbl" style={{ marginTop: 18 }}>Categoría</label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {CATEGORIAS.map((c) => (
                <button key={c} className={"chip sm" + (f.categoria === c ? " on" : "")}
                  onClick={() => set("categoria", f.categoria === c ? "" : c)}>{c}</button>
              ))}
            </div>
            {f.recurrente && f.categoria === "Préstamos" && (
              <>
                <label className="lbl" style={{ marginTop: 16 }}>¿Cómo se ajusta la cuota?</label>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {[["fija", "Fija"], ["inflacion", "Con la inflación (UVA, ANSES)"], ["sueldo", "Con los sueldos (HogAr)"]].map(([v, n]) => (
                    <button key={v} className={"chip sm" + ((f.ajustaPor || "") === v ? " on" : "")}
                      onClick={() => set("ajustaPor", f.ajustaPor === v ? "" : v)}>{n}</button>
                  ))}
                </div>
                <div style={{ fontSize: 12, color: T.suave, marginTop: 7, lineHeight: 1.5 }}>
                  {f.ajustaPor === "sueldo"
                    ? "Procrear 2020/21: la cuota sube todos los meses con los salarios. En Simular sube lo mismo que tu sueldo."
                    : f.ajustaPor === "inflacion"
                    ? "En Simular sube con la inflación, cada vez que ajustan tus fijos."
                    : f.ajustaPor === "fija"
                    ? "La cuota no cambia."
                    : "Sirve para proyectar en Simular. Cada mes podés poner el importe real tocándolo en Hoy."}
                </div>
              </>
            )}
          </>
        )}

        {candidatos.length > 0 && (
          <>
            <label className="lbl" style={{ marginTop: 18 }}>
              ¿Cubre alguno de tus estimados de {etiqMesLargo(mesPago)}?
            </label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button className={"chip sm" + (!f.consume ? " on" : "")}
                onClick={() => set("consume", "")}>Ninguno</button>
              {candidatos.map((x) => (
                <button key={x.mv.id} className={"chip sm" + (f.consume === x.mv.id ? " on" : "")}
                  onClick={() => set("consume", f.consume === x.mv.id ? "" : x.mv.id)}>
                  {x.mv.detalle} · quedan {corta(x.queda)}
                </button>
              ))}
            </div>
            <div style={{ fontSize: 12, color: T.suave, marginTop: 8, lineHeight: 1.5 }}>
              {f.consume
                ? "Este importe se descuenta de la estimación de ese mes, así el gasto no se cuenta dos veces."
                : "Si esto es la nafta o el súper que ya tenés estimado, elegilo y la estimación se corre sola."}
            </div>
          </>
        )}

        {!esIngreso && (<>
        <label className="lbl" style={{ marginTop: 18 }}>
          {f.pagadoPor === "otro" ? "Se lo debo a" : "Lo comparto con"}
        </label>
        <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
          <button className={"chip" + (!f.persona ? " on" : "")}
            onClick={() => { set("persona", ""); set("soloDeuda", false); }}>Nadie</button>
          {personas.map((p) => (
            <button key={p} className={"chip" + (f.persona === p ? " on" : "")} onClick={() => set("persona", p)}>{p}</button>
          ))}
        </div>
        <input
          value={f.persona} onChange={(e) => set("persona", e.target.value)}
          placeholder="o escribí otro nombre" style={{ marginTop: 9 }}
        />
        {f.persona && (() => {
          // Se puede pensar en porcentaje o en plata: van sincronizados.
          const totalMov = f.moneda === "USD" ? (+f.montoUsd || 0) * tcRef : (+f.monto || 0);
          const porCuota = totalMov / Math.max(1, f.recurrente ? 1 : (+f.cuotas || 1));
          const pctNum = Math.min(100, Math.max(0, +f.pct || 0));
          const montoParte = Math.round(totalMov * pctNum / 100);
          return (
            <>
              <div style={{ marginTop: 11, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 13.5, color: T.suave }}>
                  {f.pagadoPor === "otro" ? "Me toca" : "Recupero"}
                </span>
                <input className="num" inputMode="numeric" value={f.pct}
                  onChange={(e) => set("pct", Math.min(100, +e.target.value.replace(/\D/g, "") || 0))}
                  style={{ width: 66, textAlign: "right", padding: "8px 10px" }} />
                <span style={{ fontSize: 13.5, color: T.suave }}>%</span>
                <span style={{ fontSize: 13.5, color: T.tenue }}>o</span>
                <input className="num" inputMode="numeric" value={montoParte || ""}
                  onChange={(e) => {
                    const v = +e.target.value.replace(/\D/g, "") || 0;
                    set("pct", totalMov > 0 ? Math.min(100, Math.round((v / totalMov) * 100)) : 0);
                  }}
                  placeholder="$" style={{ flex: 1, minWidth: 96, textAlign: "right", padding: "8px 10px" }} />
              </div>
              <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                {[50, 100, 30, 70].map((v) => (
                  <button key={v} className={"chip sm" + (pctNum === v ? " on" : "")}
                    onClick={() => set("pct", v)}>{v === 50 ? "Mitad" : v + "%"}</button>
                ))}
              </div>
              {totalMov > 0 && (
                <div style={{ fontSize: 12, color: T.suave, marginTop: 8, lineHeight: 1.5 }}>
                  {f.pagadoPor === "otro" ? "Le devolvés " : "Te devuelven "}
                  <b className="num">{plata(montoParte)}</b>
                  {(+f.cuotas || 1) > 1 && !f.recurrente
                    ? `, o sea ${plata(Math.round(porCuota * pctNum / 100))} por cuota`
                    : ""}
                </div>
              )}
            </>
          );
        })()}
        </>)}

        {f.tipo === "gasto" && f.pagadoPor === "yo" && f.persona && (
          <>
            <button
              className={"chip" + (f.soloDeuda ? " on" : "")}
              onClick={() => set("soloDeuda", !f.soloDeuda)}
              style={{ marginTop: 18 }}
            >
              {f.soloDeuda ? "✓ " : ""}Esta plata ya salió
            </button>
            <div style={{ fontSize: 12.5, color: T.suave, marginTop: 7, lineHeight: 1.5 }}>
              Marcalo si ya pagaste y lo cargás solo para registrar lo que te tienen que
              devolver. No vuelve a descontarse de tu caja: entra únicamente a la cuenta
              con {f.persona}.
            </div>
          </>
        )}

        {f.tipo === "gasto" && f.pagadoPor !== "otro" && (() => {
          const bruto = f.moneda === "USD" ? (+f.montoUsd || 0) * tcRef : (+f.monto || 0);
          const pct = +f.devPct || 0, tope = +f.devTope || 0;
          const dev = pct > 0 ? Math.min(bruto * pct / 100, tope > 0 ? tope : Infinity) : tope;
          const hay = pct > 0 || tope > 0;
          const aCajaTop = destinoDevDe(f) === "caja";
          // A la caja entra el día de la compra; al resumen, en el mes que lo pagás
          const mesRef = aCajaTop ? periodoDe(f.fecha || hoyISO()) : mesPago;
          const mesDev = mesRef ? (f.devMes === "siguiente" ? sumaMes(mesRef, 1) : mesRef) : null;
          return (
            <>
              <label className="lbl" style={{ marginTop: 18 }}>¿El banco te devuelve parte?</label>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <input className="num" inputMode="numeric" value={f.devPct}
                  onChange={(e) => set("devPct", e.target.value.replace(/\D/g, "").slice(0, 3))}
                  placeholder="0" style={{ width: 70, textAlign: "right", padding: "8px 10px" }} />
                <span style={{ fontSize: 13.5, color: T.suave }}>% con tope</span>
                <input className="num" inputMode="numeric" value={f.devTope}
                  onChange={(e) => set("devTope", e.target.value.replace(/\D/g, ""))}
                  placeholder="sin tope" style={{ flex: 1, minWidth: 110, textAlign: "right", padding: "8px 10px" }} />
              </div>
              <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                {[10, 20, 25, 30].map((v) => (
                  <button key={v} className={"chip sm" + (pct === v ? " on" : "")}
                    onClick={() => set("devPct", pct === v ? "" : String(v))}>{v}%</button>
                ))}
              </div>
              {hay && (() => {
                const aCaja = destinoDevDe(f) === "caja";
                const med = medios.find((x) => x.id === f.medio);
                return (
                  <>
                    <label className="lbl" style={{ marginTop: 14 }}>¿Dónde te lo acreditan?</label>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {[["caja", "A mi caja de ahorro"], ["tarjeta", "Al resumen de la tarjeta"]].map(([v, n]) => (
                        <button key={v} className={"chip sm" + (destinoDevDe(f) === v ? " on" : "")}
                          onClick={() => { set("devDestino", v); set("devMes", "mismo"); }}>{n}</button>
                      ))}
                    </div>

                    <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                      {(aCaja
                        ? [["mismo", "El mismo día"], ["siguiente", "Al mes siguiente"]]
                        : [["mismo", "En este mismo resumen"], ["siguiente", "En el resumen siguiente"]]
                      ).map(([v, n]) => (
                        <button key={v} className={"chip sm" + ((f.devMes || "mismo") === v ? " on" : "")}
                          onClick={() => set("devMes", v)}>{n}</button>
                      ))}
                    </div>

                    <div style={{ marginTop: 10, padding: "11px 13px", background: T.verdeBg,
                                  borderRadius: 11, fontSize: 13, lineHeight: 1.55 }}>
                      Te acreditan <b className="num">{plata(Math.round(dev) || 0)}</b>
                      {mesDev ? <> en <b>{etiqMesLargo(mesDev)}</b></> : null}
                      {pct > 0 && tope > 0 && bruto * pct / 100 > tope ? " (llegaste al tope)" : ""}.
                      {aCaja
                        ? " Entra como plata disponible en tu caja, el día que gastaste."
                        : ` Baja lo que pagás de ${med ? med.nombre : "esa tarjeta"}, no entra como plata nueva.`}
                    </div>
                  </>
                );
              })()}
              <div style={{ fontSize: 12, color: T.suave, marginTop: 8, lineHeight: 1.5 }}>
                Para un reintegro fijo, dejá el % vacío y poné el importe en el tope. El tope es
                por compra, no un acumulado mensual de la tarjeta.
              </div>
            </>
          );
        })()}

        <button
          className={"chip" + (f.excepcional ? " on" : "")}
          onClick={() => set("excepcional", !f.excepcional)}
          style={{ marginTop: 18 }}
        >
          {f.excepcional ? "✓ " : ""}{esIngreso ? "Ingreso extraordinario" : "Gasto excepcional"}
        </button>
        <div style={{ fontSize: 12.5, color: T.suave, marginTop: 7, lineHeight: 1.5 }}>
          {esIngreso
            ? "Marcalo si no se repite (un bono, una venta, un regalo). Sirve para no confundirlo con tu ingreso normal."
            : "Marcalo si no se repite (un viaje, algo puntual). Sirve para no confundirlo con tu base de gastos normales."}
        </div>

        {!esNuevo && (
          <button className="btn peligro" onClick={() => onBorrar(f.id)} style={{ marginTop: 26 }}>
            Borrar este movimiento
          </button>
        )}
      </div>
    </div>
  );
}

/* ===================== PANTALLA: HOY ===================== */
const HORIZONTES = [1, 2, 3, 6, 12, 18, 24];


/* ===================== LA CURVA DEL SALDO ===================== */
// Lo unico que el Excel mostraba bien y la app no: la forma de los proximos meses.
function Curva({ filas, onTocar }) {
  if (filas.length < 2) return null;
  const W = 320, H = 116, pl = 6, pr = 6, pt = 14, pb = 22;
  const vals = filas.map((f) => f.saldo);
  const egr = filas.map((f) => f.egresos || 0);
  const hi = Math.max(...vals, ...egr, 0), lo = Math.min(...vals, 0);
  const rango = hi - lo || 1;
  const x = (i) => pl + (i * (W - pl - pr)) / (filas.length - 1);
  const y = (v) => pt + ((hi - v) / rango) * (H - pt - pb);
  const y0 = y(0);
  const linea = filas.map((f, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(f.saldo).toFixed(1)}`).join(" ");
  const area = `${linea} L${x(filas.length - 1).toFixed(1)},${y0.toFixed(1)} L${x(0).toFixed(1)},${y0.toFixed(1)} Z`;
  const hayRojo = vals.some((v) => v < 0);

  return (
    <div style={{ marginTop: 13 }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", display: "block" }}
           role="img" aria-label="Cómo evoluciona tu saldo mes a mes">
        <defs>
          <linearGradient id="gv" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={T.verde} stopOpacity="0.22" />
            <stop offset="100%" stopColor={T.verde} stopOpacity="0.02" />
          </linearGradient>
          <clipPath id="arriba"><rect x="0" y="0" width={W} height={y0} /></clipPath>
          <clipPath id="abajo"><rect x="0" y={y0} width={W} height={H - y0} /></clipPath>
        </defs>

        <path d={area} fill="url(#gv)" clipPath="url(#arriba)" />
        {hayRojo && <path d={area} fill={T.rojo} fillOpacity="0.13" clipPath="url(#abajo)" />}

        {/* la línea del cero: cruzarla es la noticia */}
        <line x1={pl} y1={y0} x2={W - pr} y2={y0} stroke={hayRojo ? T.rojo : T.eje}
              strokeWidth="1" strokeDasharray={hayRojo ? "none" : "3 3"} opacity={hayRojo ? 0.5 : 1} />

        <path d={linea} fill="none" stroke={T.verde} strokeWidth="2.2"
              strokeLinejoin="round" strokeLinecap="round" clipPath="url(#arriba)" />
        {hayRojo && <path d={linea} fill="none" stroke={T.rojo} strokeWidth="2.2"
              strokeLinejoin="round" strokeLinecap="round" clipPath="url(#abajo)" />}

        {/* Lo que sale cada mes, para leer la curva del saldo con contexto */}
        {egr.some((v) => v > 0) && (
          <path d={filas.map((f, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(f.egresos || 0).toFixed(1)}`).join(" ")}
                fill="none" stroke={T.rojo} strokeWidth="1.6" strokeDasharray="4 3"
                strokeLinejoin="round" strokeLinecap="round" opacity="0.75" />
        )}

        {filas.map((f, i) => (
          <g key={f.mk} onClick={() => onTocar && onTocar(f.mk)} style={{ cursor: "pointer" }}>
            <circle cx={x(i)} cy={y(f.saldo)} r="3.4" fill={T.card}
                    stroke={f.saldo < 0 ? T.rojo : T.verde} strokeWidth="2" />
            <rect x={x(i) - 14} y="0" width="28" height={H} fill="transparent" />
            {(i === 0 || i === filas.length - 1 ||
              (f.saldo === Math.min(...vals) && i > 1 && i < filas.length - 2)) && (
              <text x={Math.min(W - 26, Math.max(16, x(i)))} y={H - 6} fontSize="9.5"
                    fill={T.tenue} textAnchor="middle">{etiqMes(f.mk)}</text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}


/* ===================== PRÓXIMOS VENCIMIENTOS ===================== */
function Vencimientos({ medios, movs = [], tc = 0 }) {
  const hoy = hoyISO();
  // Meses en los que una tarjeta tiene DOS vencimientos (y el siguiente, ninguno)
  const dobles = [];
  const limite = sumaMes(hoy.slice(0, 7), 6);
  medios.filter((m) => m.id !== "efectivo").forEach((m) => {
    const cs = ciclosDe(m).filter((c) => c && c.vto);
    if (!cs.length) return;
    let u = cs[cs.length - 1];
    for (let i = 0; i < 12 && u.vto.slice(0, 7) <= limite; i++) { u = siguienteCiclo(u); cs.push(u); }
    const porMes = {};
    cs.filter((c) => c.vto.slice(0, 7) >= hoy.slice(0, 7) && c.vto.slice(0, 7) <= limite)
      .forEach((c) => { (porMes[c.vto.slice(0, 7)] = porMes[c.vto.slice(0, 7)] || []).push(c); });
    Object.keys(porMes).forEach((mk) => {
      if (porMes[mk].length > 1) dobles.push({ m, mk, cs: porMes[mk] });
    });
  });
  // Lo que compraste este mes, por fecha de compra (control del día a día).
  // No es lo que sale de la caja: eso lo manda el vencimiento de cada resumen.
  const mkHoy = hoy.slice(0, 7);
  const compras = movs.filter((mv) => !mv.recurrente && mv.tipo === "gasto"
    && String(mv.fechaCompra || mv.fecha || "").slice(0, 7) === mkHoy);
  const valor = (mv) => {
    const n = (v) => (isFinite(+v) && +v > 0 ? +v : 0);
    const cuotas = Math.max(1, +mv.cuotas || 1);
    const total = mv.moneda === "USD" ? n(mv.montoUsd) * (tc || 0) : n(mv.monto);
    // Si la cargó el resumen, monto es lo que queda: reconstruimos la compra completa
    if (mv.fechaCompra && n(mv.montoCuota) && cuotas >= 1 && mv.moneda !== "USD") return n(mv.montoCuota) * cuotas;
    return total;
  };
  const totCompras = compras.reduce((a, mv) => a + valor(mv), 0);
  const fmtD = (iso) => iso.split("-").reverse().slice(0, 2).join("/");
  const prox = medios
    .filter((m) => m.id !== "efectivo")
    .map((m) => {
      const cs = (m.ciclos || []).slice().sort((a, b) => (a.vto < b.vto ? -1 : 1));
      let c = cs.find((x) => x.vto >= hoy);
      if (!c && cs.length) { let u = cs[cs.length - 1]; for (let i = 0; i < 24 && u.vto < hoy; i++) u = siguienteCiclo(u); c = u; }
      return c ? { m, c } : null;
    })
    .filter(Boolean)
    .sort((a, b) => (a.c.vto < b.c.vto ? -1 : 1));
  if (!prox.length && !compras.length) return null;

  const dias = (iso) => Math.round((new Date(iso + "T12:00:00") - new Date(hoy + "T12:00:00")) / 86400000);

  return (
    <div style={{ marginTop: 22 }}>
      {compras.length > 0 && (
        <div className="card" style={{ padding: "12px 15px", marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>Compraste en {etiqMesLargo(mkHoy)}</div>
            <div className="num" style={{ fontSize: 15, fontWeight: 640 }}>{corta(totCompras)}</div>
          </div>
          <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 3 }}>
            {compras.length} compras por fecha de compra. Con tarjeta, se pagan cuando vence cada resumen.
          </div>
        </div>
      )}
      {dobles.map(({ m, mk, cs }) => (
        <div key={m.id + mk} className="card" style={{ padding: "12px 15px", marginBottom: 10,
              background: "#FFF6E5", borderColor: "#F0DDB4" }}>
          <div style={{ fontSize: 13.5, fontWeight: 600 }}>
            {m.nombre}: {cs.length} resúmenes vencen en {etiqMesLargo(mk)}
          </div>
          <div style={{ fontSize: 11.5, color: T.suave, marginTop: 3 }}>
            Vencen el {cs.map((c) => fmtD(c.vto)).join(" y el ")}. Ese mes pagás dos veces y el siguiente, ninguna.
          </div>
        </div>
      ))}
      {prox.length > 0 && <div style={{ fontSize: 15.5, fontWeight: 620, marginBottom: 9 }}>Próximos vencimientos</div>}
      {prox.length > 0 && <div className="card" style={{ overflow: "hidden" }}>
        {prox.map(({ m, c }, i) => {
          const d = dias(c.vto);
          const urgente = d <= 7;
          return (
            <div key={m.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "12px 15px", borderTop: i ? `1px solid ${T.linea}` : "none" }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 560 }}>{m.nombre}</div>
                <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 2 }}>
                  {/* El ciclo puede estar todavía abierto: no digamos que cerró si no cerró */}
                  {c.cierre <= hoy ? "cerró el " : "cierra el "}
                  {c.cierre.split("-").reverse().slice(0, 2).join("/")}
                  {c.cierre > hoy ? " · todavía podés sumar compras" : ""}
                  {c.estimado ? " · fecha estimada" : ""}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="num" style={{ fontSize: 14, fontWeight: 600,
                      color: urgente ? T.rojo : T.tinta }}>
                  {c.vto.split("-").reverse().slice(0, 2).join("/")}
                </div>
                <div style={{ fontSize: 11.5, color: urgente ? T.rojo : T.tenue, marginTop: 2 }}>
                  {d === 0 ? "vence hoy" : d === 1 ? "mañana" : `en ${d} días`}
                </div>
              </div>
            </div>
          );
        })}
      </div>}
    </div>
  );
}

/* ===================== PANEL DEL SUELDO ===================== */
// Responde una sola pregunta: cuánto puedo gastar hasta el próximo sueldo.
// La regla del período es la pieza central: del día que cobraste al día antes del próximo
// cobro, con los vencimientos clavados en su fecha.
const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function rangoDelPeriodo(mk, diaCobro) {
  const dc = Math.min(28, Math.max(1, Math.round(+diaCobro || 28)));
  const ant = sumaMes(mk, -1);
  const ini = `${ant}-${String(dc).padStart(2, "0")}`;
  const fin = sumaDias(`${mk}-${String(dc).padStart(2, "0")}`, -1);
  return { ini, fin };
}

function ReglaSueldo({ ini, fin, hoy, marcas }) {
  const W = 340, H = 74, x0 = 8, x1 = W - 8, yL = 40;
  const t = (iso) => new Date(iso + "T12:00:00").getTime();
  const total = Math.max(1, t(fin) - t(ini));
  const x = (iso) => x0 + ((Math.min(Math.max(t(iso), t(ini)), t(fin)) - t(ini)) / total) * (x1 - x0);
  const xh = x(hoy);
  // Vencimientos del mismo día van juntos en una sola marca
  const porDia = {};
  marcas.forEach((m) => { (porDia[m.fecha] = porDia[m.fecha] || []).push(m); });
  const dias = Object.keys(porDia).sort();
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img"
         aria-label={`Período del ${ddmm(ini)} al ${ddmm(fin)}. Vencimientos: ${dias.map((d) => ddmm(d)).join(", ")}`}>
      <line x1={x0} y1={yL} x2={x1} y2={yL} stroke="rgba(234,240,236,.22)" strokeWidth="6" strokeLinecap="round" />
      <line x1={x0} y1={yL} x2={xh} y2={yL} stroke="#7FD6A8" strokeWidth="6" strokeLinecap="round" />
      {dias.map((d, i) => {
        const xm = x(d), pasado = d < hoy;
        const ms = porDia[d];
        const arriba = i % 2 === 0;
        const etiqueta = ms.map((m) => m.corto).join(" + ");
        return (
          <g key={d} opacity={pasado ? 0.45 : 1}>
            <line x1={xm} y1={yL - 9} x2={xm} y2={yL + 9} stroke="#EAF0EC" strokeWidth="1.5" />
            <text x={Math.min(x1 - 2, Math.max(x0 + 2, xm))} y={arriba ? yL - 15 : yL + 23}
                  textAnchor={xm < 40 ? "start" : xm > W - 40 ? "end" : "middle"}
                  fontSize="10.5" fill="#EAF0EC" fontWeight="600">{etiqueta}</text>
            <text x={Math.min(x1 - 2, Math.max(x0 + 2, xm))} y={arriba ? yL - 27 : yL + 35}
                  textAnchor={xm < 40 ? "start" : xm > W - 40 ? "end" : "middle"}
                  fontSize="9.5" fill="rgba(234,240,236,.6)">{ddmm(d)}</text>
          </g>
        );
      })}
      <circle cx={xh} cy={yL} r="7.5" fill="#0E2B25" stroke="#7FD6A8" strokeWidth="3" />
      <text x={x0} y={H - 1} fontSize="9.5" fill="rgba(234,240,236,.5)">{ddmm(ini)}</text>
      <text x={x1} y={H - 1} fontSize="9.5" fill="rgba(234,240,236,.5)" textAnchor="end">{ddmm(fin)}</text>
    </svg>
  );
}

// Resúmenes de tarjeta que vencieron (y la app ya da por pagados) desde el último "Ajustar con el banco".
// Esa plata salió de la cuenta por la tarjeta: al ajustar no son gastos sin anotar.
function resumenesPagadosDesde(mes, medios, mesAct, desde) {
  if (!mes || !desde) return [];
  const por = {};
  (mes.items || []).forEach((x) => {
    if (x.autoPagado && x.mv && x.mv.medio) por[x.mv.medio] = (por[x.mv.medio] || 0) + (+x.base || 0);
  });
  return (medios || []).filter((m) => por[m.id] > 0).map((m) => {
    const vto = ciclosDe(m).map((c) => c && c.vto).filter((v) => v && periodoDe(v) === mesAct).sort().pop();
    return vto && vto >= desde ? { id: m.id, corto: m.corto || m.nombre, monto: Math.round(por[m.id]), vto } : null;
  }).filter(Boolean);
}

// Meta de ahorro (por ejemplo, el auto): junta los dólares guardados y dice cuándo llegás
// con lo que tenés programado comprar por mes. No toca la proyección: solo la lee.
function estadoMeta(meta, cfg, filas) {
  const tc = +cfg.tc || 0;
  const objetivo = Math.max(0, +meta.objetivo || 0);
  const tengoUsd = +cfg.reservasUsd || 0;
  const tengo = Math.round(tengoUsd * tc);
  const falta = Math.max(0, objetivo - tengo);
  // Mes en que la proyección alcanza la meta; si no llega en lo proyectado, se estira con el ritmo del final
  let llega = null;
  const f0 = (filas || []).find((f) => (f.reservasUsd || 0) * tc >= objetivo);
  const ritmoUsd = (filas || []).length ? filas.reduce((a, f) => a + (f.usdComprados || 0), 0) / filas.length : 0;
  if (falta <= 0) llega = "ya";
  else if (f0) llega = f0.mk;
  else if (ritmoUsd > 0 && filas.length) {
    const fin = filas[filas.length - 1];
    const meses = Math.ceil((objetivo / tc - (fin.reservasUsd || 0)) / ritmoUsd);
    if (meses > 0 && meses <= 120) llega = sumaMes(fin.mk, meses);
  }
  return { objetivo, tengo, tengoUsd, falta, pct: objetivo > 0 ? Math.min(1, tengo / objetivo) : 0,
           llega, ritmo: Math.round(ritmoUsd * tc), ritmoUsd };
}

function MetaAhorro({ cfg, setCfg, filas, onProgramar }) {
  const meta = cfg.meta || null;
  const [edit, setEdit] = useState(false);
  const [nom, setNom] = useState(meta ? meta.nombre : "");
  const [obj, setObj] = useState(meta ? String(meta.objetivo) : "");
  const guardar = () => {
    const o = parseInt(String(obj).replace(/[^\d]/g, "") || "0", 10);
    if (!(o > 0)) return;
    setCfg({ ...cfg, meta: { nombre: nom.trim() || "Mi meta", objetivo: o } });
    setEdit(false);
  };
  if (!meta && !edit) {
    return (
      <button onClick={() => setEdit(true)} className="card"
        style={{ width: "100%", padding: "13px 15px", marginTop: 12, textAlign: "left", borderStyle: "dashed" }}>
        <div style={{ fontSize: 14, fontWeight: 620 }}>Ponerte una meta de ahorro</div>
        <div style={{ fontSize: 12.5, color: T.suave, marginTop: 3 }}>Por ejemplo, el auto: ves cuánto llevás y cuándo llegás.</div>
      </button>
    );
  }
  if (edit) {
    return (
      <div className="card" style={{ padding: 15, marginTop: 12 }}>
        <div style={{ fontSize: 14, fontWeight: 620 }}>Meta de ahorro</div>
        <div className="lbl" style={{ marginTop: 10 }}>Para qué</div>
        <input className="inp" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ej: Territory" />
        <div className="lbl" style={{ marginTop: 10 }}>Cuánto necesitás, en pesos</div>
        <input className="inp num" inputMode="numeric" value={obj}
          onChange={(e) => setObj(e.target.value.replace(/[^\d]/g, ""))} placeholder="10000000" />
        <div style={{ fontSize: 12, color: T.tenue, marginTop: 6, lineHeight: 1.5 }}>
          Cuenta los dólares que tenés guardados (Ajustes) y los que vayas comprando.
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button className="btn" style={{ flex: 1 }} onClick={guardar}>Guardar</button>
          <button className="chip sm" onClick={() => setEdit(false)}>Cancelar</button>
          {meta && <button className="chip sm" style={{ color: T.rojo }}
            onClick={() => { setCfg({ ...cfg, meta: null }); setEdit(false); }}>Quitar</button>}
        </div>
      </div>
    );
  }
  const e = estadoMeta(meta, cfg, filas);
  return (
    <div className="cima" style={{ padding: "15px 17px", marginTop: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 12, opacity: 0.7, letterSpacing: ".03em", textTransform: "uppercase" }}>Meta · {meta.nombre}</span>
        <button onClick={() => { setNom(meta.nombre); setObj(String(meta.objetivo)); setEdit(true); }}
          style={{ fontSize: 12, color: "#9FE0BD", fontWeight: 600 }}>Editar</button>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 6 }}>
        <span className="plata" style={{ fontSize: 28 }}>{corta(e.tengo)}</span>
        <span style={{ fontSize: 13, opacity: 0.7 }}>de {corta(e.objetivo)}</span>
      </div>
      <div style={{ height: 8, borderRadius: 5, background: "rgba(255,255,255,.14)", overflow: "hidden", margin: "10px 0 8px" }}>
        <div style={{ width: `${Math.max(2, Math.round(e.pct * 100))}%`, height: "100%", background: "#7FD3A6" }} />
      </div>
      <div style={{ fontSize: 12.5, opacity: 0.85 }}>
        U$S {Math.round(e.tengoUsd).toLocaleString("es-AR")} guardados, a {plata(cfg.tc)}
        {e.falta > 0 ? ` · faltan ${corta(e.falta)}` : ""}
      </div>
      <div style={{ fontSize: 13.5, marginTop: 9, lineHeight: 1.5 }}>
        {e.llega === "ya" ? <b>¡Llegaste a la meta!</b>
          : e.llega ? <>Comprando {corta(e.ritmo)} por mes en dólares, llegás en <b>{etiqMesLargo(e.llega)}</b>.</>
          : <>Todavía no tenés programado cuánto ahorrar por mes.</>}
      </div>
      {e.llega !== "ya" && onProgramar && (
        <button onClick={onProgramar}
          style={{ marginTop: 11, width: "100%", padding: "10px 0", borderRadius: 11, background: "rgba(255,255,255,.12)",
                   color: "#EAF0EC", fontSize: 13.5, fontWeight: 620 }}>
          {e.ritmoUsd > 0 ? "Sumar otra compra de dólares" : "Programar el ahorro de cada mes"}
        </button>
      )}
    </div>
  );
}

// ---------- Hoy: moverse entre sueldos ----------
// Nombre corto del período para los botones ‹ oct / dic ›
const cortoSueldo = (mk) => MESN[+(DIA_CORTE ? sumaMes(mk, -1) : mk).slice(5, 7) - 1];
const nombreSueldoMay = (mk) => { const t = nombreSueldo(mk); return t.charAt(0).toUpperCase() + t.slice(1); };
const COLORES_MEDIO = ["#C8102E", "#B0721A", "#1E2A5A", "#2E7D8C", "#7A5BA6", "#4E8A3E", "#8C5A3C"];
const DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const diaYFecha = (iso) => `${DIAS_CORTOS[new Date(iso + "T12:00:00").getDay()]} ${+iso.slice(8, 10)}/${+iso.slice(5, 7)}`;

function NavSueldo({ mk, diaCobro, antes, despues, estado, onCambiar, onLista }) {
  const { ini, fin } = rangoDelPeriodo(mk, diaCobro);
  const boton = (dest, txt, label) => (dest ? (
    <button onClick={() => onCambiar(dest)} aria-label={label}
      style={{ minHeight: 44, minWidth: 58, padding: "0 12px", borderRadius: 22, background: "rgba(255,255,255,.12)",
               color: "#EAF0EC", fontSize: 13.5, fontWeight: 600, whiteSpace: "nowrap" }}>{txt}</button>
  ) : <span style={{ minWidth: 58 }} />);
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
      {boton(antes, `‹ ${antes ? cortoSueldo(antes) : ""}`, antes ? `Ver el ${nombreSueldo(antes)}` : "")}
      <button onClick={onLista} aria-label="Elegir sueldo"
        style={{ flex: 1, minWidth: 0, minHeight: 44, textAlign: "center", color: "#EAF0EC" }}>
        <div style={{ fontSize: 16.5, fontWeight: 650 }}>{nombreSueldoMay(mk)} <span style={{ fontSize: 11, opacity: 0.7 }}>▼</span></div>
        <div style={{ fontSize: 12.5, color: "rgba(234,240,236,.72)", marginTop: 1 }}>
          {ddmm(ini)} → {ddmm(fin)}{estado ? ` · ${estado}` : ""}
        </div>
      </button>
      {boton(despues, `${despues ? cortoSueldo(despues) : ""} ›`, despues ? `Ver el ${nombreSueldo(despues)}` : "")}
    </div>
  );
}

// Un sueldo que no es el de hoy: los que vienen dicen con cuánto llegás; los que pasaron, cuánto sobró
// Cada sueldo tiene dos números y se llaman siempre igual:
// "para gastar" = lo que podés gastar en ese sueldo (lo que te sobra + tu día a día estimado en efectivo)
// "te sobra"    = lo que queda al final si gastás ese estimado (el saldo del período)
function estimadoDiaADia(f) {
  if (!f) return 0;
  return f.items.filter((x) => esEstimacion(x.mv) && x.monto > 0 && !x.ingreso && !x.devolucion
    && (x.mv.medio || "efectivo") === "efectivo").reduce((a, x) => a + x.monto, 0);
}
function diasDelPeriodo(mk, diaCobro) {
  const { ini, fin } = rangoDelPeriodo(mk, diaCobro);
  return Math.max(1, Math.round((new Date(fin + "T12:00:00") - new Date(ini + "T12:00:00")) / 86400000) + 1);
}

function ResumenSueldo({ f, nav, cerrado, inicio, diaCobro, medios, cfg }) {
  const suave = "rgba(234,240,236,.68)";
  const [verDesglose, setVerDesglose] = useState(false);
  const { fin } = rangoDelPeriodo(f.mk, diaCobro);
  const chip = { fontSize: 13, padding: "6px 10px", borderRadius: 999, background: "rgba(255,255,255,.09)", color: "#EAF0EC" };
  return (
    <div className="cima sube" style={{ padding: "16px 16px 18px" }}>
      {nav}
      {cerrado ? (
        <>
          <div style={{ fontSize: 13, color: suave, marginTop: 16 }}>Salió en ese sueldo</div>
          <div className="plata hero" style={{ color: "#FFFFFF", marginTop: 2 }}>{plata(f.egresos)}</div>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 8 }}>
            <span className="num" style={chip}>Entró {corta(f.ingresos)}</span>
          </div>
          <div style={{ fontSize: 12, color: suave, marginTop: 9, lineHeight: 1.5 }}>
            Ya pasó. Es según lo que tenés cargado: lo que no anotaste no figura.</div>
        </>
      ) : (
        <>
          {(() => {
            const est = estimadoDiaADia(f);
            const para = Math.round(f.saldo + est);
            const dias = diasDelPeriodo(f.mk, diaCobro);
            return (
              <>
                <div style={{ fontSize: 13, color: suave, marginTop: 16 }}>Para gastar en este sueldo</div>
                <div className="plata hero" style={{ color: para < 0 ? "#F0A896" : "#FFFFFF", marginTop: 2 }}>{plata(para)}</div>
                <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 8 }}>
                  {para > 0 && (
                    <span className="num" style={{ ...chip, background: "rgba(143,211,176,.18)", color: "#BFE8D2" }}>
                      <b>{plata(Math.floor(para / dias))}</b> por día</span>
                  )}
                  <span className="num" style={chip}>Te sobra {corta(f.saldo)}</span>
                  {medios && (
                    <button onClick={() => setVerDesglose(true)}
                      style={{ ...chip, background: "rgba(255,255,255,.16)", color: "#FFFFFF", fontWeight: 620 }}>¿De dónde sale? ›</button>
                  )}
                </div>
                {verDesglose && (
                  <DesgloseSueldo f={f} inicio={inicio} actual={false} medios={medios} cfg={cfg || {}} fin={fin}
                    onCerrar={() => setVerDesglose(false)} />
                )}
                {est > 0 && (
                  <div className="num" style={{ fontSize: 12.5, color: suave, marginTop: 10, lineHeight: 1.5 }}>
                    Ya incluye tu día a día estimado ({plata(est)}).
                  </div>
                )}
              </>
            );
          })()}
        </>
      )}
    </div>
  );
}

// Una tarjeta: el resumen que pagás en ese sueldo, sus fechas y lo que ya va al próximo
function TarjetaDetalle({ medio, f, filas, mesAct, onPagarVarios, onImportar, onCerrar, color }) {
  const hoy = hoyISO();
  const cs = ciclosDe(medio).filter((c) => c && c.cierre && c.vto);
  const i = cs.findIndex((c) => periodoDe(c.vto) === f.mk);
  const c = i >= 0 ? cs[i] : null;
  const previo = i > 0 ? cs[i - 1] : null;
  const prox = c ? (cs[i + 1] || siguienteCiclo(c)) : null;
  const items = f.items.filter((x) => (x.mv.medio || "efectivo") === medio.id && x.monto > 0 && !x.ingreso && !x.devolucion && !x.deuda)
    .sort((a, b) => b.monto - a.monto);
  const lista = items.filter((x) => !x.soloDeuda && !x.ahorro).map((x) => ({ id: x.mv.id, pesos: x.monto }));
  const total = f.porMedio[medio.id] || 0;
  const reint = f.items.filter((x) => x.devolucion && x.monto > 0 && (x.mv.medio || "efectivo") === medio.id);
  const pagada = c && f.mk === mesAct && c.vto < hoy;
  const fProx = prox ? filas.find((x) => x.mk === periodoDe(prox.vto)) : null;
  const itProx = fProx ? fProx.items.filter((x) => (x.mv.medio || "efectivo") === medio.id && x.monto > 0
    && !x.ingreso && !x.devolucion && !x.deuda) : [];
  const totProx = fProx ? fProx.porMedio[medio.id] || 0 : 0;
  const fijos = itProx.filter((x) => x.mv.recurrente).reduce((a, x) => a + x.monto, 0);
  const cuotas = itProx.filter((x) => !x.mv.recurrente && (+x.mv.cuotas || 1) > 1).reduce((a, x) => a + x.monto, 0);
  const compras = Math.max(0, totProx - fijos - cuotas);
  const hoyCiclo = cicloParaFecha(medio, hoy);
  const dd = (iso) => `${+iso.slice(8, 10)}/${+iso.slice(5, 7)}`;
  const caja = { background: T.card, borderRadius: 14, padding: "10px 12px" };
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 95, background: T.papel, overflowY: "auto" }}>
      <div style={{ maxWidth: 470, margin: "0 auto", padding: "8px 16px calc(24px + env(safe-area-inset-bottom, 0px))" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <button onClick={onCerrar} aria-label="Volver" style={{ minWidth: 44, minHeight: 44, fontSize: 26, color: T.tinta, textAlign: "left" }}>‹</button>
          <span style={{ fontSize: 18, fontWeight: 700 }}>{medio.nombre || medio.corto}</span>
        </div>
        <div style={{ marginTop: 6, padding: 18, borderRadius: 18, background: color || T.tinta, color: "#fff" }}>
          <div style={{ fontSize: 13, opacity: 0.88 }}>{c ? `Resumen que ${pagada ? "pagaste" : "pagás"} el ${diaYFecha(c.vto)}` : "Lo que pagás en ese sueldo"}</div>
          <div className="plata" style={{ fontSize: 34, marginTop: 2 }}>{plata(total)}</div>
          <div style={{ fontSize: 13, opacity: 0.9, marginTop: 4 }}>
            {c && previo ? `Compras del ${dd(sumaDias(previo.cierre, 1))} al ${dd(c.cierre)} · ` : ""}sale del {nombreSueldo(f.mk)}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            {f.mk === mesAct && !pagada && lista.length > 0 && onPagarVarios && (
              <button onClick={() => {
                const tot = lista.reduce((a, x) => a + x.pesos, 0);
                if (window.confirm(`¿Ya pagaste el resumen de ${medio.nombre}? Descuento ${plata(tot)} de tu caja (lo podés deshacer).`)) {
                  onPagarVarios(f.mk, lista, medio.nombre); onCerrar();
                }
              }} style={{ flex: 1, minHeight: 44, borderRadius: 12, background: "#fff", color: T.tinta, fontWeight: 650, fontSize: 14 }}>Ya lo pagué</button>
            )}
            {onImportar && (
              <button onClick={onImportar}
                style={{ flex: 1, minHeight: 44, borderRadius: 12, border: "1px solid rgba(255,255,255,.55)", color: "#fff", fontWeight: 600, fontSize: 14 }}>
                Importar PDF</button>
            )}
          </div>
        </div>

        {c && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 12 }}>
            <div style={caja}><div style={{ fontSize: 11.5, color: T.suave }}>{c.cierre < hoy ? "Cerró" : "Cierra"}</div><div className="num" style={{ fontSize: 15, fontWeight: 650 }}>{dd(c.cierre)}</div></div>
            <div style={caja}><div style={{ fontSize: 11.5, color: T.suave }}>Próximo cierre</div><div className="num" style={{ fontSize: 15, fontWeight: 650 }}>{prox ? dd(prox.cierre) : "—"}</div></div>
            <div style={caja}><div style={{ fontSize: 11.5, color: T.suave }}>Próximo vto.</div><div className="num" style={{ fontSize: 15, fontWeight: 650 }}>{prox ? dd(prox.vto) : "—"}</div></div>
          </div>
        )}
        {c && c.estimado && <div style={{ fontSize: 12, color: T.suave, marginTop: 6 }}>Fechas estimadas: confirmalas con el resumen.</div>}

        {fProx && totProx > 0 && (
          <div className="card" style={{ padding: "13px 15px", marginTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
              <span style={{ fontSize: 15, fontWeight: 650 }}>Lo que ya va al próximo</span>
              <span className="num" style={{ fontSize: 14, fontWeight: 650 }}>{plata(totProx)}</span>
            </div>
            {hoyCiclo && (
              <div style={{ fontSize: 12.5, color: T.suave, marginTop: 4, lineHeight: 1.45 }}>
                Si comprás hoy con esta tarjeta, lo pagás el {dd(hoyCiclo.vto)} con el {nombreSueldo(periodoDe(hoyCiclo.vto))}.
              </div>
            )}
            <div style={{ height: 10, borderRadius: 5, background: T.papel, display: "flex", overflow: "hidden", marginTop: 10 }}>
              <span style={{ width: `${(fijos / totProx) * 100}%`, background: T.tinta }} />
              <span style={{ width: `${(cuotas / totProx) * 100}%`, background: "#8FC9AE" }} />
              <span style={{ width: `${(compras / totProx) * 100}%`, background: "#E0A93A" }} />
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8, fontSize: 12, color: T.suave }}>
              {fijos > 0 && <span><b style={{ color: T.tinta }}>■</b> Fijos {corta(fijos)}</span>}
              {cuotas > 0 && <span><b style={{ color: "#4F9C7A" }}>■</b> Cuotas {corta(cuotas)}</span>}
              {compras > 0 && <span><b style={{ color: "#B07A10" }}>■</b> Compras {corta(compras)}</span>}
            </div>
          </div>
        )}

        <div style={{ fontSize: 12.5, color: T.suave, fontWeight: 600, textTransform: "uppercase", letterSpacing: ".03em", margin: "16px 2px 6px" }}>
          En este resumen · {items.length}
        </div>
        <div className="card" style={{ overflow: "hidden" }}>
          {items.map((x, k) => (
            <div key={x.mv.id + k} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px",
                                            borderTop: k ? `1px solid ${T.linea}` : "none" }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.mv.detalle}</span>
                <span style={{ display: "block", fontSize: 12, color: T.suave }}>
                  {[(x.mv.fechaCompra || x.mv.fecha) ? dd(x.mv.fechaCompra || x.mv.fecha) : "", x.mv.recurrente ? "fijo" : "",
                    x.cuota && (+x.mv.cuotas || 1) > 1 ? `cuota ${x.cuota}/${x.mv.cuotas}` : "", x.estimado ? "estimado" : "", x.mv.persona ? `con ${x.mv.persona}` : ""].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="num" style={{ fontSize: 14, fontWeight: 600 }}>{plata(x.monto)}</span>
            </div>
          ))}
          {!items.length && <div style={{ padding: 14, fontSize: 13, color: T.suave }}>No hay gastos cargados en este resumen.</div>}
        </div>
        {reint.length > 0 && (
          <>
            <div style={{ fontSize: 12.5, color: T.suave, fontWeight: 600, textTransform: "uppercase", letterSpacing: ".03em", margin: "16px 2px 6px" }}>
              Reintegros · {reint.length}
            </div>
            <div className="card" style={{ overflow: "hidden" }}>
              {reint.map((x, k) => (
                <div key={x.devKey + k} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderTop: k ? `1px solid ${T.linea}` : "none" }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 14, fontWeight: 600 }}>{x.mv.detalle}</span>
                    <span style={{ display: "block", fontSize: 12, color: T.suave }}>{x.aCaja ? "te lo devuelven a la cuenta" : "baja este resumen"}{x.mv.devPct ? ` · ${x.mv.devPct}%` : ""}</span>
                  </span>
                  <span className="num" style={{ fontSize: 14, fontWeight: 600, color: T.verde }}>{x.aCaja ? "+" : "−"}{plata(x.monto)}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Cómo sale la plata de un sueldo: efectivo/débito y cada tarjeta, con su vencimiento
function ComoSale({ f, medios, mesAct, onVerGastos, filas = [], onPagarVarios, onImportar, onDesmarcar }) {
  const [abierto, setAbierto] = useState(null);
  const [verPagadas, setVerPagadas] = useState(false);
  const [tarjeta, setTarjeta] = useState(null);
  if (!f) return null;
  const hoy = hoyISO();
  const gasto = (x) => x.monto > 0 && !x.ingreso && !x.devolucion && !x.deuda;
  const itemsDe = (id) => f.items.filter((x) => gasto(x) && (x.mv.medio || "efectivo") === id && (id !== "efectivo" || !x.soloDeuda))
    .sort((a, b) => b.monto - a.monto);
  const rows = [];
  const efItems = itemsDe("efectivo");
  const efvo = f.porMedio.efectivo || 0;
  if (efvo > 0) {
    const fijos = efItems.filter((x) => x.mv.recurrente).reduce((a, x) => a + x.monto, 0);
    const pasas = f.netos.filter((n) => n.neto < 0).reduce((a, n) => a - n.neto, 0);
    const partes = [fijos > 0 ? `fijos ${corta(fijos)}` : "", efvo - fijos - pasas > 1 ? `otros ${corta(efvo - fijos - pasas)}` : "",
                    pasas > 0 ? `a personas ${corta(pasas)}` : ""].filter(Boolean);
    rows.push({ id: "efectivo", nombre: "Efectivo y débito", sub: partes.join(" · ") || "de tu cuenta", monto: efvo,
                 color: T.verde, signo: true, items: efItems,
                 extra: f.netos.filter((n) => n.neto < 0).map((n) => ({ det: "Le pasás a " + n.persona, monto: -n.neto })) });
  }
  medios.filter((m) => m.id !== "efectivo").forEach((m, i) => {
    const monto = f.porMedio[m.id] || 0;
    // La marcaste pagada a mano: no desaparece, queda tachada con la opción de desmarcarla
    const marcados = f.items.filter((x) => (x.mv.medio || "efectivo") === m.id && x.saldado && !x.autoPagado
      && !x.ingreso && !x.devolucion && (x.base || 0) > 0);
    // Vencida en este sueldo: la doy por pagada (tu saldo ya la tiene descontada)
    const autos = f.items.filter((x) => (x.mv.medio || "efectivo") === m.id && x.autoPagado
      && !x.ingreso && !x.devolucion && (x.base || 0) > 0);
    if (monto <= 0 && !marcados.length && autos.length && f.mk === mesAct) {
      const cA = ciclosDe(m).find((x) => x.vto && periodoDe(x.vto) === f.mk);
      rows.push({ id: m.id, nombre: m.nombre || m.corto, color: COLORES_MEDIO[i % COLORES_MEDIO.length],
                  sub: cA ? `venció el ${ddmm(cA.vto)}` : "venció", monto: autos.reduce((a, x) => a + (x.base || 0), 0),
                  items: itemsDe(m.id), pagada: true, vto: cA ? cA.vto : "9" });
      return;
    }
    if (monto <= 0 && !marcados.length) return;
    const cs = ciclosDe(m);
    const c = cs.find((x) => x.vto && periodoDe(x.vto) === f.mk);
    const pagada = c && f.mk === mesAct && c.vto < hoy;
    const sub = c ? `${pagada ? "venció" : "vence"} ${diaYFecha(c.vto)}${c.cierre ? ` · ${c.cierre <= hoy ? "cerró" : "cierra"} ${+c.cierre.slice(8, 10)}/${+c.cierre.slice(5, 7)}` : ""}${c.estimado ? " · fecha estimada" : ""}`
      : "sin fecha cargada";
    const aMano = monto <= 0 && marcados.length > 0;
    rows.push({ id: m.id, nombre: m.nombre || m.corto, color: COLORES_MEDIO[i % COLORES_MEDIO.length],
                 sub: aMano ? "la marcaste como pagada" : sub,
                 monto: aMano ? marcados.reduce((a, x) => a + (x.base || 0), 0) : monto,
                 items: itemsDe(m.id), pagada: pagada || aMano, vto: c ? c.vto : "9",
                 desmarcar: aMano && onDesmarcar && f.mk === mesAct ? () => {
                   if (window.confirm(`¿Desmarco ${m.nombre} como pagada? Vuelve a "falta pagar" y sumo ${plata(marcados.reduce((a, x) => a + (x.base || 0), 0))} a tu saldo. Si después de marcarla ajustaste con el banco, ajustá de nuevo.`))
                     onDesmarcar(f.mk, marcados.map((x) => x.mv.id), m.nombre);
                 } : null });
  });
  if (!rows.length) return null;
  const [ef, ...tarj] = rows[0].id === "efectivo" ? rows : [null, ...rows];
  tarj.sort((a, b) => (a.vto < b.vto ? -1 : 1));
  const todas = ef ? [ef, ...tarj] : tarj;
  // Lo ya pagado no se queda en el medio: va abajo, plegado
  const orden = todas.filter((x) => !x.pagada);
  const pagadas = todas.filter((x) => x.pagada);
  const total = orden.reduce((a, x) => a + x.monto, 0);
  return (
    <div className="card" style={{ padding: "13px 15px 6px", marginTop: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
        <span style={{ fontSize: 15, fontWeight: 650 }}>Cómo sale la plata {f.mk === mesAct ? "este sueldo" : "ese sueldo"}</span>
        <span className="num" style={{ fontSize: 13, color: T.suave }}>{corta(total)}</span>
      </div>
      {orden.map((r, k) => {
        const open = abierto === r.id;
        return (
          <div key={r.id} style={{ borderTop: k ? `1px solid ${T.linea}` : "none", marginTop: k ? 0 : 6 }}>
            <button onClick={() => (r.id === "efectivo" ? setAbierto(open ? null : r.id) : setTarjeta(r))} aria-expanded={r.id === "efectivo" ? open : undefined}
              style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "10px 0", textAlign: "left" }}>
              <span aria-hidden="true" style={{ width: 34, height: 24, borderRadius: 5, background: r.color, flex: "none",
                display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 13, fontWeight: 700 }}>
                {r.signo ? "$" : ""}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.nombre}</span>
                <span style={{ display: "block", fontSize: 12, color: T.suave, marginTop: 1 }}>{r.sub}</span>
              </span>
              <span style={{ textAlign: "right" }}>
                <span className="num" style={{ display: "block", fontSize: 14.5, fontWeight: 650,
                  color: r.pagada ? T.suave : T.tinta, textDecoration: r.pagada ? "line-through" : "none" }}>{plata(r.monto)}</span>
                {r.pagada && <span style={{ display: "block", fontSize: 11, color: T.verde }}>pagada</span>}
              </span>
              <span aria-hidden="true" style={{ color: T.tenue, fontSize: 15, marginLeft: -2 }}>{r.id === "efectivo" ? (open ? "▾" : "▸") : "›"}</span>
            </button>
            {r.desmarcar && (
              <div style={{ padding: "0 0 10px 44px", marginTop: -4 }}>
                <button onClick={r.desmarcar} style={{ fontSize: 12.5, color: T.ambar, fontWeight: 600, minHeight: 32 }}>
                  No la pagué todavía · desmarcar</button>
              </div>
            )}
            {open && (
              <div style={{ padding: "0 0 10px 44px" }}>
                {[...r.items.map((x) => ({ det: x.mv.detalle + (x.cuota && (+x.mv.cuotas || 1) > 1 ? ` · ${x.cuota}/${x.mv.cuotas}` : ""), monto: x.monto, est: x.estimado })),
                  ...(r.extra || [])].slice(0, 40).map((x, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12.5, padding: "3px 0" }}>
                    <span style={{ color: T.suave, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {x.det}{x.est ? " (estimado)" : ""}</span>
                    <span className="num" style={{ flex: "none" }}>{plata(x.monto)}</span>
                  </div>
                ))}
                {r.items.length > 40 && <div style={{ fontSize: 12, color: T.tenue, paddingTop: 3 }}>y {r.items.length - 40} más</div>}
                {r.id === "efectivo" && onVerGastos && f.mk === mesAct && (
                  <button onClick={onVerGastos} style={{ fontSize: 12.5, color: T.ambar, fontWeight: 600, padding: "8px 0 2px" }}>
                    Ver lo que anotaste ›</button>
                )}
              </div>
            )}
          </div>
        );
      })}
      {!orden.length && <div style={{ fontSize: 13, color: T.suave, padding: "8px 0 10px" }}>No falta pagar nada.</div>}
      {pagadas.length > 0 && (
        <div style={{ borderTop: `1px solid ${T.linea}` }}>
          <button onClick={() => setVerPagadas(!verPagadas)} aria-expanded={verPagadas}
            style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", fontSize: 13, color: T.suave, textAlign: "left" }}>
            <span>Ya pagaste en este sueldo · {pagadas.length} {verPagadas ? "▾" : "▸"}</span>
            <span className="num">{corta(pagadas.reduce((a, x) => a + x.monto, 0))}</span>
          </button>
          {verPagadas && pagadas.map((r) => (
            <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 0 10px" }}>
              <span aria-hidden="true" style={{ width: 26, height: 18, borderRadius: 4, background: r.color, flex: "none", opacity: 0.6 }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 13.5, fontWeight: 600, color: T.suave }}>{r.nombre}</span>
                <span style={{ display: "block", fontSize: 12, color: T.tenue }}>{r.sub}</span>
                {r.desmarcar && (
                  <button onClick={r.desmarcar} style={{ fontSize: 12, color: T.ambar, fontWeight: 600, minHeight: 30 }}>No la pagué todavía · desmarcar</button>
                )}
              </span>
              <span className="num" style={{ fontSize: 13.5, color: T.suave, textDecoration: "line-through" }}>{plata(r.monto)}</span>
            </div>
          ))}
        </div>
      )}
      {tarjeta && (
        <TarjetaDetalle medio={medios.find((m) => m.id === tarjeta.id)} color={tarjeta.color} f={f} filas={filas} mesAct={mesAct}
          onPagarVarios={onPagarVarios} onImportar={onImportar ? () => { setTarjeta(null); onImportar(); } : null}
          onCerrar={() => setTarjeta(null)} />
      )}
    </div>
  );
}

// Con cuánto llegás a cada uno de los próximos sueldos
function ProximosSueldos({ filas, verMk, mesAct, onElegir }) {
  // El de hoy muestra lo mismo que "Libre para gastar": sin lo que falta confirmar
  const fs = filas.slice(0, 6).map((x) => (x.mk === mesAct ? { ...x, saldo: x.saldo - porConfirmarDe(x).total } : x));
  if (fs.length < 2) return null;
  const max = Math.max(...fs.map((x) => Math.abs(x.saldo)), 1);
  const peor = fs.reduce((a, b) => (b.saldo < a.saldo ? b : a));
  const nota = peor.saldo < 0
    ? { txt: `En el ${nombreSueldo(peor.mk)} te vas abajo de cero: te faltan ${corta(-peor.saldo)}.`, bg: T.rojoBg, c: T.rojo }
    : peor.mk !== fs[0].mk
      ? { txt: `El ${nombreSueldo(peor.mk)} es el más justo: te sobran ${corta(peor.saldo)}.`, bg: T.ambarBg, c: "#7A5200" }
      : null;
  return (
    <div className="card" style={{ padding: "13px 15px 14px", marginTop: 12 }}>
      <div style={{ fontSize: 15, fontWeight: 650 }}>Lo que te sobra en cada sueldo</div>
      <div style={{ fontSize: 12, color: T.suave, marginTop: 2 }}>Ya descontado tu día a día estimado de cada sueldo. "Hoy" es tu libre para gastar hasta que cobrés. Tocá uno para verlo.</div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${fs.length}, minmax(0, 1fr))`, gap: 7, alignItems: "end",
                    height: 104, marginTop: 10 }}>
        {fs.map((x) => {
          const h = Math.max(6, Math.round((Math.abs(x.saldo) / max) * 70));
          const color = x.saldo < 0 ? T.rojo : x.mk === peor.mk && nota ? "#E0A93A" : x.mk === mesAct ? T.verde : "#8FC9AE";
          return (
            <button key={x.mk} onClick={() => onElegir(x.mk)} aria-label={`${nombreSueldo(x.mk)}: te sobra ${plata(x.saldo)}`}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", gap: 4, height: "100%" }}>
              <span className="num" style={{ fontSize: 11.5, fontWeight: 650, color: x.saldo < 0 ? T.rojo : T.tinta, whiteSpace: "nowrap" }}>{corta(x.saldo)}</span>
              <span style={{ width: "100%", height: h, borderRadius: 6, background: color,
                             outline: x.mk === verMk ? `2px solid ${T.tinta}` : "none", outlineOffset: 2 }} />
            </button>
          );
        })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${fs.length}, minmax(0, 1fr))`, gap: 7, marginTop: 6 }}>
        {fs.map((x) => (
          <span key={x.mk} style={{ fontSize: 12, textAlign: "center", color: x.mk === verMk ? T.tinta : T.suave,
                                    fontWeight: x.mk === verMk ? 650 : 400 }}>{x.mk === mesAct ? "hoy" : cortoSueldo(x.mk)}</span>
        ))}
      </div>
      {nota && <div style={{ marginTop: 10, fontSize: 12.5, color: nota.c, background: nota.bg, borderRadius: 10, padding: "8px 10px", lineHeight: 1.45 }}>{nota.txt}</div>}
    </div>
  );
}

// Todos los sueldos en una lista, para saltar a uno lejano
function ListaSueldos({ todos, mesAct, verMk, diaCobro, onElegir, onCerrar }) {
  // Abre mostrando el sueldo de hoy (los que pasaron quedan arriba)
  useEffect(() => {
    const el = document.getElementById("sueldo-ahora");
    if (el) el.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div onClick={onCerrar} style={{ position: "fixed", inset: 0, background: "rgba(14,43,37,.45)", zIndex: 90,
                                      display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Tus sueldos"
        style={{ width: "100%", maxWidth: 470, maxHeight: "82vh", overflowY: "auto", background: T.papel,
                 borderRadius: "20px 20px 0 0", padding: "10px 16px calc(18px + env(safe-area-inset-bottom, 0px))" }}>
        <div style={{ width: 40, height: 5, borderRadius: 3, background: "#B7C2B4", margin: "0 auto 10px" }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 18, fontWeight: 700 }}>Tus sueldos</span>
          <button onClick={onCerrar} style={{ fontSize: 15, color: T.suave, minHeight: 44, padding: "0 4px" }}>Cerrar</button>
        </div>
        <div style={{ fontSize: 12.5, color: T.suave, lineHeight: 1.5, margin: "2px 0 12px" }}>
          Cada sueldo va del día que cobrás hasta el día antes del próximo cobro.
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
          {todos.map((f) => {
            const { ini, fin } = rangoDelPeriodo(f.mk, diaCobro);
            const pasado = idxMes(f.mk) < idxMes(mesAct);
            const ahora = f.mk === mesAct;
            const val = pasado ? f.egresos : f.saldo;
            return (
              <button key={f.mk} onClick={() => onElegir(f.mk)} id={ahora ? "sueldo-ahora" : undefined}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 14px", borderRadius: 14, textAlign: "left",
                         background: ahora ? T.tinta : pasado ? "#E4E9E1" : T.card, color: ahora ? "#F2F5F0" : T.tinta,
                         boxShadow: f.mk === verMk && !ahora ? `inset 0 0 0 2px ${T.tinta}` : "none" }}>
                <span style={{ flex: 1 }}>
                  <span style={{ display: "block", fontSize: 14.5, fontWeight: 620 }}>{nombreSueldoMay(f.mk)}{ahora ? " · ahora" : ""}</span>
                  <span style={{ display: "block", fontSize: 12, opacity: 0.8 }}>{ddmm(ini)} → {ddmm(fin)}{pasado ? " · cerrado" : ""}</span>
                </span>
                <span style={{ textAlign: "right" }}>
                  <span className="num" style={{ display: "block", fontSize: 14, fontWeight: 650,
                    color: ahora ? "#F2F5F0" : !pasado && val < 0 ? T.rojo : T.tinta }}>{corta(val)}</span>
                  <span style={{ display: "block", fontSize: 11, opacity: 0.8 }}>{pasado ? "salió" : "te sobra"}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// Cuánto podés gastar por día de la cuenta. El número del día se calcula con lo que tenías
// al arrancar hoy (sumando lo que ya gastaste hoy), así no se achica a medida que gastás.
// Si te pasás, el exceso sale de los días que quedan: "mañana" es lo que te queda por día desde mañana.
// Lo que todavía no entró y no es seguro (una venta, un reintegro, lo que te pasa alguien):
// no cuenta para lo que podés gastar hasta que lo marcás. El sueldo y los fijos sí cuentan.
// Lo que viene del trabajo (sueldo, aguinaldo, bono) es seguro aunque no sea fijo
const ES_COBRO_SEGURO = /sueldo|aguinaldo|\bsac\b|bono|haberes/i;

function porConfirmarDe(mes) {
  if (!mes) return { total: 0, lista: [] };
  const lista = [
    ...mes.items.filter((x) => x.ingreso && x.monto > 0 && !x.mv.recurrente && !x.mv.apartado && !x.devolucion
      && !ES_COBRO_SEGURO.test(x.mv.detalle || "")),
    ...mes.items.filter((x) => x.devolucion && x.aCaja && x.monto > 0),
  ];
  const personas = (mes.netos || []).filter((n) => n.neto > 0).reduce((a, n) => a + n.neto, 0);
  return { total: lista.reduce((a, x) => a + x.monto, 0) + personas, lista };
}

function ritmoDelDia(cfg, mes, mesAct) {
  const hoy = hoyISO();
  const { fin } = rangoDelPeriodo(mesAct, cfg.diaCobro);
  const egresos = mes ? mes.egresos : 0;
  const ingresos = mes ? mes.ingresos : 0;
  const libre = (cfg.saldoHoy || 0) - egresos + ingresos - porConfirmarDe(mes).total;
  const diasQuedan = Math.max(1, Math.round((new Date(fin + "T12:00:00") - new Date(hoy + "T12:00:00")) / 86400000) + 1);
  const gastadoHoy = (cfg.anotador || []).filter((g) => g.fecha === hoy && g.pagadoPor !== "otro"
      && (g.medio || "efectivo") === "efectivo" && !g.sinAnotar)
    .reduce((a, g) => a + (+g.monto || 0), 0);
  const porDia = Math.max(0, Math.floor((libre + gastadoHoy) / diasQuedan));
  const manana = diasQuedan > 1 ? Math.max(0, Math.floor(libre / (diasQuedan - 1))) : 0;
  return { libre, diasQuedan, gastadoHoy, porDia, manana, pasado: Math.max(0, gastadoHoy - porDia),
           queda: Math.max(0, porDia - gastadoHoy) };
}

// De dónde sale el número de un sueldo: lo que tenés + lo que falta entrar − lo que falta salir.
// En el sueldo en curso cada fila se marca ahí mismo; marcar algo no cambia el resultado, solo lo pasa a la cuenta.
function DesgloseSueldo({ f, inicio, actual, medios, cfg, fin, onAjustar, onPagarVarios, onLiquidar, onCerrar }) {
  const [abierta, setAbierta] = useState(null);
  const hoy = hoyISO();
  const mk = f.mk;
  const nombreMedio = (id) => { const m = medios.find((y) => y.id === id); return m ? (m.nombre || m.corto) : "Tarjeta"; };
  // Lo que entra
  const esConfirmar = (x) => x.devolucion || (!x.mv.recurrente && !x.mv.apartado && !ES_COBRO_SEGURO.test(x.mv.detalle || ""));
  const entraTodo = [
    ...f.items.filter((x) => x.ingreso && x.monto > 0).map((x) => ({ conf: esConfirmar(x),
      k: x.mv.id, txt: x.mv.detalle, sub: x.mv.apartado ? "sale del sobre" : (x.mv.fecha ? `el ${ddmm(String(x.mv.fecha).slice(0, 10))}` : ""),
      monto: x.monto, marcar: actual && onAjustar ? () => onAjustar(mk, x.mv.id, 0, { usd: 0, pesos: -x.monto }) : null, boton: "Ya entró" })),
    ...f.items.filter((x) => x.devolucion && x.aCaja && x.monto > 0).map((x) => ({ conf: true,
      k: x.devKey, txt: `Reintegro: ${x.mv.detalle}`, sub: `${nombreMedio(x.mv.medio)} · a tu cuenta`,
      monto: x.monto, marcar: actual && onAjustar ? () => onAjustar(mk, x.devKey, 0, { usd: 0, pesos: -x.monto }) : null, boton: "Ya entró" })),
    ...(f.netos || []).filter((n) => n.neto > 0).map((n) => ({ conf: true,
      k: "per|" + n.persona, txt: `Te pasa ${n.persona}`, sub: "lo compartido",
      monto: n.neto, marcar: actual && onLiquidar ? () => onLiquidar(mk, n.persona, (n.liquidado || 0) + n.neto) : null, boton: "Me lo pasó" })),
  ];
  // En el sueldo en curso, lo que no es seguro no cuenta hasta que lo marcás
  const entra = actual ? entraTodo.filter((x) => !x.conf) : entraTodo;
  const pendientes = actual ? entraTodo.filter((x) => x.conf) : [];
  const totPend = pendientes.reduce((a, x) => a + x.monto, 0);
  // Lo que sale
  const tarjetas = medios.filter((m) => m.id !== "efectivo" && (f.porMedio[m.id] || 0) > 0).map((m) => {
    const c = ciclosDe(m).find((x) => x.vto && periodoDe(x.vto) === mk && (!actual || x.vto >= hoy)) || ciclosDe(m).find((x) => x.vto && periodoDe(x.vto) === mk);
    const its = f.items.filter((x) => (x.mv.medio || "efectivo") === m.id && x.monto > 0 && !x.ingreso && !x.deuda && !(x.devolucion && x.aCaja))
      .sort((a, b) => b.monto - a.monto);
    const lista = its.filter((x) => !x.devolucion && !x.soloDeuda && !x.ahorro).map((x) => ({ id: x.mv.id, pesos: x.monto }));
    return { k: m.id, txt: m.nombre || m.corto, sub: c ? `vence el ${ddmm(c.vto)}` : "", monto: f.porMedio[m.id], fecha: c ? c.vto : "9", its,
             marcar: actual && onPagarVarios && lista.length ? () => onPagarVarios(mk, lista, m.nombre) : null, boton: "Pagada" };
  }).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const efvo = f.items.filter((x) => x.monto > 0 && !x.ingreso && !x.devolucion && !x.deuda && (x.mv.medio || "efectivo") === "efectivo")
    .sort((a, b) => b.monto - a.monto).map((x) => ({
      k: x.mv.id, txt: x.mv.apartado ? `Al sobre: ${x.mv.apartadoNombre || "apartado"}` : x.mv.detalle,
      sub: esEstimacion(x.mv) ? "estimado" : x.mv.recurrente ? "fijo" : (x.mv.fecha ? `el ${ddmm(String(x.mv.fecha).slice(0, 10))}` : ""),
      monto: x.monto, marcar: actual && onAjustar ? () => onAjustar(mk, x.mv.id, 0, { usd: x.ahorro ? (x.usd || 0) : 0, pesos: x.monto }) : null,
      boton: x.mv.apartado ? "Ya lo aparté" : "Pagado" }));
  const personas = (f.netos || []).filter((n) => n.neto < 0).map((n) => ({
    k: "per|" + n.persona, txt: `Le pasás a ${n.persona}`, sub: "lo compartido", monto: -n.neto,
    marcar: actual && onLiquidar ? () => onLiquidar(mk, n.persona, (n.liquidado || 0) + n.neto) : null, boton: "Se lo pasé" }));
  const sale = [...tarjetas, ...efvo, ...personas];
  const totEntra = f.ingresos - totPend, totSale = f.egresos;
  const resultado = Math.round(inicio + totEntra - totSale);
  const estim = actual ? 0 : estimadoDiaADia(f);
  const sumaE = entra.reduce((a, x) => a + x.monto, 0), sumaS = sale.reduce((a, x) => a + x.monto, 0);
  const otrosE = Math.round(totEntra - sumaE), otrosS = Math.round(totSale - sumaS);

  const fila = (x, signo) => {
    const open = abierta === x.k && x.its;
    return (
      <div key={x.k} style={{ borderTop: `1px solid ${T.linea}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 0", minHeight: 44 }}>
          <button onClick={() => x.its && setAbierta(open ? null : x.k)} style={{ flex: 1, minWidth: 0, textAlign: "left" }} aria-expanded={x.its ? !!open : undefined}>
            <span style={{ display: "block", fontSize: 14, fontWeight: 560 }}>{x.txt}{x.its ? <span style={{ color: T.tenue }}> {open ? "▾" : "▸"}</span> : null}</span>
            {x.sub && <span style={{ display: "block", fontSize: 12, color: T.suave, marginTop: 1 }}>{x.sub}</span>}
          </button>
          <span className="num" style={{ fontSize: 14, fontWeight: 620, color: signo > 0 ? T.verde : T.tinta, flex: "none" }}>{signo > 0 ? "+" : "−"}{plata(x.monto)}</span>
          {x.marcar && (
            <button onClick={x.marcar} style={{ flex: "none", fontSize: 11.5, fontWeight: 650, color: T.tinta, background: "#7FD6A8",
              borderRadius: 999, padding: "0 10px", minHeight: 30 }}>{x.boton} ✓</button>
          )}
        </div>
        {open && (
          <div style={{ margin: "0 0 10px", padding: "2px 11px", borderRadius: 11, background: "#F4F6F2" }}>
            {x.its.map((it, i) => (
              <div key={it.mv.id + i} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "7px 0",
                borderTop: i ? "1px solid #E4E8E2" : "none", fontSize: 12.5 }}>
                <span style={{ minWidth: 0 }}>{it.devolucion ? `Reintegro: ${it.mv.detalle}` : it.mv.detalle}
                  <span style={{ color: T.suave }}>{it.cuota && it.mv.cuotas > 1 ? ` · ${it.cuota}/${it.mv.cuotas}` : it.mv.recurrente ? " · fijo" : ""}</span></span>
                <span className="num" style={{ flex: "none", color: it.devolucion ? T.verde : T.tinta }}>{it.devolucion ? "−" : ""}{plata(it.monto)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };
  const bloque = (titulo, total, items, signo, otros) => (
    <div className="card" style={{ padding: "12px 15px 4px", marginTop: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontSize: 15, fontWeight: 650 }}>{titulo}</span>
        <span className="num" style={{ fontSize: 15, fontWeight: 650, color: signo > 0 ? T.verde : T.tinta }}>{signo > 0 ? "+" : "−"}{plata(total)}</span>
      </div>
      {actual && items.length > 0 && <div style={{ fontSize: 12, color: T.suave, marginTop: 2 }}>{signo > 0 ? "Seguro: el sueldo y los fijos. Cuando entre, marcalo." : "Todavía no pasó. Cuando pase, marcalo."}</div>}
      <div style={{ marginTop: 6 }}>
        {items.map((x) => fila(x, signo))}
        {Math.abs(otros) >= 1 && fila({ k: "otros" + signo, txt: "Otros ajustes", monto: Math.abs(otros) }, otros > 0 ? signo : -signo)}
        {!items.length && Math.abs(otros) < 1 && <div style={{ fontSize: 13, color: T.suave, padding: "6px 0 10px" }}>Nada.</div>}
      </div>
    </div>
  );
  const destino = typeof document !== "undefined" ? document.querySelector(".bz") || document.body : null;
  const vista = (
    <div style={{ position: "fixed", inset: 0, zIndex: 95, background: T.papel, color: T.tinta, overflowY: "auto", textAlign: "left" }}>
      <div style={{ maxWidth: 470, margin: "0 auto", padding: "8px 16px calc(28px + env(safe-area-inset-bottom, 0px))" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <button onClick={onCerrar} aria-label="Volver" style={{ minWidth: 44, minHeight: 44, fontSize: 26, color: T.tinta, textAlign: "left" }}>‹</button>
          <span style={{ fontSize: 18, fontWeight: 700 }}>De dónde sale · {nombreSueldo(mk)}</span>
        </div>
        <div className="card" style={{ padding: "12px 15px", marginTop: 4 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ fontSize: 15, fontWeight: 650 }}>{actual ? "En tu cuenta hoy" : "Arrancás con"}</span>
            <span className="num" style={{ fontSize: 15, fontWeight: 650 }}>{plata(inicio)}</span>
          </div>
          <div style={{ fontSize: 12, color: T.suave, marginTop: 2 }}>
            {actual ? (cfg.ultimoAjuste ? `Lo ajustaste con el banco el ${ddmm(cfg.ultimoAjuste)}; después lo mueven tus gastos anotados.` : "Ajustalo con el banco para que sea exacto.")
              : "Lo que te sobra del sueldo anterior."}
          </div>
        </div>
        {(!actual || entra.length > 0 || Math.abs(otrosE) >= 1) && bloque(actual ? "Falta entrar" : "Entra", totEntra, entra, 1, otrosE)}
        {actual && pendientes.length > 0 && (
          <div className="card" style={{ padding: "12px 15px 4px", marginTop: 12, borderStyle: "dashed" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontSize: 15, fontWeight: 650 }}>A confirmar</span>
              <span className="num" style={{ fontSize: 15, fontWeight: 650, color: T.suave }}>{plata(totPend)}</span>
            </div>
            <div style={{ fontSize: 12, color: T.suave, marginTop: 2 }}>No lo cuento hasta que lo marques. Si no va a pasar, cambiale la fecha o borralo.</div>
            <div style={{ marginTop: 6 }}>{pendientes.map((x) => fila(x, 1))}</div>
          </div>
        )}
        {bloque(actual ? "Falta salir" : "Sale", totSale, sale, -1, otrosS)}
        <div className="card" style={{ padding: "14px 15px", marginTop: 12, background: T.tinta, color: "#F2F5F0", borderColor: "transparent" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ fontSize: 15, fontWeight: 650 }}>{actual ? `Podés gastar hasta el ${ddmm(fin)}` : "Te sobra al final"}</span>
            <span className="num" style={{ fontSize: 20, fontWeight: 700 }}>{plata(resultado)}</span>
          </div>
          {!actual && estim > 0 && (
            <div className="num" style={{ fontSize: 12.5, opacity: 0.85, marginTop: 4 }}>
              Ya descontado tu día a día estimado ({plata(estim)}): para gastar tenés {plata(resultado + estim)}.
            </div>
          )}
          {actual && (
            <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 4, lineHeight: 1.45 }}>
              {totPend > 0 ? <>Si entra lo que falta confirmar: <b className="num">{plata(resultado + totPend)}</b>. </> : null}
              Marcar algo pagado o seguro como hecho no cambia este número: solo lo pasa a tu cuenta.
            </div>
          )}
        </div>
      </div>
    </div>
  );
  return destino ? createPortal(vista, destino) : vista;
}

function PanelSueldo({ cfg, setCfg, mes, mesAct, medios, movs, onVerGastos, nav, onAjustar, onPagarVarios, onLiquidar }) {
  const hoy = hoyISO();
  const { ini, fin } = rangoDelPeriodo(mesAct, cfg.diaCobro);
  const [ajustando, setAjustando] = useState(false);
  const [real, setReal] = useState("");
  const [abierto, setAbierto] = useState(null);   // "pagar" | "cobrar"
  const [verDesglose, setVerDesglose] = useState(false);

  const egresos = mes ? mes.egresos : 0;
  const ingresos = mes ? mes.ingresos : 0;
  const aConfirmar = porConfirmarDe(mes).total;
  const libre = (cfg.saldoHoy || 0) - egresos + ingresos - aConfirmar;
  const ritmo = ritmoDelDia(cfg, mes, mesAct);
  const { diasQuedan, porDia, gastadoHoy } = ritmo;

  // Lo que falta pagar, en el orden en que sale
  const pagos = [];
  if (mes) {
    medios.filter((m) => m.id !== "efectivo").forEach((m) => {
      const monto = mes.porMedio[m.id] || 0;
      if (monto <= 0) return;
      const c = ciclosDe(m).find((x) => x.vto && periodoDe(x.vto) === mesAct && x.vto >= hoy)
        || ciclosDe(m).find((x) => x.vto && periodoDe(x.vto) === mesAct);
      // Un toque: "ya pagué este resumen" (descuenta de la caja una vez; se puede deshacer)
      const lista = mes.items.filter((i) => (i.mv.medio || "efectivo") === m.id && !i.deuda && !i.soloDeuda && !i.ahorro
        && !i.devolucion && !i.ingreso && i.monto > 0).map((i) => ({ id: i.mv.id, pesos: i.monto }));
      const tot = lista.reduce((a, x) => a + x.pesos, 0);
      pagos.push({ id: m.id, nombre: m.nombre, corto: m.corto || m.nombre, monto, fecha: c ? c.vto : fin, tarjeta: true,
                   marcar: onPagarVarios && lista.length ? () => {
                     if (window.confirm(`¿Ya pagaste el resumen de ${m.nombre}? Descuento ${plata(tot)} de tu caja (lo podés deshacer).`))
                       onPagarVarios(mesAct, lista, m.nombre);
                   } : null });
    });
    const efvo = mes.items.filter((x) => x.monto > 0 && !x.ingreso && !x.devolucion && !x.deuda
      && (x.mv.medio || "efectivo") === "efectivo" && !x.mv.apartado);
    const totEf = mes.porMedio.efectivo || 0;   // ya incluye lo que le pasás a otras personas
    if (totEf > 0) pagos.push({ id: "efectivo", nombre: "Efectivo y débito", corto: "Efvo", monto: totEf,
                                fecha: null, detalle: [
                                  ...efvo.map((x) => [x.mv.detalle, x.monto, onAjustar ? () => onAjustar(mesAct, x.mv.id, 0, {
                                    usd: x.ahorro ? (x.usd || 0) : 0, pesos: x.monto }) : null, x.ahorro ? "Hecha" : "Pagado"]),
                                  ...mes.netos.filter((n) => n.neto < 0).map((n) => ["Le pasás a " + n.persona, -n.neto,
                                    onLiquidar ? () => onLiquidar(mesAct, n.persona, (n.liquidado || 0) + n.neto) : null, "Se lo pasé"])] });
  }
  pagos.sort((a, b) => (a.fecha || "9") < (b.fecha || "9") ? -1 : 1);
  const marcas = pagos.filter((p) => p.tarjeta && p.fecha >= ini && p.fecha <= fin);
  const cobros = mes ? [
    ...mes.items.filter((x) => x.ingreso && x.monto > 0 && !x.mv.apartado).map((x) => [x.mv.detalle, x.monto,
      onAjustar ? () => onAjustar(mesAct, x.mv.id, 0, { usd: 0, pesos: -x.monto }) : null, "Cobrado"]),
    ...mes.items.filter((x) => x.devolucion && x.aCaja && x.monto > 0).map((x) => ["Reintegro: " + x.mv.detalle, x.monto,
      onAjustar ? () => onAjustar(mesAct, x.devKey, 0, { usd: 0, pesos: -x.monto }) : null, "Cobrado"]),
    ...mes.netos.filter((n) => n.neto > 0).map((n) => ["Te pasa " + n.persona, n.neto,
      onLiquidar ? () => onLiquidar(mesAct, n.persona, (n.liquidado || 0) + n.neto) : null, "Me lo pasó"]),
  ] : [];
  // Botón chico para marcar al toque, al lado de cada cosa que falta
  const marca = (fn, txt) => (fn ? (
    <button onClick={fn}
      style={{ flex: "none", fontSize: 12, fontWeight: 650, color: T.tinta, background: "#7FD6A8", borderRadius: 999,
               padding: "0 11px", minHeight: 30 }}>{txt} ✓</button>
  ) : null);

  // Lo anotado en este sueldo
  const anot = (cfg.anotador || []).filter((g) => g.fecha >= ini && g.fecha <= fin);
  const gastado = anot.reduce((a, g) => a + (g.pagadoPor === "otro" ? 0 : +g.monto || 0), 0);
  const conTarjeta = anot.filter((g) => g.medio && g.medio !== "efectivo" && g.pagadoPor !== "otro")
    .reduce((a, g) => a + (+g.monto || 0), 0);

  const ultimo = cfg.ultimoAjuste;
  const diasSinAjustar = ultimo ? Math.round((new Date(hoy + "T12:00:00") - new Date(ultimo + "T12:00:00")) / 86400000) : null;

  const pagadas = resumenesPagadosDesde(mes, medios, mesAct, cfg.ultimoAjuste);
  const yaPagado = pagadas.reduce((a, p) => a + p.monto, 0);
  const esperado = (cfg.saldoHoy || 0) - yaPagado;   // lo que debería haber en la cuenta
  const confirmarAjuste = () => {
    const r = parseInt(String(real).replace(/[^\d-]/g, "") || "", 10);
    if (!isFinite(r)) return;
    const dif = Math.round(esperado - r);
    const lista = cfg.anotador || [];
    const nuevo = dif > 0 ? [...lista, { id: "a" + Date.now(), fecha: hoy, monto: dif, detalle: "Gastos sin anotar",
      medio: "efectivo", categoria: "Otros", catManual: true, sinAnotar: true }] : lista;
    setCfg({ ...cfg, saldoHoy: r, ultimoAjuste: hoy, anotador: nuevo });
    setAjustando(false); setReal("");
  };

  const suave = "rgba(234,240,236,.64)";
  const fila = (k, n, v, extra) => (
    <button key={k} onClick={() => extra && setAbierto(abierto === k ? null : k)}
      style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "baseline",
               padding: "8px 0", borderTop: "1px solid rgba(234,240,236,.12)", textAlign: "left",
               cursor: extra ? "pointer" : "default" }}>
      <span style={{ fontSize: 13.5, color: suave }}>{n}{extra ? (abierto === k ? " ▾" : " ▸") : ""}</span>
      <span className="num" style={{ fontSize: 14.5, color: "#EAF0EC", fontWeight: 560 }}>{v}</span>
    </button>
  );

  return (
    <div className="cima sube" style={{ padding: "16px 16px 12px" }}>
      {nav}
      {(() => {
        const total = Math.max(1, Math.round((new Date(fin + "T12:00:00") - new Date(ini + "T12:00:00")) / 86400000) + 1);
        const dia = Math.min(total, Math.max(1, total - diasQuedan + 1));
        return (
          <div style={{ marginTop: 12 }}>
            <div style={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,.15)" }}>
              <div style={{ width: `${Math.max(3, (dia / total) * 100)}%`, height: 6, borderRadius: 3, background: "#8FD3B0" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: suave, marginTop: 5 }}>
              <span>Hoy, día {dia} de {total}</span><span>{diasQuedan === 1 ? "último día" : `faltan ${diasQuedan - 1} días`}</span>
            </div>
          </div>
        );
      })()}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 14 }}>
        <span style={{ fontSize: 13, color: suave }}>{ajustando ? "Tu saldo real de hoy" : "Hoy tenés"}</span>
        <button onClick={() => { setAjustando(!ajustando); setReal(String(cfg.saldoHoy || "")); }}
          style={{ fontSize: 12.5, color: "#7FD6A8", fontWeight: 600, minHeight: 32 }}>
          {ajustando ? "Cancelar" : "Ajustar con el banco"}
        </button>
      </div>

      {ajustando ? (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 12.5, color: suave, lineHeight: 1.5 }}>
            Poné lo que tenés hoy en cuenta, billetera virtual y efectivo, con la plata de las tarjetas que todavía
            no pagaste incluida. Si es menos de lo que la app calcula, la diferencia queda anotada como{" "}
            <b style={{ color: "#EAF0EC" }}>gastos sin anotar</b>.
          </div>
          <input className="num" inputMode="numeric" autoFocus value={real}
            onChange={(e) => setReal(e.target.value.replace(/[^\d]/g, ""))}
            style={{ marginTop: 10, fontSize: 28, fontWeight: 660, textAlign: "right",
                     background: "rgba(255,255,255,.09)", border: "none", color: "#EAF0EC" }} />
          {pagadas.length > 0 && (
            <div style={{ fontSize: 12, color: suave, marginTop: 7, lineHeight: 1.5 }}>
              Ya descuento lo que pagaste de tarjetas desde el último ajuste:{" "}
              {pagadas.map((p) => `${p.corto} ${plata(p.monto)} (venció ${ddmm(p.vto)})`).join(" · ")}
            </div>
          )}
          {real !== "" && +real !== esperado && (
            <div className="num" style={{ fontSize: 12.5, color: suave, marginTop: 7, textAlign: "right" }}>
              La app calculaba {plata(esperado)} ·{" "}
              {+real < esperado ? `sin anotar ${plata(esperado - +real)}` : `tenés ${plata(+real - esperado)} de más`}
            </div>
          )}
          <button className="btn" onClick={confirmarAjuste}
            style={{ marginTop: 11, background: "#7FD6A8", color: T.tinta }}>Guardar saldo</button>
        </div>
      ) : (
        <>
          <div className="plata hero" style={{ color: "#FFFFFF", marginTop: 2 }}>
            {plata(cfg.saldoHoy || 0)}
          </div>
          <div style={{ fontSize: 12.5, color: suave, marginTop: 2 }}>
            Es lo real: tu cuenta{cfg.ultimoAjuste ? ` (ajustada el ${ddmm(cfg.ultimoAjuste)})` : ""} menos lo que anotaste después.
          </div>

          {mes && (() => {
            // Cuentas claras: cada total es la suma de lo que se lista abajo
            const conf = new Set(porConfirmarDe(mes).lista.map((x) => x.mv.detalle));
            const cobSeg = cobros.filter(([n]) => !conf.has(n) && !n.startsWith("Te pasa ") && !n.startsWith("Reintegro: "));
            const cobConf = cobros.filter((c) => !cobSeg.includes(c));
            const pagosL = pagos.map((p) => (p.detalle ? { ...p, monto: p.detalle.reduce((s, d) => s + d[1], 0) } : p))
              .filter((p) => p.monto > 0.5);
            const sum = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
            const tCob = sum(cobSeg, (c) => c[1]), tConf = sum(cobConf, (c) => c[1]), tPag = sum(pagosL, (p) => p.monto);
            const sob = mes.items.filter((x) => x.mv.apartado && x.monto > 0 && !x.saldado);
            const tSob = sum(sob, (x) => (x.ingreso ? x.monto : -x.monto));
            const resto = Math.round(libre - ((cfg.saldoHoy || 0) + tCob - tPag + tSob));
            const linea = (k, signo, n, v, abre) => (
              <button key={k} onClick={() => abre && setAbierto(abierto === k ? null : k)}
                style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "baseline", gap: 8,
                         padding: "9px 0", borderTop: "1px solid rgba(234,240,236,.12)", textAlign: "left" }}>
                <span style={{ fontSize: 14, color: "#EAF0EC" }}>
                  <span className="num" style={{ display: "inline-block", width: 16, color: suave }}>{signo}</span>{n}
                  {abre ? <span style={{ color: suave }}>{abierto === k ? " ▾" : " ▸"}</span> : null}
                </span>
                <span className="num" style={{ fontSize: 14.5, color: "#EAF0EC", fontWeight: 600 }}>{plata(Math.abs(v))}</span>
              </button>
            );
            const item = (key, n, v, fn, txt, sub) => (
              <div key={key} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "3px 0 7px 16px", color: "#EAF0EC" }}>
                <span style={{ flex: 1, minWidth: 0 }}>{n}{sub ? <span style={{ display: "block", fontSize: 11.5, color: suave }}>{sub}</span> : null}</span>
                <span className="num">{plata(v)}</span>{marca(fn, txt)}
              </div>
            );
            return (
              <div style={{ marginTop: 12, padding: "2px 13px 8px", borderRadius: 14, background: "rgba(255,255,255,.06)" }}>
                <div style={{ fontSize: 12.5, color: suave, padding: "8px 0 6px" }}>Cómo llegás al {ddmm(fin)}</div>
                {linea("cobrar", "+", "Te falta cobrar", tCob, cobSeg.length > 0)}
                {abierto === "cobrar" && cobSeg.map(([n, v, fn, txt], i) => item("c" + i, n, v, fn, txt))}
                {linea("pagar", "−", "Te falta pagar", tPag, pagosL.length > 0)}
                {abierto === "pagar" && pagosL.map((p) => (
                  <div key={p.id}>
                    {item(p.id, (p.fecha ? ddmm(p.fecha) + " · " : "") + p.nombre, p.monto, p.marcar, "Pagada")}
                    {p.detalle && p.detalle.map(([n, v, fn, txt], i) => (
                      <div key={i} style={{ paddingLeft: 12 }}>{item(p.id + i, n, v, fn, txt)}</div>
                    ))}
                  </div>
                ))}
                {Math.abs(tSob) >= 1 && linea("sobre", tSob < 0 ? "−" : "+", tSob < 0 ? "Pasás a tus sobres (neto)" : "Sacás de tus sobres (neto)", tSob, true)}
                {abierto === "sobre" && (
                  <>
                    {sob.map((x, i) => item("s" + i, (x.ingreso ? "Sacás del sobre: " : "Al sobre: ") + (x.mv.apartadoNombre || x.mv.detalle),
                      x.monto, null, null, x.mv.fecha ? "el " + ddmm(String(x.mv.fecha).slice(0, 10)) : null))}
                    <div style={{ fontSize: 11.5, color: suave, padding: "0 0 8px 16px" }}>Se marcan en "Apartado", más abajo.</div>
                  </>
                )}
                {Math.abs(resto) >= 1 && linea("resto", resto < 0 ? "−" : "+", "Otros ajustes", resto, false)}
                <button onClick={() => setVerDesglose(true)}
                  style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "baseline", gap: 8,
                           padding: "10px 0 4px", borderTop: "1.5px solid rgba(234,240,236,.4)", textAlign: "left" }}>
                  <span style={{ fontSize: 15, fontWeight: 650, color: "#FFFFFF" }}>
                    <span className="num" style={{ display: "inline-block", width: 16 }}>=</span>Libre para gastar
                  </span>
                  <span className="num" style={{ fontSize: 22, fontWeight: 700, color: libre < 0 ? "#F0A896" : "#9BE3BE" }}>{plata(libre)}</span>
                </button>
                <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 6 }}>
                  {porDia > 0 && (
                    <span style={{ fontSize: 12.5, padding: "5px 10px", borderRadius: 999, background: "rgba(143,211,176,.18)", color: "#BFE8D2" }}>
                      <b className="num">{plata(porDia)}</b> por día</span>
                  )}
                  {libre < 0 && (
                    <span style={{ fontSize: 12.5, padding: "5px 10px", borderRadius: 999, background: "rgba(240,168,150,.18)", color: "#F6C3B6" }}>
                      Te faltan <b className="num">{corta(-libre)}</b> para llegar</span>
                  )}
                </div>
                {tConf > 0 && (
                  <>
                    <button onClick={() => setAbierto(abierto === "conf" ? null : "conf")}
                      style={{ display: "flex", width: "100%", justifyContent: "space-between", padding: "10px 0 4px", textAlign: "left",
                               fontSize: 13, color: suave }}>
                      <span>Si entra lo que no es seguro {abierto === "conf" ? "▾" : "▸"} (no lo cuento)</span>
                      <span className="num">+{plata(tConf)}</span>
                    </button>
                    {abierto === "conf" && cobConf.map(([n, v, fn, txt], i) => item("f" + i, n, v, fn, txt))}
                  </>
                )}
                {(abierto === "pagar" || abierto === "cobrar" || abierto === "conf") && (
                  <div style={{ fontSize: 11.5, color: suave, padding: "4px 0 2px", lineHeight: 1.45 }}>
                    Al marcar algo se mueve "Hoy tenés" una sola vez y sale de la lista. El libre no cambia. Se puede deshacer.
                  </div>
                )}
              </div>
            );
          })()}

          {verDesglose && mes && (
            <DesgloseSueldo f={mes} inicio={cfg.saldoHoy || 0} actual medios={medios} cfg={cfg} fin={fin}
              onAjustar={onAjustar} onPagarVarios={onPagarVarios} onLiquidar={onLiquidar} onCerrar={() => setVerDesglose(false)} />
          )}

          <div style={{ marginTop: 10 }}>
            <ReglaSueldo ini={ini} fin={fin} hoy={hoy} marcas={marcas} />
          </div>

          {porDia > 0 && (
            <div style={{ marginTop: 6 }}>
              <div className="ritmo">
                <i style={{ width: `${Math.max(2, Math.min(100, (gastadoHoy / porDia) * 100))}%`,
                     background: gastadoHoy > porDia ? "#E88B72" : "#7FD6A8" }} />
              </div>
              {gastadoHoy > porDia ? (
                <div style={{ fontSize: 13, color: "#FBE3DC", marginTop: 8, padding: "9px 11px", borderRadius: 12,
                              background: "rgba(232,139,114,.22)", lineHeight: 1.45 }}>
                  <b>Te pasaste {plata(ritmo.pasado)} del día.</b> Hoy gastaste {plata(gastadoHoy)} de la cuenta y
                  tenías {plata(porDia)}.{diasQuedan > 1 ? ` Para llegar al ${ddmm(fin)}, desde mañana tenés ${plata(ritmo.manana)} por día.` : ""}
                </div>
              ) : (
              <div style={{ fontSize: 12, color: suave, marginTop: 6 }}>
                {gastadoHoy > 0
                    ? `Hoy gastaste ${plata(gastadoHoy)} de la cuenta · te quedan ${plata(porDia - gastadoHoy)} para hoy`
                    : `Hoy todavía no gastaste de la cuenta`}
              </div>
              )}
            </div>
          )}

          <button onClick={onVerGastos}
            style={{ display: "block", width: "100%", textAlign: "left", marginTop: 4, padding: "10px 0 2px",
                     borderTop: "1px solid rgba(234,240,236,.12)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
              <span style={{ color: suave }}>Anotaste en este sueldo</span>
              <span className="num" style={{ color: "#EAF0EC" }}>{plata(gastado)}</span>
            </div>
            {conTarjeta > 0 && (
              <div style={{ fontSize: 11.5, color: suave, marginTop: 3 }}>
                {plata(conTarjeta)} fueron con tarjeta: los pagás con el próximo sueldo
              </div>
            )}
          </button>
          {(diasSinAjustar == null || diasSinAjustar > 7) && (
            <div style={{ fontSize: 11.5, color: "#F0C98A", marginTop: 8 }}>
              {diasSinAjustar == null ? "Todavía no ajustaste el saldo con el banco." : `Hace ${diasSinAjustar} días que no ajustás el saldo con el banco.`}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ===== Hoy simple: lo que podés gastar, lo apartado y lo comprometido =====
// Un apartado es un sobre: los movimientos con mv.apartado = "clave" lo llenan (gasto: pasás plata al sobre)
// o lo vacían (ingreso: la plata vuelve a la cuenta para pagar algo). El motor los cuenta como siempre;
// esto solo los junta para mostrarlos aparte. Se da por hecho lo de sueldos cerrados y lo marcado en el actual.
function estadoApartados(cfg, movs, mesAct) {
  const por = {};
  (movs || []).forEach((mv) => {
    if (!mv || !mv.apartado || mv.recurrente) return;
    const k = String(mv.apartado);
    const a = por[k] || (por[k] = { key: k, nombre: k, saldo: 0, meta: 0, pendientes: [], salidas: [] });
    if (mv.apartadoNombre) a.nombre = mv.apartadoNombre;
    const mk = mv.mesInicio || (mv.fecha ? periodoDe(String(mv.fecha).slice(0, 10)) : mesAct);
    const monto = Math.round(+mv.monto || 0);
    const aj = ((cfg.ajustes || {})[mk]) || {};
    const hecho = idxMes(mk) < idxMes(mesAct)
      || (mk === mesAct && Object.prototype.hasOwnProperty.call(aj, mv.id) && !aj[mv.id]);
    const x = { mv, mk, monto, fecha: mv.fecha ? String(mv.fecha).slice(0, 10) : null };
    if (mv.tipo === "ingreso") { a.meta += monto; if (hecho) a.saldo -= monto; else a.salidas.push(x); }
    else if (hecho) a.saldo += monto; else a.pendientes.push(x);
  });
  const ord = (l) => l.sort((p, q) => ((p.fecha || p.mk) < (q.fecha || q.mk) ? -1 : 1));
  return Object.values(por).map((a) => ({ ...a, pendientes: ord(a.pendientes), salidas: ord(a.salidas) }));
}

function Apartados({ lista, mesAct, mk = mesAct, onAjustar }) {
  if (!lista.length) return null;
  const actual = mk === mesAct;
  const hoy = hoyISO();
  const chico = (fn, txt) => (
    <button onClick={fn} style={{ flex: "none", fontSize: 12.5, fontWeight: 650, color: "#F2F5F0", background: T.tinta,
      borderRadius: 999, padding: "0 13px", minHeight: 34 }}>{txt}</button>
  );
  return (
    <div className="card" style={{ padding: "14px 15px", marginTop: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={T.ambar} strokeWidth="2" strokeLinecap="round"
          strokeLinejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
        <span style={{ fontSize: 15, fontWeight: 650 }}>Apartado</span>
      </div>
      {lista.map((a) => {
        const pct = a.meta > 0 ? Math.max(0, Math.min(100, Math.round((a.saldo / a.meta) * 100))) : 0;
        const aHoy = a.pendientes.filter((x) => x.mk === mk);
        const salHoy = a.salidas.filter((x) => x.mk === mk);
        const prox = a.salidas[0];
        return (
          <div key={a.key} style={{ marginTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <span style={{ fontSize: 14.5, fontWeight: 600 }}>{a.nombre}</span>
              <span className="num" style={{ fontSize: 15, fontWeight: 650 }}>{plata(a.saldo)}</span>
            </div>
            {a.meta > 0 && (
              <>
                <div style={{ marginTop: 7, height: 7, borderRadius: 4, background: "#ECE6D3" }}>
                  <div style={{ width: `${Math.max(pct ? 2 : 0, pct)}%`, height: 7, borderRadius: 4, background: "#B88A12" }} />
                </div>
                <div className="num" style={{ fontSize: 12, color: T.suave, marginTop: 5 }}>
                  {pct}% de {plata(a.meta)} · {a.salidas.length ? `${a.salidas.length} ${a.salidas.length === 1 ? "salida" : "salidas"} por delante` : "ya cumplido"}
                </div>
              </>
            )}
            {prox && actual && (
              <div style={{ marginTop: 9, padding: "9px 11px", borderRadius: 11, background: "#F6F1E2", fontSize: 12.5, lineHeight: 1.45 }}>
                Próxima salida: <b className="num">{plata(prox.monto)}</b>{prox.fecha ? ` el ${ddmm(prox.fecha)}` : ""}{prox.mv.detalle ? ` · ${prox.mv.detalle}` : ""}. Sale de acá, no de lo que podés gastar.
              </div>
            )}
            {aHoy.map((x) => (
              <div key={x.mv.id} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 9, fontSize: 13 }}>
                <span style={{ flex: 1 }}>{actual ? "Apartar" : "Pasás"} <b className="num">{plata(x.monto)}</b>{x.fecha && x.fecha > hoy ? ` el ${ddmm(x.fecha)}` : " ahora"}{actual ? "" : " al sobre"}</span>
                {onAjustar && actual && chico(() => onAjustar(mesAct, x.mv.id, 0, { usd: 0, pesos: x.monto }), "Ya lo aparté ✓")}
              </div>
            ))}
            {salHoy.map((x) => (
              <div key={x.mv.id} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 9, fontSize: 13 }}>
                <span style={{ flex: 1 }}>{actual ? "Pasar" : "Sale"} <b className="num">{plata(x.monto)}</b>{actual ? " a la cuenta" : " del sobre"}{x.fecha ? ` (${ddmm(x.fecha)})` : ""}{!actual && x.mv.detalle ? ` · ${x.mv.detalle}` : ""}</span>
                {onAjustar && actual && chico(() => onAjustar(mesAct, x.mv.id, 0, { usd: 0, pesos: -x.monto }), "Ya lo pasé ✓")}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

// Tarjetas y fijos que ya están descontados: los de este sueldo que faltan y los del próximo.
// Cada tarjeta se abre ahí mismo; el buscador busca en todas y suma.
function Comprometido({ filas, medios, mesAct, mk = mesAct, cfg, onPagarVarios, onImportar }) {
  const [abierta, setAbierta] = useState(null);
  const [q, setQ] = useState("");
  const [alcanceElegido, setAlcance] = useState(null);   // este | prox | todo
  const [detalle, setDetalle] = useState(null);
  const hoy = hoyISO();
  const actual = mk === mesAct;
  const f0 = actual && filas[0] && filas[0].mk === mesAct ? filas[0] : null;
  const f1 = (actual ? filas.find((x) => idxMes(x.mk) === idxMes(mesAct) + 1) : filas.find((x) => x.mk === mk)) || null;
  const gasto = (x) => x.monto > 0 && !x.ingreso && !x.devolucion && !x.deuda && !x.soloDeuda && !x.ahorro && !x.mv.apartado;
  const grupo = (f, soloFuturo) => {
    if (!f) return [];
    const rows = [];
    medios.forEach((m, i) => {
      if (m.id === "efectivo") return;
      const monto = f.porMedio[m.id] || 0;
      if (monto <= 0) return;
      const c = ciclosDe(m).find((x) => x.vto && periodoDe(x.vto) === f.mk);
      if (soloFuturo && c && c.vto < hoy) return;
      rows.push({ key: f.mk + m.id, f, medio: m, color: COLORES_MEDIO[i % COLORES_MEDIO.length], nombre: m.nombre || m.corto,
                  fecha: c ? c.vto : null, monto, items: f.items.filter((x) => gasto(x) && x.mv.medio === m.id).sort((a, b) => b.monto - a.monto) });
    });
    const fijos = f.items.filter((x) => gasto(x) && (x.mv.medio || "efectivo") === "efectivo" && x.mv.recurrente && !esEstimacion(x.mv)).sort((a, b) => b.monto - a.monto);
    const totF = fijos.reduce((a, x) => a + x.monto, 0);
    if (totF > 0) rows.push({ key: f.mk + "fijos", f, nombre: "Fijos de la cuenta", fecha: null, monto: totF, items: fijos });
    rows.sort((a, b) => ((a.fecha || "9") < (b.fecha || "9") ? -1 : 1));
    return rows;
  };
  const g0 = grupo(f0, true);
  const g1 = grupo(f1, false);
  if (!g0.length && !g1.length) return null;
  // Si en este sueldo ya no queda nada por pagar, buscar arranca en el próximo
  const alcance = alcanceElegido || (g0.length || !f1 ? "este" : "prox");
  const cubre = (f) => (f ? f.items.filter((x) => x.ingreso && x.mv.apartado && x.monto > 0).reduce((a, x) => a + x.monto, 0) : 0);

  // Buscador
  const nq = normBusca(q);
  const enAlcance = alcance === "este" ? [f0].filter(Boolean) : alcance === "prox" ? [f1].filter(Boolean) : filas;
  const res = nq ? enAlcance.flatMap((f) => f.items.filter((x) => gasto(x) && normBusca(x.mv.detalle).includes(nq))
    .map((x) => ({ x, f }))) : [];
  const totRes = res.reduce((a, r) => a + r.x.monto, 0);
  const nombreMedio = (id) => { const m = medios.find((y) => y.id === id); return m ? (m.nombre || m.corto) : "Cuenta"; };

  const fila = (r) => {
    const open = abierta === r.key;
    const top = r.items.slice(0, 4);
    const resto = r.items.slice(4);
    const totResto = resto.reduce((a, x) => a + x.monto, 0);
    return (
      <div key={r.key} style={{ borderTop: `1px solid ${T.linea}` }}>
        <button onClick={() => setAbierta(open ? null : r.key)} aria-expanded={open}
          style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "11px 0", textAlign: "left", minHeight: 44 }}>
          <span style={{ flex: 1, fontSize: 14 }}>
            {r.fecha && <span className="num" style={{ color: T.suave }}>{ddmm(r.fecha)} · </span>}
            <span style={{ fontWeight: open ? 650 : 500 }}>{r.nombre}</span>
          </span>
          <span className="num" style={{ fontSize: 14, fontWeight: 620 }}>{plata(r.monto)}</span>
          <span aria-hidden="true" style={{ color: T.tenue, width: 12 }}>{open ? "▾" : "▸"}</span>
        </button>
        {open && (
          <div style={{ margin: "0 0 11px", padding: "2px 11px", borderRadius: 11, background: "#F4F6F2" }}>
            {top.map((x, k) => (
              <div key={x.mv.id + k} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0",
                borderTop: k ? "1px solid #E4E8E2" : "none", fontSize: 13 }}>
                <span style={{ minWidth: 0 }}>{x.mv.detalle}
                  <span style={{ color: T.suave }}>{x.cuota && x.mv.cuotas > 1 ? ` · cuota ${x.cuota}/${x.mv.cuotas}` : x.mv.recurrente ? " · fijo" : ""}{x.mv.persona ? ` · con ${x.mv.persona}` : ""}</span></span>
                <span className="num" style={{ flex: "none" }}>{plata(x.monto)}</span>
              </div>
            ))}
            {resto.length > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderTop: "1px solid #E4E8E2", fontSize: 13, color: T.suave }}>
                <span>{resto.length} más</span><span className="num">{plata(totResto)}</span>
              </div>
            )}
            {r.medio && (
              <button onClick={() => setDetalle(r)}
                style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 42,
                         borderTop: "1px solid #E4E8E2", fontSize: 13, fontWeight: 620, color: T.verde }}>
                Abrir la tarjeta: ciclos, compras y resumen <span aria-hidden="true">›</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  };
  const chip = (k, txt) => (
    <button key={k} onClick={() => setAlcance(k)} className={"chip sm" + (alcance === k ? " on" : "")}>{txt}</button>
  );
  const c1 = cubre(f1);
  return (
    <div className="card" style={{ padding: "14px 15px 6px", marginTop: 12 }}>
      <div style={{ fontSize: 15, fontWeight: 650 }}>Ya comprometido</div>
      <div style={{ fontSize: 12.5, color: T.suave, marginTop: 2 }}>Tarjetas y fijos que vienen. Ya están descontados de lo que podés gastar.</div>
      <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 11, minHeight: 44, padding: "0 11px",
                      borderRadius: 11, background: "#F1F4EF" }}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={T.suave} strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en todas las tarjetas"
          aria-label="Buscar en lo comprometido"
          style={{ flex: 1, border: "none", background: "transparent", fontSize: 16, padding: 0, minWidth: 0, boxShadow: "none" }} />
        {q && <button onClick={() => setQ("")} aria-label="Borrar búsqueda" style={{ color: T.suave, minWidth: 30, minHeight: 30 }}>✕</button>}
      </label>
      {nq ? (
        <div style={{ marginTop: 10 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {actual && chip("este", "Este sueldo")}{f1 && chip("prox", nombreSueldoMay(f1.mk))}{chip("todo", "Todo")}
          </div>
          <div style={{ marginTop: 10, padding: "12px 13px", borderRadius: 12, background: T.tinta, color: "#F2F5F0" }}>
            <div style={{ fontSize: 12.5, opacity: 0.8 }}>{res.length} {res.length === 1 ? "cosa" : "cosas"}{alcance === "todo" ? " en los próximos sueldos" : ""}</div>
            <div className="num" style={{ fontSize: 24, fontWeight: 700, marginTop: 2 }}>{plata(totRes)}</div>
          </div>
          {res.slice(0, 60).map(({ x, f }, k) => {
            const termina = x.mv.cuotas > 1 && x.mv.mesInicio ? sumaMes(x.mv.mesInicio, x.mv.cuotas - 1) : null;
            return (
              <div key={x.mv.id + f.mk + k} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "10px 0",
                borderTop: k ? `1px solid ${T.linea}` : "none", marginTop: k ? 0 : 6 }}>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 14, fontWeight: 600 }}>{x.mv.detalle}</span>
                  <span style={{ display: "block", fontSize: 12, color: T.suave, marginTop: 2 }}>
                    {nombreMedio(x.mv.medio)}{x.cuota && x.mv.cuotas > 1 ? ` · cuota ${x.cuota}/${x.mv.cuotas}` : ""}
                    {termina ? ` · termina en el ${nombreSueldo(termina)}` : ""}{alcance === "todo" ? ` · ${nombreSueldo(f.mk)}` : ""}
                  </span>
                </span>
                <span className="num" style={{ fontSize: 14, fontWeight: 620, flex: "none" }}>{plata(x.monto)}</span>
              </div>
            );
          })}
          {!res.length && <div style={{ fontSize: 13, color: T.suave, padding: "10px 0 8px" }}>No encontré nada con “{q}”.</div>}
        </div>
      ) : (
        <>
          {g0.length > 0 && <div style={{ fontSize: 12, fontWeight: 650, color: T.suave, margin: "12px 0 2px", textTransform: "uppercase", letterSpacing: ".03em" }}>Falta en este sueldo</div>}
          {g0.map(fila)}
          {g1.length > 0 && <div style={{ fontSize: 12, fontWeight: 650, color: T.suave, margin: "12px 0 2px", textTransform: "uppercase", letterSpacing: ".03em" }}>{actual ? "Con el" : "En el"} {nombreSueldo(f1.mk)}</div>}
          {g1.map(fila)}
          {c1 > 0 && (
            <div style={{ fontSize: 12.5, color: T.suave, padding: "4px 0 10px", lineHeight: 1.45 }}>
              De esto, <b className="num">{plata(c1)}</b> lo cubre lo que tenés apartado.
            </div>
          )}
        </>
      )}
      {detalle && (
        <TarjetaDetalle medio={detalle.medio} color={detalle.color} f={detalle.f} filas={filas} mesAct={mesAct}
          onPagarVarios={onPagarVarios} onImportar={onImportar ? () => { setDetalle(null); onImportar(); } : null}
          onCerrar={() => setDetalle(null)} />
      )}
    </div>
  );
}

// Lo que vas a tener para gastar cuando arranque el próximo sueldo: lo que sobra de ese período
// más las estimaciones (día a día, salidas) que dejan de contarse como gasto cuando el sueldo arranca.
function ProximoParaGastar({ filas, mesAct, diaCobro }) {
  const f1 = filas.find((x) => idxMes(x.mk) === idxMes(mesAct) + 1);
  if (!f1) return null;
  const estim = estimadoDiaADia(f1);
  const total = Math.round(f1.saldo + estim);
  const { ini, fin } = rangoDelPeriodo(f1.mk, diaCobro);
  const dias = diasDelPeriodo(f1.mk, diaCobro);
  const malo = total < 0;
  return (
    <div className="card" style={{ padding: "14px 15px", marginTop: 12, background: malo ? "#F8E4DE" : "#DDEFE4", borderColor: "transparent" }}>
      <div style={{ fontSize: 12.5, fontWeight: 620, color: malo ? "#8A3B2A" : "#2E5A47" }}>Desde el {ddmm(ini)} · {nombreSueldo(f1.mk)}</div>
      {malo ? (
        <div className="num" style={{ fontSize: 20, fontWeight: 700, marginTop: 3, color: "#8A3B2A" }}>Te faltan {plata(-total)}</div>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "baseline", gap: 7, marginTop: 3 }}>
            <span className="num" style={{ fontSize: 24, fontWeight: 700 }}>{plata(total)}</span>
            <span style={{ fontSize: 13.5, color: "#2E5A47" }}>para gastar</span>
          </div>
          <div className="num" style={{ fontSize: 13.5, fontWeight: 620, color: "#2E5A47", marginTop: 1 }}>{plata(Math.floor(total / dias))} por día</div>
        </>
      )}
      {estim > 0 && (
        <div className="num" style={{ fontSize: 12, color: malo ? "#8A3B2A" : "#2E5A47", marginTop: 5, lineHeight: 1.45 }}>
          Tu día a día estimado es {plata(estim)}: si gastás eso, te sobran {plata(f1.saldo)} al {ddmm(fin)}.
        </div>
      )}
    </div>
  );
}

function Hoy({ cfg, setCfg, filas, medios, movs, onAbrirAjustes, onAjustar, onPagarVarios, onLiquidar, onDesmarcar, coti, estadoCoti, onRefrescar, tcVivo,
               historial = [], cerradas = [], revisadas = {}, onRevisar,
               estimados = [], onAbrirMedios, onAbrirImportar,
               invertido = { total: 0, porTipo: {} }, onVerInvertido, onVerGastos, onFinanciar,
               pendientesDeuda = 0, onVerPersonas, onConfirmarAuto, undo = null, onDeshacer,
               escenariosCard = null, onGuardarMov, onEditarMov }) {
  const [editSaldo, setEditSaldo] = useState(false);
  const personasHoy = useMemo(() => [...new Set((movs || []).filter((m) => m.persona).map((m) => m.persona))], [movs]);
  const [abierta, setAbierta] = useState(null);
  const [editItem, setEditItem] = useState(null);
  const [valor, setValor] = useState("");
  const [verSaldados, setVerSaldados] = useState(null);
  const [grupoSald, setGrupoSald] = useState(null);   // qué tarjeta de lo ya saldado está abierta
  // Liquidar con una persona: qué grupo tiene abierto el "parcial" y cuánto
  const [liqAbierta, setLiqAbierta] = useState(null);
  const [liqValor, setLiqValor] = useState("");
  const [agrupar, setAgrupar] = useState("medio");
  const [busca, setBusca] = useState("");
  const [tipoVer, setTipoVer] = useState("todo");   // todo | fijos | cuotas | consumos
  // Salta a una sección del resumen del mes (y vuelve al índice)
  const ir = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const fin = filas[filas.length - 1];
  const mesAct = mesDeHoy();
  // Qué sueldo estás mirando: arranca en el de hoy; ‹ › y la lista mueven entre todos
  const [verMk, setVerMk] = useState(mesAct);
  const [verLista, setVerLista] = useState(false);
  const [verDetalle, setVerDetalle] = useState(false);
  const apartados = useMemo(() => estadoApartados(cfg, movs, mesAct), [cfg, movs, mesAct]);
  const todos = useMemo(() => {
    const primero = filas[0] ? filas[0].mk : mesAct;
    return [...historial.filter((h) => idxMes(h.mk) < idxMes(primero)), ...filas];
  }, [historial, filas, mesAct]);
  const iVer = Math.max(0, todos.findIndex((x) => x.mk === verMk));
  const fv = todos[iVer] || null;
  const elegirSueldo = (mk) => { setVerMk(mk); setVerLista(false); setAbierta(null);
    try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { /* nada */ } };
  const navSueldo = fv ? (
    <NavSueldo mk={fv.mk} diaCobro={cfg.diaCobro}
      antes={todos[iVer - 1] ? todos[iVer - 1].mk : null} despues={todos[iVer + 1] ? todos[iVer + 1].mk : null}
      estado={fv.mk === mesAct ? "en curso" : idxMes(fv.mk) < idxMes(mesAct) ? "cerrado" : ""}
      onCambiar={elegirSueldo} onLista={() => setVerLista(true)} />
  ) : null;
  // Hoy y los sueldos que vienen se ven simples; los cerrados y el detalle, completos
  const simple = !fv || idxMes(fv.mk) >= idxMes(mesAct);
  const detalle = verDetalle || !simple;
  const mesEnCurso = filas[0] && filas[0].mk === mesAct ? filas[0] : null;
  const ahorroMes = mesEnCurso ? mesEnCurso.ahorro : 0;
  const pendiente = mesEnCurso ? mesEnCurso.egresos - mesEnCurso.ingresos : 0;
  const gastoPend = pendiente - ahorroMes;
  // Lo que quedó sin marcar del período anterior. No se suma a la caja (tu saldo de hoy
  // es el real), pero conviene verlo por si algo de verdad sigue pendiente.
  const ant = historial.length ? historial[historial.length - 1] : null;
  const pendAnt = ant && ant.mk === sumaMes(mesAct, -1)
    ? ant.items.filter((x) => x.monto > 0 && !x.ingreso && !x.devolucion && !x.ahorro && !x.deuda
        && (x.mv.medio || "efectivo") === "efectivo") : [];   // las tarjetas de ese período ya vencieron
  const totPendAnt = pendAnt.reduce((a, x) => a + x.monto, 0);
  const dd = (mk) => mk.slice(5, 7);
  const rangoPeriodo = (mk) => DIA_CORTE
    ? `${DIA_CORTE}/${dd(sumaMes(mk, -1))} → ${DIA_CORTE - 1}/${dd(mk)}`
    : "este mes";
  // Con período por sueldo, cada período se llama por el sueldo que lo paga (a mes vencido)
  const nombrePeriodo = (mk) => DIA_CORTE ? `Sueldo de ${MESN[+sumaMes(mk, -1).slice(5, 7) - 1]}` : etiqMesLargo(mk);

  const mesCard = (f, cerrado) => {

          const open = abierta === f.mk;
          const max = Math.max(...filas.map((x) => Math.max(x.ingresos, x.egresos)), 1);
          return (
            <div key={f.mk}
              className={"card nodo" + (!cerrado && f.saldo < 0 ? " rojo" : "") + (f.mk === mesAct ? " ahora" : "")}
              style={{ marginBottom: 9, overflow: "hidden",
                       borderColor: !cerrado && f.saldo < 0 ? "#E8C4BB" : T.linea,
                       opacity: cerrado ? 0.82 : 1 }}>
              <button onClick={() => setAbierta(open ? null : f.mk)} style={{ width: "100%", textAlign: "left", padding: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 620 }}>
                      {nombrePeriodo(f.mk)}{f.mk === mesAct ? " · en curso" : cerrado ? " · cerrado" : ""}
                    </div>
                    <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 2 }}>
                      {f.mk === mesAct ? `${rangoPeriodo(f.mk)} · al cierre`
                        : DIA_CORTE && !cerrado ? `${rangoPeriodo(f.mk)} · paga ${etiqMesLargo(f.mk)}`
                        : cerrado ? "ya pasó"
                        : `cobrado el 28 de ${etiqMes(sumaMes(f.mk, -1))}`}
                    </div>
                  </div>
                  {/* Lo que importa es con cuánto terminás: eso va grande. El movimiento del mes, chico.
                      En el mes en curso el sueldo ya está en tu saldo, así que "lo que falta" casi
                      siempre da negativo y asusta sin decir nada útil. */}
                  <div style={{ textAlign: "right" }}>
                    {cerrado ? (
                      <div className="num" style={{ fontSize: 16.5, fontWeight: 640, color: f.resultado < 0 ? T.rojo : T.verde }}>
                        {f.resultado > 0 ? "+" : ""}{corta(f.resultado)}
                      </div>
                    ) : (
                      <>
                        <div style={{ fontSize: 10.5, color: T.tenue, letterSpacing: ".02em" }}>te queda</div>
                        <div className="num" style={{ fontSize: 17, fontWeight: 660, color: f.saldo < 0 ? T.rojo : T.tinta }}>
                          {corta(f.saldo)}
                        </div>
                        {f.mk !== mesAct && (
                          <div className="num" style={{ fontSize: 11.5, marginTop: 1,
                                color: f.resultado < 0 ? T.rojo : T.tenue }}>
                            {f.resultado > 0 ? "+" : ""}{corta(f.resultado)} en el mes
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
                {!cerrado && (f.ingresos > 0 || f.egresos > 0) && (() => {
                  // Trayectoria: qué tan alto queda el saldo de este mes respecto del mejor
                  const tope = Math.max(...filas.map((x) => Math.abs(x.saldo)), 1);
                  const pos = f.saldo >= 0;
                  const ancho = Math.min(100, (Math.abs(f.saldo) / tope) * 100);
                  return (
                    <div style={{ marginTop: 11 }}>
                      <div style={{ height: 3, background: T.papel, borderRadius: 3, overflow: "hidden" }}>
                        <div className="traza" style={{ width: `${ancho}%`,
                              background: pos ? T.verde : T.rojo, opacity: pos ? 0.55 : 0.85 }} />
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6,
                                    fontSize: 11.5, color: T.tenue }}>
                        <span>{f.mk === mesAct ? "falta entrar" : "entra"} <span className="num">{corta(f.ingresos)}</span></span>
                        <span>{f.mk === mesAct ? "falta salir" : "sale"} <span className="num">{corta(f.egresos)}</span></span>
                      </div>
                    </div>
                  );
                })()}
              </button>

              {open && (
                <div style={{ borderTop: `1px solid ${T.linea}` }}>
                  {(f.ingresos || f.tarjetas || f.efvo) > 0 && (
                  <div style={{ padding: "13px 15px", fontSize: 13.5 }}>
                    {f.mk === mesAct && (
                      <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0 8px",
                                    marginBottom: 4, borderBottom: `1px solid ${T.linea}` }}>
                        <span style={{ fontWeight: 600 }}>Tenés hoy</span>
                        <span className="num" style={{ fontWeight: 600 }}>{plata(cfg.saldoHoy || 0)}</span>
                      </div>
                    )}
                    {[["Ingresos", f.ingresos - f.totalReint - (f.devCaja || 0)],
                      ["Tarjetas", -f.tarjetas],
                      ["Efectivo y débito", -(f.efvo - f.totalDeudas - f.ahorro)],
                      ...(f.totalDev > 0 ? [["Reintegros del banco", f.totalDev]] : []),
                      ...(f.netos || []).filter((x) => x.neto).map((x) => [
                        (x.neto > 0 ? "Te devuelve " : "Le transferís a ") + x.persona, x.neto]),
                      ["Compra de dólares", -f.ahorro]]
                      .filter(([, v]) => v)
                      .map(([n, v]) => (
                        <div key={n} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}>
                          <span style={{ color: T.suave }}>{n}</span>
                          <span className="num" style={{ color: v < 0 ? T.rojo : T.verde }}>{plata(v)}</span>
                        </div>
                      ))}
                    {f.mk === mesAct && (
                      <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0 2px",
                                    marginTop: 4, borderTop: `1px solid ${T.linea}` }}>
                        <span style={{ fontWeight: 600 }}>Te queda al {DIA_CORTE ? `${DIA_CORTE - 1}/${f.mk.slice(5, 7)}` : "fin de mes"}</span>
                        <span className="num" style={{ fontWeight: 650, color: f.saldo < 0 ? T.rojo : T.tinta }}>{plata(f.saldo)}</span>
                      </div>
                    )}
                    {f.ahorro > 0 && (
                      <div style={{ marginTop: 10, padding: "9px 11px", background: T.ambarBg,
                                    borderRadius: 9, fontSize: 12.5, lineHeight: 1.5 }}>
                        De ese total, <span className="num">{plata(f.ahorro)}</span> no es gasto:
                        son <span className="num">U$S {Math.round(f.usdComprados)}</span> que sumás a tus reservas.
                        {f.mk === mesAct && " Si ya los compraste, tocá la compra y marcá \u201cYa la hice\u201d."}
                      </div>
                    )}
                    {f.excepcional > 0 && (
                      <div style={{ marginTop: 10, padding: "9px 11px", background: T.ambarBg,
                                    borderRadius: 9, fontSize: 12.5 }}>
                        Incluye <span className="num">{plata(f.excepcional)}</span> de gastos excepcionales.
                      </div>
                    )}
                  </div>
                  )}

                  {f.mk === mesAct && movs.some(esEstimacion) && (
                    <div style={{ padding: "0 15px 12px", fontSize: 12, color: T.suave,
                                  lineHeight: 1.5 }}>
                      Este mes va con lo real: solo lo que cargaste. Tus estimaciones
                      ({movs.filter(esEstimacion).map((m) => m.detalle).slice(0, 3).join(", ")}
                      {movs.filter(esEstimacion).length > 3
                        ? ` y ${movs.filter(esEstimacion).length - 3} más` : ""})
                      empiezan a contar en {etiqMesLargo(sumaMes(mesAct, 1))}.
                    </div>
                  )}

                  {(() => {
                    // Buscador: filtra por detalle, categoría, persona o tarjeta
                    const q = normBusca(busca);
                    // Filtro rápido por tipo: gastos fijos, cuotas o consumos en un pago
                    const esTipo = (i) => tipoVer === "todo" ||
                      (tipoVer === "fijos" && !!i.mv.recurrente && !i.ingreso) ||
                      (tipoVer === "cuotas" && !i.mv.recurrente && (i.mv.cuotas || 1) > 1) ||
                      (tipoVer === "consumos" && !i.mv.recurrente && (i.mv.cuotas || 1) === 1 && !i.ingreso);
                    const coincide = (i) => esTipo(i) && (!q || normBusca([i.mv.detalle, i.mv.categoria, i.mv.persona,
                      (medios.find((m) => m.id === i.mv.medio) || {}).nombre].join(" ")).includes(q));
                    const filtrando = !!q || tipoVer !== "todo";
                    const pendTodo = f.items.filter((i) => !i.saldado);
                    const pend = pendTodo.filter(coincide);
                    const sald = f.items.filter((i) => i.saldado).filter(coincide);
                    const verS = verSaldados === f.mk || filtrando;

                    const fila = (it, enPersona) => {
                      const { mv, monto, cuota, ingreso, saldado, base, estimado, desvio } = it;
                      // Dentro del grupo de una persona mostramos lo que TE devuelven, en verde
                      const aFavor = enPersona && !it.deuda && (it.credito || 0) > 0;
                      // it.ahorro / it.usd se usan mas abajo
                      const clave = f.mk + "|" + mv.id;
                      const abierto = editItem === clave;
                      const ajustado = !!(cfg.ajustes && cfg.ajustes[f.mk] &&
                        Object.prototype.hasOwnProperty.call(cfg.ajustes[f.mk], mv.id));
                      if (it.devolucion) {
                        const med = medios.find((x) => x.id === it.medioDev);
                        const donde = it.aCaja ? "a tu caja de ahorro" : (med ? "baja " + med.corto : "");
                        const cobrado = !!saldado;
                        return (
                          <button key={"dev" + mv.id}
                            onClick={() => onAjustar(f.mk, it.devKey, cobrado ? null : 0,
                              cobrado || !it.aCaja ? null : { usd: 0, pesos: -(monto || 0) })}
                            style={{ width: "100%", display: "flex", justifyContent: "space-between",
                                     alignItems: "center", gap: 10, padding: "8px 0", textAlign: "left" }}>
                            <span style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis",
                                  whiteSpace: "nowrap", color: cobrado ? T.tenue : T.tinta }}>
                              {(mv.fechaCompra || mv.fecha) && (
                                <span className="num" style={{ color: T.tenue, fontSize: 11.5, marginRight: 7 }}>
                                  {(mv.fechaCompra || mv.fecha).slice(8, 10)}/{(mv.fechaCompra || mv.fecha).slice(5, 7)}
                                </span>
                              )}
                              {mv.detalle}
                              <span style={{ color: T.tenue, fontSize: 11.5 }}>
                                {"  "}{donde}
                                {mv.devPct ? ` · ${mv.devPct}%` : ""}
                              </span>
                            </span>
                            <span className="num" style={{ fontSize: 13, flexShrink: 0,
                                  color: cobrado ? T.tenue : T.verde }}>
                              {cobrado ? "acreditado" : "+" + corta(monto)}
                            </span>
                          </button>
                        );
                      }
                      return (
                        <div key={mv.id}>
                          <button
                            onClick={() => { setEditItem(abierto ? null : clave);
                                             setValor(String(Math.round(saldado ? base : monto))); }}
                            style={{ width: "100%", display: "flex", justifyContent: "space-between",
                                     alignItems: "center", gap: 10, padding: "8px 0", textAlign: "left" }}
                          >
                            <span style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis",
                                  whiteSpace: "nowrap", color: saldado ? T.tenue : T.tinta,
                                  fontStyle: estimado && !saldado ? "italic" : "normal",
                                  opacity: estimado && !saldado ? 0.75 : 1 }}>
                              {(() => {
                                // La fecha en que compraste, para ubicar el consumo en el resumen
                                const fc = !mv.recurrente && (mv.fechaCompra || mv.fecha);
                                return fc && /^\d{4}-\d{2}-\d{2}/.test(fc) ? (
                                  <span className="num" style={{ color: T.tenue, fontSize: 11.5,
                                        fontStyle: "normal", marginRight: 7 }}>
                                    {fc.slice(8, 10)}/{fc.slice(5, 7)}
                                  </span>
                                ) : null;
                              })()}
                              {mv.detalle}{cuota && mv.cuotas > 1 ? ` ${cuota}/${mv.cuotas}` : ""}
                              {mv.persona && !enPersona ? (
                                <span style={{ color: T.tenue, fontSize: 11.5, fontStyle: "normal" }}>
                                  {"  "}· {+mv.pct === 1 ? `de ${mv.persona}` : `con ${mv.persona}`}
                                </span>
                              ) : null}
                              {estimado && !saldado ? "  ~" : ""}
                              {ajustado && !saldado ? "  ✎" : ""}
                              {it.usado > 0 ? (
                                <span style={{ color: T.ambar, fontSize: 11.5 }}>
                                  {"  "}−{corta(it.usado)} ya cargado
                                </span>
                              ) : null}
                              {!estimado && desvio ? (
                                <span style={{ color: desvio > 0 ? T.rojo : T.verde, fontSize: 11.5 }}>
                                  {"  "}{desvio > 0 ? "+" : "−"}{corta(Math.abs(desvio))}
                                </span>
                              ) : null}
                            </span>
                            <span className="num" style={{ fontSize: 13, flexShrink: 0,
                                  color: saldado ? T.tenue : (ingreso || aFavor) ? T.verde
                                       : ajustado ? T.ambar : T.tinta }}>
                              {saldado ? (it.cubierto ? "cubierto"
                                         : base > 0 ? `${corta(base)} ${ingreso ? "cobrado" : "✓"}`
                                         : ingreso ? "cobrado" : "pagado")
                                       : aFavor ? "+" + corta(it.credito)
                                       : (ingreso ? "+" : "") + corta(monto)}
                            </span>
                          </button>
                          {abierto && (() => {
                            // Hoja que sube desde abajo: no corre la lista y se cierra tocando afuera
                            const real = (movs || []).find((x) => x.id === mv.id) || mv;
                            const medioN = (medios.find((x) => x.id === (real.medio || "efectivo")) || {}).corto || "";
                            const fc = real.fechaCompra || real.fecha;
                            const cambiar = (c) => onGuardarMov && onGuardarMov({ ...real, ...c });
                            return (
                              <div onClick={() => setEditItem(null)}
                                style={{ ...PANTALLA, background: "rgba(16,24,20,.38)", zIndex: 80,
                                         display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
                                <div onClick={(e) => e.stopPropagation()} className="sube"
                                  style={{ background: T.card, width: "100%", maxWidth: 520, borderRadius: "18px 18px 0 0",
                                           padding: "10px 18px calc(20px + env(safe-area-inset-bottom))",
                                           maxHeight: "calc(var(--vv-h, 100vh) * .86)", overflowY: "auto", boxShadow: "0 -8px 30px rgba(0,0,0,.12)" }}>
                                  <div style={{ width: 38, height: 4, borderRadius: 4, background: T.linea, margin: "0 auto 12px" }} />
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                                    <div style={{ minWidth: 0 }}>
                                      <div style={{ fontSize: 16.5, fontWeight: 640 }}>
                                        {real.detalle}{cuota && real.cuotas > 1 ? ` ${cuota}/${real.cuotas}` : ""}
                                      </div>
                                      <div style={{ fontSize: 12, color: T.tenue, marginTop: 3 }}>
                                        {[fc && /^\d{4}-\d{2}-\d{2}/.test(fc) ? `${fc.slice(8, 10)}/${fc.slice(5, 7)}` : (real.recurrente ? "fijo" : ""),
                                          medioN, real.persona ? `con ${real.persona}` : ""].filter(Boolean).join(" · ")}
                                      </div>
                                    </div>
                                    <button onClick={() => setEditItem(null)} aria-label="Cerrar"
                                      style={{ fontSize: 20, color: T.tenue, lineHeight: 1, padding: 4 }}>×</button>
                                  </div>

                                  <div className="lbl" style={{ marginTop: 16 }}>Este mes</div>
                              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                <input
                                  className="num" inputMode="decimal" value={valor}
                                  onChange={(e) => setValor(e.target.value.replace(/[^\d]/g, ""))}
                                  style={{ textAlign: "right", padding: "9px 11px" }}
                                />
                                <button
                                  onClick={() => { onAjustar(f.mk, mv.id, +valor || 0); setEditItem(null); }}
                                  style={{ padding: "10px 15px", borderRadius: 9, background: T.tinta,
                                           color: "#fff", fontSize: 13.5, fontWeight: 600, flexShrink: 0 }}
                                >Guardar</button>
                              </div>
                              <div style={{ display: "flex", gap: 7, marginTop: 9, flexWrap: "wrap" }}>
                                {!saldado && mv.recurrente && (
                                  <button className="chip sm"
                                    onClick={() => { onAjustar(f.mk, mv.id, 0); setEditItem(null); }}>
                                    Este mes no va
                                  </button>
                                )}
                                {/* Una plata que sale de la caja hoy. En tarjeta no: eso lo
                                    pagás cuando vence el resumen, no de a un consumo. */}
                                {!saldado && (it.ahorro || ingreso || mv.medio === "efectivo") && (
                                  <button className="chip sm"
                                    onClick={() => {
                                      onAjustar(f.mk, mv.id, 0, {
                                        usd: it.ahorro ? (it.usd || 0) : 0,
                                        pesos: ingreso ? -(monto || 0) : (monto || 0),
                                      });
                                      setEditItem(null);
                                    }}>
                                    {it.ahorro ? "Ya la hice" : ingreso ? "Ya lo cobré" : "Ya lo pagué"}
                                  </button>
                                )}
                                {!saldado && estimado && (
                                  <button className="chip sm"
                                    onClick={() => { onConfirmarAuto && onConfirmarAuto(f.mk, [mv.id]);
                                                     setEditItem(null); }}>
                                    Es este monto
                                  </button>
                                )}
                                {!saldado && (
                                  <div style={{ width: "100%", fontSize: 12, color: T.suave,
                                                marginTop: 6, lineHeight: 1.5 }}>
                                    {it.ahorro
                                      ? `Al marcarla descuento ${plata(monto)} de tu caja y sumo U$S ${Math.round(it.usd)} a tus reservas.`
                                      : ingreso
                                      ? `Al marcarlo sumo ${plata(monto)} a tu caja.`
                                      : mv.medio === "efectivo"
                                      ? `Al marcarlo descuento ${plata(monto)} de tu caja.`
                                      : estimado
                                      ? "Poné el importe real y guardá, o confirmá el estimado si ya sabés que es ese. Se paga cuando vence el resumen."
                                      : "Este gasto se paga cuando vence el resumen de la tarjeta."}
                                  </div>
                                )}
                                {ajustado && (
                                  <button className="chip sm"
                                    onClick={() => {
                                      onAjustar(f.mk, mv.id, null);
                                      setEditItem(null);
                                    }}>
                                    Volver al estimado
                                  </button>
                                )}
                              </div>

                                  {real.tipo === "gasto" && onGuardarMov && (
                                    <>
                                      <div className="lbl" style={{ marginTop: 18 }}>¿Compartido?</div>
                                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                        <button className={"chip sm" + (!real.persona ? " on" : "")}
                                          onClick={() => cambiar({ persona: null })}>No</button>
                                        {personasHoy.map((pn) => (
                                          <button key={pn} className={"chip sm" + (real.persona === pn ? " on" : "")}
                                            onClick={() => cambiar({ persona: pn,
                                              pct: real.persona === pn && isFinite(+real.pct) ? real.pct : 0.5 })}>{pn}</button>
                                        ))}
                                      </div>
                                      {real.persona && (
                                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                                          {[[0.5, "Mitad"], [1, `Todo de ${real.persona}`]].map(([v, n]) => (
                                            <button key={v} className={"chip sm" + (+real.pct === v ? " on" : "")}
                                              onClick={() => cambiar({ pct: v })}>{n}</button>
                                          ))}
                                        </div>
                                      )}
                                      <div className="lbl" style={{ marginTop: 18 }}>Categoría</div>
                                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                        {CATEGORIAS.map((c) => (
                                          <button key={c} className={"chip sm" + (real.categoria === c ? " on" : "")}
                                            onClick={() => cambiar({ categoria: c })}>{c}</button>
                                        ))}
                                      </div>
                                    </>
                                  )}
                                  {real.recurrente && onGuardarMov && (
                                    <button onClick={() => {
                                      // Deja de contar desde este mes: el último mes de consumo es el anterior
                                      const mc = mesConsumo(real, f.mk, medios);
                                      if (!window.confirm(`¿Dejás de pagar "${real.detalle}"? Deja de contar desde ${nombrePeriodo(f.mk).toLowerCase()}. Lo de meses anteriores queda como está.`)) return;
                                      cambiar({ hasta: sumaMes(mc, -1) });
                                      setEditItem(null);
                                    }}
                                      style={{ marginTop: 18, width: "100%", padding: "11px 0", borderRadius: 10,
                                               border: `1px solid ${T.linea}`, fontSize: 13.5, fontWeight: 600, color: T.rojo }}>
                                      Ya no lo pago más
                                    </button>
                                  )}
                                  {onEditarMov && (
                                    <button onClick={() => { setEditItem(null); onEditarMov(real); }}
                                      style={{ marginTop: 18, width: "100%", padding: "11px 0", fontSize: 13.5,
                                               fontWeight: 600, color: T.ambar }}>
                                      Editar todo el gasto (nombre, monto total, cuotas, tarjeta…)
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      );
                    };

                    const grupos = [];
                    // Primero los fijos (sin fecha), después los consumos del más nuevo al más viejo,
                    // igual que los muestra la app del banco.
                    const fechaDe = (i) => (!i.mv.recurrente && (i.mv.fechaCompra || i.mv.fecha)) || "";
                    const ordenar = (arr) => arr.slice().sort((a, b) => {
                      const fa = fechaDe(a), fb = fechaDe(b);
                      if (!fa && !fb) return 0;
                      if (!fa) return -1;
                      if (!fb) return 1;
                      return fa < fb ? 1 : fa > fb ? -1 : 0;
                    });
                    const meter = (titulo, sub, arrIn, color, totalFijo, persona, corto, per) => {
                      const arr = ordenar(arrIn);
                      // Buscando: solo las secciones que tienen algo que coincide
                      if (filtrando && !arr.length) return;
                      if (arr.length || totalFijo != null) grupos.push({ titulo, sub, arr, color, persona, per,
                        corto: corto || titulo,
                        total: totalFijo != null && !filtrando ? totalFijo : arr.reduce((a, b) => a + b.monto, 0) });
                    };
                    if (agrupar === "categoria") {
                      meter("Por cobrar", "", pend.filter((i) => i.ingreso), T.verde);
                      const gastos = pend.filter((i) => !i.ingreso && !i.devolucion);
                      const cats = [...new Set(gastos.map((i) => i.mv.categoria || "Sin categoría"))]
                        .sort((a, b) =>
                          gastos.filter((i) => (i.mv.categoria || "Sin categoría") === b).reduce((x, y) => x + y.monto, 0) -
                          gastos.filter((i) => (i.mv.categoria || "Sin categoría") === a).reduce((x, y) => x + y.monto, 0));
                      cats.forEach((c) => meter(c, "", gastos.filter((i) => (i.mv.categoria || "Sin categoría") === c)));
                    } else {
                      meter("Por cobrar", "", pend.filter((i) => i.ingreso), T.verde);
                      medios.filter((m) => m.id !== "efectivo").forEach((m) =>
                        meter(m.nombre, (() => {
                          // El día real del ciclo que se paga ESE mes, no el día genérico
                          const c = (m.ciclos || []).find((x) => x.vto && x.vto.slice(0, 7) === f.mk);
                          const dia = c ? "vence el " + (+c.vto.slice(8, 10)) : "vence el " + m.vto;
                          const real = (cfg.resumenes || {})[m.id + "|" + f.mk];
                          if (real) return dia + " · del resumen";
                          const sinConf = pend.filter((i) => i.mv.medio === m.id && i.estimado).length;
                          return dia + (sinConf ? ` · ${sinConf} sin confirmar` : " · todo confirmado");
                        })(),
                              pend.filter((i) => !i.ingreso && !i.deuda && !i.soloDeuda && !i.devolucion
                                                 && i.mv.medio === m.id), undefined, undefined, undefined, m.corto));
                      meter("Efectivo y débito", "",
                            pend.filter((i) => !i.ingreso && !i.deuda && !i.soloDeuda && !i.devolucion
                                               && !i.ahorro && i.mv.medio === "efectivo"),
                            undefined, undefined, undefined, "Efectivo");
                      meter("Compra de dólares", "no es gasto", pend.filter((i) => i.ahorro), T.ambar,
                            undefined, undefined, "Dólares");
                      // Lo que te acredita el banco por promos, ya descontado de cada resumen
                      if (f.totalDev > 0)
                        meter("Reintegros del banco", "promos y devoluciones",
                              pend.filter((i) => i.devolucion), T.verde, undefined, undefined, "Reintegros");
                      // Una sola línea por persona: las dos puntas ya están cruzadas.
                      (f.netos || []).forEach((x) => {
                        const arr = pend.filter((i) => i.mv.persona === x.persona
                          && (i.deuda || i.soloDeuda || (i.credito || 0) > 0));
                        const notas = [];
                        if (x.arrastre) notas.push("incluye " + corta(Math.abs(x.arrastre)) +
                          (x.arrastre > 0 ? " que te debía de antes" : " que le debías de antes"));
                        if (x.liquidado) notas.push((x.liquidado > 0 ? "ya te pasó " : "ya le pasaste ") + corta(Math.abs(x.liquidado)));
                        if (!x.neto) {
                          meter(x.persona + " · saldado", notas.join(" · "), arr, T.tenue, 0, x.persona, x.persona, x);
                          return;
                        }
                        meter(x.neto < 0 ? "Le transferís a " + x.persona : "Te devuelve " + x.persona,
                              notas.length ? notas.join(" · ")
                                : "neto, ya cruzado con lo que " + (x.neto < 0 ? "te debe" : "le debés"),
                              arr, x.neto < 0 ? T.tinta : T.verde, Math.abs(x.neto), x.persona, x.persona, x);
                      });
                    }

                    return (
                      <>
                        {pendTodo.length > 0 && (
                          <div id={"idx-" + f.mk} style={{ borderTop: `1px solid ${T.linea}`, padding: "10px 15px",
                                                          scrollMarginTop: 12 }}>
                            <div style={{ display: "flex", gap: 7, alignItems: "center" }}>
                              <span style={{ fontSize: 11.5, color: T.tenue }}>Ver por</span>
                              {[["medio", "medio de pago"], ["categoria", "categoría"]].map(([v, n]) => (
                                <button key={v} className={"chip sm" + (agrupar === v ? " on" : "")}
                                  onClick={() => setAgrupar(v)}>{n}</button>
                              ))}
                            </div>
                            <div style={{ position: "relative", marginTop: 9 }}>
                              <input value={busca} onChange={(e) => setBusca(e.target.value)}
                                placeholder="Buscar: Uber, nafta, Sol, Visa…"
                                style={{ paddingRight: 38 }} />
                              {busca && (
                                <button onClick={() => setBusca("")} aria-label="Borrar búsqueda"
                                  style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                                           fontSize: 17, color: T.tenue, padding: "4px 8px" }}>×</button>
                              )}
                            </div>
                            <div style={{ display: "flex", gap: 6, marginTop: 9, flexWrap: "wrap" }}>
                              {[["todo", "Todo"], ["fijos", "Fijos"], ["cuotas", "Cuotas"], ["consumos", "Consumos"]].map(([v, n]) => (
                                <button key={v} className={"chip sm" + (tipoVer === v ? " on" : "")}
                                  onClick={() => setTipoVer(v)}>{n}</button>
                              ))}
                            </div>
                            {filtrando && (
                              <div style={{ fontSize: 12, color: T.suave, marginTop: 7 }}>
                                {pend.length + sald.length === 0
                                  ? (q ? `Nada que coincida con "${busca.trim()}" en este mes.` : "No hay movimientos de ese tipo en este mes.")
                                  : `${pend.length + sald.length} ${pend.length + sald.length === 1 ? "movimiento" : "movimientos"} · ` +
                                    plata(pend.concat(sald).reduce((a, b) => a + (b.monto || 0), 0))}
                              </div>
                            )}
                            {grupos.length > 1 && (
                              <div style={{ display: "flex", gap: 6, marginTop: 9, overflowX: "auto",
                                            paddingBottom: 3, WebkitOverflowScrolling: "touch" }}>
                                {grupos.map((g, gi) => (
                                  <button key={g.titulo} className="chip sm" style={{ flexShrink: 0 }}
                                    onClick={() => ir("g-" + f.mk + "-" + gi)}>
                                    {g.corto} · {corta(g.total)}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        {!filtrando && pend.some((i) => i.estimado && i.auto) && (
                          <div style={{ borderTop: `1px solid ${T.linea}`, padding: "11px 15px" }}>
                            <button
                              onClick={() => onConfirmarAuto && onConfirmarAuto(f.mk,
                                pend.filter((i) => i.estimado && i.auto).map((i) => i.mv.id))}
                              className="chip sm" style={{ width: "100%", padding: "9px 0" }}>
                              Confirmar {pend.filter((i) => i.estimado && i.auto).length} gastos automáticos
                            </button>
                            <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 6, lineHeight: 1.5 }}>
                              Suscripciones, seguros y servicios. Si alguno cambió de precio, tocalo
                              antes y poné el importe real.
                            </div>
                          </div>
                        )}

                        {grupos.map((g, gi) => (
                          <div key={g.titulo} id={"g-" + f.mk + "-" + gi}
                            style={{ borderTop: `1px solid ${T.linea}`, padding: "11px 15px", scrollMarginTop: 12 }}>
                            <div style={{ display: "flex", justifyContent: "space-between",
                                          alignItems: "baseline", marginBottom: 4, gap: 8 }}>
                              <span style={{ fontSize: 11.5, letterSpacing: ".03em", color: T.tenue,
                                             textTransform: "uppercase" }}>
                                {g.titulo}{g.sub ? " · " + g.sub : ""}
                              </span>
                              <span style={{ display: "flex", alignItems: "baseline", gap: 6, flexShrink: 0 }}>
                                <span className="num" style={{ fontSize: 13, fontWeight: 620,
                                      color: g.color || T.tinta }}>{plata(g.total)}</span>
                                {grupos.length > 2 && (
                                  <button onClick={() => ir("idx-" + f.mk)} aria-label="Volver al índice"
                                    style={{ fontSize: 12, color: T.tenue, padding: "0 2px" }}>↑</button>
                                )}
                              </span>
                            </div>
                            {g.arr.map((it) => fila(it, g.persona))}
                            {(() => {
                              // Resumen de tarjeta del período en curso: un toque lo da por pagado
                              const med = agrupar === "medio" && f.mk === mesAct && !filtrando && onPagarVarios
                                ? medios.find((m) => m.id !== "efectivo" && m.nombre === g.titulo) : null;
                              const lista = med ? g.arr.filter((i) => !i.deuda && !i.soloDeuda && !i.ahorro && !i.devolucion
                                && !i.ingreso && i.monto > 0).map((i) => ({ id: i.mv.id, pesos: i.monto })) : [];
                              const tot = lista.reduce((x, y) => x + y.pesos, 0);
                              if (!med || !lista.length) return null;
                              return (
                                <div style={{ marginTop: 8 }}>
                                  <button className="chip sm"
                                    onClick={() => { if (window.confirm(`¿Ya pagaste el resumen de ${med.nombre}? Descuento ${plata(tot)} de tu caja (lo podés deshacer).`)) onPagarVarios(f.mk, lista, med.nombre); }}>
                                    Ya pagué este resumen · {corta(tot)}
                                  </button>
                                  <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 6, lineHeight: 1.5 }}>
                                    Si lo que pagaste fue otro monto, después usá "Ajustar con el banco" y queda parejo.
                                  </div>
                                </div>
                              );
                            })()}
                            {g.per && onLiquidar && f.mk === mesAct && !filtrando && (() => {
                              const x = g.per;
                              const clave = f.mk + "|" + x.persona;
                              const abierta = liqAbierta === clave;
                              const recibo = x.neto > 0;
                              const falta = Math.abs(x.neto);
                              // Guardamos lo liquidado en el mes, acumulado y con signo
                              const registrar = (monto) => {
                                const m = Math.min(Math.abs(monto), falta);
                                if (!m) return;
                                onLiquidar(f.mk, x.persona, (x.liquidado || 0) + (recibo ? m : -m));
                                setLiqAbierta(null); setLiqValor("");
                              };
                              return (
                                <div style={{ marginTop: 8 }}>
                                  {falta > 0 && (
                                    <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                                      <button className="chip sm" onClick={() => registrar(falta)}>
                                        {recibo ? "Ya me lo pasó" : "Ya se lo pasé"} · {corta(falta)}
                                      </button>
                                      <button className={"chip sm" + (abierta ? " on" : "")}
                                        onClick={() => { setLiqAbierta(abierta ? null : clave); setLiqValor(""); }}>
                                        Una parte
                                      </button>
                                    </div>
                                  )}
                                  {abierta && falta > 0 && (
                                    <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
                                      <input className="num" inputMode="numeric" value={liqValor} autoFocus
                                        placeholder={recibo ? "¿Cuánto te pasó?" : "¿Cuánto le pasaste?"}
                                        onChange={(e) => setLiqValor(e.target.value.replace(/[^\d]/g, ""))}
                                        style={{ textAlign: "right", padding: "9px 11px" }} />
                                      <button onClick={() => registrar(+liqValor || 0)}
                                        style={{ padding: "10px 15px", borderRadius: 9, background: T.tinta,
                                                 color: "#fff", fontSize: 13.5, fontWeight: 600, flexShrink: 0 }}>
                                        Guardar
                                      </button>
                                    </div>
                                  )}
                                  <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 7, lineHeight: 1.5 }}>
                                    {falta > 0
                                      ? (recibo ? `Al marcarlo sumo lo que te pasó a tu caja. ` : `Al marcarlo descuento lo que le pasaste de tu caja. `) +
                                        "Lo que no se salde este mes pasa al que viene."
                                      : "Está todo saldado este mes."}
                                    {x.liquidado ? (
                                      <button onClick={() => onLiquidar(f.mk, x.persona, null)}
                                        style={{ marginLeft: 6, fontSize: 11.5, color: T.ambar, fontWeight: 600 }}>
                                        Deshacer lo registrado
                                      </button>
                                    ) : null}
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        ))}

                        {sald.length > 0 && (
                          <div style={{ borderTop: `1px solid ${T.linea}`, padding: "11px 15px" }}>
                            <button
                              onClick={() => setVerSaldados(verS ? null : f.mk)}
                              style={{ width: "100%", display: "flex", justifyContent: "space-between",
                                       alignItems: "center", fontSize: 12.5, color: T.suave, padding: "3px 0" }}
                            >
                              <span>Ya saldado · {sald.length} {sald.length === 1 ? "movimiento" : "movimientos"}</span>
                              <span style={{ color: T.ambar, fontWeight: 600 }}>{verS ? "Ocultar" : "Ver"}</span>
                            </button>
                            {verS && (() => {
                              // Separado por tarjeta (en el orden en que venció), después efectivo y lo cobrado
                              const gr = {};
                              sald.forEach((it) => {
                                const k = it.ingreso ? "~cobrado" : (it.mv.medio && it.mv.medio !== "efectivo") ? it.mv.medio : "~efectivo";
                                (gr[k] = gr[k] || []).push(it);
                              });
                              const vtoDe = (id) => {
                                const md = medios.find((x) => x.id === id);
                                const c = md && ciclosDe(md).filter((x) => x.vto && periodoDe(x.vto) === f.mk).map((x) => x.vto).sort()[0];
                                return c || "";
                              };
                              const claves = Object.keys(gr).sort((a, b) =>
                                (a[0] === "~") - (b[0] === "~") || (vtoDe(a) < vtoDe(b) ? -1 : 1) || (a < b ? -1 : 1));
                              const abiertoG = (k) => filtrando || grupoSald === f.mk + "|" + k || claves.length === 1;
                              return (
                                <div style={{ marginTop: 6 }}>
                                  {claves.map((k) => {
                                    const lista = gr[k];
                                    const md = medios.find((x) => x.id === k);
                                    const nombre = k === "~cobrado" ? "Cobrado" : k === "~efectivo" ? "Efectivo y débito"
                                      : (md ? md.nombre || md.corto : k);
                                    const v = vtoDe(k);
                                    const tot = lista.reduce((a, x) => a + (+x.base || 0), 0);
                                    const ab = abiertoG(k);
                                    return (
                                      <div key={k} style={{ borderTop: `1px solid ${T.linea}` }}>
                                        <button onClick={() => setGrupoSald(ab && !filtrando ? null : f.mk + "|" + k)}
                                          style={{ width: "100%", display: "flex", justifyContent: "space-between",
                                                   alignItems: "baseline", padding: "10px 0", textAlign: "left" }}>
                                          <span style={{ fontSize: 13, fontWeight: 600 }}>
                                            {nombre}
                                            <span style={{ fontWeight: 400, color: T.tenue, fontSize: 11.5 }}>
                                              {v && md ? ` · venció ${ddmm(v)}` : ""} · {lista.length}
                                            </span>
                                          </span>
                                          <span className="num" style={{ fontSize: 13, color: T.suave }}>
                                            {tot > 0 ? corta(tot) : ""} <span style={{ color: T.ambar }}>{ab ? "▾" : "▸"}</span>
                                          </span>
                                        </button>
                                        {ab && <div style={{ paddingBottom: 6 }}>{lista.map((it) => fila(it))}</div>}
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })()}
                          </div>
                        )}

                        {!pendTodo.length && !(f.netos || []).some((x) => x.neto) && (
                          <div style={{ padding: "0 15px 14px", fontSize: 12.5, color: T.suave, lineHeight: 1.5 }}>
                            No queda nada por pagar ni por cobrar en este mes.
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          );
  };
  const saludo = (() => {
    const h = new Date().getHours();
    return h < 6 ? "Buenas noches" : h < 13 ? "Buen día" : h < 20 ? "Buenas tardes" : "Buenas noches";
  })();

  return (
    <div style={{ padding: 16, paddingBottom: 30 }}>
      {!fv || fv.mk === mesAct ? (
        <PanelSueldo cfg={cfg} setCfg={setCfg} mes={mesEnCurso} mesAct={mesAct}
          medios={medios} movs={movs} onVerGastos={onVerGastos} nav={navSueldo}
          onAjustar={onAjustar} onPagarVarios={onPagarVarios} onLiquidar={onLiquidar} />
      ) : (
        <ResumenSueldo f={fv} nav={navSueldo} cerrado={idxMes(fv.mk) < idxMes(mesAct)} diaCobro={cfg.diaCobro} medios={medios} cfg={cfg}
          inicio={todos[iVer - 1] && idxMes(todos[iVer - 1].mk) >= idxMes(mesAct) ? todos[iVer - 1].saldo : 0} />
      )}
      <ProximosSueldos filas={filas} verMk={verMk} mesAct={mesAct} onElegir={elegirSueldo} />
      {simple && (
        <>
          <Apartados lista={apartados} mesAct={mesAct} mk={fv ? fv.mk : mesAct} onAjustar={onAjustar} />
          <Comprometido key={fv ? fv.mk : mesAct} filas={filas} medios={medios} mesAct={mesAct} mk={fv ? fv.mk : mesAct} cfg={cfg}
            onPagarVarios={onPagarVarios} onImportar={onAbrirImportar} />
          {(!fv || fv.mk === mesAct) && <ProximoParaGastar filas={filas} mesAct={mesAct} diaCobro={cfg.diaCobro} />}
          <button onClick={() => setVerDetalle(!verDetalle)} aria-expanded={verDetalle}
            style={{ width: "100%", minHeight: 46, marginTop: 8, fontSize: 14, fontWeight: 620, color: T.verde }}>
            {verDetalle ? "Ocultar el detalle ▴" : "Ver detalle por sueldo ▾"}
          </button>
        </>
      )}
      {detalle && (
        <>
          <ComoSale f={fv} medios={medios} mesAct={mesAct} onVerGastos={onVerGastos} filas={filas}
            onPagarVarios={onPagarVarios} onImportar={onAbrirImportar} onDesmarcar={onDesmarcar} />
        </>
      )}
      {verLista && (
        <ListaSueldos todos={todos} mesAct={mesAct} verMk={verMk} diaCobro={cfg.diaCobro}
          onElegir={elegirSueldo} onCerrar={() => setVerLista(false)} />
      )}
      <MetaAhorro cfg={cfg} setCfg={setCfg} filas={filas}
        onProgramar={onEditarMov ? () => onEditarMov({ tipo: "ahorro", moneda: "USD", medio: "efectivo", recurrente: true }) : null} />

      {invertido.total > 0 && (
        <button onClick={onVerInvertido} className="card"
          style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "baseline",
                   padding: "12px 15px", marginTop: 10 }}>
          <span style={{ fontSize: 13, color: T.suave }}>Patrimonio total</span>
          <span className="num" style={{ fontSize: 15, fontWeight: 620 }}>{plata(cfg.saldoHoy + invertido.total)} ›</span>
        </button>
      )}

      {undo && onDeshacer && (
        <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "baseline",
                      gap: 8, marginTop: 9 }}>
          <span style={{ fontSize: 11.5, color: T.tenue }}>Acabás de cambiar {undo.que}</span>
          <button onClick={onDeshacer}
            style={{ fontSize: 12, color: T.ambar, fontWeight: 600 }}>Deshacer</button>
        </div>
      )}

      {(cfg.reservasUsd > 0 || filas.some((x) => x.usdComprados > 0)) && (
        <div className="card" style={{ padding: 15, marginTop: 12 }}>
          <div style={{ fontSize: 13, color: T.suave, marginBottom: 8 }}>
            Patrimonio al cierre de {etiqMesLargo(fin.mk)}
          </div>
          {[["Caja en pesos", plata(fin.saldo)],
            ["Reservas", "U$S " + Math.round(fin.reservasUsd).toLocaleString("es-AR")],
            ["Total valuado a " + plata(cfg.tc), plata(fin.patrimonio)]].map(([n, v], i) => (
            <div key={n} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0",
                                  borderTop: i === 2 ? `1px solid ${T.linea}` : "none",
                                  marginTop: i === 2 ? 6 : 0, paddingTop: i === 2 ? 9 : 4 }}>
              <span style={{ fontSize: 13.5, color: i === 2 ? T.tinta : T.suave,
                             fontWeight: i === 2 ? 620 : 400 }}>{n}</span>
              <span className="num" style={{ fontSize: i === 2 ? 15 : 13.5, fontWeight: i === 2 ? 640 : 400 }}>{v}</span>
            </div>
          ))}
          {cfg.tcAuto && (
            <button
              onClick={onRefrescar}
              style={{ marginTop: 11, width: "100%", display: "flex", justifyContent: "space-between",
                       alignItems: "center", fontSize: 12, color: T.suave, paddingTop: 10,
                       borderTop: `1px solid ${T.linea}` }}
            >
              <span>
                {estadoCoti === "buscando" ? "Buscando cotización…"
                 : estadoCoti === "error" && !coti ? "No pude traer la cotización"
                 : coti ? `Dólar ${coti.fuente} · compra ${plata(coti.compra)} · venta ${plata(coti.venta)}`
                 : "Cotización en vivo"}
              </span>
              <span style={{ color: T.ambar, fontWeight: 600 }}>Actualizar</span>
            </button>
          )}
        </div>
      )}

      {pendientesDeuda > 0 && (
        <button onClick={onVerPersonas} className="aviso"
          style={{ width: "100%", textAlign: "left", marginTop: 12, background: T.ambarBg }}>
          <div style={{ fontSize: 13.5, fontWeight: 620, marginBottom: 4 }}>
            {pendientesDeuda === 1
              ? "Tenés un gasto compartido para responder"
              : `Tenés ${pendientesDeuda} gastos compartidos para responder`}
          </div>
          <div style={{ fontSize: 12.5, color: T.suave }}>
            Alguien cargó algo que compartieron, o te avisó que ya te pagó.
          </div>
        </button>
      )}

      {estimados.length > 0 && (
        <button onClick={onAbrirMedios} className="aviso"
          style={{ width: "100%", textAlign: "left", marginTop: 12, background: T.ambarBg }}>
          <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 4 }}>
            {estimados.length === 1 ? "Hay una fecha provisoria" : `Hay ${estimados.length} fechas provisorias`}
          </div>
          <div style={{ fontSize: 12.5, color: T.suave, lineHeight: 1.55 }}>
            {estimados.map((e) => e.m.nombre).filter((v, i, a) => a.indexOf(v) === i).join(", ")}.
            Cuando tengas el resumen a mano, confirmalas para que las cuotas caigan en el mes correcto.
          </div>
        </button>
      )}

      {cerradas.filter((c) => !revisadas[c.id + "|" + c.paga]).map((c) => (
        <div key={c.id} className="aviso" style={{ marginTop: 12, background: T.ambarBg }}>
          <div style={{ fontSize: 14, fontWeight: 620, marginBottom: 5 }}>
            Cerró {c.nombre}
          </div>
          <div style={{ fontSize: 13, color: T.suave, lineHeight: 1.6 }}>
            El resumen que vas a pagar el {c.vto} de {etiqMesLargo(c.paga)} ya quedó definido.
            Es buen momento para abrir ese mes y poner los montos reales.
          </div>
          <button
            onClick={() => onRevisar(c.id + "|" + c.paga)}
            style={{ marginTop: 11, fontSize: 13, color: T.ambar, fontWeight: 600 }}
          >
            Listo, ya lo revisé
          </button>
        </div>
      ))}

      {!movs.length && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 19, fontWeight: 660, letterSpacing: "-0.02em", marginBottom: 6 }}>
            Arranquemos por lo rápido
          </div>
          <div style={{ fontSize: 13.5, color: T.suave, lineHeight: 1.6, marginBottom: 14 }}>
            En dos minutos vas a ver cuánta plata te queda de verdad, mes a mes.
          </div>

          {[["1", "Subí el PDF de un resumen",
             "Cargo todos tus gastos, las cuotas y las fechas de tu tarjeta de una",
             onAbrirImportar, true],
            ["2", "Poné cuánta plata tenés hoy",
             "Lo que hay en la cuenta y en el bolsillo, nada más",
             () => setEditSaldo(true), false],
            ["3", "Cargá tu sueldo",
             "Con el + de abajo, como ingreso que se repite todos los meses",
             null, false],
          ].map(([n, tit, sub, accion, destacado]) => (
            <button key={n} onClick={accion || undefined}
              className="card"
              style={{ width: "100%", textAlign: "left", padding: "14px 15px", marginBottom: 9,
                       display: "flex", gap: 13, alignItems: "flex-start",
                       borderColor: destacado ? T.tinta : T.linea,
                       cursor: accion ? "pointer" : "default" }}>
              <span style={{ width: 24, height: 24, borderRadius: 99, flexShrink: 0,
                             background: destacado ? T.tinta : T.papel,
                             color: destacado ? "#EAF0EC" : T.suave,
                             display: "flex", alignItems: "center", justifyContent: "center",
                             fontSize: 12.5, fontWeight: 660, marginTop: 1 }}>{n}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 14.5, fontWeight: 620 }}>{tit}</span>
                <span style={{ display: "block", fontSize: 12.5, color: T.suave,
                               marginTop: 3, lineHeight: 1.5 }}>{sub}</span>
              </span>
              {accion && <span style={{ fontSize: 18, color: T.tenue, marginTop: 2 }}>›</span>}
            </button>
          ))}

          <div style={{ fontSize: 12, color: T.tenue, marginTop: 12, lineHeight: 1.6,
                        textAlign: "center" }}>
            El resumen se lee en tu teléfono y no se sube a ningún lado.
          </div>
        </div>
      )}

      {escenariosCard}

      {detalle && (<>
      <div style={{ marginTop: 22, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontSize: 15.5, fontWeight: 620 }}>Todo el {fv ? nombreSueldo(fv.mk) : "sueldo"}</span>
        <button onClick={onAbrirAjustes} style={{ fontSize: 13, color: T.ambar, fontWeight: 600 }}>Ajustes</button>
      </div>
      <div style={{ fontSize: 12, color: T.suave, marginTop: 5, lineHeight: 1.5 }}>
        Tocalo para ver cada gasto. Al marcar algo como pagado o cobrado, se ajusta tu caja.
      </div>

      {totPendAnt > 0 && (
        <div className="card" style={{ padding: "11px 14px", marginTop: 14, background: "#F6F7F3" }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>
            {DIA_CORTE ? `Del ${nombrePeriodo(ant.mk).toLowerCase()}` : `De ${etiqMesLargo(ant.mk)}`} quedaron {corta(totPendAnt)} sin marcar ({pendAnt.length})
          </div>
          <div style={{ fontSize: 11.5, color: T.suave, marginTop: 3 }}>
            No se restan de tu caja: tu saldo de hoy ya es el real. Si algo de eso todavía no lo pagaste, cargalo en {DIA_CORTE ? `el ${nombrePeriodo(mesAct).toLowerCase()}` : etiqMesLargo(mesAct)}.
          </div>
        </div>
      )}

      <div className="eje" style={{ marginTop: 18 }}>
        {fv && mesCard(fv, idxMes(fv.mk) < idxMes(mesAct))}
      </div>
      </>)}


      {medios.some((m) => m.id !== "efectivo") && (
        <button onClick={onFinanciar} className="card"
          style={{ width: "100%", textAlign: "left", padding: "14px 15px", marginTop: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>
              <span style={{ display: "block", fontSize: 14, fontWeight: 620 }}>
                ¿Pago todo o el mínimo?
              </span>
              <span style={{ display: "block", fontSize: 12, color: T.suave, marginTop: 3 }}>
                Con la tasa de tu tarjeta y la de tu plata
              </span>
            </span>
            <span style={{ fontSize: 18, color: T.tenue }}>›</span>
          </div>
        </button>
      )}

    </div>
  );
}

/* ===================== PANTALLA: MOVIMIENTOS ===================== */
/* ===================== ANOTADOR DE GASTOS ===================== */
// Libreta del día a día: lo que vas gastando, por fecha de compra. Es INDEPENDIENTE de
// la proyección y de la liquidación del mes: vive en cfg.anotador y no toca movs.
const ANOT_COLORES = ["#17714F", "#C2742B", "#3E6FA8", "#A93B28", "#7A5BA6", "#2E8C8C",
                      "#B59A2E", "#5E6B66", "#C25E85", "#4E8A3E", "#8C5A3C", "#6B7FB8"];
const ANOT_CAT_CORTAS = {
  "Alimentación": "Súper", "Gastronomía y salidas": "Salidas", "Transporte y nafta": "Nafta y transporte",
  "Vivienda y servicios": "Casa y servicios", "Hogar y compras": "Hogar",
};
const nomCat = (c) => ANOT_CAT_CORTAS[c] || c || "Otros";
const DIAS_SEM = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const isoDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const sumaDias = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return isoDe(d); };

function Torta({ datos, total, centro, sub }) {
  // Dona en SVG: cada porción arranca donde terminó la anterior
  const R = 54, r = 36, C = 66;
  let ang = -Math.PI / 2;
  const arcos = datos.filter((d) => d.v > 0).map((d) => {
    const a = total > 0 ? (d.v / total) * Math.PI * 2 : 0;
    const a0 = ang, a1 = ang + Math.min(a, Math.PI * 2 - 0.0001);
    ang += a;
    const p = (rad, ra) => [C + ra * Math.cos(rad), C + ra * Math.sin(rad)];
    const [x0, y0] = p(a0, R), [x1, y1] = p(a1, R), [x2, y2] = p(a1, r), [x3, y3] = p(a0, r);
    const big = a1 - a0 > Math.PI ? 1 : 0;
    return { ...d, path: `M${x0} ${y0}A${R} ${R} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${r} ${r} 0 ${big} 0 ${x3} ${y3}Z` };
  });
  return (
    <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label="Gráfico de torta">
      {arcos.length === 0 && <circle cx={C} cy={C} r={(R + r) / 2} fill="none" stroke={T.linea} strokeWidth={R - r} />}
      {arcos.map((a) => <path key={a.k} d={a.path} fill={a.color} stroke={T.card} strokeWidth="1.5" />)}
      <text x={C} y={C - 2} textAnchor="middle" fontSize="15" fontWeight="680" fill={T.tinta}
            style={{ fontVariantNumeric: "tabular-nums" }}>{centro}</text>
      <text x={C} y={C + 15} textAnchor="middle" fontSize="10" fill={T.tenue}>{sub}</text>
    </svg>
  );
}

// --- Categorías que aprende solas ---
// Cada vez que guardás un gasto, las palabras de "en qué" quedan asociadas a la categoría.
// La próxima vez que escribas algo parecido, sugiere esa. Si no conoce la palabra, usa las pistas fijas.
const MARCAS_TILDE = new RegExp("[\\u0300-\\u036f]", "g");
const sinTildes = (t) => String(t || "").normalize("NFD").replace(MARCAS_TILDE, "").toLowerCase();
const PALABRAS_VACIAS = new Set(["para", "con", "del", "las", "los", "una", "uno", "que", "por", "pago",
  "compra", "cuenta", "dni", "mercadopago", "merpago", "efectivo", "tarjeta", "cuota", "cuotas"]);
const palabrasDe = (t) => sinTildes(t).split(/[^a-z0-9ñ]+/).filter((w) => w.length >= 3 && !PALABRAS_VACIAS.has(w));
const PISTAS_EXTRA = {
  "Alimentación": ["supermerc", "changomas", "hiper", "dia ", "vital", "maxiconsumo", "fiambre", "polleria",
    "pescader", "dietet", "naturist", "kapri", "almacen", "mayorista", "coca", "bebida", "agua mineral"],
  "Gastronomía y salidas": ["starbucks", "havanna", "mostaza", "kfc", "mc ", "vianda", "almuerzo", "cena",
    "merienda", "desayuno", "bodegon", "cerveceria", "vino", "vinoteca", "helado", "empanada"],
  "Transporte y nafta": ["colectivo", "tren", "subte", "micro", "estacionamiento", "lavadero", "gomeria", "taller"],
  "Vivienda y servicios": ["luz", "gas ", "agua", "cable", "jardin", "plomero", "electricista", "gasista"],
  "Suscripciones": ["membres", "suscrip", "abono", "premium", "plan "],
  "Salud": ["farmacity", "clinica", "hospital", "turno", "remedio", "medicamento", "analisis"],
  "Deporte": ["cancha", "entrena", "pileta", "running", "crossfit", "yoga"],
  "Cuidado personal": ["corte de pelo", "manicur", "depila", "spa", "masaj"],
  "Indumentaria": ["zapa", "buzo", "pantalon", "medias", "camisa", "vestido"],
  "Hogar y compras": ["regalo", "juguete", "libreria", "articulos", "planta", "vivero", "mates", "mate "],
};
function adivinarConAprendido(texto, aprendido) {
  const votos = {};
  palabrasDe(texto).forEach((w) => {
    const c = (aprendido || {})[w];
    if (c) Object.entries(c).forEach(([cat, n]) => { votos[cat] = (votos[cat] || 0) + n; });
  });
  const top = Object.entries(votos).sort((a, b) => b[1] - a[1])[0];
  if (top) return { cat: top[0], aprendida: true };
  const t = sinTildes(texto);
  for (const [cat, pistas] of Object.entries(PISTAS_EXTRA))
    if (pistas.some((p) => t.includes(p))) return { cat, aprendida: false };
  return { cat: adivinarCategoria(t), aprendida: false };
}
function aprender(aprendido, texto, cat) {
  const a = { ...(aprendido || {}) };
  palabrasDe(texto).forEach((w) => {
    const prev = a[w] || {};
    a[w] = { ...prev, [cat]: Math.min(50, (prev[cat] || 0) + 1) };
  });
  return a;
}

// Interpreta un gasto escrito o dictado: "coca 4500 efvo", "nafta 35 lucas icbc",
// "cena 24.000 master con sol", "uber 8900 ayer", "zapas 90k hipo 3 cuotas".
function interpretarGasto(texto, medios, aprendido, personas = [], fechaBase) {
  const original = String(texto || "").trim();
  let t = " " + sinTildes(original) + " ";
  // Reintegro: "reintegro del 25% (tope 20 mil) a la primer cuota / a la caja". Se saca antes del monto.
  let dev = null;
  const md = t.match(/\b(reintegro|devolucion|te devuelven|devuelven)\b[^.\n]*/);
  if (md) {
    const cl = md[0];
    const mp = cl.match(/(\d{1,3})\s*(%|por ?ciento)/);
    const mt = cl.match(/tope\s*(?:de\s*)?\$?\s*(\d[\d.,]*)\s*(k|mil|lucas?)?/);
    const tope = mt ? Math.round(parseFloat(mt[1].replace(/[.,](?=\d{3})/g, "").replace(",", ".")) * (mt[2] ? 1000 : 1)) : 0;
    const pctD = mp ? Math.min(100, +mp[1]) : 0;
    if (pctD > 0 || tope > 0) {
      dev = { ...(pctD > 0 ? { devPct: pctD } : {}), ...(tope > 0 ? { devTope: tope } : {}),
              devDestino: /\b(caja|cuenta)\b/.test(cl) ? "caja" : "tarjeta",
              ...(/primer|mismo resumen|este resumen/.test(cl) ? { devMes: "mismo" }
                : /siguiente|proximo|que viene/.test(cl) ? { devMes: "siguiente" } : {}) };
      t = t.replace(cl, " ");
    }
  }
  // Monto: el primer número, con miles, decimales y "k / mil / lucas / palos"
  const mm = t.match(/(\d[\d.,]*)\s*(k|mil|lucas?|luquitas?|palos?|m)?(?=[^a-z0-9]|$)/);
  if (!mm) return null;
  let num = mm[1];
  const mult = mm[2] ? (/^(palo|m$)/.test(mm[2]) ? 1e6 : 1000) : 1;
  if (mult > 1) num = num.replace(",", ".");
  else if (/^\d{1,3}([.,]\d{3})+([.,]\d{1,2})?$/.test(num)) num = num.replace(/[.,](?=\d{3})/g, "").replace(",", ".");
  else num = num.replace(",", ".");
  const monto = Math.round(parseFloat(num) * mult);
  if (!isFinite(monto) || monto <= 0) return null;
  t = t.replace(mm[0], " ");
  // Cuotas
  let cuotas = 1;
  const mc = t.match(/(\d{1,2})\s*cuotas?/);
  if (mc) { cuotas = +mc[1]; t = t.replace(mc[0], " "); }
  // Fecha
  let fecha = fechaBase || hoyISO();
  if (/\bayer\b/.test(t)) { fecha = sumaDias(fecha, -1); t = t.replace(/\bayer\b/, " "); }
  if (/\banteayer\b/.test(t)) { fecha = sumaDias(fecha, -2); t = t.replace(/\banteayer\b/, " "); }
  // Medio de pago
  const alias = [];
  medios.forEach((m) => {
    [m.id, m.corto, m.nombre].filter(Boolean).forEach((a) => alias.push([sinTildes(a), m.id]));
    if (m.id === "efectivo") ["efvo", "efectivo", "debito", "cash", "mp", "mercado pago", "mercadopago", "transferencia", "billetera"].forEach((a) => alias.push([a, m.id]));
    if (m.id === "hipo") ["hipotecario"].forEach((a) => alias.push([a, m.id]));
    if (m.id === "bna") ["nacion", "banco nacion"].forEach((a) => alias.push([a, m.id]));
    if (m.id === "master") ["mastercard"].forEach((a) => alias.push([a, m.id]));
  });
  // El banco ("con provincia") y el nombre sin la marca ("Visa Provincia" → "provincia"),
  // si no hay otra tarjeta que se llame igual
  medios.forEach((m) => {
    if (m.id === "efectivo") return;
    const extra = [m.banco && m.banco !== "Otro" ? m.banco : "",
                   String(m.nombre || "").replace(/\b(visa|master(card)?|amex|american express|cabal|signature|black|platinum|gold)\b/gi, "")];
    extra.map((a) => sinTildes(a).replace(/\s+/g, " ").trim()).filter((a) => a.length >= 3).forEach((a) => {
      if (alias.some(([x]) => x === a)) return;
      if (medios.some((o) => o.id !== m.id && o.id !== "efectivo"
          && (sinTildes(o.banco || "") === a || sinTildes(o.nombre || "").includes(a)))) return;
      alias.push([a, m.id]);
    });
  });
  alias.sort((a, b) => b[0].length - a[0].length);
  let medio = (medios.find((m) => m.id === "efectivo") || medios[0] || {}).id || "efectivo";
  for (const [a, id] of alias) {
    const re = new RegExp("(^|[^a-z0-9])(con |en |por )?" + a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=[^a-z0-9]|$)");
    if (a.length >= 2 && re.test(t)) { medio = id; t = t.replace(re, " "); break; }
  }
  // Compartido: "con sol", "pagó betty", "mitad", "un tercio"
  let persona = "", pct = 0.5, pagadoPor = "yo";
  // Se reconoce por el nombre completo, el primer nombre o el comienzo ("fede" → Federico)
  const quienEs = (w) => personas.find((p) => sinTildes(p) === w)
    || (w.length >= 3 && personas.find((p) => sinTildes(p).split(/\s+/).some((x) => x.startsWith(w))));
  const rePer = /\b(pago|con|de|a)\s+(?=([a-z]+(?:\s+[a-z]+)?))/g;
  let mp;
  while ((mp = rePer.exec(t))) {
    const dos = mp[2], uno = dos.split(" ")[0];
    rePer.lastIndex = mp.index + mp[1].length;
    const p = quienEs(dos) || quienEs(uno);
    if (!p) continue;
    persona = p;
    if (mp[1] === "pago") pagadoPor = "otro";
    const quitar = mp[1] + " " + (quienEs(dos) ? dos : uno);
    t = t.slice(0, mp.index) + " " + t.slice(mp.index).replace(new RegExp(quitar.replace(/\s+/g, "\\s+")), " ");
    break;
  }
  if (/\btercio\b/.test(t)) pct = 1 / 3;
  // "visa" o "tarjeta" sueltos no son parte del nombre si ya sabemos qué tarjeta es
  if (medio !== "efectivo") t = t.replace(/\b(visa|tarjeta|credito)\b/g, " ");
  if (/\btodo\b/.test(t) && persona) pct = 1;
  t = t.replace(/\b(mitad|tercio|un|todo|pague|gaste|en|de|del|la|el|los|las|con|por|y|para|pesos|\$)\b/g, " ");
  const palabras = original.split(/\s+/).filter((w) => {
    const n = sinTildes(w).replace(/[^a-z0-9ñ]/g, "");
    return n && t.includes(" " + n + " ") || (n && new RegExp("(^|[^a-z0-9])" + n + "(?=[^a-z0-9]|$)").test(t));
  });
  let detalle = palabras.join(" ").replace(/\s+/g, " ").trim();
  if (!detalle) detalle = "Gasto";
  detalle = detalle.charAt(0).toUpperCase() + detalle.slice(1);
  const categoria = adivinarConAprendido(detalle, aprendido).cat;
  return { monto, detalle, medio, fecha, categoria,
           ...(cuotas > 1 && medio !== "efectivo" ? { cuotas } : {}),
           ...(persona ? { persona, pct, pagadoPor } : {}),
           ...(dev && pagadoPor !== "otro"
             ? { ...dev, devDestino: medio === "efectivo" ? "caja" : dev.devDestino } : {}) };
}

// ---- Comprobantes: texto leído de la captura de un pago (Mercado Pago o MODO) ----
const MESES_ABR = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12 };
function esComprobante(texto) {
  const t = sinTildes(texto);
  const marcas = [/\bpagaste\b/, /id de pago/, /\bn\S{0,3} de operacion/, /transferencia enviada/, /nombre en el resumen/,
                  /compartir comprobante/, /\baprobado\b/, /en \d+ pagos?\b/, /con (visa|master|amex)/,
                  /comprobante de (transferencia|pago)/, /origen y destino/, /\b(cvu|cbu)\b/, /codigo de identificacion/, /\bmotivo\b/];
  return /\$\s*\d/.test(t) && marcas.filter((r) => r.test(t)).length >= 2;
}
// "40.629,99" / "22.080" / "37.285" → entero
function plataArg(x) {
  let n = String(x || "").trim();
  if (/,\d{1,2}$/.test(n)) n = n.replace(/\./g, "").replace(",", ".");
  else n = n.replace(/[.,](?=\d{3}(\D|$))/g, "");
  const v = Math.round(parseFloat(n));
  return isFinite(v) ? v : 0;
}
function interpretarComprobante(texto, medios, mpTarjetas = {}, aprendido = {}, fechaBase) {
  const original = String(texto || "");
  const lineas = original.split(/\r?\n|\s\|\s/).map((l) => l.trim()).filter(Boolean);
  const t = " " + sinTildes(original).replace(/\s+/g, " ") + " ";
  // Monto: el primer importe en pesos (los siguientes son promos, reintegros, etc.)
  const mm = original.match(/\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/);
  const monto = mm ? plataArg(mm[1]) : 0;
  if (!(monto > 0)) return null;
  // Fecha: "El 14/10/2026 a las 20:13", "10/nov - 16:25", "Pagaste · 7 oct"
  const base = fechaBase || hoyISO();
  let fecha = base;
  const f1 = original.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  const f2 = sinTildes(original).match(/(\d{1,2})\s*[\/ ]\s*(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*(?:\s*[\/ ]\s*(\d{4}))?/);
  if (f1) fecha = `${f1[3]}-${String(f1[2]).padStart(2, "0")}-${String(f1[1]).padStart(2, "0")}`;
  else if (f2) {
    let y = f2[3] ? +f2[3] : +base.slice(0, 4);
    let c = `${y}-${String(MESES_ABR[f2[2]]).padStart(2, "0")}-${String(f2[1]).padStart(2, "0")}`;
    if (!f2[3] && c > base) c = `${y - 1}-${c.slice(5)}`;
    fecha = c;
  }
  // Tarjeta (últimos 4) y cuotas
  const mt = original.match(/(?:cr[eé]dito|d[eé]bito|visa|master(?:card)?|amex|[*•·]{2,}|terminada en)\s*[·•.\-*]*\s*(\d{4})\b/i);
  const ult4 = mt ? mt[1] : "";
  const mq = t.match(/ en (\d{1,2}) pagos? /);
  const cuotas = mq ? +mq[1] : 1;
  const conTarjeta = /(credito|debito|visa|master|amex)/.test(t) && !/dinero disponible/.test(t);
  // Medio: primero por la tarjeta que ya asociaste, después por el banco que figura (icbc, nacion…)
  const genericas = new Set(["visa", "master", "mastercard", "amex", "credito", "debito", "tarjeta", "banco", "pago"]);
  let medio = "";
  if (ult4 && mpTarjetas[ult4] && medios.some((m) => m.id === mpTarjetas[ult4])) medio = mpTarjetas[ult4];
  if (!medio && conTarjeta) {
    const puntaje = medios.filter((m) => m.id !== "efectivo").map((m) => {
      const pal = [...new Set(sinTildes([m.id, m.corto, m.nombre].filter(Boolean).join(" ")).split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3 && !genericas.has(w)))];
      return [m, pal.filter((w) => new RegExp("(^|[^a-z0-9])" + w).test(t) || (w === "hipo" && /hipotecario/.test(t))
        || (w === "bna" && /nacion/.test(t))).length];
    }).sort((a, b) => b[1] - a[1]);
    if (puntaje.length && puntaje[0][1] > 0 && (puntaje.length < 2 || puntaje[1][1] < puntaje[0][1])) medio = puntaje[0][0].id;
  }
  const efec = (medios.find((m) => m.id === "efectivo") || medios[0] || {}).id || "efectivo";
  // Sin ninguna pista de con qué se pagó (por ejemplo un comprobante de transferencia): no tocamos el saldo
  const dineroDisp = /dinero disponible/.test(t);
  // Si con Mercado Pago usás una sola tarjeta, es la que se supone cuando el comprobante no dice con qué se pagó
  let supuesto = false;
  if (!medio && !dineroDisp) {
    const unicas = [...new Set(Object.values(mpTarjetas || {}).filter((id) => medios.some((m) => m.id === id)))];
    if (unicas.length === 1) { medio = unicas[0]; supuesto = true; }
  }
  const sinMedio = !medio && (conTarjeta || !dineroDisp);
  if (!medio) medio = efec;
  // Comercio: la línea anterior a "Pagaste", o la que sigue al importe; si es una transferencia, el nombre del resumen
  let nombre = "";
  const iPag = lineas.findIndex((l) => /^pagaste\b/i.test(sinTildes(l)));
  const resumen = original.match(/nombre en el resumen de la tarjeta\s*[:\n ]\s*([^\n|]+)/i);
  const malas = /^(detalle|comprobante|compartir|aprobado|pago|transferencia|origen|destino|motivo|con promo|promo|[-$\d.,\s]+)/i;
  // "Comprobante de transferencia": el nombre es el de DESTINO (el segundo bloque de "Origen y destino")
  const iOD = lineas.findIndex((l) => /^origen y destino/i.test(sinTildes(l)));
  if (iOD >= 0 && /comprobante de transferencia/.test(t)) {
    let vioCuit = false;
    for (let i = iOD + 1; i < lineas.length; i++) {
      const l = lineas[i], n = sinTildes(l);
      if (/cuit|cuil/.test(n)) { vioCuit = true; continue; }
      if (vioCuit && !/\d/.test(l) && !/^(mercado pago|n\S{0,3} de operacion|codigo|motivo|origen|destino|nombre en el resumen|referencia|acciones)/.test(n)) { nombre = l; break; }
    }
  }
  if (nombre) { /* ya lo tenemos */ }
  else if (iPag > 0) nombre = lineas[iPag - 1];
  else {
    const iImp = lineas.findIndex((l) => /\$\s*\d/.test(l));
    for (let i = iImp + 1; i < lineas.length && i <= iImp + 4; i++) {
      if (!malas.test(sinTildes(lineas[i]).trim())) { nombre = lineas[i]; break; }
    }
  }
  if (!nombre && resumen) nombre = resumen[1].replace(/^MERPAGO\*/i, "");
  nombre = limpiarComercio(nombre) || nombre || "";
  nombre = nombre.replace(/\s+/g, " ").trim();
  let detalle = nombre || "Pago";
  if (/transferencia enviada/.test(t) && nombre) detalle = nombre;   // a quién se la mandaste
  detalle = detalle.charAt(0).toUpperCase() + detalle.slice(1);
  const categoria = adivinarConAprendido(detalle, aprendido).cat;
  return { monto, detalle, medio, fecha, categoria,
           ...(cuotas > 1 && medio !== efec ? { cuotas } : {}),
           ...(ult4 ? { tarjeta: ult4 } : {}),
           ...(supuesto ? { nota: "Medio supuesto (el comprobante no dice con qué pagaste): revisalo" } : {}),
           ...(sinMedio ? { sinMedio: true, nota: "Revisá con qué pagaste (el comprobante no lo dice)" } : {}) };
}

// Las pantallas y hojas fijas siguen al "viewport visual" (lo que se ve con el teclado abierto).
// En iPhone, si quedan pegadas a la ventana entera, Safari dibuja el cursor de los campos fuera de lugar.
const PANTALLA = { position: "fixed", left: 0, right: 0, top: "var(--vv-top, 0px)", height: "var(--vv-h, 100%)" };
function seguirViewport() {
  if (typeof window === "undefined") return () => {};
  const vv = window.visualViewport;
  const poner = () => {
    const r = document.documentElement.style;
    r.setProperty("--vv-top", (vv ? vv.offsetTop : 0) + "px");
    r.setProperty("--vv-h", (vv ? vv.height : window.innerHeight) + "px");
  };
  poner();
  if (!vv) return () => {};
  vv.addEventListener("resize", poner); vv.addEventListener("scroll", poner);
  return () => { vv.removeEventListener("resize", poner); vv.removeEventListener("scroll", poner); };
}

// Alto real de la pantalla visible. En iPhone, con el teclado abierto, Safari achica y corre el "viewport visual":
// si la pantalla fija no lo sigue, el cursor de los campos queda flotando en otro lado.
function useViewportVisible() {
  const leer = () => {
    const vv = typeof window !== "undefined" && window.visualViewport;
    return vv ? { top: vv.offsetTop, alto: vv.height } : { top: 0, alto: typeof window !== "undefined" ? window.innerHeight : 800 };
  };
  const [v, setV] = useState(leer);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const f = () => setV(leer());
    vv.addEventListener("resize", f); vv.addEventListener("scroll", f);
    return () => { vv.removeEventListener("resize", f); vv.removeEventListener("scroll", f); };
  }, []);
  return v;
}

function AltaGasto({ medios, inicial, personas = [], aprendido = {}, onGuardar, onBorrar, onCerrar }) {
  const ini = inicial || {};
  const vista = useViewportVisible();
  const [monto, setMonto] = useState(inicial ? String(Math.round(ini.monto)) : "");
  // Al editar, el monto arranca "seleccionado": el primer número que tocás lo reemplaza
  const [reemplazar, setReemplazar] = useState(!!inicial);
  const [detalle, setDetalle] = useState(ini.detalle || "");
  const [medio, setMedio] = useState(ini.medio || (medios.find((m) => m.id === "efectivo") || medios[0] || {}).id || "efectivo");
  // La categoría queda "fija" solo si la elegiste a mano; si no, sigue lo que escribís
  const [cat, setCat] = useState(ini.catManual ? ini.categoria : "");
  const hoy = hoyISO();
  const [fecha, setFecha] = useState(ini.fecha || hoy);
  const [cuotas, setCuotas] = useState(ini.cuotas || 1);
  const [persona, setPersona] = useState(ini.persona || "");
  const [nuevaPersona, setNuevaPersona] = useState("");
  const [agregandoPersona, setAgregandoPersona] = useState(false);
  const [pct, setPct] = useState(ini.pct != null ? Math.round(ini.pct * 100) : 50);
  const [pagoOtro, setPagoOtro] = useState(ini.pagadoPor === "otro");
  // Si pagó la otra persona: con qué pagó no importa, importa cuándo se lo devolvés
  const [devolverEn, setDevolverEn] = useState(ini.devolverEn || "");
  const [nota, setNota] = useState(ini.nota || "");
  // Reintegro del banco: % con tope (o un fijo en el tope), a la caja de ahorro o al resumen
  const [devPct, setDevPct] = useState(ini.devPct ? String(ini.devPct) : "");
  const [devTope, setDevTope] = useState(ini.devTope ? String(ini.devTope) : "");
  const [devDestino, setDevDestino] = useState(ini.devDestino === "tarjeta" || ini.devDestino === "caja" ? ini.devDestino : "");
  const [devMes, setDevMes] = useState(ini.devMes || "");
  // Qué opción extra está abierta (una por vez) y si estás escribiendo con el teclado del iPhone
  const [abierto, setAbierto] = useState("");
  const [escribiendo, setEscribiendo] = useState(false);
  const [confirmaBorrar, setConfirmaBorrar] = useState(false);

  const n = parseInt(monto || "0", 10);
  const sug = adivinarConAprendido(detalle, aprendido);
  const catFinal = cat || sug.cat;
  const tecla = (t) => {
    if (reemplazar) {
      setReemplazar(false);
      if (t === "b") return setMonto("");
      if (t === "000") return setMonto("");
      return setMonto(t === "0" ? "" : t);
    }
    if (t === "b") return setMonto(monto.slice(0, -1));
    if (t === "000") return setMonto(monto && monto.length < 8 ? monto + "000" : monto);
    if (monto.length < 10) setMonto((monto === "0" ? "" : monto) + t);
  };
  const quien = (agregandoPersona ? nuevaPersona.trim() : persona) || "";
  const debo = !!quien && pagoOtro;
  const opcDev = opcionesDevolver(fecha);
  const devolverFinal = debo ? (opcDev.includes(devolverEn) || (devolverEn && idxMes(devolverEn) >= idxMes(opcDev[0]))
    ? devolverEn : opcDev[0]) : "";
  const esTarjeta = !debo && medio !== "efectivo";
  const parte = quien ? Math.round(n * (pct / 100)) : 0;
  const cuotasOk = esTarjeta ? cuotas : 1;
  const dPct = Math.min(100, +devPct || 0), dTope = +devTope || 0;
  const hayDev = !pagoOtro && (dPct > 0 || dTope > 0);
  const destinoDev = esTarjeta ? (devDestino || "tarjeta") : "caja";
  const cuandoDev = devMes || "mismo";
  const montoDev = hayDev ? Math.round(dPct > 0 ? Math.min(n * dPct / 100, dTope > 0 ? dTope : Infinity) : dTope) : 0;
  const guardar = () => {
    if (n <= 0) return;
    // Se parte de lo que ya tenía (origen, comprobante, Mercado Pago…) y se pisa lo que muestra el form
    const base = { ...ini };
    ["cuotas", "persona", "pct", "pagadoPor", "nota", "catManual", "devPct", "devTope", "devMes", "devDestino", "sinMedio", "devolverEn"]
      .forEach((k) => { delete base[k]; });
    if (ini.sinMedio && medio === ini.medio) base.sinMedio = true;
    onGuardar({
      ...base,
      id: ini.id || "a" + Date.now(),
      fecha, monto: n, detalle: detalle.trim() || nomCat(catFinal),
      medio: debo ? "efectivo" : medio, categoria: catFinal, ...(cat ? { catManual: true } : {}),
      ...(cuotasOk > 1 ? { cuotas: cuotasOk } : {}),
      ...(quien ? { persona: quien, pct: pct / 100, pagadoPor: pagoOtro ? "otro" : "yo" } : {}),
      ...(debo ? { devolverEn: devolverFinal } : {}),
      ...(nota.trim() ? { nota: nota.trim() } : {}),
      ...(hayDev ? { ...(dPct > 0 ? { devPct: dPct } : {}), ...(dTope > 0 ? { devTope: dTope } : {}),
                     devDestino: destinoDev, devMes: cuandoDev } : {}),
    });
    onCerrar();
  };
  const ayer = sumaDias(hoy, -1);
  // Las categorías: la sugerida primero, después el resto
  const cats = [catFinal, ...CATEGORIAS.filter((c) => c !== catFinal && c !== "Préstamos")];
  // "Provinci" (nombre corto recortado) se muestra como el banco entero
  const etiq = (m) => (m.banco && m.banco !== "Otro" && m.corto && m.corto.length === 8 && m.banco.length > 8
    && m.banco.length <= 12 && sinTildes(m.banco).startsWith(sinTildes(m.corto)) ? m.banco : m.corto || m.nombre);
  const medioSel = medios.find((m) => m.id === medio);
  const fechaTxt = fecha === hoy ? "Hoy" : fecha === ayer ? "Ayer"
    : new Date(fecha + "T12:00:00").toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" });

  // Resumen de una línea debajo del monto
  const resumen = [
    !debo && medioSel ? etiq(medioSel) : "",
    cuotasOk > 1 && n > 0 ? `${cuotasOk} cuotas de ${plata(Math.round(n / cuotasOk))}` : "",
    quien && n > 0 ? (pagoOtro ? `pagó ${quien}, se lo devolvés con el ${nombreSueldo(devolverFinal)}` : `${quien} te debe ${plata(parte)}`) : "",
    hayDev && n > 0 ? `te devuelven ${plata(montoDev)}` : "",
  ].filter(Boolean).join(" · ");

  const fila = { display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2,
                 WebkitMaskImage: "linear-gradient(90deg, #000 93%, transparent)", maskImage: "linear-gradient(90deg, #000 93%, transparent)" };
  const rotulo = { fontSize: 11.5, color: T.tenue, margin: "16px 0 7px", fontWeight: 600, letterSpacing: ".02em", textTransform: "uppercase" };
  const foco = { onFocus: () => setEscribiendo(true), onBlur: () => setEscribiendo(false) };
  const alListo = (e) => { if (e.key === "Enter") e.currentTarget.blur(); };

  // Opciones extra: una fila por opción, con lo elegido a la derecha; se abre de a una
  const opcion = (k, titulo, valor, activo, cuerpo) => (
    <div key={k} style={{ borderTop: `1px solid ${T.linea}` }}>
      <button onClick={() => setAbierto(abierto === k ? "" : k)}
        style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "13px 2px", textAlign: "left" }}>
        <span style={{ fontSize: 14.5, fontWeight: 560, flex: "0 0 auto" }}>{titulo}</span>
        <span style={{ flex: 1, minWidth: 0, textAlign: "right", fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis",
                       whiteSpace: "nowrap", color: activo ? T.verde : T.tenue, fontWeight: activo ? 600 : 400 }}>{valor}</span>
        <span style={{ color: T.tenue, fontSize: 13, transform: abierto === k ? "rotate(90deg)" : "none",
                       transition: "transform .15s" }}>›</span>
      </button>
      {abierto === k && <div style={{ paddingBottom: 14 }}>{cuerpo}</div>}
    </div>
  );

  return (
    <div style={{ position: "fixed", left: 0, right: 0, top: vista.top, height: vista.alto, background: T.papel,
                                 zIndex: 85, display: "flex", flexDirection: "column", maxWidth: 470, margin: "0 auto",
                                 minHeight: 0 }}>
      <div style={{ padding: "12px 16px 4px", display: "flex", justifyContent: "space-between", alignItems: "center", flex: "0 0 auto" }}>
        <button onClick={onCerrar} style={{ fontSize: 15, color: T.suave, minWidth: 64, textAlign: "left" }}>Cancelar</button>
        <span style={{ fontSize: 14.5, fontWeight: 620 }}>{inicial ? "Editar gasto" : "Anotar gasto"}</span>
        {inicial
          ? <button onClick={() => setConfirmaBorrar(true)}
              style={{ fontSize: 14, color: T.rojo, fontWeight: 600, minWidth: 64, textAlign: "right" }}>Borrar</button>
          : <span style={{ minWidth: 64 }} />}
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "0 18px", minHeight: 0, WebkitOverflowScrolling: "touch" }}>
        <button onClick={() => { if (document.activeElement) document.activeElement.blur(); }}
          style={{ display: "block", width: "100%", textAlign: "center", padding: "8px 0 2px" }} aria-label="Monto">
          <span className="plata" style={{ fontSize: 44, padding: "0 10px", borderRadius: 12,
                 color: n > 0 ? T.tinta : T.tenue, background: reemplazar && n > 0 ? T.ambarBg : "transparent" }}>
            {n > 0 ? plata(n) : "$0"}
          </span>
        </button>
        <div style={{ textAlign: "center", fontSize: 12.5, color: T.suave, minHeight: 18, marginTop: 2 }}>
          {reemplazar && n > 0 ? "Tocá un número para cambiar el monto" : resumen || " "}
        </div>

        <input value={detalle} onChange={(e) => setDetalle(e.target.value)} {...foco} onKeyDown={alListo}
          placeholder="¿En qué? (ej: verdulería, Uber)" enterKeyHint="done" autoCapitalize="sentences" autoComplete="off"
          style={{ marginTop: 12, fontSize: 16, padding: "12px 14px", borderRadius: 12 }} />

        <div style={rotulo}>Categoría{!cat && detalle.trim() ? (sug.aprendida ? " · la aprendí de vos" : " · sugerida") : ""}</div>
        <div className="scroll" style={fila}>
          {cats.map((c) => (
            <button key={c} className={"chip sm" + (catFinal === c ? " on" : "")}
              onClick={() => setCat(c === cat ? "" : c)} style={{ flex: "0 0 auto" }}>{nomCat(c)}</button>
          ))}
          <span style={{ flex: "0 0 18px" }} />
        </div>

        {!debo && (
          <>
            <div style={rotulo}>Con qué</div>
            <div className="scroll" style={fila}>
              {medios.map((m) => (
                <button key={m.id} className={"chip sm" + (medio === m.id ? " on" : "")}
                  onClick={() => setMedio(m.id)} style={{ flex: "0 0 auto" }}>{etiq(m)}</button>
              ))}
              <span style={{ flex: "0 0 18px" }} />
            </div>
          </>
        )}

        <div style={rotulo}>Cuándo</div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <button className={"chip sm" + (fecha === hoy ? " on" : "")} onClick={() => setFecha(hoy)}>Hoy</button>
          <button className={"chip sm" + (fecha === ayer ? " on" : "")} onClick={() => setFecha(ayer)}>Ayer</button>
          <label className={"chip sm" + (fecha !== hoy && fecha !== ayer ? " on" : "")}
            style={{ position: "relative", flex: 1, textAlign: "center", overflow: "hidden" }}>
            {fecha !== hoy && fecha !== ayer ? fechaTxt : "Otro día"}
            <input type="date" value={fecha} max={hoy} onChange={(e) => e.target.value && setFecha(e.target.value)}
              aria-label="Elegir fecha" style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", height: "100%" }} />
          </label>
        </div>

        <div style={{ marginTop: 18 }}>
          {opcion("comp", "Compartido",
            quien ? (pagoOtro ? `Pagó ${quien} · ${nombreSueldo(devolverFinal)}` : `${quien} · ${pct}%`) : "Solo mío", !!quien,
            <>
              <div className="scroll" style={fila}>
                <button className={"chip sm" + (!quien ? " on" : "")} style={{ flex: "0 0 auto" }}
                  onClick={() => { setPersona(""); setAgregandoPersona(false); }}>Solo mío</button>
                {personas.map((p) => (
                  <button key={p} className={"chip sm" + (!agregandoPersona && persona === p ? " on" : "")} style={{ flex: "0 0 auto" }}
                    onClick={() => { setPersona(p); setAgregandoPersona(false); }}>{p}</button>
                ))}
                <button className={"chip sm" + (agregandoPersona ? " on" : "")} style={{ flex: "0 0 auto" }}
                  onClick={() => setAgregandoPersona(true)}>+ Otra persona</button>
                <span style={{ flex: "0 0 18px" }} />
              </div>
              {agregandoPersona && (
                <input value={nuevaPersona} onChange={(e) => setNuevaPersona(e.target.value)} {...foco} onKeyDown={alListo}
                  placeholder="Nombre" enterKeyHint="done" style={{ marginTop: 8, padding: "10px 12px", fontSize: 16 }} />
              )}
              {quien && (
                <>
                  <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
                    {[50, 33, 100].map((v) => (
                      <button key={v} className={"chip sm" + (pct === v ? " on" : "")} onClick={() => setPct(v)}>
                        {v === 100 ? "Todo de " + quien : v === 50 ? "Mitad" : "Un tercio"}
                      </button>
                    ))}
                    <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, color: T.suave }}>
                      <input inputMode="numeric" value={pct} {...foco}
                        onChange={(e) => setPct(Math.min(100, Math.max(0, parseInt(e.target.value.replace(/\D/g, "") || "0", 10))))}
                        style={{ width: 54, padding: "6px 8px", fontSize: 16, textAlign: "center" }} />%
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                    <button className={"chip sm" + (!pagoOtro ? " on" : "")} onClick={() => setPagoOtro(false)}>Pagué yo</button>
                    <button className={"chip sm" + (pagoOtro ? " on" : "")} onClick={() => setPagoOtro(true)}>Pagó {quien}</button>
                  </div>
                  {pagoOtro && (
                    <div style={{ marginTop: 10 }}>
                      <div style={{ fontSize: 12.5, color: T.suave, marginBottom: 6 }}>¿Cuándo se lo devolvés?</div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {opcDev.map((mk, k) => (
                          <button key={mk} className={"chip sm" + (devolverFinal === mk ? " on" : "")}
                            onClick={() => setDevolverEn(mk)}>
                            {k === 0 ? "Este sueldo" : nombreSueldo(mk).replace(/^s/, "S")}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>)}

          {esTarjeta && opcion("cuo", "Cuotas",
            cuotasOk > 1 ? `${cuotasOk} de ${plata(Math.round(n / cuotasOk))}` : "1 pago", cuotasOk > 1,
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {[1, 3, 6, 9, 12, 18].map((c) => (
                <button key={c} className={"chip sm" + (cuotas === c ? " on" : "")}
                  onClick={() => setCuotas(c)}>{c === 1 ? "1 pago" : c}</button>
              ))}
            </div>)}

          {!pagoOtro && opcion("dev", "Reintegro",
            hayDev ? `${dPct > 0 ? dPct + "%" : "Fijo"} · ${plata(montoDev)}` : "No", hayDev,
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                {[10, 20, 25, 30, 50].map((v) => (
                  <button key={v} className={"chip sm" + (dPct === v ? " on" : "")}
                    onClick={() => setDevPct(dPct === v ? "" : String(v))}>{v}%</button>
                ))}
                <input inputMode="numeric" value={[10, 20, 25, 30, 50].includes(dPct) ? "" : devPct} placeholder="otro %" {...foco}
                  onChange={(e) => setDevPct(e.target.value.replace(/\D/g, "").slice(0, 3))}
                  style={{ width: 74, padding: "6px 8px", fontSize: 16, textAlign: "center" }} />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
                <span style={{ fontSize: 13, color: T.suave, whiteSpace: "nowrap" }}>Tope $</span>
                <input inputMode="numeric" value={devTope} placeholder="sin tope (o monto fijo)" {...foco}
                  onChange={(e) => setDevTope(e.target.value.replace(/\D/g, ""))}
                  style={{ flex: 1, padding: "8px 10px", fontSize: 16 }} />
              </div>
              {hayDev && (
                <>
                  {esTarjeta && (
                    <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                      {[["tarjeta", "Al resumen"], ["caja", "A la caja de ahorro"]].map(([v, t]) => (
                        <button key={v} className={"chip sm" + (destinoDev === v ? " on" : "")}
                          onClick={() => { setDevDestino(v); setDevMes(""); }}>{t}</button>
                      ))}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                    {(destinoDev === "caja"
                      ? [["mismo", "Este mes"], ["siguiente", "El mes que viene"]]
                      : [["mismo", "Con la 1.ª cuota"], ["siguiente", "En el resumen siguiente"]]
                    ).map(([v, t]) => (
                      <button key={v} className={"chip sm" + (cuandoDev === v ? " on" : "")}
                        onClick={() => setDevMes(v)}>{t}</button>
                    ))}
                  </div>
                  <div style={{ marginTop: 10, padding: "9px 12px", background: T.verdeBg, borderRadius: 10,
                                fontSize: 12.5, lineHeight: 1.5 }}>
                    Te devuelven <b className="num">{plata(montoDev)}</b>
                    {dPct > 0 && dTope > 0 && n * dPct / 100 > dTope ? " (llegaste al tope)" : ""}.
                    {destinoDev === "caja" ? " Entra como plata en tu cuenta." : " Baja lo que pagás de esa tarjeta."}
                    {" "}Cuenta en el flujo cuando el gasto pase a Movimientos.
                  </div>
                </>
              )}
            </>)}

          {opcion("nota", "Nota", nota.trim() || "Opcional", !!nota.trim(),
            <input value={nota} onChange={(e) => setNota(e.target.value)} {...foco} onKeyDown={alListo}
              placeholder="Lo que quieras recordar" enterKeyHint="done" style={{ padding: "10px 12px", fontSize: 16 }} />)}
          <div style={{ borderTop: `1px solid ${T.linea}` }} />
        </div>
        <div style={{ height: 14 }} />
      </div>

      <div style={{ padding: "8px 12px calc(10px + env(safe-area-inset-bottom))", borderTop: `1px solid ${T.linea}`,
                    background: T.papel, flex: "0 0 auto" }}>
        {!escribiendo && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
            {["1","2","3","4","5","6","7","8","9","000","0","b"].map((t) => (
              <button key={t} onClick={() => tecla(t)} aria-label={t === "b" ? "Borrar un número" : t}
                style={{ padding: "10px 0", fontSize: t === "b" ? 18 : 21, fontWeight: 500,
                         background: T.card, borderRadius: 12, border: `1px solid ${T.linea}` }}>
                {t === "b" ? "⌫" : t}
              </button>
            ))}
          </div>
        )}
        <button className="btn" style={{ marginTop: escribiendo ? 0 : 8, padding: 13, opacity: n > 0 ? 1 : 0.4 }}
          onMouseDown={(e) => e.preventDefault()} onClick={guardar}>
          {n > 0 ? (inicial ? "Guardar cambios" : `Anotar ${plata(n)}`) : "Poné el monto"}
        </button>
      </div>

      {confirmaBorrar && (
        <div onClick={() => setConfirmaBorrar(false)}
          style={{ position: "absolute", inset: 0, background: "rgba(18,49,43,.45)", display: "flex", alignItems: "flex-end", zIndex: 2 }}>
          <div onClick={(e) => e.stopPropagation()}
            style={{ width: "100%", background: T.papel, borderRadius: "20px 20px 0 0",
                     padding: "20px 18px calc(16px + env(safe-area-inset-bottom))" }}>
            <div style={{ fontSize: 17, fontWeight: 650 }}>¿Borrar este gasto?</div>
            <div style={{ fontSize: 13.5, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>
              {(ini.detalle || "Gasto")} · {plata(Math.round(+ini.monto || 0))}
              {+ini.restoCaja > 0 ? ". Te vuelve a sumar al saldo." : "."}
            </div>
            <button className="btn peligro" style={{ marginTop: 16 }}
              onClick={() => { onBorrar(ini.id); onCerrar(); }}>Borrar</button>
            <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => setConfirmaBorrar(false)}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}

// Configuración del Atajo de iPhone: crea una clave personal y explica cómo armar el atajo.
// El atajo llama a una función de Supabase (anotar_por_atajo) que deja el texto en la tabla "bandeja";
// la app la levanta al abrirse y lo pasa al anotador.
function ConfigAtajo({ sesion, onCerrar, onTraer }) {
  const [token, setToken] = useState("");
  const [traido, setTraido] = useState("");
  const [estado, setEstado] = useState("");
  const [copiado, setCopiado] = useState("");
  const url = SUPABASE_URL + "/rest/v1/rpc/anotar_por_atajo";
  const crear = async () => {
    setEstado("creando");
    try {
      const t = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).replace(/-/g, "");
      const { error } = await sb.from("atajos").insert({ token: t, user_id: sesion.user.id });
      if (error) throw error;
      setToken(t); setEstado("");
    } catch (e) {
      setEstado("No pude crear la clave. Revisá que hayas corrido el SQL del atajo en Supabase.");
    }
  };
  const copiar = async (k, v) => {
    try { await navigator.clipboard.writeText(v); setCopiado(k); setTimeout(() => setCopiado(""), 1800); } catch (e) { /* nada */ }
  };
  const campo = (k, n, v) => (
    <div style={{ marginTop: 10 }}>
      <div className="lbl">{n}</div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <div className="card" style={{ flex: 1, padding: "9px 11px", fontSize: 12, fontFamily: "ui-monospace, monospace",
                                       wordBreak: "break-all", lineHeight: 1.4 }}>{v}</div>
        <button className="chip sm" onClick={() => copiar(k, v)}>{copiado === k ? "Copiado" : "Copiar"}</button>
      </div>
    </div>
  );
  const paso = (n, txt) => (
    <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
      <span style={{ width: 22, height: 22, borderRadius: 11, background: T.tinta, color: "#fff", fontSize: 12,
                     fontWeight: 650, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>{n}</span>
      <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{txt}</div>
    </div>
  );
  return (
    <div style={{ ...PANTALLA, background: T.papel, zIndex: 90, overflowY: "auto",
                  maxWidth: 470, margin: "0 auto" }}>
      <div style={{ padding: "13px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 15, fontWeight: 620 }}>Anotar con Siri</span>
        <button onClick={onCerrar} style={{ fontSize: 15, color: T.suave }}>Listo</button>
      </div>
      <div style={{ padding: "0 18px 40px" }}>
        <div style={{ fontSize: 14, color: T.suave, lineHeight: 1.55 }}>
          Decile a Siri <b style={{ color: T.tinta }}>"Anotar gasto"</b> y dictá: <i>"café 4500 efectivo"</i>,{" "}
          <i>"nafta 35 lucas icbc"</i>, <i>"cena 24 mil master con Sol"</i>. Aparece en Gastos la próxima vez que abrís la app.
        </div>
        {!token ? (
          <button className="btn" style={{ marginTop: 16 }} onClick={crear} disabled={estado === "creando"}>
            {estado === "creando" ? "Creando…" : "Crear mi clave para el atajo"}
          </button>
        ) : (
          <>
            {campo("url", "Dirección (URL)", url)}
            {campo("key", "apikey", SUPABASE_KEY)}
            {campo("tok", "Tu clave (p_token) · no la compartas", token)}
          </>
        )}
        {estado && estado !== "creando" && <div style={{ fontSize: 12.5, color: T.rojo, marginTop: 8 }}>{estado}</div>}

        {onTraer && (
          <div className="card" style={{ padding: 14, marginTop: 16 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600 }}>¿Ya lo armaste?</div>
            <div style={{ fontSize: 12.5, color: T.suave, marginTop: 4, lineHeight: 1.5 }}>
              Lo que dictás se trae solo al abrir la app. Si no aparece, tocá acá y te digo qué pasa.
            </div>
            <button className="chip sm" style={{ marginTop: 10 }}
              onClick={async () => { setTraido("Buscando…"); setTraido(String(await onTraer())); }}>
              Traer lo de Siri ahora
            </button>
            {traido && <div style={{ fontSize: 12.5, marginTop: 8, lineHeight: 1.5 }}>{traido}</div>}
          </div>
        )}

        <div style={{ fontSize: 15, fontWeight: 620, marginTop: 24 }}>Cómo armar el atajo</div>
        {paso(1, <>Abrí la app <b>Atajos</b> → <b>+</b> → ponele de nombre <b>Anotar gasto</b>.</>)}
        {paso(2, <>Agregá <b>Pedir entrada</b> (tipo Texto). Pregunta: <i>¿Qué gastaste?</i></>)}
        {paso(3, <>Agregá <b>Obtener contenido de URL</b>. En URL pegá la <b>dirección</b>. Tocá la flechita: Método <b>POST</b>.</>)}
        {paso(4, <>En <b>Encabezados</b> agregá dos: <b>apikey</b> = la apikey de arriba, y <b>Content-Type</b> = <b>application/json</b>.</>)}
        {paso(5, <>En <b>Cuerpo de solicitud</b> elegí <b>JSON</b> y agregá dos campos de texto: <b>p_token</b> = tu clave, y <b>p_texto</b> = la variable <b>Entrada proporcionada</b>.</>)}
        {paso(6, <>Agregá <b>Mostrar notificación</b> con <b>Contenido de URL</b>: así ves "Anotado: …".</>)}
        {paso(7, <>Listo. Usalo con Siri, desde un ícono en la pantalla de inicio, el botón de acción o tocando dos veces la parte de atrás del iPhone (Configuración → Accesibilidad → Tocar → Toque posterior).</>)}
      </div>
    </div>
  );
}

// ---- Presupuestos: tope por categoría o por nombre ("uber") para el sueldo en curso ----
// cfg.presupuestos = [{ k: "cat:Transporte y nafta" | "txt:uber" | "med:efectivo", monto }]
// "med:efectivo" es el tope de todo lo que pagás en efectivo o con débito, sea de la categoría que sea
function estadoPresupuestos(presupuestos, gastos, catDe) {
  // Lo tuyo de cada gasto: si es compartido, solo tu parte
  const mio = (g) => (+g.monto || 0) * (g.persona ? 1 - (+g.pct || 0) : 1);
  return (presupuestos || []).filter((p) => p && p.k && +p.monto > 0).map((p) => {
    const esTxt = p.k.startsWith("txt:"), esMed = p.k.startsWith("med:");
    const clave = p.k.slice(4);
    const van = gastos.filter((g) => !g.sinAnotar && (esMed ? (g.medio || "efectivo") === clave
      : esTxt ? sinTildes(g.detalle).includes(sinTildes(clave)) : catDe(g) === clave));
    const gastado = Math.round(van.reduce((a, g) => a + mio(g), 0));
    return { ...p, nombre: esMed ? "Efectivo y débito (todo)"
               : esTxt ? clave.charAt(0).toUpperCase() + clave.slice(1) : nomCat(clave),
             gastado, pct: gastado / p.monto, quedan: Math.round(p.monto - gastado) };
  });
}

function EditorPresupuestos({ presupuestos, onGuardar, onCerrar }) {
  const ini = {};
  (presupuestos || []).forEach((p) => { ini[p.k] = String(p.monto); });
  const [val, setVal] = useState(ini);
  const [extra, setExtra] = useState((presupuestos || []).filter((p) => p.k.startsWith("txt:")).map((p) => p.k.slice(4)));
  const [nuevo, setNuevo] = useState("");
  const fila = (k, nombre) => (
    <div key={k} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderTop: `1px solid ${T.linea}` }}>
      <span style={{ flex: 1, fontSize: 13.5 }}>{nombre}</span>
      <input className="inp num" inputMode="numeric" placeholder="sin tope" value={val[k] || ""}
        onChange={(e) => setVal({ ...val, [k]: e.target.value.replace(/[^\d]/g, "") })}
        style={{ width: 120, textAlign: "right", padding: "7px 9px" }} />
    </div>
  );
  return (
    <div onClick={onCerrar} style={{ ...PANTALLA, background: "rgba(16,24,20,.38)", zIndex: 80,
                                     display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} className="sube"
        style={{ background: T.card, width: "100%", maxWidth: 520, borderRadius: "18px 18px 0 0",
                 padding: "14px 18px calc(20px + env(safe-area-inset-bottom))", maxHeight: "calc(var(--vv-h, 100vh) * .86)", overflowY: "auto" }}>
        <div style={{ fontSize: 16, fontWeight: 640 }}>Presupuestos por sueldo</div>
        <div style={{ fontSize: 12.5, color: T.suave, margin: "4px 0 10px", lineHeight: 1.5 }}>
          Poné un tope a lo que quieras controlar. Dejá vacío lo que no. Cuenta tu parte de lo que anotás en Gastos.
        </div>
        {fila("med:efectivo", "Efectivo y débito (todo junto)")}
        {extra.map((t) => fila("txt:" + t, `"${t}" (por nombre)`))}
        {CATEGORIAS.filter((c) => c !== "Ingresos").map((c) => fila("cat:" + c, nomCat(c)))}
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <input className="inp" placeholder="Agregar por nombre, ej: uber" value={nuevo}
            onChange={(e) => setNuevo(e.target.value)} style={{ flex: 1 }} />
          <button className="chip sm" onClick={() => {
            const t = sinTildes(nuevo).trim();
            if (t && !extra.includes(t)) setExtra([t, ...extra]);
            setNuevo("");
          }}>Agregar</button>
        </div>
        <button className="btn" style={{ marginTop: 14 }} onClick={() => {
          onGuardar(Object.entries(val).filter(([, v]) => +v > 0).map(([k, v]) => ({ k, monto: +v })));
          onCerrar();
        }}>Guardar</button>
      </div>
    </div>
  );
}

// ---- Mercado Pago: sugerencias de gastos (solo lectura, por /api/mp) ----
async function pedirMP(sesion, modo, dias = 20, nuevo = false, pago = "") {
  if (!sesion || !sesion.access_token) return { error: "Sin sesión." };
  try {
    const r = await fetch(`/api/mp?modo=${modo}&dias=${dias}${nuevo ? "&nuevo=1" : ""}${pago ? "&pago=" + encodeURIComponent(pago) : ""}`, { headers: { Authorization: "Bearer " + sesion.access_token } });
    const t = await r.text();
    try { return { ...JSON.parse(t), status: r.status }; }
    catch (e) { return { error: "La conexión con Mercado Pago no está publicada en esta dirección.", status: r.status }; }
  } catch (e) { return { error: "Sin conexión." }; }
}

// Pagos de Mercado Pago que todavía no están en Gastos ni descartaste.
// Lo pagado con tarjeta de crédito también se sugiere (va a la tarjeta que elijas, sin tocar tu saldo).
function sugerenciasMP(movsMP, anotador, vistos, conTransf) {
  const ya = new Set((vistos || []).map(String));
  const lista = anotador || [];
  const usados = new Set();
  const unicos = (movsMP || []).filter((m, i, l) => m && l.findIndex((x) => x && String(x.id) === String(m.id) && x.monto === m.monto) === i);
  return unicos.filter((m) => {
    if (!(m.monto > 0) || ya.has(String(m.id))) return false;
    // Transferencias a bancos: casi siempre son pases a tus propias cuentas, no gastos
    if (m.tipo === "payout" && !conTransf) return false;
    if (lista.some((g) => g.mp === String(m.id))) return false;
    const pa = palabrasBusca(m.detalle);
    // Ya anotado a mano: mismo monto (1%) con hasta 2 días de diferencia, sin importar el medio que hayas puesto
    const igual = lista.find((g) => {
      if (usados.has(g.id) || g.pagadoPor === "otro" || diasEntre(g.fecha, m.fecha) > 2) return false;
      const dif = Math.abs((+g.monto || 0) - m.monto);
      const nombre = palabrasBusca(g.detalle).some((w) => pa.some((q) => q.includes(w) || w.includes(q)));
      return dif <= Math.max(1, m.monto * 0.01) || (nombre && dif <= m.monto * 0.1);
    });
    if (igual) { usados.add(igual.id); return false; }
    return true;
  });
}

function ConfigMP({ sesion, estado, onRecargar, onCerrar }) {
  const [diag, setDiag] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const uid = (estado && estado.uid) || (sesion && sesion.user && sesion.user.id) || "";
  const [pagoId, setPagoId] = useState("");
  const probar = async () => { setDiag({ cargando: true }); setDiag(await pedirMP(sesion, "diag", 20, false, pagoId.trim())); };
  const paso = (n, txt) => (
    <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
      <span style={{ width: 22, height: 22, borderRadius: 11, background: T.tinta, color: "#fff", fontSize: 12,
                     fontWeight: 650, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>{n}</span>
      <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{txt}</div>
    </div>
  );
  const conectado = estado && estado.configurado && !estado.error;
  return (
    <div style={{ ...PANTALLA, background: T.papel, zIndex: 90, overflowY: "auto", maxWidth: 470, margin: "0 auto" }}>
      <div style={{ padding: "13px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 15, fontWeight: 620 }}>Mercado Pago</span>
        <button onClick={onCerrar} style={{ fontSize: 15, color: T.suave }}>Listo</button>
      </div>
      <div style={{ padding: "0 18px 40px" }}>
        <div style={{ fontSize: 14, color: T.suave, lineHeight: 1.55 }}>
          Lo que pagás con tu plata de Mercado Pago aparece en Gastos como sugerencia: con un toque lo anotás.
          La app solo lee tus movimientos; no puede pagar ni mover plata.
        </div>
        <div className="card" style={{ padding: 14, marginTop: 14 }}>
          <div style={{ fontSize: 13.5, fontWeight: 600, color: conectado ? T.verde : T.tinta }}>
            {conectado ? "Conectado" : estado && estado.configurado === false ? "Falta conectar" : "Sin conexión todavía"}
          </div>
          {estado && estado.falta && estado.falta.length > 0 && (
            <div style={{ fontSize: 12.5, color: T.suave, marginTop: 4 }}>Falta cargar en Vercel: {estado.falta.join(" y ")}.</div>
          )}
          {estado && estado.error && <div style={{ fontSize: 12.5, color: T.rojo, marginTop: 4 }}>{estado.error}</div>}
          {conectado && estado.fuente === "reporte" && (
            <div style={{ fontSize: 12.5, color: T.suave, marginTop: 4, lineHeight: 1.5 }}>
              Los movimientos salen del reporte de tu cuenta, que Mercado Pago arma cada tanto: puede tardar unas horas en aparecer lo último.
              {estado.sinReporte ? " Acabo de pedir el primero: volvé a entrar en unos minutos." : ""}
            </div>
          )}
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button className="chip sm" onClick={probar}>Probar conexión</button>
            <button className="chip sm" onClick={onRecargar}>Traer ahora</button>
          </div>
          <input value={pagoId} onChange={(e) => setPagoId(e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric"
            placeholder="Opcional: N.º de operación de un pago para mirarlo" style={{ marginTop: 10, fontSize: 13 }} />
          {diag && diag.cargando && <div style={{ fontSize: 12.5, marginTop: 8 }}>Probando…</div>}
          {diag && diag.error && <div style={{ fontSize: 12.5, color: T.rojo, marginTop: 8 }}>{diag.error}</div>}
          {diag && diag.configurado === false && <div style={{ fontSize: 12.5, marginTop: 8 }}>Todavía no están las dos variables en Vercel (o falta volver a publicar).</div>}
          {diag && diag.diag && (
            <div style={{ marginTop: 10 }}>
              {diag.diag.map((x, i) => (
                <div key={i} style={{ borderTop: `1px solid ${T.linea}`, padding: "8px 0", fontSize: 12 }}>
                  <b>{x.nombre}</b>
                  <pre style={{ margin: "4px 0 0", whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: 11,
                                fontFamily: "ui-monospace, monospace", color: T.suave }}>
                    {JSON.stringify({ ...x, nombre: undefined }, null, 1)}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ fontSize: 15, fontWeight: 620, marginTop: 24 }}>Cómo conectarlo (una sola vez)</div>
        {paso(1, <>Entrá a <b>mercadopago.com.ar/developers</b> con tu cuenta → <b>Tus integraciones</b> → <b>Crear aplicación</b>. Nombre: <i>Bancame</i>.</>)}
        {paso(2, <>Dentro de la aplicación, andá a <b>Credenciales de producción</b> y copiá el <b>Access Token</b> (empieza con <i>APP_USR-</i>). Si te pide activarlas, completá el formulario.</>)}
        {paso(3, <>En <b>vercel.com</b> → tu proyecto → <b>Settings → Environment Variables</b>, agregá dos, marcando <b>Production</b> y <b>Preview</b>:
          <br />· <b>MP_ACCESS_TOKEN</b> = el Access Token
          <br />· <b>MP_OWNER_UID</b> = tu ID de usuario (abajo)</>)}
        <div style={{ display: "flex", gap: 8, alignItems: "center", margin: "8px 0 0 32px" }}>
          <div className="card" style={{ flex: 1, padding: "8px 10px", fontSize: 11.5, fontFamily: "ui-monospace, monospace", wordBreak: "break-all" }}>{uid}</div>
          <button className="chip sm" onClick={async () => { try { await navigator.clipboard.writeText(uid); setCopiado(true); setTimeout(() => setCopiado(false), 1800); } catch (e) { /* nada */ } }}>
            {copiado ? "Copiado" : "Copiar"}</button>
        </div>
        {paso(4, <>En Vercel → <b>Deployments</b> → los tres puntitos del último → <b>Redeploy</b>.</>)}
        {paso(5, <>Volvé acá y tocá <b>Probar conexión</b>.</>)}
        <div className="aviso" style={{ marginTop: 16, lineHeight: 1.5 }}>
          El Access Token es como una llave de tu cuenta: va solo en Vercel. No lo pegues en un chat ni se lo pases a nadie.
        </div>
      </div>
    </div>
  );
}

function Anotador({ cfg, setCfg, medios, movs, onVerMovs, onLiquidar, sesion, onTraerSiri, filas = [], onEditarMov }) {
  // Lo que ya está en el flujo muestra la categoría que tiene allá: si la cambiás en Movimientos, cambia acá
  const catMov = useMemo(() => {
    const o = {};
    (movs || []).forEach((m) => { if (m && m.categoria) o[m.id] = m.categoria; });
    return o;
  }, [movs]);
  const lista = (Array.isArray(cfg.anotador) ? cfg.anotador : []).map((g) =>
    g.mov && catMov[g.mov] && catMov[g.mov] !== g.categoria ? { ...g, categoria: catMov[g.mov] } : g);
  // Gastos cargados a mano directo en el flujo (el + de Hoy, "Más datos"): no están en el anotador,
  // pero son gastos y se tienen que ver acá. Solo se muestran; se editan con el formulario del flujo.
  const deFlujo = useMemo(() => {
    const ligados = new Set((cfg.anotador || []).map((g) => g.mov).filter(Boolean));
    return (movs || []).filter((m) => m && /^m\d{13}$/.test(m.id) && m.tipo === "gasto" && !m.recurrente && m.fecha
      && !ligados.has(m.id)).map((m) => ({
        id: "flujo:" + m.id, mov: m.id, deFlujo: true, fecha: String(m.fecha).slice(0, 10), detalle: m.detalle,
        monto: m.moneda === "USD" ? Math.round((+m.montoUsd || +m.monto || 0) * (+cfg.tc || 0)) : +m.monto || 0,
        medio: m.pagadoPor === "otro" ? "efectivo" : m.medio || "efectivo", categoria: m.categoria || "Otros",
        cuotas: m.cuotas, persona: m.persona, pagadoPor: m.pagadoPor,
        ...(m.persona ? { pct: pctAlFlujo(m) } : {}),
        ...(m.pagadoPor === "otro" ? { devolverEn: m.mesInicio } : {}),
      }));
  }, [movs, cfg.anotador, cfg.tc]);
  const listaVer = useMemo(() => [...lista, ...deFlujo], [lista, deFlujo]);
  const hoy = hoyISO();
  const [rango] = useState("sueldo");   // todo se mira por sueldo
  const [perVer, setPerVer] = useState(mesDeHoy());   // qué sueldo estás mirando
  const [tipo, setTipo] = useState("todo");            // todo | anot | tarj | fijos | pers
  const [tarjVer, setTarjVer] = useState(null);
  const [mesVer, setMesVer] = useState(hoy.slice(0, 7));
  const [vista, setVista] = useState("medio");    // medio | cat
  const [alta, setAlta] = useState(null);         // null | {} nuevo | gasto a editar
  const [filtro, setFiltro] = useState(null);     // porción tocada de la torta
  const [busca, setBusca] = useState("");          // buscador: busca en todas las fechas

  const aprendido = cfg.anotadorAprende || {};
  const guardarLista = (l) => setCfg({ ...cfg, anotador: l });
  // Lo que pagás en efectivo o débito sale de tu cuenta en el momento: baja el saldo.
  // Guardamos cuánto bajó (restoCaja) para poder deshacerlo exacto al editar o borrar.
  const aCaja = (g) => ((g.medio || "efectivo") === "efectivo" && g.pagadoPor !== "otro" && !g.sinAnotar
    ? Math.round(+g.monto || 0) : 0);
  const [aviso, setAviso] = useState("");
  const [verAtajo, setVerAtajo] = useState(false);
  // Mercado Pago: se consulta al entrar a Gastos
  const [mp, setMp] = useState(null);
  const [mpCargando, setMpCargando] = useState(false);
  const [mpCuando, setMpCuando] = useState(null);
  const [verMP, setVerMP] = useState(false);
  const [mpTodos, setMpTodos] = useState(false);
  const [verPres, setVerPres] = useState(false);
  const cargarMP = useCallback(async () => {
    // Pedimos un reporte nuevo a Mercado Pago como máximo cada 50 minutos
    let nuevo = false;
    try { nuevo = Date.now() - (+localStorage.getItem("mp:pedido") || 0) > 50 * 60 * 1000; } catch (e) { nuevo = true; }
    setMpCargando(true);
    const r = await pedirMP(sesion, "traer", 20, nuevo);
    if (nuevo && r && r.pedido) { try { localStorage.setItem("mp:pedido", String(Date.now())); } catch (e) { /* nada */ } }
    setMp(r); setMpCuando(new Date()); setMpCargando(false);
  }, [sesion]);
  useEffect(() => { if (sesion) cargarMP(); }, [sesion, cargarMP]);
  const [mpTransf, setMpTransf] = useState(false);
  const sugMP = mp && mp.movs ? sugerenciasMP(mp.movs, lista, cfg.mpVistos, mpTransf) : [];
  const nTransfMP = mp && mp.movs && !mpTransf ? sugerenciasMP(mp.movs, lista, cfg.mpVistos, true).length - sugMP.length : 0;
  // Compras con tarjeta de crédito: la tarjeta (últimos 4) se asocia una vez a uno de tus medios de pago
  const medioDeTarjeta = (m) => (m.pago === "credit_card" && m.tarjeta ? (cfg.mpTarjetas || {})[m.tarjeta] : null);
  const faltaTarjeta = (m) => m.pago === "credit_card" && m.tarjeta && !medioDeTarjeta(m);
  const elegirTarjeta = (ult4, medioId) => setCfg({ ...cfg, mpTarjetas: { ...(cfg.mpTarjetas || {}), [ult4]: medioId } });
  const gastoDeMP = (m) => {
    const det = (limpiarComercio(m.detalle) || m.detalle || "Mercado Pago").trim();
    const medioT = medioDeTarjeta(m);
    return { id: "mp" + m.id, mp: String(m.id), fecha: m.fecha, monto: Math.round(m.monto),
             detalle: det.charAt(0).toUpperCase() + det.slice(1), medio: medioT || "efectivo",
             categoria: adivinarConAprendido(det, aprendido).cat, origen: "mp",
             // Baja el saldo solo si es posterior al último "Ajustar con el banco" y no fue con tarjeta de crédito
             restoCaja: !medioT && cfg.ultimoAjuste && m.fecha > cfg.ultimoAjuste ? Math.round(m.monto) : 0 };
  };
  const anotarMP = (items) => {
    const nuevos = items.map(gastoDeMP);
    setCfg({ ...cfg, anotador: [...lista, ...nuevos],
             saldoHoy: Math.round((cfg.saldoHoy || 0) - nuevos.reduce((a, g) => a + g.restoCaja, 0)),
             mpVistos: [...(cfg.mpVistos || []), ...items.map((m) => String(m.id))].slice(-600) });
  };
  const ignorarMP = (m) => setCfg({ ...cfg, mpVistos: [...(cfg.mpVistos || []), String(m.id)].slice(-600) });
  const [ritmoAviso, setRitmoAviso] = useState(null);
  useEffect(() => {
    if (!ritmoAviso) return undefined;
    const t = setTimeout(() => setRitmoAviso(null), 7000);
    return () => clearTimeout(t);
  }, [ritmoAviso]);
  const guardar = (g) => {
    const viejo = lista.find((x) => x.id === g.id);
    const resto = aCaja(g);
    const delta = resto - (viejo ? +viejo.restoCaja || 0 : 0);
    const g2 = { ...g, restoCaja: resto };
    const l = viejo ? lista.map((x) => (x.id === g.id ? g2 : x)) : [...lista, g2];
    const nuevo = { ...cfg, anotador: l, saldoHoy: Math.round((cfg.saldoHoy || 0) - delta),
                    anotadorAprende: aprender(aprendido, g.detalle, g.categoria) };
    setCfg(nuevo);
    // Gasto de hoy de la cuenta: avisá cómo quedás con el día
    const mesAct = mesDeHoy();
    const fila0 = filas[0] && filas[0].mk === mesAct ? filas[0] : null;
    if (fila0 && g.fecha === hoy && aCaja(g) > 0 && !viejo) {
      const r = ritmoDelDia(nuevo, fila0, mesAct);
      if (r.porDia > 0) {
        setRitmoAviso(r.gastadoHoy > r.porDia
          ? { malo: true, txt: `Te pasaste ${plata(r.pasado)} del día.` + (r.diasQuedan > 1
              ? ` Desde mañana tenés ${plata(r.manana)} por día.` : "") }
          : { malo: false, txt: `Te quedan ${plata(r.queda)} para hoy.` });
      }
    }
  };
  // Categoría que se muestra: la que elegiste a mano manda; si quedó en "Otros", se reintenta
  const catDe = (g) => (g.catManual || (g.categoria && g.categoria !== "Otros")
    ? g.categoria || "Otros" : adivinarConAprendido(g.detalle, aprendido).cat);
  const personasAnot = [...new Set([
    ...movs.filter((m) => m.persona).map((m) => m.persona),
    ...lista.filter((g) => g.persona).map((g) => g.persona),
  ])];
  // Lo que salió de tu bolsillo (si pagó otro, no salió nada tuyo)
  const pagado = (g) => (g.pagadoPor === "otro" ? 0 : +g.monto || 0);
  const borrar = (id) => {
    const viejo = lista.find((x) => x.id === id);
    setCfg({ ...cfg, anotador: lista.filter((x) => x.id !== id),
             saldoHoy: Math.round((cfg.saldoHoy || 0) + (viejo ? +viejo.restoCaja || 0 : 0)) });
  };
  const abrir = (g) => {
    if (g.mov && !g.autoFlujo) {
      const mv = (movs || []).find((x) => x.id === g.mov);
      if (mv && onEditarMov) { onEditarMov(mv); return; }
      setAviso(`"${g.detalle}" ya está en el flujo: cambialo (también la categoría) desde Movimientos.`); return;
    }
    setAviso(""); setAlta(g);
  };

  // Rango de fechas que se mira
  const dc = Math.min(28, Math.max(1, Math.round(+cfg.diaCobro || 28)));
  let desde, hasta, titulo;
  if (rango === "semana") {
    const d = new Date(hoy + "T12:00:00");
    const lunes = sumaDias(hoy, -((d.getDay() + 6) % 7));
    desde = lunes; hasta = hoy; titulo = "Esta semana";
  } else if (rango === "sueldo") {
    const r = rangoDelPeriodo(perVer, cfg.diaCobro);
    desde = r.ini; hasta = r.fin < hoy ? r.fin : hoy;
    titulo = `${nombreSueldoMay(perVer)} · ${ddmm(r.ini)} → ${ddmm(r.fin)}`;
  } else {
    desde = mesVer + "-01"; hasta = mesVer + "-31"; titulo = etiqMesLargo(mesVer);
  }
  const enRango = listaVer.filter((g) => g.fecha >= desde && g.fecha <= hasta);
  const total = enRango.reduce((a, g) => a + pagado(g), 0);
  const teDeben = enRango.reduce((a, g) => a + (g.persona && g.pagadoPor !== "otro" ? (+g.monto || 0) * (+g.pct || 0) : 0), 0);
  const debes = enRango.reduce((a, g) => a + (g.persona && g.pagadoPor === "otro" ? (+g.monto || 0) * (1 - (+g.pct || 0)) : 0), 0);
  const dias = Math.max(1, Math.round((new Date((rango === "mes" && mesVer !== hoy.slice(0, 7)
    ? isoDe(new Date(+mesVer.slice(0, 4), +mesVer.slice(5, 7), 0, 12)) : hoy) + "T12:00:00")
    - new Date(desde + "T12:00:00")) / 86400000) + 1);

  const nomMedio = (id) => { const m = medios.find((x) => x.id === id); return m ? (m.corto || m.nombre) : "Otro"; };
  const clave = (g) => (vista === "medio" ? g.medio || "efectivo" : catDe(g));
  const grupos = {};
  enRango.forEach((g) => { if (pagado(g) > 0) grupos[clave(g)] = (grupos[clave(g)] || 0) + pagado(g); });
  const datos = Object.entries(grupos).sort((a, b) => b[1] - a[1])
    .map(([k, v], i) => ({ k, v, color: ANOT_COLORES[i % ANOT_COLORES.length],
                           nom: vista === "medio" ? nomMedio(k) : nomCat(k) }));
  // Buscador: todas las palabras tienen que aparecer en el nombre, la categoría, el medio,
  // la persona o la nota. Un número busca también por monto ("25000" o "25.000").
  const q = normBusca(busca);
  const buscando = q.length > 0;
  const coincide = (g) => {
    const texto = normBusca([g.detalle, nomCat(catDe(g)), catDe(g), nomMedio(g.medio), g.persona, g.nota].filter(Boolean).join(" "));
    const montoTxt = String(Math.round(+g.monto || 0));
    return q.split(/\s+/).every((t) => {
      const num = t.replace(/[.$]/g, "");
      if (/^\d+$/.test(num) && num.length >= 3) return montoTxt.includes(num) || texto.includes(t);
      return texto.includes(t);
    });
  };
  const encontrados = buscando ? listaVer.filter(coincide) : [];
  const totEnc = encontrados.reduce((a, g) => a + pagado(g), 0);
  // Filtro rápido por tipo (Todo · Lo que anoté · Tarjetas · Fijos · Con personas)
  const tipoOk = (g) => tipo === "todo" || tipo === "anot" || (tipo === "tarj" && (g.medio || "efectivo") !== "efectivo" && g.pagadoPor !== "otro")
    || (tipo === "pers" && !!g.persona);
  const enTipo = enRango.filter(tipoOk);
  const visibles = buscando ? encontrados : filtro ? enTipo.filter((g) => clave(g) === filtro) : enTipo;

  // Lista por día, el más nuevo arriba
  const porDia = {};
  visibles.forEach((g) => { (porDia[g.fecha] = porDia[g.fecha] || []).push(g); });
  const diasOrden = Object.keys(porDia).sort((a, b) => (a < b ? 1 : -1));
  const etiqDia = (iso) => {
    if (iso === hoy) return "Hoy";
    if (iso === sumaDias(hoy, -1)) return "Ayer";
    const d = new Date(iso + "T12:00:00");
    return `${DIAS_SEM[d.getDay()]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  };

  // Traer lo que ya tenías cargado en la app (solo para arrancar; quedan como copias).
  // Ya están en el flujo: quedan marcadas con `mov` para no liquidarlas otra vez.
  const yaCargados = movs.filter((mv) => {
    if (mv.recurrente || mv.tipo !== "gasto") return false;
    const f = String(mv.fechaCompra || mv.fecha || "").slice(0, 10);
    return f >= desde && f <= hasta;
  });
  const traer = () => {
    const ids = new Set(lista.map((g) => g.origen).filter(Boolean));
    const nuevos = yaCargados.filter((mv) => !ids.has(mv.id)).map((mv) => {
      const cuotas = Math.max(1, +mv.cuotas || 1);
      const m = mv.moneda === "USD" ? (+mv.montoUsd || 0) * (cfg.tc || 0)
        : mv.fechaCompra && +mv.montoCuota ? +mv.montoCuota * cuotas : +mv.monto || 0;
      return { id: "a" + mv.id, origen: mv.id, mov: mv.id, fecha: String(mv.fechaCompra || mv.fecha).slice(0, 10),
               monto: Math.round(m), detalle: mv.detalle || "Gasto", medio: mv.medio || "efectivo",
               categoria: mv.categoria || adivinarCategoria(mv.detalle || ""),
               ...(mv.persona ? { persona: mv.persona, pct: isFinite(+mv.pct) ? pctAlFlujo(mv) : 0.5,
                                  pagadoPor: mv.pagadoPor === "otro" ? "otro" : "yo" } : {}) };
    }).filter((g) => g.monto > 0);
    if (nuevos.length) guardarLista([...lista, ...nuevos]);
  };

  return (
    <div style={{ padding: 16, paddingBottom: 110 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div style={{ fontSize: 22, fontWeight: 680, letterSpacing: "-0.02em" }}>Mis gastos</div>
        <button onClick={onVerMovs} style={{ fontSize: 13, color: T.ambar, fontWeight: 600 }}>
          Movimientos del flujo ›
        </button>
      </div>
      <div style={{ fontSize: 12, color: T.tenue, marginTop: 3 }}>
        Tu anotador del día a día.{" "}
        {sesion && <button onClick={() => setVerAtajo(true)} style={{ fontSize: 12, color: T.ambar, fontWeight: 600 }}>Anotar con Siri</button>}
        {sesion && mp && mp.status !== 403 && (
          <>{" · "}<button onClick={() => setVerMP(true)} style={{ fontSize: 12, color: T.ambar, fontWeight: 600 }}>
            Mercado Pago{mp.configurado && !mp.error ? " ✓" : ""}</button></>
        )}
      </div>
      {verAtajo && <ConfigAtajo sesion={sesion} onTraer={onTraerSiri} onCerrar={() => setVerAtajo(false)} />}
      {verMP && <ConfigMP sesion={sesion} estado={mp} onRecargar={cargarMP} onCerrar={() => setVerMP(false)} />}

      {mp && (
        <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 8 }}>
          {mpCargando ? "Mercado Pago: consultando…"
            : mp.error ? "Mercado Pago: " + mp.error
            : `Mercado Pago · actualizado ${mpCuando ? mpCuando.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }) : ""}`
              + ` · ${(mp.movs || []).length} movimientos (${(mp.movs || []).filter((m) => m.pago === "credit_card").length} con tarjeta) · ${sugMP.length} por anotar`
              + (mp.cargas != null ? ` · cargas con tarjeta: ${mp.cargas} (${mp.emparejadas} con salida a banco)` : "")}
        </div>
      )}
      {nTransfMP > 0 && (
        <button onClick={() => setMpTransf(true)} style={{ fontSize: 12.5, color: T.suave, marginTop: 10, textAlign: "left", display: "block" }}>
          {nTransfMP} {nTransfMP === 1 ? "transferencia a un banco" : "transferencias a bancos"} sin sugerir (suelen ser a tus cuentas) · <b style={{ color: T.ambar }}>Ver</b>
        </button>
      )}
      {sugMP.length > 0 && (
        <div className="card" style={{ padding: 14, marginTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 14, fontWeight: 620 }}>De Mercado Pago · {sugMP.length} {sugMP.length === 1 ? "nuevo" : "nuevos"}</span>
            <button onClick={cargarMP} style={{ fontSize: 12, color: T.ambar, fontWeight: 600 }}>Actualizar</button>
          </div>
          <div style={{ fontSize: 12, color: T.tenue, marginTop: 2 }}>✓ lo anota · ✕ lo descarta
</div>
          {(mpTodos ? sugMP : sugMP.slice(0, 5)).map((m) => {
            const g = gastoDeMP(m);
            return (
              <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0",
                                       borderTop: `1px solid ${T.linea}`, marginTop: 6 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.detalle}</div>
                  <div style={{ fontSize: 11.5, color: T.tenue }}>{etiqDia(m.fecha)} · {nomCat(g.categoria)}
                    {m.pago === "credit_card" ? ` · ${nomMedio(g.medio) === "Otro" || g.medio === "efectivo" ? "tarjeta" : nomMedio(g.medio)}${m.tarjeta ? " ····" + m.tarjeta : ""}` : ""}</div>
                  {faltaTarjeta(m) && (
                    <select value="" onChange={(e) => e.target.value && elegirTarjeta(m.tarjeta, e.target.value)}
                      style={{ marginTop: 4, fontSize: 12, padding: "4px 6px" }}>
                      <option value="">¿Qué tarjeta es ····{m.tarjeta}?</option>
                      {medios.filter((x) => x.id !== "efectivo").map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                    </select>
                  )}
                </div>
                <span className="num" style={{ fontSize: 13.5, fontWeight: 620 }}>{plata(m.monto)}</span>
                <button onClick={() => anotarMP([m])} aria-label="Anotar" disabled={faltaTarjeta(m)}
                  style={{ width: 30, height: 30, borderRadius: 15, background: T.verde, color: "#fff", fontSize: 15, flex: "none",
                           opacity: faltaTarjeta(m) ? 0.35 : 1 }}>✓</button>
                <button onClick={() => ignorarMP(m)} aria-label="Descartar"
                  style={{ width: 30, height: 30, borderRadius: 15, border: `1px solid ${T.linea}`, color: T.tenue, fontSize: 13, flex: "none" }}>✕</button>
              </div>
            );
          })}
          {sugMP.length > 5 && !mpTodos && (
            <button onClick={() => setMpTodos(true)} style={{ fontSize: 12.5, color: T.ambar, fontWeight: 600, marginTop: 8 }}>
              Ver los {sugMP.length}
            </button>
          )}
          <button onClick={() => { if (window.confirm(`¿Descartar los ${sugMP.length}? Usalo si ya los tenés anotados.`)) setCfg({ ...cfg, mpVistos: [...(cfg.mpVistos || []), ...sugMP.map((m) => String(m.id))].slice(-600) }); }}
            style={{ fontSize: 12.5, color: T.ambar, fontWeight: 600, marginTop: 10, display: "block" }}>
            Ya los tengo anotados · descartar todos
          </button>
          <button className="btn" style={{ marginTop: 10 }} onClick={() => anotarMP(sugMP.filter((m) => !faltaTarjeta(m)))}>
            Anotar {sugMP.filter((m) => !faltaTarjeta(m)).length === 1 ? "el gasto" : `los ${sugMP.filter((m) => !faltaTarjeta(m)).length}`} · {plata(sugMP.filter((m) => !faltaTarjeta(m)).reduce((a, m) => a + m.monto, 0))}
          </button>
        </div>
      )}

      {(() => {
        const ant = sumaMes(perVer, -1), sig = sumaMes(perVer, 1);
        const puedeSig = idxMes(sig) <= idxMes(mesDeHoy()) + 11;
        const r = rangoDelPeriodo(perVer, cfg.diaCobro);
        const btn = { minHeight: 44, minWidth: 58, padding: "0 12px", borderRadius: 22, background: T.card,
                      border: `1px solid ${T.linea}`, color: T.tinta, fontSize: 13.5, fontWeight: 600, whiteSpace: "nowrap" };
        return (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, marginTop: 14 }}>
            <button style={btn} onClick={() => { setPerVer(ant); setFiltro(null); }} aria-label={`Ver el ${nombreSueldo(ant)}`}>‹ {cortoSueldo(ant)}</button>
            <button onClick={() => { setPerVer(mesDeHoy()); setFiltro(null); }} style={{ flex: 1, textAlign: "center", minHeight: 44 }}
              aria-label="Volver al sueldo de hoy">
              <div style={{ fontSize: 16, fontWeight: 650 }}>{nombreSueldoMay(perVer)}</div>
              <div style={{ fontSize: 12.5, color: T.suave }}>{ddmm(r.ini)} → {ddmm(r.fin)}{perVer === mesDeHoy() ? " · en curso" : ""}</div>
            </button>
            {puedeSig
              ? <button style={btn} onClick={() => { setPerVer(sig); setFiltro(null); }} aria-label={`Ver el ${nombreSueldo(sig)}`}>{cortoSueldo(sig)} ›</button>
              : <span style={{ minWidth: 58 }} />}
          </div>
        );
      })()}

      <div style={{ position: "relative", marginTop: 12 }}>
        <input value={busca} onChange={(e) => setBusca(e.target.value)} enterKeyHint="search" autoCorrect="off"
          placeholder="Buscar gastos: Uber, súper, Sol, 25000…" style={{ paddingRight: 38 }} />
        {busca && (
          <button onClick={() => setBusca("")} aria-label="Borrar búsqueda"
            style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                     fontSize: 17, color: T.tenue, padding: "4px 8px" }}>×</button>
        )}
      </div>
      {buscando && (
        <div className="card" style={{ padding: "13px 15px", marginTop: 10 }}>
          {encontrados.length
            ? <>
                <div style={{ fontSize: 14, fontWeight: 620 }}>
                  {encontrados.length} {encontrados.length === 1 ? "gasto" : "gastos"} · <span className="num">{plata(totEnc)}</span>
                </div>
                <div style={{ fontSize: 12, color: T.suave, marginTop: 2 }}>
                  En todas las fechas
                  {(() => {
                    const fs = encontrados.map((g) => g.fecha).sort();
                    return fs.length > 1 ? ` · del ${fs[0].slice(8, 10)}/${fs[0].slice(5, 7)}/${fs[0].slice(2, 4)} al ${fs[fs.length - 1].slice(8, 10)}/${fs[fs.length - 1].slice(5, 7)}/${fs[fs.length - 1].slice(2, 4)}` : "";
                  })()}
                </div>
              </>
            : <div style={{ fontSize: 13.5, color: T.suave }}>No encontré gastos con "{busca.trim()}".</div>}
        </div>
      )}

      {!buscando && (
        <div className="scroll" style={{ display: "flex", gap: 6, overflowX: "auto", marginTop: 10, paddingBottom: 2 }}>
          {[["todo", "Todo"], ["anot", "Lo que anoté"], ["tarj", "Tarjetas"], ["fijos", "Fijos"], ["pers", "Con personas"]].map(([id, n]) => (
            <button key={id} className={"chip sm" + (tipo === id ? " on" : "")} style={{ flex: "0 0 auto" }}
              onClick={() => { setTipo(id); setFiltro(null); }}>{n}</button>
          ))}
          <span style={{ flex: "0 0 12px" }} />
        </div>
      )}
      {!buscando && tipo !== "anot" && (() => {
        // Lo que viene en este sueldo: resúmenes, fijos, lo de personas y lo que falta cobrar
        const f = filas.find((x) => x.mk === perVer);
        if (!f || idxMes(perVer) < idxMes(mesDeHoy())) return null;
        const { fin } = rangoDelPeriodo(perVer, cfg.diaCobro);
        const v = [];
        if (tipo === "todo" || tipo === "tarj") medios.filter((m) => m.id !== "efectivo").forEach((m, i) => {
          const monto = f.porMedio[m.id] || 0;
          if (monto <= 0) return;
          const c = ciclosDe(m).find((x) => x.vto && periodoDe(x.vto) === perVer);
          if (c && perVer === mesDeHoy() && c.vto < hoy) return;   // ya venció: se da por pagada
          const n = f.items.filter((x) => (x.mv.medio || "efectivo") === m.id && x.monto > 0 && !x.ingreso && !x.devolucion).length;
          v.push({ k: "t" + m.id, fecha: c ? c.vto : fin, det: "Resumen " + (m.nombre || m.corto), sub: `${n} ${n === 1 ? "gasto" : "gastos"} · tocá para verlos`,
                   monto: -monto, abrir: () => setTarjVer({ medio: m, color: COLORES_MEDIO[i % COLORES_MEDIO.length], f }) });
        });
        if (tipo === "todo" || tipo === "fijos") f.items.filter((x) => x.monto > 0 && !x.ingreso && !x.devolucion && !x.deuda
          && x.mv.recurrente && (x.mv.medio || "efectivo") === "efectivo").forEach((x) => {
          v.push({ k: "f" + x.mv.id, fecha: null, det: x.mv.detalle, sub: "fijo · efectivo o débito" + (x.estimado ? " · estimado" : ""), monto: -x.monto });
        });
        if (tipo === "todo" || tipo === "pers") f.netos.filter((n) => Math.abs(n.neto) >= 1).forEach((n) => {
          v.push({ k: "p" + n.persona, fecha: fin, det: n.neto < 0 ? `Le pasás a ${n.persona}` : `Te pasa ${n.persona}`,
                   sub: "neto del sueldo", monto: n.neto < 0 ? n.neto : n.neto });
        });
        if (tipo === "todo") f.items.filter((x) => x.ingreso && x.monto > 0).forEach((x) => {
          v.push({ k: "i" + x.mv.id, fecha: x.mv.fecha && periodoDe(x.mv.fecha) === perVer ? x.mv.fecha : null, det: x.mv.detalle,
                   sub: "falta cobrar", monto: x.monto });
        });
        if (!v.length) return null;
        v.sort((a, b) => ((a.fecha || "9") < (b.fecha || "9") ? -1 : 1));
        const tot = v.reduce((a, x) => a + x.monto, 0);
        return (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: T.suave, fontWeight: 600,
                          padding: "14px 2px 6px", textTransform: "uppercase", letterSpacing: ".03em" }}>
              <span>{perVer === mesDeHoy() ? "Lo que viene en este sueldo" : "Lo que viene en ese sueldo"}</span>
              <span className="num">{tot < 0 ? "−" : "+"}{corta(Math.abs(tot))}</span>
            </div>
            <div className="card" style={{ overflow: "hidden", border: `1px dashed ${T.eje}` }}>
              {v.map((x, k) => {
                const Tag = x.abrir ? "button" : "div";
                return (
                  <Tag key={x.k} onClick={x.abrir}
                    style={{ display: "flex", width: "100%", alignItems: "center", gap: 10, padding: "10px 14px", textAlign: "left",
                             borderTop: k ? `1px solid ${T.linea}` : "none" }}>
                    <span style={{ width: 38, flex: "none", textAlign: "center", fontSize: 11.5, color: T.suave, lineHeight: 1.15 }}>
                      {x.fecha ? <><b className="num" style={{ display: "block", fontSize: 15, color: T.tinta }}>{+x.fecha.slice(8, 10)}</b>{MESN[+x.fecha.slice(5, 7) - 1]}</> : "en el sueldo"}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.det}</span>
                      <span style={{ display: "block", fontSize: 12, color: T.suave }}>{x.sub}</span>
                    </span>
                    <span className="num" style={{ fontSize: 14, fontWeight: 600, color: x.monto > 0 ? T.verde : T.tinta }}>
                      {x.monto > 0 ? "+" : ""}{plata(Math.abs(x.monto))}</span>
                    {x.abrir && <span aria-hidden="true" style={{ color: T.tenue }}>›</span>}
                  </Tag>
                );
              })}
            </div>
          </>
        );
      })()}
      {tarjVer && (
        <TarjetaDetalle medio={tarjVer.medio} color={tarjVer.color} f={tarjVer.f} filas={filas} mesAct={mesDeHoy()}
          onCerrar={() => setTarjVer(null)} />
      )}
      {!buscando && tipo === "fijos" ? null : !buscando && <div className="cima" style={{ padding: "16px 18px", marginTop: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          {rango === "mes"
            ? <button onClick={() => { setMesVer(sumaMes(mesVer, -1)); setFiltro(null); }}
                aria-label="Mes anterior" style={{ fontSize: 20, padding: "0 6px", color: "#EAF0EC" }}>‹</button>
            : <span />}
          <div style={{ fontSize: 13, opacity: 0.8 }}>{titulo}</div>
          {rango === "mes" && mesVer < hoy.slice(0, 7)
            ? <button onClick={() => { setMesVer(sumaMes(mesVer, 1)); setFiltro(null); }}
                aria-label="Mes siguiente" style={{ fontSize: 20, padding: "0 6px", color: "#EAF0EC" }}>›</button>
            : <span style={{ width: 18 }} />}
        </div>
        <div className="plata" style={{ fontSize: 38, textAlign: "center", marginTop: 6 }}>{plata(total)}</div>
        <div style={{ fontSize: 12, opacity: 0.75, textAlign: "center", marginTop: 4 }}>
          {enRango.length} {enRango.length === 1 ? "gasto" : "gastos"}
          {total > 0 ? ` · ${corta(total / dias)} por día` : ""}
        </div>
        {(teDeben > 0 || debes > 0) && (
          <div style={{ fontSize: 12.5, textAlign: "center", marginTop: 8, opacity: 0.9 }}>
            {teDeben > 0 && <>Te deben <b className="num">{corta(teDeben)}</b></>}
            {teDeben > 0 && debes > 0 && " · "}
            {debes > 0 && <>Debés <b className="num">{corta(debes)}</b></>}
          </div>
        )}
      </div>}

      {!buscando && (() => {
        // Presupuestos: siempre sobre el sueldo en curso, mires el rango que mires
        const delSueldo = lista.filter((g) => periodoDe(g.fecha) === mesDeHoy());
        const pres = estadoPresupuestos(cfg.presupuestos, delSueldo, catDe);
        const finP = sumaDias(isoDe(new Date(+mesDeHoy().slice(0, 4), +mesDeHoy().slice(5, 7) - 1, dc, 12)), -1);
        const quedanDias = Math.max(1, Math.round(diasEntre(hoy, finP)) + 1);
        const peor = pres.filter((x) => x.pct >= 0.8).sort((a, b) => b.pct - a.pct)[0];
        return (
          <div className="card" style={{ padding: 14, marginTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 14, fontWeight: 620 }}>Presupuestos</span>
              <button onClick={() => setVerPres(true)} style={{ fontSize: 12, color: T.ambar, fontWeight: 600 }}>
                {pres.length ? "Cambiar" : "Poner topes"}</button>
            </div>
            {!pres.length && (
              <div style={{ fontSize: 12.5, color: T.suave, marginTop: 4, lineHeight: 1.5 }}>
                Ponele un tope a Uber, salidas o lo que quieras y te aviso cuando te acercás.
              </div>
            )}
            {pres.map((x) => (
              <div key={x.k} style={{ marginTop: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span>{x.nombre}</span>
                  <span className="num"><b>{corta(x.gastado)}</b> <span style={{ color: T.tenue }}>/ {corta(x.monto)}</span></span>
                </div>
                <div style={{ height: 7, borderRadius: 4, background: T.linea, overflow: "hidden", marginTop: 4 }}>
                  <div style={{ width: `${Math.min(100, Math.max(2, Math.round(x.pct * 100)))}%`, height: "100%",
                                background: x.pct >= 1 ? T.rojo : x.pct >= 0.8 ? "#D9A23A" : T.verde }} />
                </div>
              </div>
            ))}
            {peor && (
              <div className="aviso" style={{ marginTop: 12, lineHeight: 1.5 }}>
                {peor.pct >= 1
                  ? <><b>{peor.nombre}:</b> te pasaste por {plata(-peor.quedan)} y faltan {quedanDias} días para cobrar.</>
                  : <><b>{peor.nombre} al {Math.round(peor.pct * 100)}%.</b> Te quedan {plata(peor.quedan)} para {quedanDias} días: {plata(Math.round(peor.quedan / quedanDias))} por día.</>}
              </div>
            )}
          </div>
        );
      })()}
      {verPres && <EditorPresupuestos presupuestos={cfg.presupuestos}
        onGuardar={(l) => setCfg({ ...cfg, presupuestos: l })} onCerrar={() => setVerPres(false)} />}

      {!buscando && enRango.length > 0 && (
        <div className="card" style={{ padding: 14, marginTop: 12 }}>
          <div style={{ display: "flex", gap: 6, justifyContent: "center" }}>
            <button className={"chip sm" + (vista === "medio" ? " on" : "")}
              onClick={() => { setVista("medio"); setFiltro(null); }}>Por medio de pago</button>
            <button className={"chip sm" + (vista === "cat" ? " on" : "")}
              onClick={() => { setVista("cat"); setFiltro(null); }}>Por categoría</button>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 12 }}>
            <Torta datos={datos} total={total} centro={corta(total)} sub={vista === "medio" ? "por medio" : "por categoría"} />
            <div style={{ flex: 1, minWidth: 0 }}>
              {datos.slice(0, 7).map((d) => (
                <button key={d.k} onClick={() => setFiltro(filtro === d.k ? null : d.k)}
                  style={{ display: "flex", alignItems: "center", width: "100%", gap: 7, padding: "4px 0",
                           opacity: filtro && filtro !== d.k ? 0.4 : 1 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 3, background: d.color, flex: "none" }} />
                  <span style={{ fontSize: 12.5, flex: 1, textAlign: "left", overflow: "hidden",
                                 textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.nom}</span>
                  <span className="num" style={{ fontSize: 12.5, fontWeight: 600 }}>{corta(d.v)}</span>
                  <span className="num" style={{ fontSize: 11, color: T.tenue, width: 30, textAlign: "right" }}>
                    {Math.round((d.v / total) * 100)}%
                  </span>
                </button>
              ))}
              {datos.length > 7 && (
                <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 3 }}>y {datos.length - 7} más</div>
              )}
            </div>
          </div>
          {filtro && (
            <button onClick={() => setFiltro(null)} style={{ fontSize: 12, color: T.ambar, marginTop: 8, fontWeight: 600 }}>
              Mostrando solo {datos.find((d) => d.k === filtro)?.nom} · ver todo
            </button>
          )}
        </div>
      )}

      {aviso && (
        <div className="aviso" style={{ background: T.ambarBg, marginTop: 12 }}>{aviso}</div>
      )}
      {ritmoAviso && (
        <button onClick={() => setRitmoAviso(null)}
          style={{ position: "fixed", left: 14, right: 14, bottom: "calc(86px + env(safe-area-inset-bottom))", zIndex: 60,
                   padding: "12px 14px", borderRadius: 14, textAlign: "left", fontSize: 14, lineHeight: 1.4,
                   fontWeight: 560, boxShadow: "0 6px 22px rgba(0,0,0,.18)",
                   background: ritmoAviso.malo ? "#F6D5CB" : "#D5EEDF", color: T.tinta }}>
          {ritmoAviso.malo ? "⚠️ " : "✓ "}{ritmoAviso.txt}
        </button>
      )}
      {(() => {
        const sinLiq = enRango.filter((g) => !g.mov && !g.sinAnotar && +g.monto > 0);
        if (buscando || !sinLiq.length || !onLiquidar) return null;
        const tot = sinLiq.reduce((a, g) => a + (+g.monto || 0), 0);
        return (
          <div className="card" style={{ padding: "13px 15px", marginTop: 12, display: "flex",
                                         alignItems: "center", gap: 12 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>
                {sinLiq.length} {sinLiq.length === 1 ? "gasto" : "gastos"} sin liquidar · {corta(tot)}
              </div>
              <div style={{ fontSize: 12, color: T.suave, marginTop: 2, lineHeight: 1.45 }}>
                Liquidar los pasa al flujo: los de tarjeta van a su resumen y los compartidos, a Personas.
              </div>
            </div>
            <button className="chip on" onClick={() => onLiquidar(sinLiq.map((g) => g.id))}>Liquidar</button>
          </div>
        );
      })()}

      {!buscando && enRango.length === 0 && (
        <div className="card" style={{ padding: "22px 16px", marginTop: 12, textAlign: "center" }}>
          <div style={{ fontSize: 15, fontWeight: 600 }}>Todavía no anotaste nada {rango === "sueldo" ? "en este sueldo" : rango === "mes" ? "este mes" : "esta semana"}</div>
          <div style={{ fontSize: 12.5, color: T.suave, marginTop: 5, lineHeight: 1.5 }}>
            Tocá el <b>+</b> cada vez que gastes algo: monto, nombre y con qué pagaste. La categoría se pone sola.
          </div>
          {yaCargados.length > 0 && (
            <button className="btn ghost" style={{ marginTop: 14 }} onClick={traer}>
              Traer {yaCargados.length === 1 ? "el gasto" : `los ${yaCargados.length} gastos`} de estas fechas que ya tenés cargados
            </button>
          )}
        </div>
      )}

      {diasOrden.map((dia) => {
        const tot = porDia[dia].reduce((a, g) => a + pagado(g), 0);
        return (
          <div key={dia} style={{ marginTop: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5,
                          color: T.suave, padding: "0 4px 6px" }}>
              <span style={{ fontWeight: 600 }}>{etiqDia(dia)}</span>
              <span className="num">{plata(tot)}</span>
            </div>
            <div className="card" style={{ overflow: "hidden" }}>
              {porDia[dia].slice().reverse().map((g, i) => (
                <button key={g.id} onClick={() => abrir(g)}
                  style={{ display: "flex", width: "100%", alignItems: "center", gap: 10, padding: "11px 14px",
                           borderTop: i ? `1px solid ${T.linea}` : "none", textAlign: "left" }}>
                  <span style={{ width: 8, height: 8, borderRadius: 4, flex: "none",
                    background: (datos.find((d) => d.k === clave(g)) || {}).color || T.eje }} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 14, fontWeight: 560, overflow: "hidden",
                                   textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.detalle}</span>
                    <span style={{ display: "block", fontSize: 11.5, color: T.tenue, marginTop: 1 }}>
                      {nomCat(catDe(g))} · {nomMedio(g.medio)}
                      {(() => {
                        // Con tarjeta: cuándo sale la plata de verdad
                        if (g.pagadoPor === "otro" || !g.medio || g.medio === "efectivo") return "";
                        const m = medios.find((x) => x.id === g.medio);
                        const c = m && cicloParaFecha(m, g.fecha);
                        return c ? ` · sale ${+c.vto.slice(8, 10)}/${+c.vto.slice(5, 7)}` : "";
                      })()}
                      {g.cuotas > 1 ? ` · ${g.cuotas} cuotas` : ""}
                      {+g.devPct > 0 || +g.devTope > 0
                        ? ` · reintegro ${+g.devPct > 0 ? g.devPct + "%" : corta(+g.devTope)}` : ""}
                      {g.origen === "siri" ? " · por Siri" : ""}
                      {g.persona ? (g.pagadoPor === "otro"
                        ? ` · pagó ${g.persona}${g.devolverEn ? `, se lo devolvés con el ${nombreSueldo(g.devolverEn)}` : ""}`
                        : ` · ${g.persona} te debe ${corta((+g.monto || 0) * (+g.pct || 0))}`) : ""}
                    </span>
                  </span>
                  <span style={{ textAlign: "right" }}>
                    <span className="num" style={{ display: "block", fontSize: 14.5, fontWeight: 620 }}>{plata(g.monto)}</span>
                    {g.mov && <span style={{ display: "block", fontSize: 10.5, color: T.verde, marginTop: 1 }}>en el flujo</span>}
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      })}

      <button onClick={() => setAlta({})}
        style={{ position: "fixed", right: 18, bottom: 84, width: 58, height: 58, borderRadius: 29,
                 background: T.tinta, color: "#fff", fontSize: 30, fontWeight: 300, zIndex: 20,
                 boxShadow: "0 3px 14px rgba(18,49,43,.28)", lineHeight: 1 }}
        aria-label="Anotar gasto">+</button>

      {alta && (
        <AltaGasto medios={medios} inicial={alta.id ? alta : null}
          personas={personasAnot} aprendido={aprendido}
          onGuardar={guardar} onBorrar={borrar} onCerrar={() => setAlta(null)} />
      )}
    </div>
  );
}

function Movimientos({ movs, medios, cfg, onEditar, onBorrarVarios }) {
  const [filtro, setFiltro] = useState("todos");
  const [busca, setBusca] = useState("");
  const [sel, setSel] = useState([]);
  const [modoSel, setModoSel] = useState(false);

  const lista = useMemo(() => {
    let l = movs;
    if (filtro === "ingresos") l = l.filter((m) => m.tipo === "ingreso");
    else if (filtro === "recurrentes") l = l.filter((m) => m.recurrente);
    else if (filtro === "cuotas") l = l.filter((m) => !m.recurrente && (m.cuotas || 1) > 1);
    else if (filtro === "compartidos") l = l.filter((m) => m.persona);
    else if (filtro === "dolares") l = l.filter((m) => m.tipo === "ahorro");
    else if (filtro !== "todos") l = l.filter((m) => m.medio === filtro);
    if (busca.trim()) {
      const q = busca.toLowerCase();
      l = l.filter((m) => m.detalle.toLowerCase().includes(q));
    }
    return l;
  }, [movs, filtro, busca]);

  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const desc = (m) => {
    const p = [];
    if (m.recurrente) {
      p.push(m.meses?.length ? `solo ${m.meses.map((i) => MESN[i - 1]).join(", ")}` : "todos los meses");
      if (m.auto === false) p.push(m.manual === false ? "varía" : "estimado, desde el mes que viene");
      if (m.hasta) p.push(`hasta ${etiqMes(m.hasta)}`);
      // Este sueldo ya vino el resumen de esa tarjeta: cuenta el cargo real, no este estimado
      if (m.medio && m.medio !== "efectivo" && cfg && (cfg.resumenes || {})[m.medio + "|" + mesDeHoy()])
        p.push("este sueldo ya está en el resumen");
    }
    else if ((m.cuotas || 1) > 1) p.push(`${m.cuotas} cuotas desde ${etiqMes(m.mesInicio)}`);
    else p.push(etiqMes(m.mesInicio));
    if (m.persona) p.push(`${m.persona} ${Math.round(m.pct * 100)}%`);
    if (m.soloDeuda) p.push("ya salió de tu caja");
    if (m.paraMes === "siguiente") p.push("para el mes siguiente");
    if (m.devPct || m.devTope) p.push("reintegro " + (m.devPct ? m.devPct + "%" : plata(m.devTope))
      + (m.devDestino === "tarjeta" ? " a la tarjeta" : " a la caja"));
    if (m.categoria) p.push(m.categoria);
    return p.join(" · ");
  };

  return (
    <div style={{ padding: 16, paddingBottom: 30 }}>
      <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar" />

      <div className="scroll" style={{ display: "flex", gap: 6, overflowX: "auto", marginTop: 11, paddingBottom: 3 }}>
        {[["todos", "Todos"], ["ingresos", "Ingresos"], ["recurrentes", "Fijos"], ["cuotas", "En cuotas"],
          ["compartidos", "Compartidos"], ["dolares", "Dólares"],
          ...medios.map((m) => [m.id, m.corto])].map(([v, n]) => (
          <button key={v} className={"chip sm" + (filtro === v ? " on" : "")} onClick={() => setFiltro(v)}>{n}</button>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14 }}>
        <span style={{ fontSize: 12.5, color: T.suave }}>{lista.length} movimientos</span>
        <button
          onClick={() => { setModoSel(!modoSel); setSel([]); }}
          style={{ fontSize: 13, color: T.ambar, fontWeight: 600 }}
        >
          {modoSel ? "Cancelar" : "Seleccionar"}
        </button>
      </div>

      {modoSel && (
        <div style={{ display: "flex", gap: 8, marginTop: 11 }}>
          <button className="chip sm" onClick={() => setSel(lista.map((m) => m.id))}>Todos los de la lista</button>
          {sel.length > 0 && (
            <button
              className="chip sm"
              onClick={() => {
                if (confirm(`¿Borrar ${sel.length} movimientos? No se puede deshacer.`)) {
                  onBorrarVarios(sel); setSel([]); setModoSel(false);
                }
              }}
              style={{ background: T.rojo, color: "#fff", borderColor: T.rojo }}
            >
              Borrar {sel.length}
            </button>
          )}
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        {lista.map((m) => {
          const marcado = sel.includes(m.id);
          const total = m.moneda === "USD" ? (m.montoUsd || 0) * cfg.tc : m.monto || 0;
          const nc = m.recurrente ? 1 : (m.cuotas || 1);
          const valor = total / nc;
          return (
            <button
              key={m.id}
              onClick={() => (modoSel ? toggle(m.id) : onEditar(m))}
              className="card"
              style={{
                width: "100%", textAlign: "left", padding: "12px 14px", marginBottom: 8,
                display: "flex", alignItems: "center", gap: 12,
                borderColor: marcado ? T.tinta : T.linea,
              }}
            >
              {modoSel && (
                <div style={{
                  width: 21, height: 21, borderRadius: 11, flexShrink: 0,
                  border: `2px solid ${marcado ? T.tinta : T.linea}`,
                  background: marcado ? T.tinta : "transparent",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  color: "#fff", fontSize: 12,
                }}>{marcado ? "✓" : ""}</div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14.5, fontWeight: 560, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {m.detalle}
                </div>
                <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 2 }}>
                  {medios.find((x) => x.id === m.medio)?.corto} · {desc(m)}
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div className="num" style={{ fontSize: 14.5, fontWeight: 600, color: m.tipo === "ingreso" ? T.verde : T.tinta }}>
                  {m.tipo === "ingreso" ? "+" : ""}{corta(valor)}
                </div>
                {nc > 1 && (
                  <div className="num" style={{ fontSize: 11, color: T.tenue }}>de {corta(total)}</div>
                )}
                {m.moneda === "USD" && nc === 1 && (
                  <div className="num" style={{ fontSize: 11, color: T.tenue }}>U$S {m.montoUsd}</div>
                )}
              </div>
            </button>
          );
        })}
        {!lista.length && (
          <div style={{ textAlign: "center", color: T.tenue, fontSize: 14, padding: 30, lineHeight: 1.6 }}>
            {movs.length ? "No hay movimientos con ese filtro."
                         : "Todavía no cargaste ningún movimiento. Tocá el + para empezar."}
          </div>
        )}
      </div>
    </div>
  );
}

/* ===================== PANTALLA: SIMULAR ===================== */
function Simular({ cfg, movs, medios }) {
  const [monto, setMonto] = useState("");
  const [cuotas, setCuotas] = useState(6);
  const [medio, setMedio] = useState("icbc");

  const base = useMemo(() => proyectar(cfg, movs, medios, cfg.horizonte, null), [cfg, movs, medios]);
  const extra = +monto > 0
    ? { id: "sim", tipo: "gasto", detalle: "Simulación", monto: +monto, medio,
        cuotas, mesInicio: mesDePago(hoyISO(), medio, medios), moneda: "ARS" }
    : null;
  const con = useMemo(
    () => (extra ? proyectar(cfg, movs, medios, cfg.horizonte, extra) : base),
    [monto, cuotas, medio, cfg, movs, medios, base]
  );

  const peor = con.reduce((a, b) => (b.saldo < a.saldo ? b : a));
  const delta = con[con.length - 1].saldo - base[base.length - 1].saldo;
  const maxAbs = Math.max(...base.map((x) => Math.abs(x.saldo)), 1);

  return (
    <div style={{ padding: 16, paddingBottom: 30 }}>
      <p style={{ fontSize: 14, lineHeight: 1.55, color: T.suave, marginTop: 0 }}>
        Probá una compra antes de hacerla y mirá qué le hace al flujo.
      </p>

      <label className="lbl">Monto</label>
      <input
        className="num" inputMode="decimal" value={monto} placeholder="0"
        onChange={(e) => setMonto(e.target.value.replace(/[^\d.]/g, ""))}
        style={{ fontSize: 26, fontWeight: 600, textAlign: "right" }}
      />

      <label className="lbl" style={{ marginTop: 15 }}>Cuotas</label>
      <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
        {[1, 3, 6, 12, 18].map((n) => (
          <button key={n} className={"chip" + (cuotas === n ? " on" : "")} onClick={() => setCuotas(n)}>{n}</button>
        ))}
      </div>

      <label className="lbl" style={{ marginTop: 15 }}>Con qué</label>
      <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
        {medios.map((m) => (
          <button key={m.id} className={"chip" + (medio === m.id ? " on" : "")} onClick={() => setMedio(m.id)}>
            {m.corto}
          </button>
        ))}
      </div>

      {extra && (
        <div className="card" style={{ marginTop: 20, padding: 15 }}>
          {[["Cuota mensual", +monto / cuotas, T.tinta],
            ["Mes más flaco", peor.saldo, peor.saldo < 0 ? T.rojo : T.tinta],
            [`Te cuesta a ${cfg.horizonte} meses`, delta, T.rojo]].map(([n, v, c]) => (
            <div key={n} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "4px 0" }}>
              <span style={{ color: T.suave }}>{n}</span>
              <span className="num" style={{ fontWeight: 600, color: c }}>{plata(v)}</span>
            </div>
          ))}
          <div style={{ fontSize: 12.5, color: T.suave, marginTop: 9, lineHeight: 1.5 }}>
            El mes más flaco es {etiqMesLargo(peor.mk)}.
          </div>
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        {con.map((f, i) => {
          const cambio = extra && f.saldo !== base[i].saldo;
          return (
            <div key={f.mk} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0",
                                     borderBottom: `1px solid ${T.linea}` }}>
              <span style={{ fontSize: 12.5, color: T.suave, width: 50 }}>{etiqMes(f.mk)}</span>
              <div style={{ flex: 1, height: 7, background: T.papel, borderRadius: 4, overflow: "hidden" }}>
                <div className="grow" style={{
                  width: `${Math.max(2, (Math.abs(f.saldo) / maxAbs) * 100)}%`, height: "100%",
                  background: f.saldo < 0 ? T.rojo : cambio ? T.ambar : T.verde,
                }} />
              </div>
              <span className="num" style={{ fontSize: 12.5, width: 72, textAlign: "right",
                                             color: f.saldo < 0 ? T.rojo : T.tinta }}>{corta(f.saldo)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ===================== AJUSTES ===================== */
function Ajustes({ cfg, setCfg, medios, movs, onBorrarVarios, onReiniciar, onImportar, onAbrirMedios, onAbrirImportar, onCargarEjemplo, onReportar, onCerrar, onAplicarCambios }) {
  const [paqTexto, setPaqTexto] = useState("");
  const [paqMsg, setPaqMsg] = useState("");
  const [verRegistro, setVerRegistro] = useState(false);
  let paq = null;
  try { paq = paqTexto.trim() ? JSON.parse(paqTexto) : null; } catch (e) { paq = null; }
  const paqValido = paq && Array.isArray(paq.cambios) && paq.cambios.length > 0;
  const yaAplicado = paqValido && paq.id && (cfg.paquetes || []).includes(paq.id);
  const registro = (cfg.registro || []).slice().reverse();
  const [texto, setTexto] = useState("");
  const [modo, setModo] = useState(null);
  const [msg, setMsg] = useState("");

  const datos = () => JSON.stringify({ v: 2, cfg, movs }, null, 0);

  const exportar = async () => {
    const j = datos();
    setTexto(j); setModo("exp");
    try { await navigator.clipboard.writeText(j); setMsg("Copiado al portapapeles."); }
    catch (e) { setMsg("No pude copiarlo solo. Seleccioná el texto de abajo y copialo a mano."); }
    setTimeout(() => setMsg(""), 4000);
  };

  const bajarArchivo = () => {
    try {
      const b = new Blob([datos()], { type: "application/json" });
      const u = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = u;
      a.download = `flujo-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 2000);
    } catch (e) { setMsg("No se pudo descargar. Usá el copiado."); }
  };

  const importar = () => {
    try {
      const d = JSON.parse(texto);
      if (!Array.isArray(d.movs)) throw new Error("formato");
      if (!confirm(`Vas a reemplazar todo por ${d.movs.length} movimientos. ¿Seguro?`)) return;
      onImportar(d);
      setMsg("Listo, datos restaurados.");
      setModo(null); setTexto("");
    } catch (e) {
      setMsg("Ese texto no es un respaldo válido. Fijate de haber copiado todo.");
    }
  };

  const num = (k, etiq, nota, paso) => (
    <div style={{ marginBottom: 18 }}>
      <label className="lbl">{etiq}</label>
      <input
        className="num" inputMode="decimal" value={cfg[k]}
        onChange={(e) => setCfg({ ...cfg, [k]: +e.target.value.replace(/[^\d.-]/g, "") || 0,
                                  ...(k === "saldoHoy" ? { ultimoAjuste: hoyISO() } : {}) })}
        style={{ textAlign: "right" }}
      />
      {nota && <div style={{ fontSize: 12, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>{nota}</div>}
    </div>
  );

  return (
    <div style={{ ...PANTALLA, background: T.papel, zIndex: 50, overflowY: "auto" }}>
      <div style={{ position: "sticky", top: 0, background: T.card, borderBottom: `1px solid ${T.linea}`,
                    padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 15.5, fontWeight: 620 }}>Ajustes</span>
        <button onClick={onCerrar} style={{ fontSize: 15, fontWeight: 620 }}>Listo</button>
      </div>

      <div style={{ padding: 16, paddingBottom: 50 }}>
        <div style={{ marginBottom: 18 }}>
          <label className="lbl">Tamaño de la letra</label>
          <div style={{ display: "flex", gap: 7 }}>
            <button className={"chip" + (!LETRA_GRANDE ? " on" : "")} onClick={() => LETRA_GRANDE && cambiarLetraGrande(false)}>Normal</button>
            <button className={"chip" + (LETRA_GRANDE ? " on" : "")} onClick={() => !LETRA_GRANDE && cambiarLetraGrande(true)}>Grande y más contraste</button>
          </div>
          <div style={{ fontSize: 12, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>
            Agranda los textos chicos y oscurece los grises. Queda guardado en este celular.
          </div>
        </div>
        <div style={{ marginBottom: 18 }}>
          <label className="lbl">Cotización del dólar</label>
          <div style={{ display: "flex", gap: 7, marginBottom: 10 }}>
            <button className={"chip" + (cfg.tcAuto ? " on" : "")} onClick={() => setCfg({ ...cfg, tcAuto: true })}>
              En vivo
            </button>
            <button className={"chip" + (!cfg.tcAuto ? " on" : "")} onClick={() => setCfg({ ...cfg, tcAuto: false })}>
              La pongo yo
            </button>
          </div>
          {cfg.tcAuto ? (
            <>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 9 }}>
                {FUENTES.map((f) => (
                  <button key={f.id} className={"chip sm" + ((cfg.tcFuente || "blue") === f.id ? " on" : "")}
                    onClick={() => setCfg({ ...cfg, tcFuente: f.id })}>{f.nombre}</button>
                ))}
              </div>
              <div style={{ display: "flex", gap: 6, marginBottom: 9 }}>
                {[["compra", "Compra"], ["venta", "Venta"]].map(([v, n]) => (
                  <button key={v} className={"chip sm" + ((cfg.tcLado || "compra") === v ? " on" : "")}
                    onClick={() => setCfg({ ...cfg, tcLado: v })}>{n}</button>
                ))}
              </div>
              <div style={{ fontSize: 12, color: T.suave, lineHeight: 1.5 }}>
                Para valuar lo que tenés guardado conviene <b>compra</b>, que es lo que te pagarían si vendieras hoy.
                Los datos salen de DolarApi.com, que se actualiza solo.
              </div>
            </>
          ) : (
            num("tc", "Dólar ($ por U$S)", "Se usa para valuar tus reservas y convertir los consumos en dólares.")
          )}
        </div>
        {num("reservasUsd", "Dólares que ya tenés guardados",
             "Tus reservas de hoy, antes de lo que compres más adelante. Si algún número quedó raro, corregilo acá.")}
        {num("saldoHoy", "Plata en la cuenta hoy", "Lo mismo que editás desde la pantalla Hoy.")}
        <div style={{ marginBottom: 18 }}>
          <label className="lbl">Sellos e IIBB sobre tarjetas (%)</label>
          <input
            className="num" inputMode="decimal" value={(cfg.sellos * 100).toFixed(1)}
            onChange={(e) => setCfg({ ...cfg, sellos: (+e.target.value.replace(/[^\d.]/g, "") || 0) / 100 })}
            style={{ textAlign: "right" }}
          />
        </div>
        <div style={{ marginBottom: 18 }}>
          <label className="lbl">Ajuste mensual de precios y sueldo (%)</label>
          <input
            className="num" inputMode="decimal" value={(cfg.ajuste * 100).toFixed(1)}
            onChange={(e) => setCfg({ ...cfg, ajuste: (+e.target.value.replace(/[^\d.]/g, "") || 0) / 100 })}
            style={{ textAlign: "right" }}
          />
          <div style={{ fontSize: 12, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>
            Se aplica a todo lo que se repite todos los meses. Dejalo en 0 si querés ver los números de hoy.
            A 12 o 24 meses conviene poner algo.
          </div>
        </div>

        <button className="btn ghost" style={{ marginBottom: 10, fontSize: 14.5, fontWeight: 500 }}
          onClick={onAbrirMedios}>
          Mis medios de pago ({medios.length})
        </button>
        <button className="btn ghost" style={{ marginBottom: 20, fontSize: 14.5, fontWeight: 500 }}
          onClick={onAbrirImportar}>
          Importar el PDF de un resumen
        </button>

        <button className="btn ghost" style={{ marginBottom: 20, fontSize: 14.5, fontWeight: 500,
              borderColor: T.ambar, color: T.ambar }}
          onClick={onReportar}>
          Reportar un problema o una idea
        </button>

        <div style={{ marginTop: 8, marginBottom: 6, fontSize: 14.5, fontWeight: 620 }}>Respaldo</div>
        <div style={{ fontSize: 12, color: T.suave, marginBottom: 12, lineHeight: 1.5 }}>
          Tus datos viven solo en este navegador. Si no abrís la app por más de una semana, iOS puede borrarlos.
          Exportá cada tanto y guardate el texto en Notas.
        </div>
        <button className="btn ghost" style={{ marginBottom: 8, fontSize: 14.5, fontWeight: 500 }} onClick={exportar}>
          Exportar y copiar ({movs.length} movimientos)
        </button>
        <button className="btn ghost" style={{ marginBottom: 8, fontSize: 14.5, fontWeight: 500 }} onClick={bajarArchivo}>
          Descargar como archivo
        </button>
        <button
          className="btn ghost" style={{ marginBottom: 8, fontSize: 14.5, fontWeight: 500 }}
          onClick={() => { setModo(modo === "imp" ? null : "imp"); setTexto(""); }}
        >
          Importar un respaldo
        </button>
        {msg && (
          <div style={{ fontSize: 12.5, color: T.ambar, margin: "4px 0 10px", lineHeight: 1.5 }}>{msg}</div>
        )}
        {modo && (
          <div style={{ marginTop: 6 }}>
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={modo === "imp" ? "Pegá acá el respaldo" : ""}
              style={{ minHeight: 130, fontSize: 12, fontFamily: "ui-monospace, monospace" }}
            />
            {modo === "imp" && (
              <button className="btn" style={{ marginTop: 9 }} onClick={importar} disabled={!texto.trim()}>
                Restaurar estos datos
              </button>
            )}
          </div>
        )}

        <div style={{ marginTop: 28, marginBottom: 6, fontSize: 14.5, fontWeight: 620 }}>Aplicar un paquete de cambios</div>
        <div style={{ fontSize: 12, color: T.suave, marginBottom: 10, lineHeight: 1.5 }}>
          Pegá el paquete que te armó Claude. Antes de aplicar ves la lista de cambios, y cada uno queda en el registro.
        </div>
        <label className="btn ghost" style={{ display: "block", textAlign: "center", marginBottom: 8, fontSize: 14.5, fontWeight: 500 }}>
          Elegir el archivo del paquete
          <input type="file" accept=".json,application/json,text/plain" style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files && e.target.files[0];
              if (!f) return;
              f.text().then((t) => { setPaqTexto(t); setPaqMsg(""); });
              e.target.value = "";
            }} />
        </label>
        <textarea value={paqTexto} onChange={(e) => { setPaqTexto(e.target.value); setPaqMsg(""); }}
          placeholder="O pegá acá el texto del paquete"
          style={{ minHeight: 90, fontSize: 12, fontFamily: "ui-monospace, monospace" }} />
        {paqTexto.trim() && !paqValido && (
          <div style={{ fontSize: 12.5, color: T.rojo, marginTop: 6 }}>Ese texto no es un paquete de cambios válido.</div>
        )}
        {paqValido && (
          <div className="card" style={{ padding: "11px 13px", marginTop: 8 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600 }}>{paq.titulo || "Paquete de cambios"}</div>
            <div style={{ fontSize: 12, color: T.tenue, marginTop: 2 }}>{paq.cambios.length} cambios</div>
            <ol style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 12.5, lineHeight: 1.5, color: T.suave }}>
              {paq.cambios.map((c, i) => <li key={i}>{c.motivo || c.op}</li>)}
            </ol>
            <button className="btn" style={{ marginTop: 10, opacity: yaAplicado ? 0.4 : 1 }} disabled={yaAplicado}
              onClick={() => {
                const r = onAplicarCambios(paq);
                setPaqMsg(r); if (r && r.startsWith("Listo")) setPaqTexto("");
              }}>
              {yaAplicado ? "Este paquete ya está aplicado" : `Aplicar ${paq.cambios.length} cambios`}
            </button>
          </div>
        )}
        {paqMsg && <div style={{ fontSize: 12.5, color: T.ambar, marginTop: 8, lineHeight: 1.5 }}>{paqMsg}</div>}

        <button onClick={() => setVerRegistro(!verRegistro)}
          style={{ marginTop: 14, fontSize: 13.5, color: T.ambar, fontWeight: 600 }}>
          {verRegistro ? "Ocultar" : "Ver"} el registro de cambios ({registro.length})
        </button>
        {verRegistro && (
          <div className="card" style={{ marginTop: 8, overflow: "hidden" }}>
            {registro.length === 0 && <div style={{ padding: 13, fontSize: 12.5, color: T.tenue }}>Todavía no hay cambios registrados.</div>}
            {registro.slice(0, 150).map((r, i) => (
              <div key={i} style={{ padding: "9px 13px", borderTop: i ? `1px solid ${T.linea}` : "none" }}>
                <div style={{ fontSize: 11, color: T.tenue }}>{r.fecha} · {r.origen}{r.paquete ? ` · ${r.paquete}` : ""}</div>
                <div style={{ fontSize: 12.5, marginTop: 2, color: r.error ? T.rojo : T.tinta, lineHeight: 1.45 }}>{r.texto}</div>
              </div>
            ))}
          </div>
        )}

        <div style={{ marginTop: 28, marginBottom: 12, fontSize: 14.5, fontWeight: 620 }}>Borrado masivo</div>
        {medios.map((m) => {
          const n = movs.filter((x) => x.medio === m.id).length;
          if (!n) return null;
          return (
            <button
              key={m.id}
              className="btn ghost"
              style={{ marginBottom: 8, fontSize: 14.5, fontWeight: 500 }}
              onClick={() => {
                if (confirm(`¿Borrar los ${n} movimientos de ${m.nombre}?`))
                  onBorrarVarios(movs.filter((x) => x.medio === m.id).map((x) => x.id));
              }}
            >
              Borrar todo de {m.nombre} ({n})
            </button>
          );
        })}

        <button
          className="btn peligro"
          style={{ marginTop: 20 }}
          onClick={() => {
            if (confirm("¿Borrar TODOS los movimientos? Quedás con la app vacía."))
              onBorrarVarios(movs.map((x) => x.id));
          }}
        >
          Borrar todos los movimientos
        </button>

        <button
          className="btn ghost"
          style={{ marginTop: 10 }}
          onClick={() => {
            if (confirm("¿Dejar la cuenta completamente vacía? Se borran todos tus movimientos y tarjetas. No se puede deshacer."))
              onReiniciar();
          }}
        >
          Vaciar la cuenta
        </button>

        {!movs.length && (
          <button
            className="btn ghost"
            style={{ marginTop: 10 }}
            onClick={() => {
              if (confirm("Voy a cargar un juego de datos de ejemplo para que veas cómo funciona. Después podés vaciarla."))
                onCargarEjemplo();
            }}
          >
            Cargar datos de ejemplo
          </button>
        )}
      </div>
    </div>
  );
}


/* ===================== ESCENARIOS: PIEZAS DE PANTALLA ===================== */
const DUENO = "jbblanco";   // las pantallas nuevas solo aparecen con este usuario

const pctTxt = (x, d = 2) =>
  ((+x || 0) * 100).toLocaleString("es-AR", { maximumFractionDigits: d }) + "%";
const plataR = (n) => plata(Math.round(+n || 0));

// Número editable. modo: "plata" (entero con miles) · "int" · "pct" (guarda fracción) · "dec"
function NumIn({ value, onChange, modo = "plata", style, placeholder }) {
  const fmt = (v) => {
    if (v == null || v === "" || !isFinite(+v)) return "";
    if (modo === "pct") return String(+(+v * 100).toFixed(4)).replace(".", ",");
    if (modo === "dec") return String(+v).replace(".", ",");
    if (modo === "int") return String(Math.round(+v));
    return Math.round(+v).toLocaleString("es-AR");
  };
  const [txt, setTxt] = useState(fmt(value));
  const [foco, setFoco] = useState(false);
  useEffect(() => { if (!foco) setTxt(fmt(value)); }, [value, foco, modo]);
  const parse = (t) => {
    let s = String(t || "").trim();
    if (modo === "plata" || modo === "int") s = s.replace(/[^\d-]/g, "");
    else s = s.replace(/[^\d.,-]/g, "").replace(",", ".");
    if (s === "" || s === "-" || s === ".") return null;
    const n = parseFloat(s);
    if (!isFinite(n)) return null;
    return modo === "pct" ? n / 100 : n;
  };
  return (
    <input className="num" inputMode={modo === "plata" || modo === "int" ? "numeric" : "decimal"}
      value={txt} placeholder={placeholder}
      onFocus={() => { setFoco(true); if (modo === "plata") setTxt(value ? String(Math.round(+value)) : ""); }}
      onBlur={() => setFoco(false)}
      onChange={(e) => { setTxt(e.target.value); const n = parse(e.target.value); onChange(n == null ? 0 : n); }}
      style={{ textAlign: "right", padding: "9px 11px", ...(style || {}) }} />
  );
}

function MesIn({ value, onChange, vacio }) {
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
      <input type="month" value={value || ""} onChange={(e) => onChange(e.target.value)}
        style={{ padding: "8px 10px" }} />
      {vacio && value && (
        <button onClick={() => onChange("")} aria-label="Sacar la fecha"
          style={{ fontSize: 15, color: T.tenue, padding: "0 6px" }}>✕</button>
      )}
    </div>
  );
}

function Campo({ label, children, nota }) {
  return (
    <div style={{ marginTop: 12, minWidth: 0 }}>
      <label className="lbl">{label}</label>
      {children}
      {nota && <div style={{ fontSize: 11.5, color: T.suave, marginTop: 5, lineHeight: 1.5 }}>{nota}</div>}
    </div>
  );
}
const Dos = ({ children }) => (
  <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 10, alignItems: "end" }}>{children}</div>
);

function Seccion({ titulo, sub, children, abierta = false }) {
  const [a, setA] = useState(abierta);
  return (
    <div className="card" style={{ marginTop: 10, overflow: "hidden" }}>
      <button onClick={() => setA(!a)}
        style={{ width: "100%", textAlign: "left", padding: "13px 15px", display: "flex",
                 justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <span style={{ minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 14.5, fontWeight: 620 }}>{titulo}</span>
          {sub && <span style={{ display: "block", fontSize: 12, color: T.suave, marginTop: 2 }}>{sub}</span>}
        </span>
        <span style={{ color: T.tenue, fontSize: 18, flexShrink: 0 }}>{a ? "−" : "+"}</span>
      </button>
      {a && <div style={{ padding: "2px 15px 15px", borderTop: `1px solid ${T.linea}` }}>{children}</div>}
    </div>
  );
}

// El cartel que nunca te deja confundir un escenario con lo real
const Ficticio = ({ chico }) => (
  <span style={{ display: "inline-block", fontSize: chico ? 10 : 11, fontWeight: 700,
                 letterSpacing: ".06em", color: "#7A4E06", background: T.ambarBg,
                 border: "1px solid #E9C98A", borderRadius: 6,
                 padding: chico ? "2px 6px" : "3px 8px", whiteSpace: "nowrap" }}>
    ESCENARIO (ficticio)
  </span>
);

function escenarioVacio() {
  const hoy = mesDeHoy();
  return {
    id: "esc" + Date.now(), nombre: "Nuevo escenario", activo: true,
    base: hoy, desde: sumaMes(hoy, 1), meses: 60, inicial: 0,
    inflacion: INFL_BASE.map((x) => ({ ...x })),
    uva: { mes: "2026-10", valor: 2150.5 },
    sueldo: { activo: false, neto: 0, ajustes: [3, 9], ultimoCubierto: sumaMes(hoy, -3), rezago: 3,
              meritoPct: 0, meritoMes: "", aguinaldo: 0.5, bono: 0, mesesAguinaldo: [6, 12], quitar: [] },
    prestamo: null, quitar: [], items: [],
    fondo: { inicial: 0, aporte: 0, aporteSube: true, desde: "", pctAguinaldo: 0, aguinaldoDesde: "",
             instrumento: { tipo: "pfuva", tna: 0.01 }, extras: [] },
  };
}
const prestamoVacio = (esc) => ({
  nombre: "Préstamo", monto: 10000000, tna: 0.2, cuotas: 60, iva: 0.21, uva: true,
  desembolso: sumaMes(esc.desde, -1), primera: esc.desde,
  penalidad: 0.04, penalidadHasta: 14, cancelarDesde: 15, colchon: 1000000, autoCancelar: true,
});

const NOMBRE_INST = { pfuva: "PF UVA", pf: "Plazo fijo", fci: "FCI money market", mep: "Dólar MEP", ninguno: "No rinde" };

/* ---------- Tabla mes a mes ---------- */
function TablaEscenario({ filas, enHoy }) {
  const v = (x, f) => (enHoy ? x / f.ix : x);
  const cols = [
    ["Te entra", (f) => f.entra],
    ["Gastos", (f) => f.gastos],
    ["Préstamos y cuotas", (f) => f.prest],
    ["Cuota del préstamo", (f) => f.cuotaEsc],
    ["Te queda en el mes", (f) => f.queda, true],
    ["Separás para el fondo", (f) => f.separa],
    ["Te queda libre", (f) => f.libre],
    ["Fondo acumulado", (f) => f.fondo],
    ["Libre acumulado", (f) => f.libreAc],
  ];
  const th = { padding: "9px 10px", fontSize: 11, fontWeight: 600, color: T.suave, textAlign: "right",
               borderBottom: `1px solid ${T.linea}`, background: T.card, verticalAlign: "bottom",
               lineHeight: 1.3, minWidth: 96 };
  const pega = { position: "sticky", left: 0, zIndex: 1, textAlign: "left", minWidth: 70,
                 borderRight: `1px solid ${T.linea}` };
  return (
    <div className="card" style={{ overflowX: "auto", WebkitOverflowScrolling: "touch", marginTop: 10 }}>
      <table style={{ borderCollapse: "separate", borderSpacing: 0, fontSize: 12 }}>
        <thead>
          <tr>
            <th style={{ ...th, ...pega }}>Mes</th>
            {cols.map(([n, , fuerte]) => (
              <th key={n} style={{ ...th, color: fuerte ? T.tinta : T.suave }}>{n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => {
            const fondoFila = f.cancelacion ? T.verdeBg : f.queda < 0 ? "#FDF3F1" : T.card;
            return (
              <tr key={f.mk}>
                <td style={{ padding: "8px 10px", borderBottom: `1px solid ${T.linea}`, background: fondoFila, ...pega }}>
                  <div style={{ fontWeight: 600 }}>{etiqMes(f.mk)}</div>
                  {f.cuotaK && <div style={{ fontSize: 10.5, color: T.tenue }}>cuota {f.cuotaK}</div>}
                  {f.cancelacion > 0 && <div style={{ fontSize: 10.5, color: T.verde, fontWeight: 700 }}>cancelás</div>}
                </td>
                {cols.map(([n, get, fuerte]) => {
                  const x = v(get(f), f);
                  return (
                    <td key={n} className="num"
                      style={{ padding: "8px 10px", textAlign: "right", whiteSpace: "nowrap",
                               borderBottom: `1px solid ${T.linea}`, background: fondoFila,
                               fontWeight: fuerte ? 650 : 400,
                               color: fuerte ? (x < 0 ? T.rojo : T.tinta) : x < 0 ? T.rojo : T.tinta }}>
                      {Math.round(x) === 0 ? "—" : plataR(x)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Resultado de un escenario ---------- */
const NOMBRE_CASO = { optimista: "Optimista", base: "Base", pesimista: "Pesimista" };
const describirCaso = (c) => [
  `inflación ×${String(+c.inflMult || 1).replace(".", ",")}`,
  `el sueldo cubre ${Math.round((c.cobertura != null ? +c.cobertura : 1) * 100)}% de la inflación`,
  c.shockMes && +c.shockPct ? `salto de ${pctTxt(c.shockPct, 1)} en ${etiqMes(c.shockMes)}` : "",
].filter(Boolean).join(" · ");

function CasosCard({ resCasos, casos, caso, setCaso, conPrestamo }) {
  const m = {
    optimista: metricasEscenario(resCasos.optimista),
    base: metricasEscenario(resCasos.base),
    pesimista: metricasEscenario(resCasos.pesimista),
  };
  const orden = ["optimista", "base", "pesimista"];
  const fila = (label, get, color) => (
    <>
      <div style={{ gridColumn: "1 / -1", fontSize: 11, color: T.suave, marginTop: 9 }}>{label}</div>
      {orden.map((k) => {
        const [txt, sub, c] = get(m[k], k);
        return (
          <div key={k} className="num" style={{ textAlign: "center", fontSize: 13.5, fontWeight: 600,
                color: c || (caso === k ? T.tinta : T.suave) }}>
            {txt}
            {sub && <div style={{ fontSize: 10.5, fontWeight: 400, color: T.tenue }}>{sub}</div>}
          </div>
        );
      })}
    </>
  );
  return (
    <div className="card" style={{ padding: "13px 13px 14px", marginTop: 10 }}>
      <div style={{ fontSize: 13.5, fontWeight: 620 }}>¿Y si sale mejor o peor?</div>
      <div style={{ fontSize: 11.5, color: T.suave, marginTop: 3, lineHeight: 1.5 }}>
        Todo en pesos de hoy. Tocá un caso para ver toda la pantalla con ese caso.
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 6, marginTop: 10 }}>
        {orden.map((k) => (
          <button key={k} className={"chip sm" + (caso === k ? " on" : "")} onClick={() => setCaso(k)}
            style={{ padding: "7px 0", textAlign: "center" }}>{NOMBRE_CASO[k]}</button>
        ))}
        {conPrestamo && fila("Cancelás el préstamo", (x) => x.cancelado
          ? [`cuota ${x.cancelado.k}`, etiqMes(x.cancelado.mk)] : ["no llegás", "antes del final", T.rojo])}
        {conPrestamo && fila("Cuota más alta", (x) => [corta(x.cuotaMax), etiqMes(x.cuotaMaxMes)])}
        {fila("Mes más flaco (te queda)", (x) => [corta(x.peorQueda), etiqMes(x.peorMes), x.peorQueda < 0 ? T.rojo : null])}
        {fila("Meses en rojo", (x) => [String(x.enRojo), null, x.enRojo > 0 ? T.rojo : null])}
        {conPrestamo && fila("Intereses + IVA", (x) => [corta(x.intIvaHoy)])}
        {fila("Ahorro al final", (x) => [corta(x.ahorroFinal), null, x.ahorroFinal < 0 ? T.rojo : null])}
      </div>
      <div style={{ fontSize: 11, color: T.tenue, marginTop: 12, lineHeight: 1.5 }}>
        Optimista: {describirCaso(casos.optimista)}.<br />
        Pesimista: {describirCaso(casos.pesimista)}.<br />
        Los cambiás en Editar → Casos.
      </div>
    </div>
  );
}

function ResultadoEscenario({ esc, res, faltan, enHoy, setEnHoy, resCasos, casos, caso = "base", setCaso }) {
  const c = res.cancelado;
  const ultimo = res.filas[res.filas.length - 1];
  const p = esc.prestamo;
  return (
    <>
      {caso !== "base" && (
        <div className="aviso" style={{ background: caso === "pesimista" ? T.rojoBg : T.verdeBg, marginTop: 12,
              color: caso === "pesimista" ? T.rojo : T.verde }}>
          <b>Viendo el caso {NOMBRE_CASO[caso].toLowerCase()}:</b> {describirCaso(casos[caso])}.{" "}
          <button onClick={() => setCaso("base")} style={{ fontWeight: 700, textDecoration: "underline" }}>Volver al base</button>
        </div>
      )}
      <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
        {[[false, "Pesos de cada mes"], [true, "Pesos de hoy"]].map(([val, n]) => (
          <button key={n} className={"chip sm" + (enHoy === val ? " on" : "")}
            onClick={() => setEnHoy(val)}>{n}</button>
        ))}
      </div>
      <div style={{ fontSize: 11.5, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>
        {enHoy ? `Todo deflactado por tu inflación supuesta, a pesos de ${etiqMesLargo(esc.base || mesDeHoy())}.`
               : "Cada número en los pesos del mes en que pasa."}
      </div>

      <div className="cima" style={{ padding: "18px 18px 16px", marginTop: 12 }}>
        <div style={{ fontSize: 12.5, color: "rgba(234,240,236,.62)" }}>
          {p ? "Cancelás el préstamo" : "Ahorro total al final"}
        </div>
        {p ? (c ? (
          <>
            <div className="plata" style={{ fontSize: 30, color: "#fff", marginTop: 4, letterSpacing: "-0.03em" }}>
              Cuota {c.k} · {etiqMesLargo(c.mk)}
            </div>
            <div style={{ fontSize: 13, color: "rgba(234,240,236,.75)", marginTop: 8, lineHeight: 1.55 }}>
              Pagás <b className="num" style={{ color: "#fff" }}>{plataR(enHoy ? c.monto / res.macro.idx(c.mk) : c.monto)}</b>
              {c.penalidad > 0 ? " (con penalidad)" : ""} y te quedan{" "}
              <b className="num" style={{ color: "#fff" }}>{plataR(enHoy ? c.colchonHoy : c.colchon)}</b> de colchón.
            </div>
          </>
        ) : (
          <div style={{ fontSize: 17, color: "#fff", marginTop: 6, lineHeight: 1.45 }}>
            Con este fondo no llegás a cancelarlo antes. Lo pagás en {p.cuotas} cuotas.
          </div>
        )) : (
          <div className="plata" style={{ fontSize: 30, color: "#fff", marginTop: 4 }}>
            {plataR(enHoy ? ultimo.ahorro / ultimo.ix : ultimo.ahorro)}
          </div>
        )}
        {p && (
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, paddingTop: 12,
                        borderTop: "1px solid rgba(234,240,236,.14)", fontSize: 12.5 }}>
            <span style={{ color: "rgba(234,240,236,.62)" }}>Intereses + IVA pagados (pesos de hoy)</span>
            <span className="num" style={{ color: "#fff", fontWeight: 600 }}>{plataR(res.intIvaHoy)}</span>
          </div>
        )}
      </div>

      {resCasos && <CasosCard resCasos={resCasos} casos={casos} caso={caso} setCaso={setCaso} conPrestamo={!!p} />}

      <div className="card" style={{ padding: "12px 15px", marginTop: 10 }}>
        <div style={{ fontSize: 13.5, fontWeight: 620, marginBottom: 6 }}>Ahorro total a fin de cada año</div>
        <div style={{ fontSize: 11.5, color: T.suave, marginBottom: 6 }}>Fondo + libre acumulado.</div>
        {res.anual.map((a) => (
          <div key={a.mk} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "4px 0" }}>
            <span style={{ color: T.suave }}>{a.mk.slice(5) === "12" ? "Dic " + a.anio : etiqMesLargo(a.mk)}</span>
            <span className="num" style={{ color: a.ahorro < 0 ? T.rojo : T.tinta }}>
              {plataR(enHoy ? a.ahorroHoy : a.ahorro)}
            </span>
          </div>
        ))}
      </div>

      {p && faltan.length > 0 && (
        <div className="card" style={{ padding: "12px 15px", marginTop: 10 }}>
          <div style={{ fontSize: 13.5, fontWeight: 620 }}>¿Cuánto te falta para cancelar antes?</div>
          <div style={{ fontSize: 11.5, color: T.suave, marginTop: 3, marginBottom: 6, lineHeight: 1.5 }}>
            Plata extra que tendría que haber en el fondo ese mes (saldo + penalidad + colchón), sin la cancelación automática.
          </div>
          {faltan.map((x) => (
            <div key={x.k} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline",
                                    fontSize: 13, padding: "5px 0", borderTop: `1px solid ${T.linea}` }}>
              <span>Cuota {x.k} <span style={{ color: T.tenue, fontSize: 11.5 }}>· {etiqMes(x.mk)}</span></span>
              <span className="num" style={{ color: x.falta > 0 ? T.tinta : T.verde, fontWeight: 600 }}>
                {x.falta > 0 ? plataR(enHoy ? x.faltaHoy : x.falta) : "te alcanza"}
              </span>
            </div>
          ))}
        </div>
      )}

      <div style={{ fontSize: 15, fontWeight: 620, marginTop: 20 }}>Mes a mes</div>
      <div style={{ fontSize: 11.5, color: T.suave, marginTop: 3 }}>Deslizá la tabla para ver todas las columnas.</div>
      <TablaEscenario filas={res.filas} enHoy={enHoy} />
    </>
  );
}

/* ---------- Comparar ---------- */
function CompararEscenario({ esc, res, cfg, movs, medios, otros, enHoy }) {
  const [contra, setContra] = useState("real");
  const b = useMemo(() => {
    if (contra === "real") {
      const r = proyectar({ ...cfg, desdeMes: res.filas[0].mk, ajuste: 0, saldoHoy: 0, reservasUsd: 0 },
                          movs, medios, res.filas.length, null);
      let ac = 0;
      return r.map((f, i) => { ac += f.resultado; return { mk: f.mk, queda: f.resultado, ahorro: ac, ix: res.filas[i].ix }; });
    }
    const e2 = otros.find((x) => x.id === contra);
    if (!e2) return null;
    const r2 = proyectarEscenario(e2, cfg, movs, medios);
    const porMes = {}; r2.filas.forEach((f) => { porMes[f.mk] = f; });
    return res.filas.map((f) => porMes[f.mk]
      ? { mk: f.mk, queda: porMes[f.mk].queda, ahorro: porMes[f.mk].ahorro, ix: f.ix }
      : { mk: f.mk, queda: 0, ahorro: 0, ix: f.ix, falta: true });
  }, [contra, esc, res, cfg, movs, medios, otros]);
  const v = (x, ix) => (enHoy ? x / ix : x);
  const nombreB = contra === "real" ? "Real" : (otros.find((x) => x.id === contra) || {}).nombre;
  const finA = res.filas[res.filas.length - 1];
  const finB = b && b[b.length - 1];

  return (
    <>
      <label className="lbl" style={{ marginTop: 14 }}>Comparar contra</label>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button className={"chip sm" + (contra === "real" ? " on" : "")} onClick={() => setContra("real")}>Lo real</button>
        {otros.map((o) => (
          <button key={o.id} className={"chip sm" + (contra === o.id ? " on" : "")}
            onClick={() => setContra(o.id)}>{o.nombre}</button>
        ))}
      </div>
      {contra === "real" && (
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 7, lineHeight: 1.5 }}>
          "Lo real" es tu flujo tal cual lo tenés cargado: sin préstamo nuevo, sin bolsas y sin ajustar por inflación.
        </div>
      )}

      {b && finB && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 10, marginTop: 12 }}>
          {[[esc.nombre, finA.ahorro, finA.ix, true], [nombreB, finB.ahorro, finB.ix, false]].map(([n, a, ix, esA]) => (
            <div key={n + esA} className="card" style={{ padding: "12px 13px" }}>
              {esA ? <Ficticio chico /> : contra !== "real" ? <Ficticio chico /> :
                <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".06em", color: T.verde }}>REAL</span>}
              <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 6, overflow: "hidden",
                            textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n}</div>
              <div style={{ fontSize: 11, color: T.suave, marginTop: 2 }}>Ahorro a {etiqMes(finA.mk)}</div>
              <div className="num plata" style={{ fontSize: 17, marginTop: 4, color: a < 0 ? T.rojo : T.tinta }}>
                {corta(v(a, ix))}
              </div>
            </div>
          ))}
        </div>
      )}

      {b && (
        <div className="card" style={{ marginTop: 10, overflow: "hidden" }}>
          <div style={{ display: "grid", gridTemplateColumns: "58px 1fr 1fr 1fr", gap: 6, padding: "9px 12px",
                        fontSize: 11, color: T.suave, fontWeight: 600, borderBottom: `1px solid ${T.linea}` }}>
            <span>Mes</span>
            <span style={{ textAlign: "right" }}>Escenario</span>
            <span style={{ textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nombreB}</span>
            <span style={{ textAlign: "right" }}>Diferencia</span>
          </div>
          <div style={{ fontSize: 10.5, color: T.tenue, padding: "6px 12px 2px" }}>Te queda en el mes</div>
          {res.filas.map((f, i) => {
            const x = b[i]; if (!x) return null;
            const d = v(f.queda, f.ix) - v(x.queda, x.ix);
            return (
              <div key={f.mk} className="num" style={{ display: "grid", gridTemplateColumns: "58px 1fr 1fr 1fr",
                    gap: 6, padding: "6px 12px", fontSize: 12, borderTop: i ? `1px solid ${T.linea}` : "none" }}>
                <span style={{ color: T.suave }}>{etiqMes(f.mk)}</span>
                <span style={{ textAlign: "right", color: f.queda < 0 ? T.rojo : T.tinta }}>{corta(v(f.queda, f.ix))}</span>
                <span style={{ textAlign: "right", color: x.queda < 0 ? T.rojo : T.tinta }}>{x.falta ? "—" : corta(v(x.queda, x.ix))}</span>
                <span style={{ textAlign: "right", color: d < 0 ? T.rojo : T.verde }}>{d > 0 ? "+" : ""}{corta(d)}</span>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ---------- Editor ---------- */
function EditorEscenario({ esc, onCambiar, movs, macroCfg, medios }) {
  const up = (patch) => onCambiar({ ...esc, ...patch });
  const s = esc.sueldo || {};
  const upS = (patch) => up({ sueldo: { ...s, ...patch } });
  const p = esc.prestamo;
  const upP = (patch) => up({ prestamo: { ...p, ...patch } });
  const f = esc.fondo || {};
  const upF = (patch) => up({ fondo: { ...f, ...patch } });
  const [itemAbierto, setItemAbierto] = useState(null);
  const [estApi, setEstApi] = useState("");
  const macro = useMemo(() => macroDeEscenario(esc), [esc.inflacion, esc.base, esc.uva, esc.inflacionReal]);
  const cs = casosDe(esc);
  const upCaso = (k, patch) => up({ casos: { ...(esc.casos || {}), [k]: { ...cs[k], ...patch } } });
  const real = esc.inflacionReal || {};
  const mesesReales = Object.keys(real).sort();

  const traerDatosOficiales = async () => {
    setEstApi("Buscando…");
    const partes = [];
    let nuevo = { ...esc };
    try {
      const u = uvaDelDia10(await traerUva());
      if (u) {
        nuevo.uva = { mes: u.mes, valor: u.valor };
        partes.push(`UVA del ${u.fecha.split("-").reverse().join("/")}: ${u.valor.toLocaleString("es-AR")}`);
      }
    } catch (e) { partes.push("no pude traer la UVA"); }
    try {
      const inf = await traerInflacion();
      // Solo los meses que le importan al escenario: desde un año antes del mes base
      const desde = sumaMes(esc.base || mesDeHoy(), -12);
      const r = {};
      Object.keys(inf).forEach((mk) => { if (mk >= desde) r[mk] = inf[mk]; });
      nuevo.inflacionReal = r;
      const ks = Object.keys(r).sort();
      if (ks.length) partes.push(`inflación publicada hasta ${etiqMesLargo(ks[ks.length - 1])}`);
    } catch (e) { partes.push("no pude traer la inflación"); }
    onCambiar(nuevo);
    setEstApi(partes.join(" · ") + ".");
  };
  const crono = useMemo(() => cronogramaPrestamo(p, macro), [p, macro]);
  const medioCorto = (id) => ((medios || []).find((m) => m.id === id) || {}).corto || "";

  const toggleEn = (lista, id) => (lista || []).includes(id) ? lista.filter((x) => x !== id) : [...(lista || []), id];
  const realesGasto = (movs || []).filter((m) => m.tipo === "gasto" && (m.recurrente || m.categoria === "Préstamos"));
  const realesIngreso = (movs || []).filter((m) => m.tipo === "ingreso");
  const montoReal = (m) => m.moneda === "USD" ? `USD ${m.montoUsd}` : plataR(m.monto);

  const updItem = (id, patch) => up({ items: (esc.items || []).map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const descItem = (it) => [
    plataR(it.monto) + (it.tipo === "ingreso" ? " entra" : "") + "/mes",
    it.desde ? "desde " + etiqMes(it.desde) : "",
    it.hasta ? "hasta " + etiqMes(it.hasta) : "",
    it.bolsa ? (it.modo === "acumula" ? "bolsa, se acumula" : "bolsa, se reinicia") : "",
    it.ajuste === "inflacion" ? "sube con inflación" : it.ajuste === "periodico" ? `ajusta cada ${it.cada || 6} meses` : "fijo",
  ].filter(Boolean).join(" · ");

  return (
    <>
      <Seccion titulo="General" sub={`${etiqMes(esc.desde)} → ${etiqMes(sumaMes(esc.desde, (+esc.meses || 60) - 1))}`}>
        <Campo label="Nombre">
          <input value={esc.nombre} onChange={(e) => up({ nombre: e.target.value })} />
        </Campo>
        <Dos>
          <Campo label="Arranca en"><MesIn value={esc.desde} onChange={(v) => v && up({ desde: v })} /></Campo>
          <Campo label="Cuántos meses"><NumIn modo="int" value={esc.meses} onChange={(v) => up({ meses: Math.max(1, Math.min(120, v)) })} /></Campo>
        </Dos>
        <Dos>
          <Campo label="Pesos de hoy = pesos de"><MesIn value={esc.base} onChange={(v) => v && up({ base: v })} /></Campo>
          <Campo label="Plata libre al arrancar"><NumIn value={esc.inicial} onChange={(v) => up({ inicial: v })} /></Campo>
        </Dos>
        {(() => {
          const fc = configFijos(esc, movs);
          const upFi = (patch) => up({ fijos: { modo: fc.modo, cada: fc.cada, ...(esc.fijos || {}), ...patch } });
          const prestamosReales = (movs || []).filter((m) => m.tipo === "gasto" && m.categoria === "Préstamos" && m.recurrente);
          return (
            <>
              <Campo label="Tus gastos fijos reales (todo lo que no es cuota)">
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button className={"chip sm" + (fc.modo === "periodico" ? " on" : "")} onClick={() => upFi({ modo: "periodico" })}>Ajustan con la inflación</button>
                  <button className={"chip sm" + (fc.modo !== "periodico" ? " on" : "")} onClick={() => upFi({ modo: "fijo" })}>Quedan como están</button>
                </div>
              </Campo>
              {fc.modo === "periodico" && (
                <>
                  <Campo label="Cada cuántos meses"
                    nota={`Ajustan en ${mesesDeAjuste(fc).join(", ")}, alineados con tu sueldo. Cada ajuste recupera la inflación acumulada desde el anterior.`}>
                    <NumIn modo="int" value={fc.cada} onChange={(v) => upFi({ cada: Math.max(1, Math.min(12, v)) })} />
                  </Campo>
                </>
              )}
              {prestamosReales.length > 0 && (
                <Campo label="Tus préstamos: ¿cómo ajusta la cuota?"
                  nota={"Inflación: sube cuando ajustan tus fijos" + (fc.modo === "periodico" ? "" : " (hoy tus fijos quedan como están, así que no sube)") +
                        ". Sueldos (HogAr): sube lo mismo que tu sueldo."}>
                  {prestamosReales.map((m) => {
                    const t = fc.tipoDe[m.id] || "fija";
                    return (
                      <div key={m.id} style={{ padding: "8px 0", borderTop: `1px solid ${T.linea}` }}>
                        <div style={{ fontSize: 13 }}>{m.detalle} <span className="num" style={{ color: T.tenue, fontSize: 11.5 }}>{plataR(m.monto)}</span></div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                          {[["fija", "Fija"], ["inflacion", "Inflación"], ["sueldo", "Sueldos (HogAr)"]].map(([v, n]) => (
                            <button key={v} className={"chip sm" + (t === v ? " on" : "")}
                              onClick={() => upFi({ ajustes: { ...((esc.fijos || {}).ajustes || {}), [m.id]: v } })}>{n}</button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </Campo>
              )}
            </>
          );
        })()}
      </Seccion>

      <Seccion titulo="Inflación y UVA" sub="Cada tasa vale desde su mes hasta el próximo tramo">
        {(esc.inflacion || []).map((t, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 90px 28px", gap: 8, marginTop: 8, alignItems: "center" }}>
            <MesIn value={t.desde} onChange={(v) => up({ inflacion: esc.inflacion.map((x, j) => j === i ? { ...x, desde: v } : x) })} />
            <NumIn modo="pct" value={t.tasa} onChange={(v) => up({ inflacion: esc.inflacion.map((x, j) => j === i ? { ...x, tasa: v } : x) })} />
            <button onClick={() => up({ inflacion: esc.inflacion.filter((_, j) => j !== i) })}
              aria-label="Borrar tramo" style={{ color: T.tenue, fontSize: 15 }}>✕</button>
          </div>
        ))}
        <button className="chip sm" style={{ marginTop: 10 }}
          onClick={() => up({ inflacion: [...(esc.inflacion || []), { desde: sumaMes(esc.desde, 12), tasa: 0.01 }] })}>
          + Agregar tramo
        </button>
        <Dos>
          <Campo label="UVA conocida: mes"><MesIn value={esc.uva && esc.uva.mes} onChange={(v) => up({ uva: { ...esc.uva, mes: v } })} /></Campo>
          <Campo label="Valor"><NumIn modo="dec" value={esc.uva && esc.uva.valor} onChange={(v) => up({ uva: { ...esc.uva, valor: v } })} /></Campo>
        </Dos>
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>
          La UVA de cada mes = la del mes anterior × (1 + inflación de 2 meses antes).
        </div>

        <button className="btn ghost" style={{ marginTop: 14, fontSize: 14, fontWeight: 600 }} onClick={traerDatosOficiales}>
          Traer UVA (BCRA) e inflación (INDEC)
        </button>
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>
          {estApi || "Toma la UVA del día 10 más nueva que publicó el BCRA y la inflación mensual ya publicada. Los meses publicados le ganan a tus supuestos; el resto sigue con tus tramos."}
        </div>
        {mesesReales.length > 0 && (
          <div style={{ marginTop: 10, padding: "10px 12px", background: T.papel, borderRadius: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontSize: 12, fontWeight: 600 }}>Inflación publicada que se usa</span>
              <button onClick={() => up({ inflacionReal: {} })} style={{ fontSize: 12, color: T.rojo, fontWeight: 600 }}>Olvidarla</button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px", marginTop: 6 }}>
              {mesesReales.map((mk) => (
                <span key={mk} className="num" style={{ fontSize: 12 }}>
                  <span style={{ color: T.tenue }}>{etiqMes(mk)}</span> {pctTxt(real[mk], 1)}
                </span>
              ))}
            </div>
          </div>
        )}
      </Seccion>

      <Seccion titulo="Casos optimista y pesimista" sub="Para ver qué pasa si sale mejor o peor">
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 10, lineHeight: 1.5 }}>
          Se aplican encima de tus supuestos, solo hacia adelante. El caso base es lo que cargaste arriba.
        </div>
        {["optimista", "pesimista"].map((k) => (
          <div key={k} style={{ borderTop: `1px solid ${T.linea}`, marginTop: 12, paddingTop: 4 }}>
            <div style={{ fontSize: 13.5, fontWeight: 620, marginTop: 8, color: k === "pesimista" ? T.rojo : T.verde }}>
              {NOMBRE_CASO[k]}
            </div>
            <Dos>
              <Campo label="Inflación × (1 = igual)"><NumIn modo="dec" value={cs[k].inflMult} onChange={(v) => upCaso(k, { inflMult: v })} /></Campo>
              <Campo label="El sueldo cubre (%)"><NumIn modo="pct" value={cs[k].cobertura} onChange={(v) => upCaso(k, { cobertura: v })} /></Campo>
            </Dos>
            <Dos>
              <Campo label="Salto de precios en"><MesIn vacio value={cs[k].shockMes} onChange={(v) => upCaso(k, { shockMes: v })} /></Campo>
              <Campo label="Salto (%)"><NumIn modo="pct" value={cs[k].shockPct} onChange={(v) => upCaso(k, { shockPct: v })} /></Campo>
            </Dos>
            <Dos>
              <Campo label="Devaluación MEP ×"><NumIn modo="dec" value={cs[k].devMult} onChange={(v) => upCaso(k, { devMult: v })} /></Campo>
              <Campo label="Tasas PF / FCI ×"><NumIn modo="dec" value={cs[k].tasaMult} onChange={(v) => upCaso(k, { tasaMult: v })} /></Campo>
            </Dos>
          </div>
        ))}
        <button onClick={() => up({ casos: undefined })}
          style={{ marginTop: 14, fontSize: 12.5, color: T.ambar, fontWeight: 600 }}>Volver a los valores por defecto</button>
      </Seccion>

      <Seccion titulo="Sueldo y aguinaldo" sub={s.activo !== false && +s.neto ? `${plataR(s.neto)} neto · ajusta en ${(s.ajustes || []).map((m) => MESN[m - 1]).join(" y ")}` : "Usa tus ingresos reales"}>
        <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
          <button className={"chip sm" + (s.activo !== false ? " on" : "")} onClick={() => upS({ activo: true })}>El escenario define el sueldo</button>
          <button className={"chip sm" + (s.activo === false ? " on" : "")} onClick={() => upS({ activo: false })}>Usar lo real</button>
        </div>
        {s.activo !== false && (
          <>
            <Dos>
              <Campo label="Neto de hoy"><NumIn value={s.neto} onChange={(v) => upS({ neto: v })} /></Campo>
              <Campo label="Último mes de inflación cubierto"><MesIn value={s.ultimoCubierto} onChange={(v) => upS({ ultimoCubierto: v })} /></Campo>
            </Dos>
            <Campo label="Meses en que ajusta">
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                {MESN.map((n, i) => (
                  <button key={n} className={"chip sm" + ((s.ajustes || []).includes(i + 1) ? " on" : "")}
                    onClick={() => upS({ ajustes: toggleEn(s.ajustes, i + 1).sort((a, b) => a - b) })}>{n}</button>
                ))}
              </div>
            </Campo>
            <Campo label="Cada ajuste cubre la inflación hasta… meses antes"
              nota={`Con ${s.rezago || 3}, el ajuste de ${MESN[((s.ajustes || [3])[0] || 3) - 1]} cubre hasta ${MESN[(((((s.ajustes || [3])[0] || 3) - 1 - (s.rezago || 3)) % 12) + 12) % 12]}.`}>
              <NumIn modo="int" value={s.rezago || 3} onChange={(v) => upS({ rezago: Math.max(1, Math.min(6, v)) })} />
            </Campo>
            <Campo label="Cada ajuste cubre (% de la inflación)"
              nota="100% = el sueldo empata a los precios. Menos de 100%, perdés poder de compra.">
              <NumIn modo="pct" value={s.cobertura != null ? s.cobertura : 1} onChange={(v) => upS({ cobertura: v })} />
            </Campo>
            <Dos>
              <Campo label="Mérito (%)"><NumIn modo="dec" value={s.meritoPct} onChange={(v) => upS({ meritoPct: v })} /></Campo>
              <Campo label="Mes del mérito"><MesIn vacio value={s.meritoMes} onChange={(v) => upS({ meritoMes: v })} /></Campo>
            </Dos>
            <Dos>
              <Campo label="Aguinaldo (sueldos)"><NumIn modo="dec" value={s.aguinaldo} onChange={(v) => upS({ aguinaldo: v })} /></Campo>
              <Campo label="Bono (sueldos)"><NumIn modo="dec" value={s.bono} onChange={(v) => upS({ bono: v })} /></Campo>
            </Dos>
            <Campo label="Meses en que cobrás aguinaldo + bono">
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                {MESN.map((n, i) => (
                  <button key={n} className={"chip sm" + ((s.mesesAguinaldo || []).includes(i + 1) ? " on" : "")}
                    onClick={() => upS({ mesesAguinaldo: toggleEn(s.mesesAguinaldo, i + 1).sort((a, b) => a - b) })}>{n}</button>
                ))}
              </div>
            </Campo>
            <Campo label="Ingresos reales que este sueldo reemplaza"
              nota="Los que marques no se cuentan en el escenario (siguen intactos en tu app).">
              {realesIngreso.map((m) => {
                const on = (s.quitar || []).includes(m.id);
                return (
                  <button key={m.id} onClick={() => upS({ quitar: toggleEn(s.quitar, m.id) })}
                    style={{ width: "100%", display: "flex", justifyContent: "space-between", gap: 10,
                             padding: "8px 0", borderTop: `1px solid ${T.linea}`, textAlign: "left" }}>
                    <span style={{ fontSize: 13, textDecoration: on ? "line-through" : "none", color: on ? T.tenue : T.tinta }}>
                      {m.detalle} <span className="num" style={{ color: T.tenue, fontSize: 11.5 }}>{montoReal(m)}</span>
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: on ? T.rojo : T.tenue, flexShrink: 0 }}>
                      {on ? "reemplazado" : "se cuenta"}
                    </span>
                  </button>
                );
              })}
            </Campo>
          </>
        )}
      </Seccion>

      <Seccion titulo="Préstamo" sub={p ? `${p.nombre} · ${plataR(p.monto)} · ${p.cuotas} cuotas` : "Sin préstamo"}>
        <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
          <button className={"chip sm" + (p ? " on" : "")} onClick={() => !p && up({ prestamo: prestamoVacio(esc) })}>Tiene préstamo</button>
          <button className={"chip sm" + (!p ? " on" : "")} onClick={() => p && confirm("¿Sacar el préstamo de este escenario?") && up({ prestamo: null })}>Sin préstamo</button>
        </div>
        {p && (
          <>
            <Campo label="Nombre"><input value={p.nombre || ""} onChange={(e) => upP({ nombre: e.target.value })} /></Campo>
            <Dos>
              <Campo label="Monto"><NumIn value={p.monto} onChange={(v) => upP({ monto: v })} /></Campo>
              <Campo label="Cuotas"><NumIn modo="int" value={p.cuotas} onChange={(v) => upP({ cuotas: Math.max(1, Math.min(120, v)) })} /></Campo>
            </Dos>
            <Dos>
              <Campo label="TNA (%)"><NumIn modo="pct" value={p.tna} onChange={(v) => upP({ tna: v })} /></Campo>
              <Campo label="IVA s/ intereses (%)"><NumIn modo="pct" value={p.iva} onChange={(v) => upP({ iva: v })} /></Campo>
            </Dos>
            <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
              <button className={"chip sm" + (p.uva !== false ? " on" : "")} onClick={() => upP({ uva: true })}>En UVA</button>
              <button className={"chip sm" + (p.uva === false ? " on" : "")} onClick={() => upP({ uva: false })}>Tasa fija en pesos</button>
            </div>
            <Dos>
              <Campo label="Desembolso"><MesIn value={p.desembolso} onChange={(v) => upP({ desembolso: v })} /></Campo>
              <Campo label="Primera cuota"><MesIn value={p.primera} onChange={(v) => v && upP({ primera: v })} /></Campo>
            </Dos>
            <Dos>
              <Campo label="Penalidad (%)"><NumIn modo="pct" value={p.penalidad} onChange={(v) => upP({ penalidad: v })} /></Campo>
              <Campo label="…hasta la cuota"><NumIn modo="int" value={p.penalidadHasta} onChange={(v) => upP({ penalidadHasta: v })} /></Campo>
            </Dos>
            <Dos>
              <Campo label="Cancelás desde la cuota"><NumIn modo="int" value={p.cancelarDesde} onChange={(v) => upP({ cancelarDesde: Math.max(1, v) })} /></Campo>
              <Campo label="Colchón (pesos de hoy)"><NumIn value={p.colchon} onChange={(v) => upP({ colchon: v })} /></Campo>
            </Dos>
            <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
              <button className={"chip sm" + (p.autoCancelar !== false ? " on" : "")} onClick={() => upP({ autoCancelar: true })}>Cancelar solo cuando alcance</button>
              <button className={"chip sm" + (p.autoCancelar === false ? " on" : "")} onClick={() => upP({ autoCancelar: false })}>No cancelar</button>
            </div>
            <div style={{ fontSize: 11.5, color: T.suave, marginTop: 8, lineHeight: 1.5 }}>
              Se cancela total el primer mes, desde la cuota {p.cancelarDesde || 1}, en que el fondo cubre el saldo
              {+p.penalidad ? " (más la penalidad si corresponde)" : ""} y te queda el colchón.
            </div>
            {crono.length > 0 && (
              <div style={{ marginTop: 12, padding: "10px 12px", background: T.papel, borderRadius: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Cuotas de control</div>
                {[1, 12, 24].filter((k) => crono[k - 1]).map((k) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "2px 0" }}>
                    <span style={{ color: T.suave }}>Cuota {k} · {etiqMes(crono[k - 1].mk)}</span>
                    <span className="num">{plataR(crono[k - 1].cuota)}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </Seccion>

      <Seccion titulo="Qué sacás de lo real" sub={`${(esc.quitar || []).length} ítems reemplazados en este escenario`}>
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 10, lineHeight: 1.5 }}>
          Tocá para sacarlos del escenario. En tu app real no cambia nada.
        </div>
        {realesGasto.map((m) => {
          const on = (esc.quitar || []).includes(m.id);
          return (
            <button key={m.id} onClick={() => up({ quitar: toggleEn(esc.quitar, m.id) })}
              style={{ width: "100%", display: "flex", justifyContent: "space-between", gap: 10,
                       padding: "8px 0", borderTop: `1px solid ${T.linea}`, textAlign: "left", marginTop: 4 }}>
              <span style={{ fontSize: 13, minWidth: 0, textDecoration: on ? "line-through" : "none", color: on ? T.tenue : T.tinta }}>
                {m.detalle} <span className="num" style={{ color: T.tenue, fontSize: 11.5 }}>{montoReal(m)} · {medioCorto(m.medio)}</span>
              </span>
              <span style={{ fontSize: 12, fontWeight: 600, color: on ? T.rojo : T.tenue, flexShrink: 0 }}>
                {on ? "sacado" : "queda"}
              </span>
            </button>
          );
        })}
      </Seccion>

      <Seccion titulo="Ítems del escenario" sub={`${(esc.items || []).length} bolsas, gastos o ingresos`}>
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 10, lineHeight: 1.5 }}>
          Montos en pesos de hoy. "Se reinicia": lo que no gastás va al ahorro. "Se acumula": pasa al mes siguiente.
          En la proyección las dos cuentan como gasto todos los meses.
        </div>
        {(esc.items || []).map((it) => {
          const ab = itemAbierto === it.id;
          return (
            <div key={it.id} style={{ borderTop: `1px solid ${T.linea}`, marginTop: 6 }}>
              <button onClick={() => setItemAbierto(ab ? null : it.id)}
                style={{ width: "100%", textAlign: "left", padding: "9px 0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{it.nombre || "Sin nombre"}</span>
                  <span style={{ color: T.tenue }}>{ab ? "−" : "+"}</span>
                </div>
                <div style={{ fontSize: 11.5, color: T.suave, marginTop: 2 }}>{descItem(it)}</div>
              </button>
              {ab && (
                <div style={{ paddingBottom: 12 }}>
                  <Campo label="Nombre"><input value={it.nombre || ""} onChange={(e) => updItem(it.id, { nombre: e.target.value })} /></Campo>
                  <Campo label="Monto por mes (pesos de hoy)"><NumIn value={it.monto} onChange={(v) => updItem(it.id, { monto: v })} /></Campo>
                  <Campo label="Tipo">
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {[["gasto", "gasto", "Gasto"], ["gasto", "prestamo", "Préstamo o cuota"], ["ingreso", "", "Ingreso"]].map(([t, c, n]) => (
                        <button key={n} className={"chip sm" + (it.tipo === t && (it.clase || "") === (c === "gasto" ? "" : c) ? " on" : "")}
                          onClick={() => updItem(it.id, { tipo: t, clase: c === "prestamo" ? "prestamo" : "" })}>{n}</button>
                      ))}
                    </div>
                  </Campo>
                  <Dos>
                    <Campo label="Desde"><MesIn value={it.desde} onChange={(v) => updItem(it.id, { desde: v })} /></Campo>
                    <Campo label="Hasta (opcional)"><MesIn vacio value={it.hasta} onChange={(v) => updItem(it.id, { hasta: v })} /></Campo>
                  </Dos>
                  <Campo label="Cómo se ajusta">
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {[["inflacion", "Sube con la inflación"], ["periodico", "Cada N meses"], ["ninguno", "Fijo"]].map(([a, n]) => (
                        <button key={a} className={"chip sm" + ((it.ajuste || "ninguno") === a ? " on" : "")}
                          onClick={() => updItem(it.id, { ajuste: a, ...(a === "periodico" && !it.primerAjuste ? { cada: 6, primerAjuste: sumaMes(esc.desde, 5) } : {}) })}>{n}</button>
                      ))}
                    </div>
                  </Campo>
                  {it.ajuste === "periodico" && (
                    <Dos>
                      <Campo label="Cada cuántos meses"><NumIn modo="int" value={it.cada || 6} onChange={(v) => updItem(it.id, { cada: Math.max(1, v) })} /></Campo>
                      <Campo label="Primer ajuste"><MesIn value={it.primerAjuste} onChange={(v) => updItem(it.id, { primerAjuste: v })} /></Campo>
                    </Dos>
                  )}
                  {it.tipo === "gasto" && it.clase !== "prestamo" && (
                    <Campo label="¿Es una bolsa?">
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {[["", "No"], ["reinicia", "Se reinicia"], ["acumula", "Se acumula"]].map(([m, n]) => (
                          <button key={n} className={"chip sm" + ((it.bolsa ? it.modo : "") === m ? " on" : "")}
                            onClick={() => updItem(it.id, { bolsa: !!m, modo: m || undefined })}>{n}</button>
                        ))}
                      </div>
                    </Campo>
                  )}
                  <button onClick={() => { up({ items: esc.items.filter((x) => x.id !== it.id) }); setItemAbierto(null); }}
                    style={{ marginTop: 12, fontSize: 13, color: T.rojo, fontWeight: 600 }}>Borrar este ítem</button>
                </div>
              )}
            </div>
          );
        })}
        <button className="chip sm" style={{ marginTop: 10 }}
          onClick={() => {
            const nuevo = { id: "it" + Date.now(), tipo: "gasto", nombre: "Nuevo gasto", monto: 0,
                            desde: esc.desde, ajuste: "inflacion" };
            up({ items: [...(esc.items || []), nuevo] }); setItemAbierto(nuevo.id);
          }}>+ Agregar ítem</button>
      </Seccion>

      <Seccion titulo="Fondo auto / emergencia" sub={`${NOMBRE_INST[(f.instrumento || {}).tipo] || "PF UVA"} · ${+f.aporte ? plataR(f.aporte) + "/mes" : "sin aporte fijo"}`}>
        <Dos>
          <Campo label="Aporte por mes (pesos de hoy)"><NumIn value={f.aporte} onChange={(v) => upF({ aporte: v })} /></Campo>
          <Campo label="Desde"><MesIn vacio value={f.desde} onChange={(v) => upF({ desde: v })} /></Campo>
        </Dos>
        <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
          <button className={"chip sm" + (f.aporteSube !== false ? " on" : "")} onClick={() => upF({ aporteSube: true })}>Sube con la inflación</button>
          <button className={"chip sm" + (f.aporteSube === false ? " on" : "")} onClick={() => upF({ aporteSube: false })}>Fijo</button>
        </div>
        <Dos>
          <Campo label="% del aguinaldo + bono"><NumIn modo="pct" value={f.pctAguinaldo} onChange={(v) => upF({ pctAguinaldo: v })} /></Campo>
          <Campo label="Desde"><MesIn vacio value={f.aguinaldoDesde} onChange={(v) => upF({ aguinaldoDesde: v })} /></Campo>
        </Dos>
        <Campo label="Plata en el fondo al arrancar"><NumIn value={f.inicial} onChange={(v) => upF({ inicial: v })} /></Campo>
        <Campo label="Dónde rinde el fondo">
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {["pfuva", "pf", "fci", "mep", "ninguno"].map((t) => (
              <button key={t} className={"chip sm" + (((f.instrumento || {}).tipo || "pfuva") === t ? " on" : "")}
                onClick={() => upF({ instrumento: { ...(f.instrumento || {}), tipo: t,
                  ...(t === "mep" ? { dev: (f.instrumento || {}).dev != null ? f.instrumento.dev : 0.015 } : {}),
                  ...(t !== "mep" && t !== "ninguno" && (f.instrumento || {}).tna == null ? { tna: t === "pfuva" ? 0.01 : 0.28 } : {}) } })}>
                {NOMBRE_INST[t]}
              </button>
            ))}
          </div>
        </Campo>
        {((f.instrumento || {}).tipo || "pfuva") === "mep" ? (
          <Campo label="Devaluación mensual supuesta (%)"><NumIn modo="pct" value={(f.instrumento || {}).dev} onChange={(v) => upF({ instrumento: { ...f.instrumento, dev: v } })} /></Campo>
        ) : ((f.instrumento || {}).tipo || "pfuva") !== "ninguno" && (
          <Campo label={((f.instrumento || {}).tipo || "pfuva") === "pfuva" ? "TNA sobre UVA (%)" : "TNA (%)"}>
            <NumIn modo="pct" value={(f.instrumento || {}).tna} onChange={(v) => upF({ instrumento: { ...(f.instrumento || { tipo: "pfuva" }), tna: v } })} />
          </Campo>
        )}
        <Campo label="Ingresos extra (van enteros al fondo)" nota="Monto en pesos de hoy y el mes en que llegan.">
          {(f.extras || []).map((x, i) => (
            <div key={x.id || i} style={{ borderTop: `1px solid ${T.linea}`, paddingTop: 8, marginTop: 8 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input value={x.nombre || ""} onChange={(e) => upF({ extras: f.extras.map((y, j) => j === i ? { ...y, nombre: e.target.value } : y) })} />
                <button onClick={() => upF({ extras: f.extras.filter((_, j) => j !== i) })} aria-label="Borrar" style={{ color: T.tenue, fontSize: 15 }}>✕</button>
              </div>
              <Dos>
                <Campo label="Monto"><NumIn value={x.monto} onChange={(v) => upF({ extras: f.extras.map((y, j) => j === i ? { ...y, monto: v } : y) })} /></Campo>
                <Campo label="Mes"><MesIn value={x.mes} onChange={(v) => upF({ extras: f.extras.map((y, j) => j === i ? { ...y, mes: v } : y) })} /></Campo>
              </Dos>
            </div>
          ))}
          <button className="chip sm" style={{ marginTop: 10 }}
            onClick={() => upF({ extras: [...(f.extras || []), { id: "x" + Date.now(), nombre: "Otro ingreso", monto: 0, mes: esc.desde }] })}>
            + Agregar ingreso extra
          </button>
        </Campo>
      </Seccion>
    </>
  );
}

/* ---------- Pantalla de escenarios ---------- */
function Escenarios({ cfg, setCfg, movs, medios, abrirId, onAbierto }) {
  const lista = cfg.escenarios || [];
  const [sel, setSel] = useState(null);
  const [modo, setModo] = useState("ver");
  const [enHoy, setEnHoy] = useState(false);
  useEffect(() => {
    if (abrirId) { setSel(abrirId); setModo("ver"); if (onAbierto) onAbierto(); }
  }, [abrirId]);

  const guardar = (l) => setCfg({ ...cfg, escenarios: l });
  const esc = lista.find((x) => x.id === sel);

  const [caso, setCaso] = useState("base");
  const casos = useMemo(() => casosDe(esc), [esc]);
  // Base, optimista y pesimista comparten tu flujo real: se calcula una sola vez
  const resCasos = useMemo(() => {
    if (!esc) return null;
    const base = proyectarEscenario(esc, cfg, movs, medios);
    const o = { base: base.baseReal };
    return {
      base,
      optimista: proyectarEscenario(aplicarCaso(esc, casos.optimista), cfg, movs, medios, o),
      pesimista: proyectarEscenario(aplicarCaso(esc, casos.pesimista), cfg, movs, medios, o),
    };
  }, [esc, cfg, movs, medios, casos]);
  const resBase = resCasos && resCasos.base;
  const res = resCasos && resCasos[caso];
  const faltan = useMemo(() => {
    if (!esc || !esc.prestamo || !resBase) return [];
    const e = caso === "base" ? esc : aplicarCaso(esc, casos[caso]);
    return faltanteParaCancelar(e, cfg, movs, medios, null, resBase.baseReal);
  }, [esc, cfg, movs, medios, caso, casos, resBase]);

  if (esc && res) {
    return (
      <div style={{ padding: 16, paddingBottom: 40 }}>
        <button onClick={() => setSel(null)} style={{ fontSize: 13.5, color: T.ambar, fontWeight: 600 }}>‹ Escenarios</button>
        <div style={{ marginTop: 10 }}><Ficticio /></div>
        <div style={{ fontSize: 21, fontWeight: 660, letterSpacing: "-0.02em", marginTop: 8 }}>{esc.nombre}</div>
        <div style={{ fontSize: 12.5, color: T.suave, marginTop: 3 }}>
          Tu flujo real + estos cambios · {etiqMes(esc.desde)} a {etiqMes(sumaMes(esc.desde, (+esc.meses || 60) - 1))}
        </div>
        <div style={{ display: "flex", gap: 6, marginTop: 14 }}>
          {[["ver", "Resultado"], ["editar", "Editar"], ["comparar", "Comparar"]].map(([m, n]) => (
            <button key={m} className={"chip" + (modo === m ? " on" : "")} onClick={() => setModo(m)}>{n}</button>
          ))}
        </div>
        {modo === "ver" && (
          <ResultadoEscenario esc={esc} res={res} faltan={faltan} enHoy={enHoy} setEnHoy={setEnHoy}
            resCasos={resCasos} casos={casos} caso={caso} setCaso={setCaso} />
        )}
        {modo === "editar" && (
          <EditorEscenario esc={esc} movs={movs} medios={medios}
            onCambiar={(e) => guardar(lista.map((x) => (x.id === e.id ? e : x)))} />
        )}
        {modo === "comparar" && (
          <>
            <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
              {[[false, "Pesos de cada mes"], [true, "Pesos de hoy"]].map(([val, n]) => (
                <button key={n} className={"chip sm" + (enHoy === val ? " on" : "")} onClick={() => setEnHoy(val)}>{n}</button>
              ))}
            </div>
            <CompararEscenario esc={esc} res={resBase} cfg={cfg} movs={movs} medios={medios} enHoy={enHoy}
              otros={lista.filter((x) => x.id !== esc.id)} />
          </>
        )}
      </div>
    );
  }

  const tieneTerritory = lista.some((x) => /territory/i.test(x.nombre || ""));
  return (
    <div style={{ padding: 16, paddingBottom: 40 }}>
      <div style={{ fontSize: 14, color: T.suave, lineHeight: 1.55 }}>
        Un escenario es tu flujo real más los cambios que quieras probar: un préstamo, otro sueldo,
        otros gastos. <b style={{ color: T.tinta }}>Nunca toca tus movimientos.</b>
      </div>

      {lista.map((e) => (
        <div key={e.id} className="card" style={{ padding: "13px 15px", marginTop: 10, opacity: e.activo === false ? 0.7 : 1 }}>
          <button onClick={() => { setSel(e.id); setModo("ver"); }} style={{ width: "100%", textAlign: "left" }}>
            <Ficticio chico />
            <div style={{ fontSize: 15, fontWeight: 620, marginTop: 6 }}>{e.nombre}</div>
            <div style={{ fontSize: 12, color: T.suave, marginTop: 2 }}>
              {etiqMes(e.desde)} → {etiqMes(sumaMes(e.desde, (+e.meses || 60) - 1))}
              {e.prestamo ? ` · préstamo ${corta(e.prestamo.monto)}` : ""}
              {e.activo === false ? " · desactivado" : " · activo"}
            </div>
          </button>
          <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
            <button className="chip sm" onClick={() => guardar(lista.map((x) => x.id === e.id ? { ...x, activo: x.activo === false } : x))}>
              {e.activo === false ? "Activar" : "Desactivar"}
            </button>
            <button className="chip sm" onClick={() => {
              const n = prompt("Nuevo nombre", e.nombre);
              if (n && n.trim()) guardar(lista.map((x) => x.id === e.id ? { ...x, nombre: n.trim() } : x));
            }}>Renombrar</button>
            <button className="chip sm" onClick={() => {
              const copia = JSON.parse(JSON.stringify(e));
              copia.id = "esc" + Date.now(); copia.nombre = e.nombre + " (copia)";
              guardar([...lista, copia]);
            }}>Duplicar</button>
            <button className="chip sm" style={{ color: T.rojo }} onClick={() => {
              if (confirm(`¿Borrar el escenario "${e.nombre}"? Tus movimientos reales no se tocan.`))
                guardar(lista.filter((x) => x.id !== e.id));
            }}>Borrar</button>
          </div>
        </div>
      ))}

      {!tieneTerritory && (
        <button className="btn" style={{ marginTop: 14 }} onClick={() => {
          const e = escenarioTerritory(movs); guardar([...lista, e]); setSel(e.id); setModo("ver");
        }}>Cargar "Territory Titanium 2023"</button>
      )}
      <button className="btn ghost" style={{ marginTop: 10, fontSize: 14.5, fontWeight: 500 }} onClick={() => {
        const e = escenarioVacio(); guardar([...lista, e]); setSel(e.id); setModo("editar");
      }}>Nuevo escenario vacío</button>
    </div>
  );
}

/* ---------- Tarjeta en Hoy: los escenarios activos, encima de lo real ---------- */
function TarjetaEscenarios({ cfg, movs, medios, onVer }) {
  const activos = (cfg.escenarios || []).filter((e) => e.activo !== false);
  const datos = useMemo(() => activos.map((e) => {
    const r = proyectarEscenario(e, cfg, movs, medios);
    const real = proyectar({ ...cfg, desdeMes: e.desde, ajuste: 0, saldoHoy: 0, reservasUsd: 0 }, movs, medios, 3, null);
    return { e, r, real };
  }), [activos.map((e) => e.id).join(), cfg, movs, medios]);
  if (!datos.length) return null;
  return (
    <div style={{ marginTop: 16 }}>
      {datos.map(({ e, r, real }) => (
        <button key={e.id} onClick={() => onVer(e.id)} className="card"
          style={{ width: "100%", textAlign: "left", padding: "13px 15px", marginTop: 8,
                   borderStyle: "dashed", borderColor: "#E9C98A" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <Ficticio chico />
            <span style={{ fontSize: 12.5, color: T.ambar, fontWeight: 600 }}>Ver ›</span>
          </div>
          <div style={{ fontSize: 14.5, fontWeight: 620, marginTop: 6 }}>{e.nombre}</div>
          <div style={{ display: "grid", gridTemplateColumns: "54px 1fr 1fr", gap: 6, fontSize: 11, color: T.tenue, marginTop: 8 }}>
            <span />
            <span style={{ textAlign: "right" }}>Escenario</span>
            <span style={{ textAlign: "right" }}>Real</span>
          </div>
          {r.filas.slice(0, 3).map((f, i) => (
            <div key={f.mk} className="num" style={{ display: "grid", gridTemplateColumns: "54px 1fr 1fr", gap: 6, fontSize: 12.5, padding: "3px 0" }}>
              <span style={{ color: T.suave }}>{etiqMes(f.mk)}</span>
              <span style={{ textAlign: "right", color: f.queda < 0 ? T.rojo : T.tinta }}>{corta(f.queda)}</span>
              <span style={{ textAlign: "right", color: real[i] && real[i].resultado < 0 ? T.rojo : T.suave }}>
                {real[i] ? corta(real[i].resultado) : "—"}
              </span>
            </div>
          ))}
          {r.cancelado && (
            <div style={{ fontSize: 12, color: T.suave, marginTop: 6 }}>
              Cancelás el préstamo en la cuota {r.cancelado.k} ({etiqMes(r.cancelado.mk)}).
            </div>
          )}
        </button>
      ))}
    </div>
  );
}

/* ===================== SIMULADOR DE INVERSIONES: PANTALLA ===================== */
const COLOR_INST = { pf: "#2a78d6", pfuva: "#eb6834", fci: "#1baf7a", mep: "#eda100" };
const ORDEN_INST = ["pf", "pfuva", "fci", "mep"];

// Líneas con crosshair: tocás o arrastrás y ves los valores de ese mes.
function GraficoLineas({ meses, series, referencia, aria }) {
  const [i, setI] = useState(null);
  const ref = useRef(null);
  const W = 340, H = 190, pl = 6, pr = 62, pt = 10, pb = 22;
  const todos = [...series.flatMap((s) => s.valores), ...(referencia ? referencia.valores : [])].filter(isFinite);
  const hi = Math.max(1, ...todos), lo = Math.min(0, ...todos);
  const n = meses.length;
  const x = (k) => pl + (n <= 1 ? 0 : (k * (W - pl - pr)) / (n - 1));
  const y = (v) => pt + ((hi - v) / (hi - lo || 1)) * (H - pt - pb);
  const linea = (vals) => vals.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  // Etiquetas al final de cada línea, corridas para que no se pisen
  const fin = series.map((s) => ({ s, yy: y(s.valores[n - 1]) })).sort((a, b) => a.yy - b.yy);
  for (let k = 1; k < fin.length; k++) if (fin[k].yy - fin[k - 1].yy < 12) fin[k].yy = fin[k - 1].yy + 12;

  const mover = (ev) => {
    const r = ref.current && ref.current.getBoundingClientRect();
    if (!r) return;
    const t = ev.touches ? ev.touches[0] : ev;
    const px = ((t.clientX - r.left) / r.width) * W;
    const k = Math.round(((px - pl) / (W - pl - pr)) * (n - 1));
    setI(Math.max(0, Math.min(n - 1, k)));
  };

  return (
    <div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11.5, color: T.suave, marginBottom: 6 }}>
        {series.map((s) => (
          <span key={s.nombre} style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 14, height: 2, background: s.color, borderRadius: 2 }} />{s.nombre}
          </span>
        ))}
        {referencia && (
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 14, height: 0, borderTop: `2px dashed ${T.tenue}` }} />{referencia.nombre}
          </span>
        )}
      </div>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", display: "block", touchAction: "pan-y" }}
        role="img" aria-label={aria || "Cuánto gana cada inversión, en pesos de hoy"}
        onMouseMove={mover} onTouchStart={mover} onTouchMove={mover} onMouseLeave={() => setI(null)}>
        <line x1={pl} x2={W - pr} y1={y(0)} y2={y(0)} stroke={T.eje} strokeWidth="1" />
        {referencia && <path d={linea(referencia.valores)} fill="none" stroke={T.tenue} strokeWidth="1.5" strokeDasharray="4 3" />}
        {series.map((s) => (
          <path key={s.nombre} d={linea(s.valores)} fill="none" stroke={s.color} strokeWidth="2"
                strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {fin.map(({ s, yy }) => (
          <text key={s.nombre} x={W - pr + 5} y={yy + 3.5} fontSize="9.5" fill={T.suave}>{s.corto || s.nombre}</text>
        ))}
        <text x={pl} y={H - 6} fontSize="9.5" fill={T.tenue}>{etiqMes(meses[0])}</text>
        <text x={W - pr} y={H - 6} fontSize="9.5" fill={T.tenue} textAnchor="end">{etiqMes(meses[n - 1])}</text>
        {i != null && (
          <>
            <line x1={x(i)} x2={x(i)} y1={pt} y2={H - pb} stroke={T.tinta} strokeWidth="1" opacity="0.35" />
            {series.map((s) => (
              <circle key={s.nombre} cx={x(i)} cy={y(s.valores[i])} r="4" fill={s.color} stroke={T.card} strokeWidth="2" />
            ))}
          </>
        )}
      </svg>
      <div style={{ minHeight: 44, marginTop: 6, fontSize: 12 }}>
        {i != null ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px", alignItems: "baseline" }}>
            <span style={{ color: T.suave, fontWeight: 600 }}>{etiqMesLargo(meses[i])}</span>
            {series.map((s) => (
              <span key={s.nombre} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <span style={{ width: 10, height: 2, background: s.color }} />
                <b className="num">{corta(s.valores[i])}</b>
                <span style={{ color: T.tenue }}>{s.corto || s.nombre}</span>
              </span>
            ))}
          </div>
        ) : (
          <span style={{ color: T.tenue }}>Tocá el gráfico para ver cada mes.</span>
        )}
      </div>
    </div>
  );
}

function simVacia(escs, tc) {
  return {
    id: "sim" + Date.now(), nombre: "Nueva simulación",
    inicial: 1000000, aporte: 200000, aporteSube: true, meses: 24,
    desde: sumaMes(mesDeHoy(), 1), escenarioId: escs[0] ? escs[0].id : "",
    tna: { pf: 0.28, pfuva: 0.01, fci: 0.25 }, dev: 0.015, tcMep: Math.round(tc || 1500),
    elegido: "pfuva",
  };
}

function Inversiones({ cfg, setCfg }) {
  const sims = cfg.simulaciones || [];
  const escs = cfg.escenarios || [];
  const [sel, setSel] = useState(sims[0] ? sims[0].id : null);
  const [estadoTasa, setEstadoTasa] = useState("");
  const [enviado, setEnviado] = useState("");
  const sim = sims.find((s) => s.id === sel) || sims[0];
  const upd = (patch) => setCfg({ ...cfg, simulaciones: sims.map((x) => (x.id === sim.id ? { ...x, ...patch } : x)) });
  const esc = sim ? escs.find((e) => e.id === sim.escenarioId) : null;

  const [caso, setCaso] = useState("base");
  // Corre la simulación con un caso (base, optimista o pesimista)
  const correr = (k) => {
    const cs = casosDe(esc);
    const c = k === "base" ? null : cs[k];
    const escBase = esc || { inflacion: INFL_BASE, uva: { mes: "2026-10", valor: 2150.5 } };
    const e = c ? aplicarCaso(escBase, c) : escBase;
    const macro = macroDeEscenario(e, mesDeHoy());
    const porInst = {};
    ORDEN_INST.forEach((t) => {
      const inst0 = { tipo: t, tna: t === "mep" ? 0 : (sim.tna || {})[t], dev: sim.dev };
      porInst[t] = simularInstrumento({ ...sim, tcMep: sim.tcMep }, c ? instrumentoEnCaso(inst0, c) : inst0, macro);
    });
    const cancel = esc && esc.prestamo ? simularCancelacion(sim, e, macro) : null;
    return { porInst, cancel, macro };
  };
  const todos = useMemo(() => (sim
    ? { base: correr("base"), optimista: correr("optimista"), pesimista: correr("pesimista") }
    : null), [sim, esc]);
  const calc = todos && todos[caso];

  if (!sim) {
    return (
      <div style={{ padding: 16 }}>
        <div style={{ fontSize: 14, color: T.suave, lineHeight: 1.55 }}>
          Probá qué pasa con tu plata en plazo fijo, PF UVA, un money market o dólar MEP, y compará
          contra cancelar antes el préstamo de un escenario. Nada de esto toca tus datos reales.
        </div>
        <button className="btn" style={{ marginTop: 14 }} onClick={() => {
          const s = simVacia(escs, cfg.tc); setCfg({ ...cfg, simulaciones: [...sims, s] }); setSel(s.id);
        }}>Nueva simulación</button>
      </div>
    );
  }

  const meses = calc.porInst.pf.map((f) => f.mk);
  const finales = ORDEN_INST.map((t) => ({ t, f: calc.porInst[t][calc.porInst[t].length - 1] }));
  const mejor = finales.reduce((a, b) => (b.f.gananciaHoy > a.f.gananciaHoy ? b : a));
  const filasEl = calc.porInst[sim.elegido] || calc.porInst.pfuva;

  return (
    <div style={{ padding: 16, paddingBottom: 40 }}>
      <div className="scroll" style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 3 }}>
        {sims.map((s) => (
          <button key={s.id} className={"chip sm" + (s.id === sim.id ? " on" : "")} onClick={() => setSel(s.id)}>{s.nombre}</button>
        ))}
        <button className="chip sm" onClick={() => {
          const s = simVacia(escs, cfg.tc); setCfg({ ...cfg, simulaciones: [...sims, s] }); setSel(s.id);
        }}>+ Nueva</button>
      </div>

      <div className="card" style={{ padding: "4px 15px 15px", marginTop: 10 }}>
        <Campo label="Nombre"><input value={sim.nombre} onChange={(e) => upd({ nombre: e.target.value })} /></Campo>
        <Dos>
          <Campo label="Monto inicial"><NumIn value={sim.inicial} onChange={(v) => upd({ inicial: v })} /></Campo>
          <Campo label="Aporte por mes"><NumIn value={sim.aporte} onChange={(v) => upd({ aporte: v })} /></Campo>
        </Dos>
        <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
          <button className={"chip sm" + (sim.aporteSube ? " on" : "")} onClick={() => upd({ aporteSube: true })}>Aporte sube con inflación</button>
          <button className={"chip sm" + (!sim.aporteSube ? " on" : "")} onClick={() => upd({ aporteSube: false })}>Aporte fijo</button>
        </div>
        <Dos>
          <Campo label="Plazo (meses)"><NumIn modo="int" value={sim.meses} onChange={(v) => upd({ meses: Math.max(1, Math.min(120, v)) })} /></Campo>
          <Campo label="Arranca en"><MesIn value={sim.desde} onChange={(v) => v && upd({ desde: v })} /></Campo>
        </Dos>
        <Campo label="Inflación y préstamo de" nota="De ese escenario sale la inflación supuesta (para la UVA y los pesos de hoy) y el préstamo a cancelar.">
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {escs.length === 0 && <span style={{ fontSize: 12.5, color: T.suave }}>No tenés escenarios: uso la inflación por defecto.</span>}
            {escs.map((e) => (
              <button key={e.id} className={"chip sm" + (sim.escenarioId === e.id ? " on" : "")}
                onClick={() => upd({ escenarioId: e.id })}>{e.nombre}</button>
            ))}
          </div>
        </Campo>
        <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 16 }}>Supuestos de cada instrumento</div>
        <Dos>
          <Campo label="Plazo fijo · TNA %"><NumIn modo="pct" value={(sim.tna || {}).pf} onChange={(v) => upd({ tna: { ...sim.tna, pf: v } })} /></Campo>
          <Campo label="PF UVA · TNA % s/ UVA"><NumIn modo="pct" value={(sim.tna || {}).pfuva} onChange={(v) => upd({ tna: { ...sim.tna, pfuva: v } })} /></Campo>
        </Dos>
        <Dos>
          <Campo label="Money market · TNA %"><NumIn modo="pct" value={(sim.tna || {}).fci} onChange={(v) => upd({ tna: { ...sim.tna, fci: v } })} /></Campo>
          <Campo label="MEP · devaluación/mes %"><NumIn modo="pct" value={sim.dev} onChange={(v) => upd({ dev: v })} /></Campo>
        </Dos>
        <Campo label="Dólar MEP inicial"><NumIn value={sim.tcMep} onChange={(v) => upd({ tcMep: v })} /></Campo>
        <button onClick={async () => {
          setEstadoTasa("Buscando…");
          try {
            const t = await traerTasas();
            if (t.length) { upd({ tna: { ...sim.tna, pf: t[0].tna / 100 } }); setEstadoTasa(`Puse ${t[0].tna.toLocaleString("es-AR", { maximumFractionDigits: 2 })}% (${t[0].entidad}).`); }
            else setEstadoTasa("No pude traer las tasas.");
          } catch (e) { setEstadoTasa("No pude traer las tasas."); }
        }} style={{ marginTop: 10, fontSize: 13, color: T.ambar, fontWeight: 600 }}>
          Usar la mejor tasa de plazo fijo de hoy
        </button>
        {estadoTasa && <div style={{ fontSize: 12, color: T.suave, marginTop: 5 }}>{estadoTasa}</div>}
        <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 10, lineHeight: 1.5 }}>
          Son supuestos tuyos, no cotizaciones. No es asesoramiento financiero.
        </div>
      </div>

      <div style={{ fontSize: 15, fontWeight: 620, marginTop: 20 }}>Cómo te va en {sim.meses} meses</div>
      <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
        {["optimista", "base", "pesimista"].map((k) => (
          <button key={k} className={"chip sm" + (caso === k ? " on" : "")} onClick={() => setCaso(k)}>{NOMBRE_CASO[k]}</button>
        ))}
      </div>
      {caso !== "base" && (
        <div style={{ fontSize: 11.5, color: caso === "pesimista" ? T.rojo : T.verde, marginTop: 6, lineHeight: 1.5 }}>
          {describirCaso(casosDe(esc)[caso])}, devaluación ×{String(casosDe(esc)[caso].devMult).replace(".", ",")},
          tasas ×{String(casosDe(esc)[caso].tasaMult).replace(".", ",")}.
        </div>
      )}
      <div style={{ fontSize: 11.5, color: T.suave, marginTop: 6 }}>Valores en pesos de hoy. Tocá uno para ver el detalle.</div>
      {finales.map(({ t, f }) => (
        <button key={t} onClick={() => upd({ elegido: t })} className="card"
          style={{ width: "100%", textAlign: "left", padding: "12px 14px", marginTop: 8,
                   borderColor: sim.elegido === t ? T.tinta : T.linea }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 14, fontWeight: 600 }}>
              <span style={{ width: 14, height: 3, borderRadius: 2, background: COLOR_INST[t] }} />
              {NOMBRE_INST[t]}{mejor.t === t ? <span style={{ fontSize: 11, color: T.verde }}>· el mejor</span> : null}
            </span>
            <span className="num plata" style={{ fontSize: 15 }}>{plataR(f.valorHoy)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: T.suave, marginTop: 4 }}>
            <span>{plataR(f.valor)} en pesos de {etiqMes(f.mk)}{t === "mep" && f.usd ? ` · USD ${Math.round(f.usd).toLocaleString("es-AR")}` : ""}</span>
            <span className="num" style={{ color: f.gananciaHoy < 0 ? T.rojo : T.verde, fontWeight: 600 }}>
              {f.gananciaHoy >= 0 ? "+" : ""}{corta(f.gananciaHoy)}
            </span>
          </div>
        </button>
      ))}
      {calc.cancel && (
        <div className="card" style={{ padding: "12px 14px", marginTop: 8 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>Cancelar antes el préstamo</div>
          <div style={{ fontSize: 12.5, color: T.suave, marginTop: 4, lineHeight: 1.5 }}>
            {calc.cancel.k
              ? <>Juntando esta plata cancelás en la cuota <b>{calc.cancel.k}</b> ({etiqMes(calc.cancel.mk)}) y te ahorrás{" "}
                  <b className="num" style={{ color: T.verde }}>{plataR(calc.cancel.ahorroHoy)}</b> de intereses + IVA, en pesos de hoy.</>
              : <>Con esta plata no llegás a cancelar el préstamo de "{esc.nombre}" en {sim.meses} meses.</>}
          </div>
        </div>
      )}

      <div className="card" style={{ padding: "12px 13px", marginTop: 14 }}>
        <div style={{ fontSize: 13.5, fontWeight: 620 }}>¿Y si sale mejor o peor?</div>
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 3, marginBottom: 8 }}>Ganancia al final, en pesos de hoy.</div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.3fr) repeat(3, minmax(0,1fr))", gap: "6px 6px",
                      fontSize: 12, alignItems: "baseline" }}>
          <span />
          {["optimista", "base", "pesimista"].map((k) => (
            <span key={k} style={{ textAlign: "right", fontSize: 11, color: caso === k ? T.tinta : T.suave, fontWeight: 600 }}>{NOMBRE_CASO[k]}</span>
          ))}
          {ORDEN_INST.map((t) => (
            <React.Fragment key={t}>
              <span style={{ display: "flex", alignItems: "center", gap: 6, overflow: "hidden", whiteSpace: "nowrap" }}>
                <span style={{ width: 10, height: 2, background: COLOR_INST[t], flexShrink: 0 }} />
                {{ pf: "PF", pfuva: "PF UVA", fci: "FCI", mep: "MEP" }[t]}
              </span>
              {["optimista", "base", "pesimista"].map((k) => {
                const fs = todos[k].porInst[t]; const g = fs[fs.length - 1].gananciaHoy;
                return <span key={k} className="num" style={{ textAlign: "right", color: g < 0 ? T.rojo : T.tinta }}>{corta(g)}</span>;
              })}
            </React.Fragment>
          ))}
          {todos.base.cancel && (
            <>
              <span style={{ whiteSpace: "nowrap" }}>Cancelar antes</span>
              {["optimista", "base", "pesimista"].map((k) => {
                const c = todos[k].cancel;
                return <span key={k} className="num" style={{ textAlign: "right", color: c && c.k ? T.verde : T.tenue }}>
                  {c && c.k ? corta(c.ahorroHoy) : "no llega"}</span>;
              })}
            </>
          )}
        </div>
      </div>

      <div className="card" style={{ padding: "14px 13px 8px", marginTop: 10 }}>
        <div style={{ fontSize: 13.5, fontWeight: 620 }}>Cuánto ganás, en pesos de hoy</div>
        <div style={{ fontSize: 11.5, color: T.suave, margin: "3px 0 10px", lineHeight: 1.5 }}>
          Lo que vale tu plata menos lo que pusiste, sacándole la inflación. Abajo de cero, perdés contra la inflación.
        </div>
        <GraficoLineas meses={meses}
          series={ORDEN_INST.map((t) => ({ nombre: NOMBRE_INST[t], corto: { pf: "PF", pfuva: "PF UVA", fci: "FCI", mep: "MEP" }[t],
                                           color: COLOR_INST[t], valores: calc.porInst[t].map((f) => f.gananciaHoy) }))} />
      </div>

      {sim.elegido && (
        <>
          <div style={{ fontSize: 15, fontWeight: 620, marginTop: 20 }}>{NOMBRE_INST[sim.elegido]} mes a mes</div>
          <div className="card" style={{ marginTop: 8, overflow: "hidden" }}>
            <div style={{ display: "grid", gridTemplateColumns: "54px 1fr 1fr 1fr", gap: 6, padding: "9px 12px",
                          fontSize: 11, color: T.suave, fontWeight: 600, borderBottom: `1px solid ${T.linea}` }}>
              <span>Mes</span><span style={{ textAlign: "right" }}>Valor</span>
              <span style={{ textAlign: "right" }}>Pesos de hoy</span><span style={{ textAlign: "right" }}>Ganancia</span>
            </div>
            {filasEl.map((f, i) => (
              <div key={f.mk} className="num" style={{ display: "grid", gridTemplateColumns: "54px 1fr 1fr 1fr", gap: 6,
                    padding: "6px 12px", fontSize: 12, borderTop: i ? `1px solid ${T.linea}` : "none" }}>
                <span style={{ color: T.suave }}>{etiqMes(f.mk)}</span>
                <span style={{ textAlign: "right" }}>{corta(f.valor)}</span>
                <span style={{ textAlign: "right" }}>{corta(f.valorHoy)}</span>
                <span style={{ textAlign: "right", color: f.gananciaHoy < 0 ? T.rojo : T.verde }}>{corta(f.gananciaHoy)}</span>
              </div>
            ))}
          </div>

          {escs.length > 0 && (
            <>
              <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 18 }}>
                Usar {NOMBRE_INST[sim.elegido]} para el fondo de un escenario
              </div>
              <div style={{ fontSize: 11.5, color: T.suave, marginTop: 3, lineHeight: 1.5 }}>
                El fondo del escenario pasa a rendir con este instrumento y esta tasa, en lugar de lo que tenía.
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                {escs.map((e) => (
                  <button key={e.id} className="chip sm" onClick={() => {
                    const t = sim.elegido;
                    const inst = t === "mep" ? { tipo: "mep", dev: sim.dev } : { tipo: t, tna: (sim.tna || {})[t] };
                    setCfg({ ...cfg, escenarios: escs.map((x) => x.id === e.id
                      ? { ...x, fondo: { ...(x.fondo || {}), instrumento: inst } } : x) });
                    setEnviado(`Listo: el fondo de "${e.nombre}" ahora rinde con ${NOMBRE_INST[t]}.`);
                  }}>{e.nombre}</button>
                ))}
              </div>
              {enviado && <div style={{ fontSize: 12.5, color: T.verde, marginTop: 8 }}>{enviado}</div>}
            </>
          )}
        </>
      )}

      <button onClick={() => {
        if (!confirm(`¿Borrar "${sim.nombre}"?`)) return;
        const resto = sims.filter((x) => x.id !== sim.id);
        setCfg({ ...cfg, simulaciones: resto }); setSel(resto[0] ? resto[0].id : null);
      }} style={{ marginTop: 22, fontSize: 13, color: T.rojo, fontWeight: 600 }}>Borrar esta simulación</button>
    </div>
  );
}

/* ===================== PLAN DE AHORRO: PANTALLA ===================== */
const COLOR_SIN = "#2a78d6", COLOR_CON = "#eb6834";
// $16,25M: para montos grandes donde el redondeo de "corta" confunde
const millones = (n) => (n < 0 ? "-$" : "$") + (Math.abs(n) / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 2 }) + "M";

// Si solo cambió cfg.planes, devuelve el cfg anterior: así tu flujo no se recalcula
// cada vez que tocás un número del plan.
function useCfgSinPlanes(cfg) {
  const ref = useRef(null);
  const prev = ref.current;
  const igual = prev && Object.keys({ ...prev, ...cfg }).every((k) => k === "planes" || prev[k] === cfg[k]);
  if (!igual) ref.current = cfg;
  return ref.current;
}

function Tile({ titulo, valor, sub, color, ancho, children }) {
  return (
    <div className="card" style={{ padding: "12px 13px", gridColumn: ancho ? "1 / -1" : undefined, minWidth: 0 }}>
      <div style={{ fontSize: 11.5, color: T.suave, lineHeight: 1.35 }}>{titulo}</div>
      <div className="num plata" style={{ fontSize: 18, marginTop: 5, color: color || T.tinta }}>{valor}</div>
      {sub && <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 4, lineHeight: 1.45 }}>{sub}</div>}
      {children}
    </div>
  );
}

function Opciones({ valor, opciones, onCambiar }) {
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {opciones.map(([v, n]) => (
        <button key={String(v)} className={"chip sm" + (valor === v ? " on" : "")} onClick={() => onCambiar(v)}>{n}</button>
      ))}
    </div>
  );
}

/* ---------- Tabla mes a mes del plan ---------- */
function TablaPlan({ s, enHoy }) {
  const v = (x, f) => (enHoy ? x / f.ii : x);
  const cols = [
    ["Cuota del plan", (f) => f.cuota, "gasto"],
    ["Oferta / integración", (f) => f.oferta, "gasto"],
    ["Cronos (venta − patente)", (f) => f.cronos, "entra"],
    ["Gastos de retiro", (f) => f.retiro, "gasto"],
    ["Seguro Territory", (f) => f.seguroNuevo, "gasto"],
    ["Seguro Cronos que dejás de pagar", (f) => f.seguroViejo, "entra"],
    ["Nafta extra + patente", (f) => f.nafta + f.patente, "gasto"],
    ["Neto del plan", (f) => f.neto, "neto"],
    ["Cuota + seguro (pesos de hoy)", (f) => f.cuotaSegHoy, "tope"],
    ["Tu flujo del mes (sin plan)", (f) => f.base, "neto"],
    ["Saldo sin el plan", (f) => f.saldoSin, "saldo"],
    ["Saldo con el plan", (f) => f.saldoCon, "fuerte"],
  ];
  const th = { padding: "9px 10px", fontSize: 11, fontWeight: 600, color: T.suave, textAlign: "right",
               borderBottom: `1px solid ${T.linea}`, background: T.card, verticalAlign: "bottom",
               lineHeight: 1.3, minWidth: 98 };
  const pega = { position: "sticky", left: 0, zIndex: 1, textAlign: "left", minWidth: 74,
                 borderRight: `1px solid ${T.linea}` };
  const etiqueta = (txt, c, bg) => (
    <span style={{ display: "inline-block", fontSize: 9.5, fontWeight: 700, letterSpacing: ".04em", color: c,
                   background: bg, borderRadius: 5, padding: "1px 5px", marginTop: 3, marginRight: 3 }}>{txt}</span>
  );
  return (
    <div className="card" style={{ overflowX: "auto", WebkitOverflowScrolling: "touch", marginTop: 10 }}>
      <table style={{ borderCollapse: "separate", borderSpacing: 0, fontSize: 12 }}>
        <thead>
          <tr>
            <th style={{ ...th, ...pega }}>Mes</th>
            {cols.map(([n, , k]) => (
              <th key={n} style={{ ...th, color: k === "fuerte" ? T.tinta : T.suave }}>{n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {s.filas.map((f) => {
            const bg = f.pasaTope ? "#FDF3F1" : f.esActo ? T.ambarBg : f.esRetiro ? T.verdeBg : T.card;
            return (
              <tr key={f.mk}>
                <td style={{ padding: "8px 10px", borderBottom: `1px solid ${T.linea}`, background: bg, ...pega }}>
                  <div style={{ fontWeight: 600 }}>{etiqMes(f.mk)}</div>
                  <div style={{ fontSize: 10.5, color: T.tenue }}>{f.nro ? `cuota ${f.nro}` : "sin cuota"}</div>
                  {f.esActo && etiqueta("ACTO", "#7A4E06", "#F3DDAE")}
                  {f.esRetiro && etiqueta("RETIRO", T.verde, "#CFE6DA")}
                  {f.deBase === "hoy" && etiqueta("HOY", T.suave, T.papel)}
                </td>
                {cols.map(([n, get, k]) => {
                  const x = k === "tope" ? get(f) : v(get(f), f);
                  const cero = Math.round(x) === 0;
                  let color = T.tinta, peso = 400, txt = cero ? "—" : plataR(x);
                  if (k === "entra" && !cero) { color = T.verde; txt = "+" + plataR(x); }
                  if ((k === "neto" || k === "saldo" || k === "fuerte") && x < 0) color = T.rojo;
                  if (k === "neto" && x > 0 && !cero) txt = "+" + plataR(x);
                  if (k === "fuerte") peso = 650;
                  if (k === "tope" && f.pasaTope) { color = T.rojo; peso = 700; }
                  if (n === "Cuota del plan" && f.pasaTope) { color = T.rojo; peso = 650; }
                  return (
                    <td key={n} className="num"
                      style={{ padding: "8px 10px", textAlign: "right", whiteSpace: "nowrap",
                               borderBottom: `1px solid ${T.linea}`, background: bg, fontWeight: peso, color }}>
                      {txt}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Editor de parámetros ---------- */
function EditorPlan({ plan, upd, s, escs, saldoAuto }) {
  const mesCuota = (t) => etiqMes(sumaMes(plan.inicio, t - 1));
  return (
    <>
      <Seccion titulo="El plan" sub={`Valor móvil ${millones(plan.vm)} · ${plan.cuotasPagas} cuotas · última ${mesCuota(s.ultima)}`}>
        <Campo label="Nombre"><input value={plan.nombre} onChange={(e) => upd({ nombre: e.target.value })} /></Campo>
        <Dos>
          <Campo label="Mes de la cuota 1"><MesIn value={plan.inicio} onChange={(v) => v && upd({ inicio: v })} /></Campo>
          <Campo label="Cuotas que pagás"><NumIn modo="int" value={plan.cuotasPagas} onChange={(v) => upd({ cuotasPagas: Math.max(1, Math.min(119, v)) })} /></Campo>
        </Dos>
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 5, lineHeight: 1.5 }}>
          La cuota 1 está bonificada: $0. La última cae en {etiqMesLargo(sumaMes(plan.inicio, s.ultima - 1))}.
        </div>
        <Dos>
          <Campo label="Valor móvil hoy"><NumIn value={plan.vm} onChange={(v) => upd({ vm: v })} /></Campo>
          <Campo label="% financiado"><NumIn modo="pct" value={plan.pctFin} onChange={(v) => upd({ pctFin: v })} /></Campo>
        </Dos>
        <Dos>
          <Campo label="Cuotas del plan"><NumIn modo="int" value={plan.cuotasPlan} onChange={(v) => upd({ cuotasPlan: Math.max(1, v) })} /></Campo>
          <Campo label="Administrativos %"><NumIn modo="pct" value={plan.admin} onChange={(v) => upd({ admin: v })} /></Campo>
        </Dos>
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 5 }}>
          Administrativos sobre la cuota pura. Pura hoy {plataR(s.pura)} · administrativos {plataR(s.admin)}
        </div>
        <Dos>
          <Campo label="Cuota fija"><NumIn value={plan.cuotaFija} onChange={(v) => upd({ cuotaFija: v })} /></Campo>
          <Campo label="Fija de la 2 hasta la"><NumIn modo="int" value={plan.fijaHasta} onChange={(v) => upd({ fijaHasta: Math.max(1, v) })} /></Campo>
        </Dos>
        <Campo label="Integración (20%) hoy"><NumIn value={plan.integracion} onChange={(v) => upd({ integracion: v })} /></Campo>
        <Campo label="Seguro de vida (por cuota, hoy)"><NumIn value={plan.vida} onChange={(v) => upd({ vida: v })} /></Campo>
        <div style={{ marginTop: 8 }}>
          <Opciones valor={plan.vidaModo} onCambiar={(v) => upd({ vidaModo: v })}
            opciones={[["saldo", "Baja con el saldo"], ["constante", "Constante"]]} />
        </div>
        <Campo label="Derecho de admisión (por cuota, hoy)"><NumIn value={plan.admision} onChange={(v) => upd({ admision: v })} /></Campo>
        <div style={{ marginTop: 8 }}>
          <Opciones valor={+plan.admisionCuotas} onCambiar={(v) => upd({ admisionCuotas: v })}
            opciones={[[99, "En 99 cuotas"], [12, "En 12 cuotas"]]} />
        </div>
      </Seccion>

      <Seccion titulo="Licitación" sub={`Acto en ${mesCuota(s.mAdj)} · oferta ${millones(plan.oferta)} de hoy`}>
        <Dos>
          <Campo label="Acto en la cuota n°"><NumIn modo="int" value={plan.mAdj} onChange={(v) => upd({ mAdj: Math.max(1, v) })} /></Campo>
          <Campo label="Oferta en $ de hoy"><NumIn value={plan.oferta} onChange={(v) => upd({ oferta: v })} /></Campo>
        </Dos>
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 5, lineHeight: 1.5 }}>
          1 = {etiqMes(plan.inicio)}. El acto cae en {etiqMesLargo(sumaMes(plan.inicio, s.mAdj - 1))}. La oferta incluye la integración.
        </div>
        <Campo label="Lo que ofertás de más">
          <Opciones valor={plan.sobrante} onCambiar={(v) => upd({ sobrante: v })}
            opciones={[["baja", "Baja la cuota"], ["acorta", "Acorta el plan"]]} />
        </Campo>
        <div style={{ fontSize: 12, color: T.suave, marginTop: 8, lineHeight: 1.5 }}>
          Adelantás <b style={{ color: T.tinta }}>{s.E} cuotas</b>
          {s.E > 0 ? (plan.sobrante === "acorta"
            ? <>: terminás en la cuota {s.ultima}.</>
            : <>: la cuota pura baja {pctTxt(1 - s.factor, 1)} (factor {s.factor.toLocaleString("es-AR", { maximumFractionDigits: 5 })}).</>) : "."}
        </div>
      </Seccion>

      <Seccion titulo="Cronos y retiro" sub={`Cronos neto ${millones(s.cronosNeto)} · retiro ${plan.mesesRetiro} meses después del acto`}>
        <Dos>
          <Campo label="Venta del Cronos"><NumIn value={plan.cronosVenta} onChange={(v) => upd({ cronosVenta: v })} /></Campo>
          <Campo label="Patente adeudada"><NumIn value={plan.cronosPatente} onChange={(v) => upd({ cronosPatente: v })} /></Campo>
        </Dos>
        <Dos>
          <Campo label="Suba Cronos % / mes"><NumIn modo="pct" value={plan.cronosSuba} onChange={(v) => upd({ cronosSuba: v })} /></Campo>
          <Campo label="Meses del acto al retiro"><NumIn modo="int" value={plan.mesesRetiro} onChange={(v) => upd({ mesesRetiro: Math.max(0, Math.min(12, v)) })} /></Campo>
        </Dos>
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 5 }}>Suba 0 = lo vendés al precio de hoy aunque sea más adelante.</div>
        <Campo label="El Cronos se entrega en">
          <Opciones valor={plan.cronosEntrega} onCambiar={(v) => upd({ cronosEntrega: v })}
            opciones={[["acto", "El mes del acto"], ["retiro", "El mes del retiro"]]} />
        </Campo>
        <Campo label="Gastos de retiro en $ de hoy" nota="Se pagan el mes del retiro, ajustados por inflación.">
          <NumIn value={plan.gastosRetiro} onChange={(v) => upd({ gastosRetiro: v })} />
        </Campo>
      </Seccion>

      <Seccion titulo="Costos del auto nuevo" sub={`Seguro ${corta(plan.seguroNuevo)} · tope ${corta(plan.tope)} de hoy`}>
        <Dos>
          <Campo label="Seguro Territory / mes"><NumIn value={plan.seguroNuevo} onChange={(v) => upd({ seguroNuevo: v })} /></Campo>
          <Campo label="Seguro Cronos (dejás)"><NumIn value={plan.seguroViejo} onChange={(v) => upd({ seguroViejo: v })} /></Campo>
        </Dos>
        <Dos>
          <Campo label="Nafta extra / mes"><NumIn value={plan.naftaExtra} onChange={(v) => upd({ naftaExtra: v })} /></Campo>
          <Campo label="Patente Territory / mes"><NumIn value={plan.patenteNueva} onChange={(v) => upd({ patenteNueva: v })} /></Campo>
        </Dos>
        <Campo label="Tope de cuota + seguro (en $ de hoy)"><NumIn value={plan.tope} onChange={(v) => upd({ tope: v })} /></Campo>
        <div style={{ fontSize: 11.5, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>
          Todo en pesos de hoy: ajusta por inflación mes a mes. El seguro, la nafta y la patente de la Territory
          arrancan con el retiro; el seguro del Cronos se deja de pagar desde que lo entregás (se lo resto a tu flujo, no lo borro).
        </div>
      </Seccion>

      <Seccion titulo="Inflación y tu flujo" sub={plan.inflModo === "escenario" ? "Inflación del escenario base" : `Inflación ${pctTxt(plan.ipc, 2)} · auto ${pctTxt(plan.autoSuba, 2)} por mes`}>
        <Campo label="Inflación">
          <Opciones valor={plan.inflModo} onCambiar={(v) => upd({ inflModo: v })}
            opciones={[["fija", "Fija"], ["escenario", "La del escenario base"]]} />
        </Campo>
        {plan.inflModo === "escenario" ? (
          <div style={{ fontSize: 11.5, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>
            Usa los tramos de inflación del escenario base, y el valor del auto acompaña esa inflación.
          </div>
        ) : (
          <Dos>
            <Campo label="Inflación mensual"><NumIn modo="pct" value={plan.ipc} onChange={(v) => upd({ ipc: v })} /></Campo>
            <Campo label="Suba del auto mensual"><NumIn modo="pct" value={plan.autoSuba} onChange={(v) => upd({ autoSuba: v })} /></Campo>
          </Dos>
        )}
        <Campo label="Tu flujo sin el plan sale de"
          nota="Mientras dura el horizonte de Hoy uso lo que tenés cargado, tal cual lo ves ahí. Después, ese escenario: sueldo con aumentos, aguinaldo, gastos fijos y bolsas que ajustan; su préstamo no.">
          {escs.length ? (
            <Opciones valor={plan.escenarioId || escs[0].id} onCambiar={(v) => upd({ escenarioId: v })}
              opciones={escs.map((e) => [e.id, e.nombre])} />
          ) : (
            <div style={{ fontSize: 12.5, color: T.suave, lineHeight: 1.5 }}>
              No tenés escenarios guardados: uso tus supuestos por defecto (los de "Territory Titanium 2023", sin el préstamo).
            </div>
          )}
        </Campo>
        <Campo label="Tu ahorro">
          <Opciones valor={plan.rinde} onCambiar={(v) => upd({ rinde: v })}
            opciones={[["inflacion", "Rinde como la inflación (PF UVA)"], ["nada", "No rinde"]]} />
        </Campo>
        <Campo label="Ahorro con el que arrancás"
          nota={plan.inicialModo === "manual" ? null : `${plataR(saldoAuto)}: lo que proyecta Hoy a fin de ${etiqMesLargo(sumaMes(plan.inicio, -1))}.`}>
          <Opciones valor={plan.inicialModo} onCambiar={(v) => upd({ inicialModo: v })}
            opciones={[["auto", "El de Hoy"], ["manual", "Lo pongo yo"]]} />
          {plan.inicialModo === "manual" && (
            <div style={{ marginTop: 8 }}><NumIn value={plan.inicial} onChange={(v) => upd({ inicial: v })} /></div>
          )}
        </Campo>
      </Seccion>
    </>
  );
}

/* ---------- Pantalla ---------- */
function Planes({ cfg, setCfg, movs, medios, abrirId, onAbierto }) {
  const planes = cfg.planes || [];
  const escs = cfg.escenarios || [];
  const [sel, setSel] = useState(abrirId || (planes[0] ? planes[0].id : null));
  const [enHoy, setEnHoy] = useState(false);
  useEffect(() => { if (abrirId) { setSel(abrirId); if (onAbierto) onAbierto(); } }, [abrirId]);
  const plan = planes.find((x) => x.id === sel) || planes[0];
  const guardar = (l) => setCfg({ ...cfg, planes: l });
  const upd = (patch) => guardar(planes.map((x) => (x.id === plan.id ? { ...x, ...patch } : x)));
  const nuevo = () => { const p = planVacio(); guardar([...planes, p]); setSel(p.id); };
  const tieneVIEL = planes.some((x) => /^Territory Híbrida/.test(x.nombre || ""));
  const cargarVIEL = () => {
    const ps = planesTerritoryVIEL();
    // Si hay otro plan prendido, lo apagamos: el de la suba media pasa a verse en Hoy
    guardar([...planes.map((x) => ({ ...x, activo: false })), ...ps]); setSel(ps[1].id);
  };

  // Tu flujo sin el plan: lo pesado. Solo se recalcula si cambia algo que lo afecta.
  const cfgBase = useCfgSinPlanes(cfg);
  const kBase = plan ? [plan.id, plan.inicio, plan.escenarioId, plan.inflModo, plan.ipc, plan.cuotasPagas, plan.mesesRetiro].join("|") : "";
  const base = useMemo(() => (plan ? basePlan(plan, cfgBase, movs, medios) : null), [kBase, cfgBase, movs, medios]);
  const s = useMemo(() => (plan && base ? simularPlan(plan, base) : null), [plan, base]);

  if (!plan || !s) {
    return (
      <div style={{ padding: 16, paddingBottom: 40 }}>
        <div style={{ fontSize: 14, color: T.suave, lineHeight: 1.55 }}>
          Simulá un plan de ahorro con licitación encima de tu flujo: cuotas, oferta, venta del Cronos,
          retiro y lo que te cuesta el auto nuevo. <b style={{ color: T.tinta }}>Nunca toca tus movimientos.</b>
        </div>
        <button className="btn" style={{ marginTop: 14 }} onClick={cargarVIEL}>Cargar mi Territory Híbrida (VIEL)</button>
        <div style={{ fontSize: 12, color: T.suave, marginTop: 8, lineHeight: 1.5 }}>
          Plan SEL 70/30 en 84 cuotas, entrega pactada en cuota 3 con el 40%, retiro en enero con el
          Cronos. Te crea tres versiones según cuánto sube el auto después de las 12 cuotas fijas.
        </div>
        <button className="chip sm" style={{ marginTop: 12 }} onClick={nuevo}>O crear uno vacío</button>
      </div>
    );
  }

  const r = s.resumen;
  const mesT = (t) => etiqMes(sumaMes(plan.inicio, t - 1));
  const esPreset = (pr) => +plan.mAdj === pr.mAdj && Math.round(+plan.oferta) === pr.oferta;
  const meses = s.filas.map((f) => f.mk);
  const nombreBase = (s.esc && s.esc.nombre) || "tus supuestos";
  const primerEsc = s.filas.find((f) => f.deBase === "esc");
  const deHoy = s.filas.filter((f) => f.deBase === "hoy");

  return (
    <div style={{ padding: 16, paddingBottom: 40 }}>
      <div className="scroll" style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 3 }}>
        {planes.map((x) => (
          <button key={x.id} className={"chip sm" + (x.id === plan.id ? " on" : "")} onClick={() => setSel(x.id)}>{x.nombre}</button>
        ))}
        {!tieneVIEL && <button className="chip sm" onClick={cargarVIEL}>+ Mi Territory (VIEL)</button>}
        <button className="chip sm" onClick={nuevo}>+ Nuevo</button>
      </div>

      <div style={{ marginTop: 14 }}><Ficticio /></div>
      <div style={{ fontSize: 21, fontWeight: 660, letterSpacing: "-0.02em", marginTop: 8 }}>{plan.nombre}</div>
      <div style={{ fontSize: 12.5, color: T.suave, marginTop: 3 }}>
        Cuota 1 en {etiqMes(plan.inicio)} · última en {mesT(s.ultima)} · {plan.activo === false ? "apagado" : "se ve en Hoy"}
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
        <button className={"chip sm" + (plan.activo !== false ? " on" : "")} onClick={() => upd({ activo: plan.activo === false })}>
          {plan.activo === false ? "Prender" : "Prendido"}
        </button>
        <button className="chip sm" onClick={() => {
          const copia = JSON.parse(JSON.stringify(plan));
          copia.id = "plan" + Date.now(); copia.nombre = plan.nombre + " (copia)";
          guardar([...planes, copia]); setSel(copia.id);
        }}>Duplicar</button>
        <button className="chip sm" style={{ color: T.rojo }} onClick={() => {
          if (!confirm(`¿Borrar "${plan.nombre}"? Tus movimientos reales no se tocan.`)) return;
          const resto = planes.filter((x) => x.id !== plan.id);
          guardar(resto); setSel(resto[0] ? resto[0].id : null);
        }}>Borrar</button>
      </div>

      <label className="lbl" style={{ marginTop: 16 }}>Casos de licitación</label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 6 }}>
        {PRESETS_PLAN.map((pr) => (
          <button key={pr.id} className="card" onClick={() => upd({ mAdj: pr.mAdj, oferta: pr.oferta })}
            style={{ padding: "9px 8px", textAlign: "left", minWidth: 0,
                     background: esPreset(pr) ? T.tinta : T.card, color: esPreset(pr) ? "#fff" : T.tinta,
                     borderColor: esPreset(pr) ? T.tinta : T.linea }}>
            <div style={{ fontSize: 12.5, fontWeight: 650 }}>{pr.id} · {nombrePreset(plan, pr).replace("Gano en ", "")}</div>
            <div className="num" style={{ fontSize: 11, opacity: 0.75, marginTop: 2 }}>oferta {millones(pr.oferta)}</div>
          </button>
        ))}
      </div>

      <div className="cima" style={{ padding: "18px 18px 16px", marginTop: 14 }}>
        <div style={{ fontSize: 12.5, color: "rgba(234,240,236,.62)" }}>Retirás la Territory en</div>
        <div className="plata" style={{ fontSize: 30, color: "#fff", marginTop: 4, letterSpacing: "-0.03em" }}>
          {etiqMesLargo(r.ret.mk)}
        </div>
        <div style={{ fontSize: 13, color: "rgba(234,240,236,.75)", marginTop: 6, lineHeight: 1.5 }}>
          Acto en {etiqMes(r.acto.mk)} (cuota {s.mAdj}) y retiro {plan.mesesRetiro} {+plan.mesesRetiro === 1 ? "mes" : "meses"} después.
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, marginTop: 14,
                      paddingTop: 12, borderTop: "1px solid rgba(234,240,236,.14)", fontSize: 12.5 }}>
          <span style={{ color: "rgba(234,240,236,.62)" }}>Colchón después del retiro</span>
          <span className="num" style={{ color: r.colchon < 0 ? "#FFB4A6" : "#fff", fontWeight: 650, fontSize: 15 }}>
            {plataR(r.colchon)}
          </span>
        </div>
        <div style={{ fontSize: 11.5, color: "rgba(234,240,236,.55)", textAlign: "right", marginTop: 2 }}>
          {plataR(r.colchonHoy)} de hoy · saldo a fin de {etiqMes(r.ret.mk)}
        </div>
      </div>

      {r.faltaEn && (
        <div className="aviso" style={{ background: T.rojoBg, color: T.rojo, marginTop: 10 }}>
          <b>No te alcanza {r.faltaActo ? "para la oferta" : "para el retiro"}:</b> en {etiqMesLargo(r.faltaEn.mk)} tu
          saldo con el plan queda en {plataR(r.faltaEn.saldoCon)}.
          {r.recupera ? ` Volvés a positivo en ${etiqMesLargo(r.recupera.mk)}.` : " No volvés a positivo en todo el plan."}
        </div>
      )}
      {!r.faltaEn && r.minCon.saldoCon < 0 && (
        <div className="aviso" style={{ background: T.rojoBg, color: T.rojo, marginTop: 10 }}>
          <b>Quedás en rojo:</b> en {etiqMesLargo(r.minCon.mk)} tu saldo con el plan llega a {plataR(r.minCon.saldoCon)} ({plataR(r.minConHoy)} de hoy).
        </div>
      )}
      {r.sobreTope.length > 0 && (
        <div className="aviso" style={{ background: T.rojoBg, color: T.rojo, marginTop: 10 }}>
          <b>Pasás tu tope en {r.sobreTope.length} {r.sobreTope.length === 1 ? "mes" : "meses"}:</b> la cuota + el seguro supera
          {" "}{plataR(plan.tope)} de hoy. El primero es {etiqMesLargo(r.sobreTope[0].mk)}, con {plataR(r.sobreTope[0].cuotaSegHoy)}.
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 8, marginTop: 10 }}>
        <Tile ancho titulo={`Oferta contra Cronos · ${etiqMes(r.acto.mk)}`}
          valor={r.saleAhorro > 0 ? `Sale del ahorro ${plataR(r.saleAhorro)}` : `No toca tu ahorro`}
          color={r.faltaActo ? T.rojo : T.tinta}
          sub={<>
            Oferta {plataR(s.ofertaNom)}: integración {plataR(+plan.integracion * s.ix.auto(s.mAdj))} + {s.E} cuotas
            adelantadas {plataR(s.E * s.pura * s.ix.auto(s.mAdj))}.<br />
            Cronos neto {plataR(s.cronosNeto)} (venta {plataR(s.cronosVenta)} − patente {plataR(plan.cronosPatente)})
            {r.mismoMes ? "" : `, que entra en ${etiqMes(sumaMes(plan.inicio, s.tCron - 1))}`}.
            {r.sobra > 0 && <b style={{ color: T.verde }}> Te sobran {plataR(r.sobra)}.</b>}
          </>} />
        <Tile titulo="Gastos de retiro" valor={plataR(r.ret.retiro)}
          sub={`${plataR(r.retiroHoy)} de hoy · ${etiqMes(r.ret.mk)}`} />
        <Tile titulo="Cuota + seguro máxima (hoy)" valor={plataR(r.maxCS.cuotaSegHoy)}
          color={r.maxCS.pasaTope ? T.rojo : T.tinta}
          sub={`${etiqMes(r.maxCS.mk)} · tope ${corta(plan.tope)}`} />
        <Tile titulo="Total pagado (hoy)" valor={corta(r.totalHoy)}
          sub={`cuotas ${corta(r.totalCuotasHoy)} + oferta ${corta(r.ofertaHoy)} · más ${corta(r.retiroHoy)} de retiro · el auto hoy vale ${corta(plan.vm)}`} />
        <Tile titulo="Última cuota" valor={etiqMesLargo(r.ult.mk)}
          sub={`cuota ${s.ultima} · ${plataR(r.ult.cuota)} (${plataR(r.ult.cuota / r.ult.ii)} de hoy)`} />
        <Tile titulo={`Ahorro en ${etiqMes(r.fin.mk)} (hoy)`} valor={corta(r.finConHoy)}
          color={r.finConHoy < 0 ? T.rojo : T.tinta}
          sub={`sin el plan: ${corta(r.finSinHoy)}`} />
        <Tile titulo="Mes más flaco después del retiro" valor={corta(r.minConHoy)}
          color={r.minConHoy < 0 ? T.rojo : T.tinta}
          sub={`saldo con el plan en ${etiqMes(r.minCon.mk)}, en pesos de hoy`} />
      </div>

      <div className="card" style={{ padding: "14px 13px 8px", marginTop: 10 }}>
        <div style={{ fontSize: 13.5, fontWeight: 620 }}>Tu saldo, con y sin el plan</div>
        <div style={{ fontSize: 11.5, color: T.suave, margin: "3px 0 10px", lineHeight: 1.5 }}>
          En pesos de hoy. La distancia entre las dos líneas es lo que te cuesta el plan.
        </div>
        <GraficoLineas meses={meses} aria="Saldo con y sin el plan, en pesos de hoy"
          series={[
            { nombre: "Sin el plan", corto: "Sin plan", color: COLOR_SIN, valores: s.filas.map((f) => f.saldoSin / f.ii) },
            { nombre: "Con el plan", corto: "Con plan", color: COLOR_CON, valores: s.filas.map((f) => f.saldoCon / f.ii) },
          ]} />
      </div>

      <div className="card" style={{ padding: "14px 13px 8px", marginTop: 10 }}>
        <div style={{ fontSize: 13.5, fontWeight: 620 }}>Cuota + seguro contra tu tope</div>
        <div style={{ fontSize: 11.5, color: T.suave, margin: "3px 0 10px", lineHeight: 1.5 }}>
          En pesos de hoy. Si la línea pasa la punteada, te pasás del tope.
        </div>
        <GraficoLineas meses={meses} aria="Cuota más seguro contra el tope, en pesos de hoy"
          series={[{ nombre: "Cuota + seguro", corto: "Cuota+seg", color: COLOR_CON, valores: s.filas.map((f) => f.cuotaSegHoy) }]}
          referencia={{ nombre: `Tope ${corta(plan.tope)}`, valores: s.filas.map(() => +plan.tope || 0) }} />
      </div>

      <div style={{ fontSize: 15, fontWeight: 620, marginTop: 20 }}>Supuestos</div>
      <EditorPlan plan={plan} upd={upd} s={s} escs={escs} saldoAuto={base.saldoAuto} />

      <div style={{ fontSize: 15, fontWeight: 620, marginTop: 22 }}>Mes a mes</div>
      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        {[[false, "Pesos de cada mes"], [true, "Pesos de hoy"]].map(([val, n]) => (
          <button key={n} className={"chip sm" + (enHoy === val ? " on" : "")} onClick={() => setEnHoy(val)}>{n}</button>
        ))}
      </div>
      <div style={{ fontSize: 11.5, color: T.suave, marginTop: 6, lineHeight: 1.5 }}>
        {enHoy ? `Todo deflactado por la inflación del plan, a pesos de ${etiqMesLargo(plan.inicio)}.` : "Cada número en los pesos del mes en que pasa."}
        {" "}Deslizá la tabla para ver todas las columnas.
      </div>
      <TablaPlan s={s} enHoy={enHoy} />
      <div style={{ fontSize: 11.5, color: T.tenue, marginTop: 10, lineHeight: 1.55 }}>
        Tu flujo sin el plan: {deHoy.length ? `${deHoy.length === 1 ? etiqMes(deHoy[0].mk) : `${etiqMes(deHoy[0].mk)} a ${etiqMes(deHoy[deHoy.length - 1].mk)}`} sale de Hoy (lo que tenés cargado, sin aumentos)` : ""}
        {deHoy.length && primerEsc ? "; " : ""}
        {primerEsc ? `desde ${etiqMes(primerEsc.mk)}, del escenario "${nombreBase}" sin su préstamo` : ""}.
        {" "}Arrancás con {plataR(s.saldoIni)}{plan.rinde === "nada" ? " y tu ahorro no rinde" : " y tu ahorro rinde como la inflación"}. Son supuestos tuyos, no es asesoramiento financiero.
      </div>
    </div>
  );
}

/* ---------- Tarjeta en Hoy: los planes prendidos ---------- */
// Tu saldo de Hoy, tal cual, más lo que movería el plan desde este mes.
function TarjetaPlanes({ cfg, movs, filas, onVer }) {
  const activos = (cfg.planes || []).filter((p) => p.activo !== false);
  if (!activos.length || !filas || !filas.length) return null;
  const desde = filas[0].mk;
  return (
    <div style={{ marginTop: 16 }}>
      {activos.map((p) => {
        const ix = indicesPlan(p, macroDeEscenario(escenarioBasePlan(p, cfg, movs)));
        const pl = calcularPlan(p, ix);
        const neto = {}; pl.filas.forEach((f) => { neto[f.mk] = f.neto; });
        let ac = 0;
        const conPlan = filas.map((f) => { ac += neto[f.mk] || 0; return { mk: f.mk, sin: f.saldo, con: f.saldo + ac }; });
        const ver = conPlan.filter((f) => f.mk >= p.inicio).slice(0, 3);
        const mkRet = sumaMes(p.inicio, pl.tRet - 1);
        const enRet = conPlan.find((f) => f.mk === mkRet);
        return (
          <button key={p.id} onClick={() => onVer(p.id)} className="card"
            style={{ width: "100%", textAlign: "left", padding: "13px 15px", marginTop: 8,
                     borderStyle: "dashed", borderColor: "#E9C98A" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <Ficticio chico />
              <span style={{ fontSize: 12.5, color: T.ambar, fontWeight: 600 }}>Ver ›</span>
            </div>
            <div style={{ fontSize: 14.5, fontWeight: 620, marginTop: 6 }}>{p.nombre}</div>
            <div style={{ fontSize: 12, color: T.suave, marginTop: 2, lineHeight: 1.5 }}>
              Acto en {etiqMes(sumaMes(p.inicio, pl.mAdj - 1))} · retirás en {etiqMes(mkRet)}
              {enRet && <> · te quedan{" "}
                <b className="num" style={{ color: enRet.con < 0 ? T.rojo : T.tinta }}>{corta(enRet.con)}</b></>}
            </div>
            {ver.length > 0 ? (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "54px 1fr 1fr", gap: 6, fontSize: 11, color: T.tenue, marginTop: 8 }}>
                  <span />
                  <span style={{ textAlign: "right" }}>Saldo con plan</span>
                  <span style={{ textAlign: "right" }}>Hoy</span>
                </div>
                {ver.map((f) => (
                  <div key={f.mk} className="num" style={{ display: "grid", gridTemplateColumns: "54px 1fr 1fr", gap: 6, fontSize: 12.5, padding: "3px 0" }}>
                    <span style={{ color: T.suave }}>{etiqMes(f.mk)}</span>
                    <span style={{ textAlign: "right", color: f.con < 0 ? T.rojo : T.tinta }}>{corta(f.con)}</span>
                    <span style={{ textAlign: "right", color: f.sin < 0 ? T.rojo : T.suave }}>{corta(f.sin)}</span>
                  </div>
                ))}
              </>
            ) : (
              <div style={{ fontSize: 12, color: T.suave, marginTop: 6 }}>Arranca en {etiqMesLargo(p.inicio)}.</div>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Simular con solapas ---------- */
function SimularWrap({ cfg, setCfg, cfgVista, movs, medios, esDueno, vista, setVista, abrirEsc, onAbierto,
                      abrirPlan, onPlanAbierto }) {
  if (!esDueno) return <Simular cfg={cfgVista} movs={movs} medios={medios} />;
  return (
    <>
      <div className="scroll" style={{ display: "flex", gap: 6, padding: "14px 16px 0", overflowX: "auto" }}>
        {[["compra", "Compra"], ["esc", "Escenarios"], ["plan", "Plan de ahorro"], ["inv", "Inversiones"]].map(([v, n]) => (
          <button key={v} className={"chip" + (vista === v ? " on" : "")} onClick={() => setVista(v)}>{n}</button>
        ))}
      </div>
      {vista === "compra" && <Simular cfg={cfgVista} movs={movs} medios={medios} />}
      {vista === "esc" && <Escenarios cfg={cfg} setCfg={setCfg} movs={movs} medios={medios} abrirId={abrirEsc} onAbierto={onAbierto} />}
      {vista === "plan" && <Planes cfg={cfg} setCfg={setCfg} movs={movs} medios={medios} abrirId={abrirPlan} onAbierto={onPlanAbierto} />}
      {vista === "inv" && <Inversiones cfg={cfg} setCfg={setCfg} />}
    </>
  );
}

/* ===================== SHELL ===================== */
// Icono + etiqueta chica: con 5 pestañas el texto solo ya no entra en un teléfono
const ICONOS = {
  casa: "M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10M10 19.5v-5h4v5",
  hoy:  "M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10",
  movs: "M4 7h16M4 12h16M4 17h10",
  anot: "M6 3.5h9l3.5 3.5v13.5H6zM14.5 3.5V7.5H18.5M9 12h6M9 16h4",
  inv:  "M4 17.5 9.5 12l3.5 3.5L20 8M20 8h-4.5M20 8v4.5",
  sim:  "M5 8h14M5 16h14M9 5.5v5M15 13.5v5",
  rep:  "M8.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 19.5c0-3 2.5-4.5 5.5-4.5s5.5 1.5 5.5 4.5M16.5 15c2.5.3 4 1.8 4 4.5M15.5 10.5a2.6 2.6 0 0 0 0-5",
  mas:  "M4 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M10.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M17 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0",
  tarj: "M3.5 6.5h17v11h-17zM3.5 10h17M7 14.5h3",
  imp:  "M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14",
  fin:  "M5 19 19 5M7.5 9.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM16.5 18.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  aj:   "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8",
  cta:  "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5",
};
// Menú de abajo: lo de todos los días. Invierto, Simular y el resto van en "Más".
const TABS = [["hoy", "Hoy"], ["anot", "Gastos"], ["rep", "Personas"], ["mas", "Más"]];

// Pantalla "Más": lo que se usa de vez en cuando
// Índices reales (api/indices.js): variaciones mensuales en %. El mes en curso todavía no cerró: no cuenta.
function promedioIndice(lista, n) {
  const hoyMes = hoyISO().slice(0, 7);
  const l = (lista || []).filter((x) => x && x.mes < hoyMes && isFinite(+x.var)).slice(-n);
  if (!l.length) return null;
  return Math.round((l.reduce((a, x) => a + +x.var, 0) / l.length) * 100) / 100;
}
// Lo que se usa para proyectar: Hog.Ar sigue el último trimestre; Casa Propia, el promedio de 12 meses
function indicesSugeridos(datos, modo) {
  if (!datos || !datos.ok) return null;
  const n = modo === "casapropia" ? 12 : 3;
  const cer = promedioIndice(datos.cer, n), cvs = promedioIndice(datos.cvs, n);
  if (cer == null || cvs == null) return null;
  const ult = (l) => { const x = (l || []).filter((y) => y.mes < hoyISO().slice(0, 7)); return x.length ? x[x.length - 1].mes : null; };
  return { cer, cvs, n, hastaCer: ult(datos.cer), hastaCvs: ult(datos.cvs), al: datos.al || hoyISO() };
}
async function traerIndices() {
  try {
    const r = await fetch("/api/indices");
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}

// Pantalla: simulador del crédito de la casa y su cuota en el flujo
const ESC_CREDITO = [
  ["cons", "Conservador", "Los sueldos empatan la inflación", 0, 0],
  ["opt", "Optimista", "Los sueldos le ganan (pega el tope)", 0, 1],
  ["pes", "Pesimista", "Los sueldos quedan abajo", 0, -0.8],
];
function CreditoCasa({ cfg, movs, onAplicar, onCerrar }) {
  const prestamos = (movs || []).filter((m) => m.tipo === "gasto" && m.recurrente && m.categoria === "Préstamos");
  const yaIdx = prestamos.find((m) => m.indexa) || null;
  const porNombre = prestamos.find((m) => /hipotec|casa|procrear|vivienda/i.test(m.detalle || ""));
  const sueldo = (movs || []).find((m) => m.id === "in_sueldo" || (m.tipo === "ingreso" && m.recurrente));
  const ini = (yaIdx && yaIdx.indexa) || cfg.creditoCasa || {};
  const [h, setH] = useState({
    base: ini.base || "", mesBase: ini.mesBase || sumaMes(mesDeHoy(), 1), nroBase: ini.nroBase || "",
    plazo: ini.plazo || 240, tna: ini.tna ?? 0, modo: ini.modo || "hogar", semestral: !!ini.semestral,
    cer: ini.cer ?? 2.5, cvs: ini.cvs ?? 2.5, auto: !!ini.auto,
    ingreso: ini.ingreso || (sueldo ? Math.round(+sueldo.monto || 0) : ""),
  });
  const [movId, setMovId] = useState((yaIdx || porNombre || {}).id || "");
  const [reales, setReales] = useState(null);   // null = cargando, {ok:false} = no se pudo
  useEffect(() => { let vivo = true; traerIndices().then((d) => { if (vivo) setReales(d || { ok: false }); }); return () => { vivo = false; }; }, []);
  const [ver, setVer] = useState(12);
  const set = (k, v) => setH((x) => ({ ...x, [k]: v }));
  const sug = indicesSugeridos(reales, h.modo);
  const usandoReales = sug && h.auto && Math.abs(+h.cer - sug.cer) < 0.005 && Math.abs(+h.cvs - sug.cvs) < 0.005;
  const filas = useMemo(() => cronoHogar({ ...h, base: +h.base, nroBase: +h.nroBase || 1 }, 60), [h]);
  const vis = filas.slice(0, ver);
  const ingreso = +h.ingreso || 0;
  const ok = +h.base > 0 && +h.plazo > 0;
  const c = coefHogar(h);
  const esc = (d) => { setH((x) => ({ ...x, cvs: Math.round(((+x.cer || 0) + d) * 100) / 100, auto: false })); };
  const num = (k, label, extra) => (
    <label style={{ display: "block", flex: 1, minWidth: 0 }}>
      <span style={{ display: "block", fontSize: 12.5, color: T.suave, marginBottom: 4 }}>{label}</span>
      <input inputMode="decimal" value={h[k]} onChange={(e) => { const v = e.target.value.replace(",", ".");
        setH((x) => ({ ...x, [k]: v, ...(k === "cer" || k === "cvs" ? { auto: false } : {}) })); }}
        style={{ width: "100%", fontSize: 16 }} {...(extra || {})} />
    </label>
  );
  // Gráfico: cuota (base 100) vs inflación acumulada (base 100)
  const graf = (() => {
    const g = filas.slice(0, Math.max(ver, 2));
    if (g.length < 2) return null;
    const W = 340, H = 150, P = 26;
    const ys = g.flatMap((x) => [x.cuota / g[0].cuota * 100, x.inf * 100]);
    const lo = Math.min(...ys, 100), hi = Math.max(...ys, 101);
    const X = (i) => P + (i / (g.length - 1)) * (W - P - 8);
    const Y = (v) => H - 18 - ((v - lo) / (hi - lo)) * (H - 30);
    const linea = (fn) => g.map((x, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(fn(x)).toFixed(1)}`).join(" ");
    return (
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Cuota proyectada contra inflación acumulada">
        <line x1={P} x2={W - 8} y1={Y(100)} y2={Y(100)} stroke={T.linea} />
        <text x={2} y={Y(100) + 4} fontSize="10" fill={T.suave}>100</text>
        <text x={2} y={Y(hi) + 8} fontSize="10" fill={T.suave}>{Math.round(hi)}</text>
        <path d={linea((x) => x.inf * 100)} fill="none" stroke="#C9822B" strokeWidth="2" strokeDasharray="4 3" />
        <path d={linea((x) => x.cuota / g[0].cuota * 100)} fill="none" stroke={T.verde} strokeWidth="2.4" />
        <text x={P} y={H - 3} fontSize="10" fill={T.suave}>{cortoSueldo(g[0].mk)}</text>
        <text x={W - 8} y={H - 3} fontSize="10" fill={T.suave} textAnchor="end">{cortoSueldo(g[g.length - 1].mk)}</text>
      </svg>
    );
  })();
  return (
    <div className="hoja" style={{ position: "fixed", inset: 0, zIndex: 95, background: T.papel, color: T.tinta, overflowY: "auto" }}>
      <div style={{ padding: "14px 16px 40px", maxWidth: 560, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button onClick={onCerrar} aria-label="Volver" style={{ minWidth: 44, minHeight: 44, fontSize: 22 }}>‹</button>
          <div style={{ fontSize: 19, fontWeight: 660 }}>Crédito de la casa</div>
        </div>
        <div style={{ fontSize: 13, color: T.suave, marginTop: 2, lineHeight: 1.45 }}>
          Proyectá la cuota de un Procrear (Hog.Ar o Casa Propia) y usala en tu flujo: cada mes se calcula sola.
        </div>

        <div className="card" style={{ padding: 14, marginTop: 12 }}>
          <div style={{ display: "flex", gap: 10 }}>
            {num("base", "Cuota conocida ($)")}
            <label style={{ display: "block", flex: 1 }}>
              <span style={{ display: "block", fontSize: 12.5, color: T.suave, marginBottom: 4 }}>Se paga en el</span>
              <select value={h.mesBase} onChange={(e) => set("mesBase", e.target.value)} style={{ width: "100%", fontSize: 16 }}>
                {Array.from({ length: 6 }, (_, i) => sumaMes(mesDeHoy(), i - 1)).map((mk) => (
                  <option key={mk} value={mk}>{nombreSueldo(mk)}</option>))}
              </select>
            </label>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
            {num("nroBase", "N° de esa cuota")}
            {num("plazo", "Plazo (cuotas)")}
            {num("tna", "TNA %")}
          </div>
          <div style={{ fontSize: 12.5, color: T.suave, margin: "12px 0 6px" }}>Cómo ajusta</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button className={"chip sm" + (h.modo === "hogar" ? " on" : "")} onClick={() => set("modo", "hogar")}>Hog.Ar (mensual)</button>
            <button className={"chip sm" + (h.modo === "casapropia" ? " on" : "")} onClick={() => set("modo", "casapropia")}>Casa Propia</button>
            {h.modo === "casapropia" && (
              <button className={"chip sm" + (h.semestral ? " on" : "")} onClick={() => set("semestral", !h.semestral)}>Ajusta cada 6 meses</button>
            )}
          </div>
          <div style={{ fontSize: 12, color: T.suave, marginTop: 7, lineHeight: 1.45 }}>
            {h.modo === "hogar"
              ? "Sube lo que suben los salarios (CVS), con tope en inflación (CER) + 2% anual."
              : "Sube lo menor entre la inflación y el 90% de la suba de salarios (promedio de 12 meses)."}
          </div>
        </div>

        <div className="card" style={{ padding: 14, marginTop: 12 }}>
          <div style={{ fontSize: 15, fontWeight: 650 }}>Cómo imaginás los próximos meses</div>
          <div style={{ marginTop: 9, padding: "10px 12px", borderRadius: 12, background: usandoReales ? "#DDEFE4" : "#F1F4EF", fontSize: 13, lineHeight: 1.45 }}>
            {reales == null ? "Buscando los datos reales de inflación y salarios…"
              : !sug ? "No pude traer los datos reales ahora. Podés usar tus estimaciones."
              : (
                <>
                  <b>Datos reales</b> ({h.modo === "casapropia" ? "promedio de 12 meses" : "últimos 3 meses"}):
                  inflación <b className="num">{String(sug.cer).replace(".", ",")}%</b> y salarios <b className="num">{String(sug.cvs).replace(".", ",")}%</b> por mes.
                  <span style={{ display: "block", fontSize: 11.5, color: T.suave, marginTop: 2 }}>
                    Inflación (CER, BCRA) hasta {sug.hastaCer ? sug.hastaCer.slice(5, 7) + "/" + sug.hastaCer.slice(0, 4) : "—"} · salarios (CVS, INDEC) hasta {sug.hastaCvs ? sug.hastaCvs.slice(5, 7) + "/" + sug.hastaCvs.slice(0, 4) : "—"}
                  </span>
                  {usandoReales ? (
                    <span style={{ display: "block", marginTop: 6, fontWeight: 620, color: "#2E5A47" }}>✓ Usando los datos reales: se actualizan solos cada semana.</span>
                  ) : (
                    <button className="chip sm on" style={{ marginTop: 8 }}
                      onClick={() => setH((x) => ({ ...x, cer: sug.cer, cvs: sug.cvs, auto: true }))}>Usar los datos reales</button>
                  )}
                </>
              )}
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 9 }}>
            {ESC_CREDITO.map(([id, n, d, , dv]) => (
              <button key={id} className={"chip sm" + (Math.abs((+h.cvs || 0) - ((+h.cer || 0) + dv)) < 0.001 ? " on" : "")}
                onClick={() => esc(dv)} title={d}>{n}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
            {num("cer", "Inflación por mes %")}
            {num("cvs", "Suba de salarios por mes %")}
          </div>
          <div className="num" style={{ fontSize: 13, marginTop: 9 }}>
            La cuota sube <b>{((c - 1) * 100).toFixed(2).replace(".", ",")}%</b> por mes{h.modo === "casapropia" && h.semestral ? " (se aplica cada 6 meses)" : ""}.
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>{num("ingreso", "Tu ingreso por mes ($)")}</div>
        </div>

        {ok && filas.length > 0 && (
          <>
            <div className="card" style={{ padding: 14, marginTop: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontSize: 15, fontWeight: 650 }}>Cuota vs. inflación</span>
                <span style={{ display: "flex", gap: 6 }}>
                  {[12, 24, 60].map((n) => (
                    <button key={n} className={"chip sm" + (ver === n ? " on" : "")} onClick={() => setVer(n)}>{n}m</button>))}
                </span>
              </div>
              <div style={{ marginTop: 8 }}>{graf}</div>
              <div style={{ display: "flex", gap: 14, fontSize: 12, color: T.suave, marginTop: 4 }}>
                <span><span style={{ color: T.verde, fontWeight: 700 }}>━</span> Tu cuota</span>
                <span><span style={{ color: "#C9822B", fontWeight: 700 }}>┅</span> Inflación acumulada</span>
              </div>
            </div>

            <div className="card" style={{ padding: "6px 0", marginTop: 12, overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, minWidth: 380 }}>
                <thead>
                  <tr style={{ color: T.suave, textAlign: "right" }}>
                    <th style={{ textAlign: "left", padding: "8px 10px", fontWeight: 600 }}>N°</th>
                    <th style={{ textAlign: "left", padding: "8px 4px", fontWeight: 600 }}>Sueldo</th>
                    <th style={{ padding: "8px 4px", fontWeight: 600 }}>Coef.</th>
                    <th style={{ padding: "8px 4px", fontWeight: 600 }}>Cuota</th>
                    <th style={{ padding: "8px 4px", fontWeight: 600 }}>Saldo</th>
                    <th style={{ padding: "8px 10px", fontWeight: 600 }}>% ingreso</th>
                  </tr>
                </thead>
                <tbody>
                  {vis.map((x) => {
                    const ingMes = ingreso ? ingreso * Math.pow(1 + (+h.cvs || 0) / 100, x.k) : 0;
                    return (
                      <tr key={x.k} className="num" style={{ borderTop: `1px solid ${T.linea}`, textAlign: "right" }}>
                        <td style={{ textAlign: "left", padding: "7px 10px" }}>{x.nro}</td>
                        <td style={{ textAlign: "left", padding: "7px 4px" }}>{cortoSueldo(x.mk)}</td>
                        <td style={{ padding: "7px 4px", color: x.coef === 1 ? T.tenue : T.tinta }}>{x.coef.toFixed(4)}</td>
                        <td style={{ padding: "7px 4px", fontWeight: 620 }}>{plata(Math.round(x.cuota))}</td>
                        <td style={{ padding: "7px 4px" }}>{corta(x.saldo)}</td>
                        <td style={{ padding: "7px 10px" }}>{ingMes ? `${((x.cuota / ingMes) * 100).toFixed(1).replace(".", ",")}%` : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div style={{ fontSize: 11.5, color: T.suave, padding: "6px 10px 4px", lineHeight: 1.45 }}>
                El % del ingreso supone que tu sueldo sube lo mismo que los salarios que estimaste.
              </div>
            </div>

            <div className="card" style={{ padding: 14, marginTop: 12 }}>
              <div style={{ fontSize: 15, fontWeight: 650 }}>Usarlo en tu flujo</div>
              {prestamos.length ? (
                <>
                  <div style={{ fontSize: 12.5, color: T.suave, marginTop: 3 }}>¿Cuál de tus préstamos es?</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                    {prestamos.map((m) => (
                      <button key={m.id} className={"chip sm" + (movId === m.id ? " on" : "")} onClick={() => setMovId(m.id)}>{m.detalle}</button>))}
                  </div>
                </>
              ) : (
                <div style={{ fontSize: 12.5, color: T.suave, marginTop: 3 }}>Se va a crear un fijo nuevo: “Crédito de la casa”.</div>
              )}
              <button className="btn" disabled={!ok}
                onClick={() => onAplicar({ ...h, base: +h.base, nroBase: +h.nroBase || 1, plazo: +h.plazo, tna: +h.tna || 0,
                  cer: +h.cer || 0, cvs: +h.cvs || 0, ingreso: +h.ingreso || 0, auto: !!usandoReales,
                  al: usandoReales ? sug.al : (ini.al || null) }, movId)}
                style={{ width: "100%", marginTop: 12, minHeight: 46 }}>
                {yaIdx ? "Actualizar la cuota en mi flujo" : "Que se calcule sola en mi flujo"}
              </button>
              <div style={{ fontSize: 12, color: T.suave, marginTop: 7, lineHeight: 1.45 }}>
                Desde el {nombreSueldo(h.mesBase)} la cuota de cada mes sale de esta tabla. Cuando sepas la cuota real de un mes, ponela acá arriba y se recalcula lo que sigue.
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Mas({ opciones }) {
  return (
    <div style={{ padding: 16, paddingBottom: 30 }}>
      <div style={{ fontSize: 21, fontWeight: 660, letterSpacing: "-0.02em", marginBottom: 12 }}>Más</div>
      {opciones.map((g, k) => (
        <div key={k} className="card" style={{ overflow: "hidden", marginBottom: 12 }}>
          {g.map(([id, titulo, sub, fn], i) => (
            <button key={id} onClick={fn}
              style={{ display: "flex", width: "100%", alignItems: "center", gap: 12, padding: "13px 15px", textAlign: "left",
                       borderTop: i ? `1px solid ${T.linea}` : "none", minHeight: 52 }}>
              {ICONOS[id] && (
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={T.tinta} strokeWidth="1.8"
                     strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONOS[id]} /></svg>
              )}
              <span style={{ flex: 1 }}>
                <span style={{ display: "block", fontSize: 15, fontWeight: 600 }}>{titulo}</span>
                {sub && <span style={{ display: "block", fontSize: 12.5, color: T.suave, marginTop: 1 }}>{sub}</span>}
              </span>
              <span aria-hidden="true" style={{ color: T.tenue, fontSize: 17 }}>›</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
const SEED_VERSION = 6;
const APP_VERSION = "beta 1.0";
// Aplica un paquete de cambios armado afuera (por ejemplo, por Claude al revisar resúmenes).
// Función pura: devuelve cfg y movimientos nuevos, más el registro de cada cambio.
// Ops: editar, terminar, borrar, agregar, ciclo, resumen, ajuste, anotar.
function aplicarCambiosPaquete(cfg, movs, medios, p, fecha) {
  const m = movs.slice();
  const c = { ...cfg, ajustes: { ...(cfg.ajustes || {}) }, resumenes: { ...(cfg.resumenes || {}) },
              anotador: (cfg.anotador || []).slice(),
              medios: (cfg.medios || medios).map((x) => ({ ...x, ciclos: (x.ciclos || []).slice() })) };
  const log = [];
  const anota = (texto, error) => log.push({ fecha, origen: p.origen || "Claude", paquete: p.titulo || "", texto, ...(error ? { error: true } : {}) });
  let ok = 0;
  p.cambios.forEach((o) => {
    const motivo = o.motivo || o.op;
    const i = o.id ? m.findIndex((x) => x.id === o.id) : -1;
    if (["editar", "terminar", "borrar"].includes(o.op) && i < 0) { anota(`No encontré el movimiento ${o.id}: ${motivo}`, true); return; }
    if (o.op === "editar") m[i] = { ...m[i], ...(o.cambios || {}) };
    else if (o.op === "terminar") m[i] = { ...m[i], hasta: o.hasta };
    else if (o.op === "borrar") m.splice(i, 1);
    else if (o.op === "agregar") {
      if (!o.mov || !o.mov.id) { anota(`Movimiento sin id: ${motivo}`, true); return; }
      if (m.some((x) => x.id === o.mov.id)) { anota(`Ya existía ${o.mov.id}, no lo dupliqué: ${motivo}`, true); return; }
      m.push(o.mov);
    } else if (o.op === "ciclo") {
      const md = c.medios.find((x) => x.id === o.medio);
      if (!md) { anota(`No encontré la tarjeta ${o.medio}: ${motivo}`, true); return; }
      const j = md.ciclos.findIndex((x) => x.cierre === o.cierre);
      if (j >= 0) md.ciclos[j] = { cierre: o.cierre, vto: o.vto }; else md.ciclos.push({ cierre: o.cierre, vto: o.vto });
      Object.assign(md, normalizarCiclos(md));
    } else if (o.op === "anotar") {
      // Un gasto para el anotador (pestaña Gastos), igual que si lo cargaras a mano
      const g = o.gasto || {};
      const monto = Math.round((+g.monto || 0) * 100) / 100;
      if (!g.id || !(monto > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(String(g.fecha || ""))) {
        anota(`Gasto incompleto: ${motivo}`, true); return;
      }
      const igual = (x) => x.id === g.id || (x.fecha === g.fecha && Math.round(+x.monto || 0) === Math.round(monto)
        && sinTildes(x.detalle) === sinTildes(g.detalle));
      if (c.anotador.some(igual)) { anota(`Ya estaba anotado, no lo dupliqué: ${motivo}`, true); return; }
      const medio = g.medio || "efectivo";
      const cat = g.categoria || adivinarConAprendido(g.detalle || "", c.anotadorAprende).cat;
      // Lo que salió de la cuenta después del último "Ajustar con el banco" baja el saldo.
      // Lo anterior ya está en ese número.
      const baja = medio === "efectivo" && g.pagadoPor !== "otro" && c.ultimoAjuste && g.fecha > c.ultimoAjuste
        ? Math.round(monto) : 0;
      c.anotador.push({ id: g.id, fecha: g.fecha, monto, detalle: g.detalle || "Gasto", medio, categoria: cat,
        ...(g.categoria ? { catManual: true } : {}),
        ...(+g.cuotas > 1 ? { cuotas: Math.round(+g.cuotas) } : {}),
        ...(g.persona ? { persona: g.persona, pct: isFinite(+g.pct) ? +g.pct : 0.5,
                          pagadoPor: g.pagadoPor === "otro" ? "otro" : "yo" } : {}),
        ...(g.nota ? { nota: g.nota } : {}),
        origen: "paquete", restoCaja: baja });
      if (baja) c.saldoHoy = Math.round((c.saldoHoy || 0) - baja);
    } else if (o.op === "resumen") c.resumenes[o.medio + "|" + o.mes] = true;
    else if (o.op === "ajuste") c.ajustes[o.mes] = { ...(c.ajustes[o.mes] || {}), [o.id]: o.monto };
    else { anota(`No sé hacer "${o.op}": ${motivo}`, true); return; }
    ok++; anota(motivo);
  });
  return { c, m, log, ok };
}

// Un gasto de Gastos (anotador) convertido en movimiento del flujo
function movDeAnotado(g, medios) {
  const id = g.mov || "m" + g.id;
  const otro = g.pagadoPor === "otro";
  // Lo que pagó otra persona va al período en que elegiste devolvérselo (no a su tarjeta)
  const mk = otro
    ? (g.devolverEn && idxMes(g.devolverEn) >= idxMes(periodoDe(g.fecha)) ? g.devolverEn : periodoDe(g.fecha))
    : mesDePago(g.fecha, g.medio || "efectivo", medios);
  const mv = {
    id, tipo: "gasto", detalle: g.detalle, monto: Math.round(+g.monto || 0), moneda: "ARS",
    medio: otro ? "efectivo" : g.medio || "efectivo", cuotas: Math.max(1, +g.cuotas || 1), fecha: g.fecha, mesInicio: mk,
    categoria: g.categoria || "Otros", recurrente: false,
    pagadoPor: otro ? "otro" : "yo",
    ...(g.persona ? { persona: g.persona, pct: pctAlFlujo(g) } : {}),
    ...(g.nota ? { nota: g.nota } : {}), desdeAnotador: g.id,
    ...(!otro && (+g.devPct > 0 || +g.devTope > 0)
      ? { ...(+g.devPct > 0 ? { devPct: +g.devPct } : {}), ...(+g.devTope > 0 ? { devTope: +g.devTope } : {}),
          devDestino: g.devDestino === "tarjeta" && (g.medio || "efectivo") !== "efectivo" ? "tarjeta" : "caja",
          devMes: g.devMes === "siguiente" ? "siguiente" : g.devMes === "mismo" ? "mismo" : undefined } : {}),
  };
  // Efectivo/débito que pusiste vos: ya salió de la caja al anotarlo, entra como pagado
  const yaPagado = (g.medio || "efectivo") === "efectivo" && !otro;
  return { mv, mk, yaPagado };
}

// Pasa gastos del anotador al flujo. Efectivo/débito: entra como gasto YA pagado del período
// (la caja ya bajó al anotarlo). Tarjeta: va a su resumen. Compartidos: generan la cuenta con esa persona.
function liquidarGastos(cfg, movs, medios, ids) {
  const set = new Set(ids);
  const aj = { ...(cfg.ajustes || {}) }, ap = { ...(cfg.aplicados || {}) };
  const nuevos = [];
  const lista = (cfg.anotador || []).map((g) => {
    if (!set.has(g.id) || g.mov) return g;
    const { mv, mk, yaPagado } = movDeAnotado(g, medios);
    nuevos.push(mv);
    if (yaPagado) {
      aj[mk] = { ...(aj[mk] || {}), [mv.id]: 0 };
      ap[mk] = { ...(ap[mk] || {}), [mv.id]: { usd: 0, pesos: 0 } };
    }
    return { ...g, mov: mv.id };
  });
  if (!nuevos.length) return null;
  return { c: { ...cfg, anotador: lista, ajustes: aj, aplicados: ap, desdeMes: null }, m: [...movs, ...nuevos], n: nuevos.length };
}

// Lo compartido (con una persona) que anotás en Gastos va solo al flujo: así aparece enseguida en
// Personas. Si después lo editás o lo borrás en Gastos, el movimiento lo sigue (autoFlujo).
// Si lo cambiás desde el flujo, manda lo del flujo hasta que lo vuelvas a tocar en Gastos (firma).
const firmaAnotado = (g) => JSON.stringify([g.fecha, g.monto, g.detalle, g.medio, g.categoria, g.cuotas, g.persona,
  g.pct, g.pagadoPor, g.devolverEn, g.nota, g.devPct, g.devTope, g.devDestino, g.devMes]);
function sincronizarCompartidos(cfg, movs, medios) {
  const anot = cfg.anotador || [];
  let m = movs, cambio = false;
  const aj = { ...(cfg.ajustes || {}) }, ap = { ...(cfg.aplicados || {}) };
  const sacarMarcas = (id) => {
    Object.keys(aj).forEach((k) => { if (aj[k] && id in aj[k]) { aj[k] = { ...aj[k] }; delete aj[k][id]; } });
    Object.keys(ap).forEach((k) => { if (ap[k] && id in ap[k]) { ap[k] = { ...ap[k] }; delete ap[k][id]; } });
  };
  const ponerMarcas = (id, mk) => {
    aj[mk] = { ...(aj[mk] || {}), [id]: 0 };
    ap[mk] = { ...(ap[mk] || {}), [id]: { usd: 0, pesos: 0 } };
  };
  const lista = anot.map((g) => {
    const vale = g.persona && !g.sinAnotar && +g.monto > 0 && g.fecha;
    if (!g.mov && vale) {
      const { mv, mk, yaPagado } = movDeAnotado(g, medios);
      if (m.some((x) => x.id === mv.id)) return g;
      m = [...m, { ...mv, autoFlujo: true }];
      if (yaPagado) ponerMarcas(mv.id, mk);
      cambio = true;
      return { ...g, mov: mv.id, autoFlujo: true, firma: firmaAnotado(g) };
    }
    if (!g.autoFlujo || !g.mov) return g;
    if (!vale) {
      // Le sacaste la persona: vuelve a ser un gasto suelto de Gastos
      m = m.filter((x) => x.id !== g.mov);
      sacarMarcas(g.mov);
      cambio = true;
      const { mov, autoFlujo, firma, ...resto } = g;
      return resto;
    }
    const f = firmaAnotado(g);
    if (f === g.firma && m.some((x) => x.id === g.mov)) return g;
    const { mv, mk, yaPagado } = movDeAnotado(g, medios);
    const i = m.findIndex((x) => x.id === g.mov);
    m = i >= 0 ? m.map((x, j) => (j === i ? { ...x, ...mv, autoFlujo: true } : x)) : [...m, { ...mv, autoFlujo: true }];
    sacarMarcas(mv.id);
    if (yaPagado) ponerMarcas(mv.id, mk);
    cambio = true;
    return { ...g, firma: f };
  });
  // Borrados en Gastos: se van también del flujo
  const vivos = new Set(lista.map((g) => g.id));
  const huerf = m.filter((x) => x.autoFlujo && x.desdeAnotador && !vivos.has(x.desdeAnotador));
  if (huerf.length) {
    const ids = new Set(huerf.map((x) => x.id));
    m = m.filter((x) => !ids.has(x.id));
    ids.forEach(sacarMarcas);
    cambio = true;
  }
  if (!cambio) return null;
  return { c: { ...cfg, anotador: lista, ajustes: aj, aplicados: ap, desdeMes: null }, m };
}

const CFG_INI = { saldoHoy: 0, reservasUsd: 0, tcAuto: true, tcFuente: 'blue', tcLado: 'compra', tc: 1550, sellos: 0.012, ajuste: 0, horizonte: 6, diaCobro: 28, nombre: '', inversiones: [], resumenes: {}, confirmados: {}, ritmoBase: null, desdeMes: null, ajustes: {}, aplicados: {}, medios: null, revisadas: {}, escenarios: [], simulaciones: [], planes: [], anotador: [] };

export default function App() {
  useEffect(() => seguirViewport(), []);
  const [sesion, setSesion] = useState(undefined);   // undefined = averiguando
  const [perfil, setPerfil] = useState(null);
  const [estado, setEstado] = useState("");
  const [verCuenta, setVerCuenta] = useState(false);
  const [tab, setTab] = useState("hoy");
  const [cfg, setCfgRaw] = useState(CFG_INI);
  // El período de caja depende del día de cobro: lo fijamos en cada render
  fijarPeriodo(cfg);
  const [movs, setMovs] = useState(SEED);
  const [cargando, setCargando] = useState(true);
  const [falloCarga, setFalloCarga] = useState(false);
  const vaciadoPedido = useRef(false);
  const soloLectura = useRef(true);   // hasta confirmar qué hay en la nube, no escribimos nada
  const [editando, setEditando] = useState(null);
  const [verAjustes, setVerAjustes] = useState(false);
  const [verMedios, setVerMedios] = useState(false);
  const [verRapido, setVerRapido] = useState(false);
  const [verImportar, setVerImportar] = useState(false);
  const [verFinanciar, setVerFinanciar] = useState(false);
  const [verReporte, setVerReporte] = useState(false);
  const [verCompartir, setVerCompartir] = useState(false);
  const [undo, setUndo] = useState(null);
  const [simVista, setSimVista] = useState("compra");
  const [abrirEsc, setAbrirEsc] = useState(null);
  const [abrirPlan, setAbrirPlan] = useState(null);
  const [deudas, setDeudas] = useState([]);
  const [perfiles, setPerfiles] = useState({});
  const [cargandoDeudas, setCargandoDeudas] = useState(false);

  // Traemos las deudas al entrar y cada vez que vuelve el foco a la app
  const refrescarDeudas = React.useCallback(async () => {
    if (!sesion || !sesion.user) return;
    setCargandoDeudas(true);
    try {
      const d = await traerDeudas(sesion.user.id);
      setDeudas(d);
      const ids = [...new Set(d.flatMap((x) => [x.acreedor, x.deudor]))]
        .filter((x) => x && x !== sesion.user.id);
      if (ids.length) {
        const { data } = await sb.from("perfiles").select("id, usuario").in("id", ids);
        const m = {}; (data || []).forEach((p) => { m[p.id] = p.usuario; });
        setPerfiles(m);
      }
    } catch (e) { /* la tabla puede no existir todavía */ }
    setCargandoDeudas(false);
  }, [sesion]);

  useEffect(() => { refrescarDeudas(); }, [refrescarDeudas]);
  useEffect(() => {
    const f = () => { if (!document.hidden) refrescarDeudas(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [refrescarDeudas]);

  const pendientes = sesion && sesion.user ? requierenAccion(deudas, sesion.user.id).length : 0;
  // Escenarios e Inversiones son, por ahora, solo para el dueño de la app
  const esDueno = !!(perfil && perfil.usuario === DUENO);
  // Si la cuenta nunca definió medios, dependemos de si trae la semilla o arrancó vacía
  const medios = (cfg.medios && cfg.medios.length) ? cfg.medios
               : (movs.length ? MEDIOS_INI : MEDIOS_NUEVO);

  // Sesion
  useEffect(() => {
    let vivo = true;
    sb.auth.getSession().then(({ data }) => { if (vivo) setSesion(data.session || null); })
      .catch(() => { if (vivo) setSesion(null); });
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setSesion(s || null));
    return () => { vivo = false; if (sub && sub.subscription) sub.subscription.unsubscribe(); };
  }, []);

  const [hayUpdate, setHayUpdate] = useState(false);

  useEffect(() => {
    if (sesion === undefined) return;
    if (sesion === null) { setCargando(false); return; }
    let vivo = true;
    (async () => {
      const uid = sesion.user.id;
      let cfgN = null, movsN = null;
      let leyoBien = false;   // ¿pudimos confirmar QUÉ hay en la nube?
      try {
        const { data, error } = await sb.from("datos").select("cfg, movs").eq("id", uid).maybeSingle();
        if (error) throw error;
        leyoBien = true;                       // la consulta anduvo: sabemos si hay datos o no
        if (data && data.movs && data.movs.length) { cfgN = data.cfg; movsN = data.movs; }
      } catch (e) {
        // No pudimos leer. NO es lo mismo que estar vacío: si asumiéramos eso,
        // el guardado automático borraría los datos reales.
        setFalloCarga(true);
        setCargando(false);
        return;
      }

      if (!movsN) {
        // Cuenta nueva: si habia datos en este navegador, se los llevamos a la nube.
        try {
          const raw = localStorage.getItem("flujo:v2");
          if (raw) { const d = JSON.parse(raw); if (d.movs && d.movs.length) { cfgN = d.cfg; movsN = d.movs; } }
        } catch (e) { /* nada guardado */ }
      }
      // Cuenta nueva de verdad: arranca vacia. La semilla es solo de quien la cargo.
      // Las tarjetas tampoco se heredan: son datos personales de otra persona.
      let nueva = false;
      if (!movsN) { movsN = []; nueva = true; }
      soloLectura.current = false;

      const mk = mesDeHoy();
      fijarPeriodo({ ...CFG_INI, ...(cfgN || {}) });
      const c = { ...CFG_INI, ...(cfgN || {}), desdeMes: null,
                  ajustes: (cfgN && cfgN.ajustes) || {}, aplicados: (cfgN && cfgN.aplicados) || {} };
      if (nueva && !c.medios) c.medios = MEDIOS_NUEVO;

      // Limpieza: si quedo el efecto de un movimiento que ya no existe, lo revertimos.
      // Pasa si se borro el movimiento sin deshacer primero.
      const vivos = new Set(movsN.map((m) => m.id));
      // Las claves auxiliares (dev|xxx) cuelgan del movimiento xxx
      const raiz = (id) => String(id).replace(/^dev\|/, "");
      // Las liquidaciones con personas (per|Nombre) no cuelgan de ningún movimiento
      const vive = (id) => String(id).startsWith("per|") || vivos.has(raiz(id));
      let cajaFix = c.saldoHoy || 0, resFix = c.reservasUsd || 0, huerfanos = 0;
      const apLimpio = {};
      Object.keys(c.aplicados || {}).forEach((k) => {
        const mes = {};
        Object.keys(c.aplicados[k] || {}).forEach((id) => {
          if (vive(id)) mes[id] = c.aplicados[k][id];
          else {
            cajaFix += c.aplicados[k][id].pesos;
            resFix -= c.aplicados[k][id].usd;
            huerfanos++;
          }
        });
        apLimpio[k] = mes;
      });
      if (huerfanos) {
        c.aplicados = apLimpio;
        c.saldoHoy = Math.round(cajaFix);
        c.reservasUsd = Math.max(0, Math.round(resFix * 100) / 100);
      }
      // Ajustes que apuntan a movimientos borrados: sobran
      Object.keys(c.ajustes || {}).forEach((k) => {
        const mes = {};
        Object.keys(c.ajustes[k] || {}).forEach((id) => { if (vive(id)) mes[id] = c.ajustes[k][id]; });
        c.ajustes[k] = mes;
      });
      // Desde acá se arrastra lo que no se salda con cada persona
      if (!c.personasDesde) c.personasDesde = mk;
      // Resúmenes importados que perdieron su marca (bug viejo al importar): la reponemos
      // para que los gastos fijos estimados de esa tarjeta y ese mes no se cuenten dos veces.
      const resum = { ...(c.resumenes || {}) };
      movsN.forEach((m) => {
        if (String(m.id).startsWith("imp") && m.medio && m.mesInicio) resum[m.medio + "|" + m.mesInicio] = true;
      });
      c.resumenes = resum;
      // Recurrentes sin "desde": no cuentan antes del período en que los cargaste
      // (si no, los meses previos aparecían como gasto sin pagar).
      movsN = movsN.map((m) => {
        if (!m.recurrente || m.desde) return m;
        const alta = mesAltaDeId(m.id);
        return alta ? { ...m, desde: alta } : m;
      });
      // Cargos reales del resumen (de este sueldo en adelante) que son un fijo compartido, por ejemplo el
      // seguro de Betty: heredan la persona del fijo. Si no, el mes del resumen la app creía que nadie te debía nada.
      {
        const conPersona = {};
        movsN = movsN.map((m) => {
          if (!m || !String(m.id).startsWith("imp") || m.recurrente || m.persona || m.deFijo || m.moneda === "USD"
            || (m.cuotas || 1) !== 1 || !m.mesInicio || idxMes(m.mesInicio) < idxMes(mk)) return m;
          const f = fijoParecido(movsN, m.medio, m.mesInicio, +m.monto || 0, (m.detalleOrig || "") + " " + (m.detalle || ""));
          if (!f || !f.persona) return m;
          conPersona[m.id] = { persona: f.persona, pct: f.pct };
          return { ...m, persona: f.persona, pct: f.pct, deFijo: f.id, ...(f.detalle ? { detalle: f.detalle } : {}) };
        });
        if (Object.keys(conPersona).length && Array.isArray(c.anotador))
          c.anotador = c.anotador.map((g) => (g.mov && conPersona[g.mov] && !g.persona
            ? { ...g, ...conPersona[g.mov], pagadoPor: "yo" } : g));
      }
      // Gastos que pagó otra persona cargados desde el día de cobro: quedaban en el mes calendario
      // (un período ya cerrado) y no aparecían nunca. Pasan al período que les toca.
      movsN = movsN.map((m) => {
        if (m.pagadoPor !== "otro" || m.recurrente || !m.fecha || !m.mesInicio) return m;
        const f = String(m.fecha).slice(0, 10);
        if (m.mesInicio !== f.slice(0, 7)) return m;
        const p = periodoDe(f);
        return p !== m.mesInicio && idxMes(p) >= idxMes(mk) ? { ...m, mesInicio: p } : m;
      });
      // Ciclos repetidos de las tarjetas: uno por cierre
      if (Array.isArray(c.medios)) c.medios = c.medios.map(normalizarCiclos);
      // Fechas de tarjeta que se perdieron: se rearman para los meses con resumen importado
      if (Array.isArray(c.medios)) c.medios = c.medios.map((m) => completarCiclosPerdidos(m, c.resumenes));
      // Gastos que el anotador trajo del flujo sin marcar: ya están en el flujo, no se liquidan otra vez
      if (Array.isArray(c.anotador)) c.anotador = c.anotador.map((g) =>
        !g.mov && g.origen && vivos.has(g.origen) ? { ...g, mov: g.origen } : g);
      // Período de caja por sueldo: los gastos en efectivo recientes hechos desde el día de cobro
      // pasan al mes siguiente, con lo que ya hayas marcado de ellos (una sola vez).
      if (DIA_CORTE && !c.periodoV1) {
        const lim = new Date(); lim.setDate(lim.getDate() - 45);
        const limISO = lim.toISOString().slice(0, 10);
        movsN = movsN.map((m) => {
          const f = String(m.fecha || "").slice(0, 10);
          if (m.recurrente || (m.medio && m.medio !== "efectivo") || !f || f < limISO) return m;
          if (m.mesInicio !== f.slice(0, 7) || periodoDe(f) === m.mesInicio) return m;
          const de = m.mesInicio, a = periodoDe(f);
          [c.ajustes, c.aplicados].forEach((tabla) => {
            if (tabla && tabla[de] && Object.prototype.hasOwnProperty.call(tabla[de], m.id)) {
              tabla[a] = { ...(tabla[a] || {}), [m.id]: tabla[de][m.id] };
              const resto = { ...tabla[de] }; delete resto[m.id]; tabla[de] = resto;
            }
          });
          return { ...m, mesInicio: a };
        });
        c.periodoV1 = true;
      }
      if (!c.ajustesInit) {
        c.ajustes = { ...c.ajustes,
          [mk]: { ...ajustesEnCero(movsN.filter((m) => String(m.id).startsWith("s")), mk, c.tc),
                  ...(c.ajustes[mk] || {}) } };
        c.ajustesInit = true;
      }
      if (!vivo) return;
      setCfgRaw(c); setMovs(movsN);
      const tieneSemilla = movsN.length > 0 && movsN.some((m) => String(m.id).startsWith("s"));
      if (tieneSemilla && (cfgN && cfgN.seedVersion ? cfgN.seedVersion : 0) < SEED_VERSION) setHayUpdate(true);
      setCargando(false);
      guardarNube(uid, c, movsN);
    })();
    return () => { vivo = false; };
  }, [sesion]);

  // Guardado en la nube, sin atropellarse
  const timer = React.useRef(null);
  const guardarNube = useCallback((uid, c, m) => {
    if (!uid) return;
    if (soloLectura.current) return;          // todavía no sabemos qué hay en la nube
    // Red de seguridad: escribir una lista vacía encima de datos existentes solo
    // puede pasar si el usuario lo pidió explícitamente (vaciar o borrar todo).
    if ((!m || !m.length) && !vaciadoPedido.current) {
      setEstado("error");
      return;
    }
    setEstado("guardando");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const { error } = await sb.from("datos")
          .upsert({ id: uid, cfg: { ...c, seedVersion: SEED_VERSION }, movs: m, actualizado: new Date().toISOString() });
        setEstado(error ? "error" : "guardado");
      } catch (e) { setEstado("error"); }
    }, 700);
  }, []);

  // Perfil
  useEffect(() => {
    if (!sesion) { setPerfil(null); return; }
    sb.from("perfiles").select("usuario, nombre").eq("id", sesion.user.id).maybeSingle()
      .then(({ data }) => setPerfil(data || null)).catch(() => {});
  }, [sesion]);

  // Reemplaza solo los movimientos base (id "s...") y conserva los que cargaste vos ("m...").
  const actualizarBase = () => {
    const mios = movs.filter((m) => !String(m.id).startsWith("s"));
    const n = [...SEED, ...mios];
    const mk = mesDeHoy();
    const c = { ...cfg, ajustesInit: true,
                ajustes: { ...cfg.ajustes,
                           [mk]: { ...ajustesEnCero(SEED, mk, cfg.tc, MEDIOS_INI), ...((cfg.ajustes || {})[mk] || {}) } } };
    if (!n.length) vaciadoPedido.current = true;
    setMovs(n); setCfgRaw(c); persistir(c, n);
    setHayUpdate(false);
  };

  const persistir = useCallback((c, m) => {
    try {
      localStorage.setItem("flujo:v2", JSON.stringify({ cfg: c, movs: m, seedVersion: SEED_VERSION }));
    } catch (e) { /* lleno */ }
    if (sesion) guardarNube(sesion.user.id, c, m);
  }, [sesion, guardarNube]);
  const setCfg = (c) => {
    const limpio = { ...c, desdeMes: null };  // se recalcula siempre desde el mes actual
    setCfgRaw(limpio); persistir(limpio, movs);
  };
  const setM = (m) => { setMovs(m); persistir(cfg, m); };
  const [verCredito, setVerCredito] = useState(false);
  // Crédito de la casa con datos reales: una vez por semana trae CER y salarios y recalcula la cuota
  useEffect(() => {
    const cc = cfg.creditoCasa;
    if (cargando || !cc || !cc.auto) return;
    const dias = cc.al ? (Date.now() - new Date(cc.al + "T12:00:00")) / 86400000 : 99;
    if (dias < 7) return;
    let vivo = true;
    traerIndices().then((d) => {
      const sg = indicesSugeridos(d, cc.modo);
      if (!vivo || !sg) return;
      const hh = { ...cc, cer: sg.cer, cvs: sg.cvs, al: sg.al };
      const m2 = movs.map((m) => (m.indexa && m.indexa.auto ? { ...m, indexa: { ...m.indexa, cer: sg.cer, cvs: sg.cvs, al: sg.al } } : m));
      const c2 = { ...cfg, creditoCasa: hh };
      setMovs(m2); setCfgRaw(c2); persistir(c2, m2);
    });
    return () => { vivo = false; };
  }, [cargando, cfg.creditoCasa && cfg.creditoCasa.al, cfg.creditoCasa && cfg.creditoCasa.auto]);

  // Gastos que llegaron por el Atajo (Siri): se levantan de la bandeja y pasan al anotador
  const cfgRef = useRef(cfg); cfgRef.current = cfg;
  const movsRef = useRef(movs); movsRef.current = movs;
  const traerBandeja = useCallback(async () => {
    if (!sesion || !sesion.user) return "No hay sesión iniciada.";
    if (cargando) return "Todavía estoy cargando tus datos, probá en unos segundos.";
    try {
      const { data, error } = await sb.from("bandeja").select("id, texto, creado").order("creado");
      if (error) return "Error al leer la bandeja: " + (error.message || JSON.stringify(error));
      if (!data || !data.length) return "La bandeja está vacía: no hay nada nuevo de Siri.";
      const c0 = cfgRef.current;
      // Lo que ya trajimos queda anotado en cfg.bandejaVista. La fila se borra de la nube recién
      // a los 3 días: si otra pestaña pisó los datos y el gasto se perdió, se vuelve a traer.
      const vistas = new Set((c0.bandejaVista || []).map(Number));
      const meds = c0.medios || MEDIOS_NUEVO;
      const pers = [...new Set([...movsRef.current.filter((m) => m.persona).map((m) => m.persona),
                                ...(c0.anotador || []).filter((g) => g.persona).map((g) => g.persona)])];
      let lista = (c0.anotador || []).slice(), saldo = c0.saldoHoy || 0, apr = c0.anotadorAprende || {};
      const tarjMP = { ...(c0.mpTarjetas || {}) };
      const nuevos = [], viejos = [];
      const hace3 = Date.now() - 3 * 86400000;
      data.forEach((r) => {
        if (vistas.has(Number(r.id)) || lista.some((g) => g.bandeja === r.id)) {
          if (new Date(r.creado).getTime() < hace3) viejos.push(r.id);
          return;
        }
        nuevos.push(r.id);
        const d = new Date(r.creado);
        const f = isNaN(d.getTime()) ? hoyISO() : isoDe(d);
        const compro = esComprobante(r.texto);
        const g = compro ? interpretarComprobante(r.texto, meds, c0.mpTarjetas || {}, apr, f) : interpretarGasto(r.texto, meds, apr, pers, f);
        if (!g) return;
        // Un pago en efectivo/dinero disponible baja el saldo solo si es posterior al último ajuste con el banco
        const resto = g.medio === "efectivo" && g.pagadoPor !== "otro" && !g.sinMedio
          && (!compro || (c0.ultimoAjuste && g.fecha > c0.ultimoAjuste)) ? g.monto : 0;
        lista.push({ id: "a" + r.id + "_" + Date.now(), ...g, origen: compro ? "comprobante" : "siri", bandeja: r.id, textoOriginal: r.texto, restoCaja: resto });
        saldo -= resto;
        apr = aprender(apr, g.detalle, g.categoria);
        // Si el comprobante dice qué tarjeta es (····4180 → ICBC), la recordamos para los próximos
        if (compro && g.tarjeta && !g.sinMedio && g.medio !== "efectivo" && !tarjMP[g.tarjeta] && /mercado ?pago/i.test(r.texto)) tarjMP[g.tarjeta] = g.medio;
      });
      if (viejos.length) await sb.from("bandeja").delete().in("id", viejos);
      if (!nuevos.length) return "No hay nada nuevo de Siri (lo último ya está en Gastos).";
      const c = { ...c0, anotador: lista, saldoHoy: Math.round(saldo), anotadorAprende: apr, desdeMes: null, mpTarjetas: tarjMP,
                  bandejaVista: [...vistas, ...nuevos.map(Number)].slice(-300) };
      setCfgRaw(c); persistir(c, movsRef.current);
      const n = lista.length - (c0.anotador || []).length;
      return `Traje ${n} ${n === 1 ? "gasto" : "gastos"} de Siri.`;
    } catch (e) { return "Error: " + (e && e.message ? e.message : String(e)); }
  }, [sesion, cargando, persistir]);
  useEffect(() => { traerBandeja(); }, [traerBandeja]);
  useEffect(() => {
    const f = () => { if (!document.hidden) traerBandeja(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [traerBandeja]);


  // Paquete de cambios armado afuera (por ejemplo, por Claude al revisar resúmenes).
  // Cada cambio se aplica por id y queda en cfg.registro; el paquete no se puede aplicar dos veces.
  const aplicarPaquete = (p) => {
    if (!p || !Array.isArray(p.cambios)) return "Paquete inválido.";
    if (p.id && (cfg.paquetes || []).includes(p.id)) return "Este paquete ya estaba aplicado.";
    const fecha = new Date().toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
    const r = aplicarCambiosPaquete(cfg, movs, medios, p, fecha);
    marcarUndo("el paquete " + (p.titulo || "de cambios"));
    const c = { ...r.c, registro: [...(cfg.registro || []), ...r.log].slice(-500),
                paquetes: p.id ? [...(cfg.paquetes || []), p.id] : (cfg.paquetes || []), desdeMes: null };
    setMovs(r.m); setCfgRaw(c); persistir(c, r.m);
    const err = r.log.filter((x) => x.error).length;
    return `Listo: ${r.ok} cambios aplicados${err ? `, ${err} con aviso (miralos en el registro)` : ""}. Si algo no te gusta, tocá Deshacer en Hoy.`;
  };

  // Pasa gastos del anotador al flujo. Efectivo/débito: entra como gasto YA pagado del período
  // (la caja ya bajó al anotarlo). Tarjeta: va a su resumen. Compartidos: generan la cuenta con esa persona.
  const liquidarAnotador = (ids) => {
    const r = liquidarGastos(cfg, movs, medios, ids);
    if (!r) return;
    marcarUndo("la liquidación de " + r.n + " gastos");
    setMovs(r.m); setCfgRaw(r.c); persistir(r.c, r.m);
  };

  // Lo compartido que anotás en Gastos pasa solo al flujo (y a Personas), y se mantiene al día
  // si lo editás o lo borrás desde Gastos.
  useEffect(() => {
    if (cargando || soloLectura.current) return;
    const r = sincronizarCompartidos(cfg, movs, medios);
    if (!r) return;
    setMovs(r.m); setCfgRaw(r.c); persistir(r.c, r.m);
  }, [cfg, movs, medios, cargando, persistir]);

  // Foto del estado anterior. Una sola: alcanza para arrepentirse del último toque.
  const marcarUndo = (que) => setUndo({ cfg, movs, que });
  const deshacer = () => {
    if (!undo) return;
    if (!undo.movs.length) vaciadoPedido.current = true;
    setCfgRaw(undo.cfg); setMovs(undo.movs); persistir(undo.cfg, undo.movs);
    setUndo(null); setEditando(null);
  };

  const guardarMov = (mv) => {
    const existe = movs.some((x) => x.id === mv.id);
    marcarUndo((existe ? "la edición de " : "la carga de ") + (mv.detalle || "un movimiento"));
    setM(existe ? movs.map((x) => (x.id === mv.id ? mv : x)) : [mv, ...movs]);
    setEditando(null);
  };
  const borrarVarios = (idsBase) => {
    marcarUndo(idsBase.length === 1
      ? "el borrado de " + ((movs.find((x) => x.id === idsBase[0]) || {}).detalle || "un movimiento")
      : `el borrado de ${idsBase.length} movimientos`);
    // Al borrar un gasto se va también la marca de su reintegro
    const ids = [...idsBase, ...idsBase.map((x) => "dev|" + x)];
    // Al borrar hay que revertir lo que ese movimiento ya habia movido y limpiar sus ajustes,
    // si no quedan reservas o saldo fantasma.
    const a = { ...(cfg.ajustes || {}) };
    const ap = { ...(cfg.aplicados || {}) };
    let caja = cfg.saldoHoy || 0;
    let res = cfg.reservasUsd || 0;
    Object.keys(ap).forEach((mk) => {
      const mes = { ...ap[mk] };
      ids.forEach((id) => {
        if (mes[id]) { caja += mes[id].pesos; res -= mes[id].usd; delete mes[id]; }
      });
      ap[mk] = mes;
    });
    Object.keys(a).forEach((mk) => {
      const mes = { ...a[mk] };
      ids.forEach((id) => { delete mes[id]; });
      a[mk] = mes;
    });
    const c = { ...cfg, ajustes: a, aplicados: ap,
                saldoHoy: Math.round(caja), reservasUsd: Math.max(0, Math.round(res * 100) / 100) };
    const n = movs.filter((x) => !idsBase.includes(x.id));
    // Si no queda ningun movimiento, las tarjetas tampoco tienen por que sobrevivir
    if (!n.length && !cfg.medios) c.medios = MEDIOS_NUEVO;
    if (!n.length) vaciadoPedido.current = true;
    setCfgRaw(c); setMovs(n); persistir(c, n);
    setEditando(null);
  };
  const guardarMedios = (lista) => {
    // Nunca dejamos la app sin medios de pago
    const l = (lista.length ? lista : MEDIOS_NUEVO).map(normalizarCiclos);
    setCfg({ ...cfg, medios: l });
  };
  // Vaciar deja la cuenta como recién creada: sin movimientos, sin tarjetas, sin saldo.
  // NUNCA vuelve a cargar la semilla: esos son los datos de una persona, no un ejemplo.
  const reiniciar = () => {
    const c = { ...CFG_INI, tc: cfg.tc, horizonte: cfg.horizonte, diaCobro: cfg.diaCobro,
                nombre: cfg.nombre, medios: MEDIOS_NUEVO, ajustesInit: true };
    vaciadoPedido.current = true;
    setMovs([]); setCfgRaw(c); persistir(c, []); setVerAjustes(false);
  };
  // Para probar la app sin cargar nada a mano
  const cargarEjemplo = () => {
    const mk = mesDeHoy();
    const c = { ...CFG_INI, tc: cfg.tc, horizonte: cfg.horizonte, medios: MEDIOS_INI,
                ajustesInit: true, ajustes: { [mk]: ajustesEnCero(SEED, mk, cfg.tc, MEDIOS_INI) } };
    setMovs(SEED); setCfgRaw(c); persistir(c, SEED); setVerAjustes(false);
  };
  const importar = (d) => {
    const c = { ...CFG_INI, ...(d.cfg || {}) };
    setMovs(d.movs); setCfgRaw(c); persistir(c, d.movs); setVerAjustes(false);
  };
  // monto = null borra el ajuste y vuelve al estimado
  // monto = null borra el ajuste.
  // Para compras de dolares ya hechas guardamos EXACTAMENTE lo que movimos, asi deshacer es exacto
  // y nunca se aplica dos veces.
  // Poner el importe real de un recurrente lo da por CONFIRMADO: ya no es estimación.
  const confirmar = (mk, id, si) => {
    const c = { ...(cfg.confirmados || {}) };
    c[mk] = { ...(c[mk] || {}) };
    if (si) c[mk][id] = true; else delete c[mk][id];
    return c;
  };
  const ajustar = (mk, id, monto, mover) => {
    const base = String(id).replace(/^dev\|/, "");
    const nom = (movs.find((x) => x.id === base) || {}).detalle || "un movimiento";
    marcarUndo("el cambio en " + nom);
    const a = { ...(cfg.ajustes || {}) };
    const delMes = { ...(a[mk] || {}) };
    if (monto === null) delete delMes[id];
    else delMes[id] = monto;
    a[mk] = delMes;

    const ap = { ...(cfg.aplicados || {}) };
    const apMes = { ...(ap[mk] || {}) };
    let caja = cfg.saldoHoy || 0;
    let res = cfg.reservasUsd || 0;

    if (mover && !apMes[id]) {
      // Aplicar: sale de la caja, entra a reservas
      caja -= mover.pesos; res += mover.usd;
      apMes[id] = { usd: mover.usd, pesos: mover.pesos };
    } else if (!mover && apMes[id]) {
      // Deshacer: revertimos exactamente lo mismo que aplicamos
      caja += apMes[id].pesos; res -= apMes[id].usd;
      delete apMes[id];
    }
    ap[mk] = apMes;

    setCfg({ ...cfg, ajustes: a, aplicados: ap,
             // Poner el importe real deja de ser una estimación
             confirmados: confirmar(mk, id, monto !== null),
             saldoHoy: Math.round(caja),
             reservasUsd: Math.max(0, Math.round(res * 100) / 100) });
  };

  // Marca como pagados varios gastos de una vez (el resumen entero de una tarjeta).
  // Cada uno queda ajustado en 0 y aplicado, así que la caja baja UNA sola vez y se puede deshacer.
  const pagarVarios = (mk, lista, nombre) => {
    const ap = { ...(cfg.aplicados || {}) };
    const apMes = { ...(ap[mk] || {}) };
    const a = { ...(cfg.ajustes || {}) };
    const delMes = { ...(a[mk] || {}) };
    const conf = { ...(cfg.confirmados || {}) };
    conf[mk] = { ...(conf[mk] || {}) };
    let caja = cfg.saldoHoy || 0;
    let n = 0;
    lista.forEach(({ id, pesos }) => {
      if (apMes[id] || !(pesos > 0)) return;
      delMes[id] = 0; apMes[id] = { usd: 0, pesos: Math.round(pesos) };
      conf[mk][id] = true; caja -= Math.round(pesos); n++;
    });
    if (!n) return;
    marcarUndo("el pago del resumen " + (nombre || ""));
    a[mk] = delMes; ap[mk] = apMes;
    setCfg({ ...cfg, ajustes: a, aplicados: ap, confirmados: conf, saldoHoy: Math.round(caja) });
  };

  // Lo contrario de pagarVarios: vuelve a "falta pagar" y devuelve a la caja lo que se había descontado
  const desmarcarVarios = (mk, ids, nombre) => {
    const ap = { ...(cfg.aplicados || {}) }, apMes = { ...(ap[mk] || {}) };
    const a = { ...(cfg.ajustes || {}) }, delMes = { ...(a[mk] || {}) };
    const conf = { ...(cfg.confirmados || {}) }, confMes = { ...(conf[mk] || {}) };
    let caja = cfg.saldoHoy || 0, n = 0;
    ids.forEach((id) => {
      if (!(id in delMes) && !apMes[id]) return;
      if (apMes[id]) caja += Math.round(apMes[id].pesos || 0);
      delete delMes[id]; delete apMes[id]; delete confMes[id]; n++;
    });
    if (!n) return;
    marcarUndo("el resumen " + (nombre || "") + " desmarcado");
    a[mk] = delMes; ap[mk] = apMes; conf[mk] = confMes;
    setCfg({ ...cfg, ajustes: a, aplicados: ap, confirmados: conf, saldoHoy: Math.round(caja) });
  };

  // Registrar que una persona te pasó plata (+) o que se la pasaste vos (−).
  // total = lo liquidado ESE mes con esa persona, acumulado. null = deshacer.
  const liquidar = (mk, persona, total) => {
    const id = "per|" + persona;
    marcarUndo("lo registrado con " + persona);
    const a = { ...(cfg.ajustes || {}) };
    const delMes = { ...(a[mk] || {}) };
    const ap = { ...(cfg.aplicados || {}) };
    const apMes = { ...(ap[mk] || {}) };
    let caja = cfg.saldoHoy || 0;
    // Primero se revierte lo que ya estaba registrado, así nunca se cuenta dos veces
    if (apMes[id]) { caja += apMes[id].pesos; delete apMes[id]; }
    if (!total) delete delMes[id];
    else {
      delMes[id] = Math.round(total);
      // Te lo pasaron: entra a la caja. Se lo pasaste: sale.
      apMes[id] = { usd: 0, pesos: -Math.round(total) };
      caja += Math.round(total);
    }
    a[mk] = delMes; ap[mk] = apMes;
    setCfg({ ...cfg, ajustes: a, aplicados: ap, saldoHoy: Math.round(caja),
             personasDesde: cfg.personasDesde || mesDeHoy() });
  };

  const { coti, estado: estadoCoti, refrescar } = useCotizacion(cfg.tcFuente || "blue", !!cfg.tcAuto);
  const tcVivo = cfg.tcAuto && coti && coti.fuente === (cfg.tcFuente || "blue")
    ? (cfg.tcLado === "venta" ? coti.venta : coti.compra) : null;
  const cfgTC = tcVivo ? { ...cfg, tc: tcVivo } : cfg;
  const desde = cfg.desdeMes || mesDeHoy();
  const filas = useMemo(
    () => proyectar({ ...cfgTC, desdeMes: desde }, movs, medios, Math.max(12, cfg.horizonte || 1), null),
    [cfgTC, movs, medios, desde, cfg.horizonte]
  );

  // Meses ya cerrados: se calculan igual, pero sin saldo porque solo conocemos el de hoy.
  const historial = useMemo(() => {
    const n = 6;
    return proyectar({ ...cfgTC, saldoHoy: 0, desdeMes: sumaMes(desde, -n) }, movs, medios, n, null);
  }, [cfgTC, movs, medios, desde]);

  // Tarjetas cuyo ultimo ciclo real ya cerro: hay que pedir el proximo.
  const sinActualizar = useMemo(() => tarjetasSinActualizar(medios, hoyISO()), [medios]);
  const estimados = useMemo(() => ciclosEstimados(medios), [medios]);
  const [postergado, setPostergado] = useState(false);
  const personas = useMemo(() => [...new Set(movs.filter((m) => m.persona).map((m) => m.persona))], [movs]);

  // Si no pudimos leer, mostramos un error. Mostrar una cuenta vacía sería peor:
  // el usuario cree que perdió todo y la app termina guardando ese vacío.
  if (falloCarga) return (
    <div className="bz" style={{ minHeight: "100vh", background: T.papel, padding: 26,
          display: "flex", flexDirection: "column", justifyContent: "center" }}>
      <div style={{ fontSize: 21, fontWeight: 660, letterSpacing: "-0.02em", marginBottom: 10 }}>
        No pude leer tus datos
      </div>
      <div style={{ fontSize: 14, color: T.suave, lineHeight: 1.6 }}>
        Hubo un problema al conectarme. <b>Tus datos están a salvo</b>: prefiero no mostrarte nada
        antes que mostrarte una cuenta vacía que no es la tuya.
      </div>
      <button className="btn" style={{ marginTop: 24 }}
        onClick={() => window.location.reload()}>Reintentar</button>
    </div>
  );

  if (sesion === undefined || (sesion && cargando))
    return <div className="bz" style={{ padding: 40, textAlign: "center", color: T.suave }}><style>{CSS}</style>Cargando…</div>;
  if (sesion === null) return <Acceso />;

  return (
    <div className="bz" style={{ maxWidth: 470, margin: "0 auto", paddingBottom: 96 }}>
      <style>{CSS}</style>

      {hayUpdate && (
        <div style={{ background: T.ambarBg, padding: "13px 16px", borderBottom: `1px solid ${T.linea}` }}>
          <div style={{ fontSize: 13.5, lineHeight: 1.55 }}>
            Hay datos base nuevos para cargar. Se reemplazan los movimientos originales y se conserva
            todo lo que agregaste vos.
          </div>
          <div style={{ display: "flex", gap: 9, marginTop: 11 }}>
            <button
              onClick={actualizarBase}
              style={{ padding: "9px 15px", borderRadius: 9, background: T.tinta, color: "#fff",
                       fontSize: 13.5, fontWeight: 600 }}
            >
              Actualizar
            </button>
            <button
              onClick={() => setHayUpdate(false)}
              style={{ padding: "9px 15px", fontSize: 13.5, color: T.suave }}
            >
              Ahora no
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
                    padding: "12px 16px 0" }}>
        <span style={{ fontSize: 15, fontWeight: 680, letterSpacing: "-0.01em" }}>Bancame</span>
        <button onClick={() => setVerCuenta(true)}
          style={{ fontSize: 13, color: T.ambar, fontWeight: 600 }}>
          @{perfil ? perfil.usuario : "…"}
        </button>
      </div>

      {tab === "hoy" && (
        <Hoy
          cfg={{ ...cfgTC, desdeMes: desde }} setCfg={setCfg} filas={filas} medios={medios} movs={movs}
          onAbrirAjustes={() => setVerAjustes(true)} onAjustar={ajustar} onPagarVarios={pagarVarios} onDesmarcar={desmarcarVarios} onLiquidar={liquidar}
          onGuardarMov={guardarMov} onEditarMov={(mv) => setEditando(mv)}
          coti={coti} estadoCoti={estadoCoti} onRefrescar={refrescar} tcVivo={tcVivo}
          historial={historial} cerradas={[]} estimados={estimados}
          invertido={(() => {
            const b = resumenInversiones(cfg.inversiones, cfgTC.tc);
            const usd = (+cfg.reservasUsd || 0) * cfgTC.tc;
            return { ...b, total: b.total + usd,
                     porTipo: usd > 0 ? { Dólares: usd, ...b.porTipo } : b.porTipo };
          })()}
          onVerInvertido={() => setTab("inv")}
          onVerGastos={() => setTab("anot")}
          onAbrirImportar={() => setVerImportar(true)}
          onFinanciar={() => setVerFinanciar(true)}
          pendientesDeuda={pendientes}
          onVerPersonas={() => setTab("rep")}
          undo={undo} onDeshacer={deshacer}
          escenariosCard={esDueno && ((cfg.escenarios || []).some((e) => e.activo !== false) ||
                                      (cfg.planes || []).some((p) => p.activo !== false)) ? (
            <>
              <TarjetaEscenarios cfg={cfgTC} movs={movs} medios={medios}
                onVer={(id) => { setSimVista("esc"); setAbrirEsc(id); setTab("sim"); }} />
              <TarjetaPlanes cfg={cfgTC} movs={movs} filas={filas}
                onVer={(id) => { setSimVista("plan"); setAbrirPlan(id); setTab("sim"); }} />
            </>
          ) : null}
          onConfirmarAuto={(mk, ids) => {
            marcarUndo(ids.length === 1
              ? "la confirmación de " + ((movs.find((x) => x.id === ids[0]) || {}).detalle || "un gasto")
              : `la confirmación de ${ids.length} gastos`);
            const c = { ...(cfg.confirmados || {}) };
            c[mk] = { ...(c[mk] || {}) };
            ids.forEach((id) => { c[mk][id] = true; });
            setCfg({ ...cfg, confirmados: c });
          }}
          onAbrirMedios={() => setVerMedios(true)}
          revisadas={cfg.revisadas || {}}
          onRevisar={(clave) => setCfg({ ...cfg, revisadas: { ...(cfg.revisadas || {}), [clave]: true } })}
        />
      )}
      {tab === "anot" && <Anotador cfg={cfgTC} onLiquidar={liquidarAnotador} sesion={sesion} onTraerSiri={traerBandeja} filas={filas}
        onEditarMov={(mv) => setEditando(mv)}
                              setCfg={(c) => setCfg({ ...cfg, anotador: c.anotador,
                                anotadorAprende: c.anotadorAprende || cfg.anotadorAprende,
                                saldoHoy: c.saldoHoy != null ? c.saldoHoy : cfg.saldoHoy,
                                ultimoAjuste: c.ultimoAjuste || cfg.ultimoAjuste,
                                mpVistos: c.mpVistos || cfg.mpVistos,
                                mpTarjetas: c.mpTarjetas || cfg.mpTarjetas,
                                presupuestos: Array.isArray(c.presupuestos) ? c.presupuestos : cfg.presupuestos })}
                              medios={medios} movs={movs} onVerMovs={() => setTab("movs")} />}
      {tab === "movs" && (
        <div>
          <button onClick={() => setTab("anot")}
            style={{ padding: "14px 16px 0", fontSize: 14, color: T.ambar, fontWeight: 600 }}>‹ Mis gastos</button>
          <Movimientos movs={movs} medios={medios} cfg={cfgTC} onEditar={setEditando} onBorrarVarios={borrarVarios} />
        </div>
      )}
      {tab === "sim" && (
        <SimularWrap cfg={cfgTC} setCfg={setCfg} cfgVista={{ ...cfgTC, desdeMes: desde }}
          movs={movs} medios={medios} esDueno={esDueno}
          vista={simVista} setVista={setSimVista}
          abrirEsc={abrirEsc} onAbierto={() => setAbrirEsc(null)}
          abrirPlan={abrirPlan} onPlanAbierto={() => setAbrirPlan(null)} />
      )}
      {tab === "inv" && <Invertido cfg={cfg} setCfg={setCfg} tc={cfgTC.tc} />}
      {verCredito && (
        <CreditoCasa cfg={cfg} movs={movs} onCerrar={() => setVerCredito(false)}
          onAplicar={(hh, id) => {
            const nuevo = !movs.some((m) => m.id === id);
            const mv = { id: nuevo ? "m" + Date.now() : id, tipo: "gasto", recurrente: true, medio: "efectivo", moneda: "ARS",
                         categoria: "Préstamos", detalle: "Crédito de la casa", pagadoPor: "yo", auto: true };
            const m2 = nuevo ? [...movs, { ...mv, monto: hh.base, indexa: hh }]
              : movs.map((m) => (m.id === id ? { ...m, monto: hh.base, indexa: hh } : m));
            const c2 = { ...cfg, creditoCasa: hh };
            setMovs(m2); setCfgRaw(c2); persistir(c2, m2);
            setVerCredito(false);
          }} />
      )}
      {tab === "mas" && (
        <Mas opciones={[
          [["inv", "Invierto", "Plazos fijos, dólares, FCI", () => setTab("inv")],
           ["sim", "Simular", "Escenarios: ¿qué pasa si…?", () => setTab("sim")]],
          [["movs", "Todos los movimientos", "Fijos, cuotas e ingresos cargados", () => setTab("movs")],
           ["tarj", "Mis medios de pago", "Tarjetas, cierres y vencimientos", () => setVerMedios(true)],
           ["imp", "Importar un resumen", "PDF de la tarjeta", () => setVerImportar(true)],
           ["fin", "Financiar una compra", "Cuotas, tasas y qué conviene", () => setVerFinanciar(true)],
           ["casa", "Crédito de la casa", "Cuota Procrear por Hog.Ar o Casa Propia", () => setVerCredito(true)]],
          [["aj", "Ajustes", "Día de cobro, letra grande, paquetes, backup", () => setVerAjustes(true)],
           ["cta", "Mi cuenta", perfil ? "@" + perfil.usuario : "", () => setVerCuenta(true)]],
        ]} />
      )}
      {tab === "rep" && (
        <PersonasNube sesion={sesion} deudas={deudas} perfiles={perfiles}
          cargando={cargandoDeudas} onActualizar={refrescarDeudas}
          onCompartir={() => setVerCompartir(true)} />
      )}

      {tab !== "anot" && <button
        onClick={() => setVerRapido(true)}
        style={{
          position: "fixed", right: 18, bottom: 84, width: 54, height: 54, borderRadius: 27,
          background: T.tinta, color: "#fff", fontSize: 28, fontWeight: 300, zIndex: 20,
          boxShadow: "0 3px 14px rgba(18,49,43,.28)", lineHeight: 1,
        }}
        aria-label="Agregar movimiento"
      >+</button>}

      <nav style={{
        position: "fixed", bottom: 0, left: 0, right: 0, maxWidth: 470, margin: "0 auto",
        display: "grid", gridTemplateColumns: `repeat(${TABS.length},1fr)`, background: T.card,
        borderTop: `1px solid ${T.linea}`, zIndex: 30,
        backdropFilter: "saturate(1.2) blur(8px)",
        paddingBottom: "env(safe-area-inset-bottom, 6px)",
      }}>
        {TABS.map(([id, n]) => {
          const on = tab === id || (id === "anot" && tab === "movs") || (id === "mas" && (tab === "inv" || tab === "sim"));
          return (
            <button key={id} onClick={() => setTab(id)}
              aria-label={n} aria-current={on ? "page" : undefined}
              style={{ padding: "9px 2px 8px", display: "flex", flexDirection: "column",
                       alignItems: "center", gap: 3, color: on ? T.tinta : T.tenue }}>
              <span style={{ position: "relative", lineHeight: 0 }}>
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" strokeWidth={on ? 2.1 : 1.7}
                     strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={ICONOS[id]} />
                </svg>
                {id === "rep" && pendientes > 0 && (
                  <span aria-label={`${pendientes} para responder`}
                    style={{ position: "absolute", top: -4, right: -7, minWidth: 15, height: 15,
                             padding: "0 4px", borderRadius: 99, background: T.rojo, color: "#fff",
                             fontSize: 9.5, fontWeight: 700, display: "flex",
                             alignItems: "center", justifyContent: "center" }}>
                    {pendientes}
                  </span>
                )}
              </span>
              <span style={{ fontSize: 10, fontWeight: on ? 640 : 480, letterSpacing: "-0.01em",
                             whiteSpace: "nowrap" }}>{n}</span>
            </button>
          );
        })}
      </nav>

      {editando && (
        <FormMov
          inicial={editando} medios={medios} personas={personas}
          movs={movs} cfg={cfgTC} tcRef={cfgTC.tc}
          disponible={filas[0] && filas[0].mk === mesDeHoy()
            ? cfg.saldoHoy - (filas[0].egresos - filas[0].ingresos) - porConfirmarDe(filas[0]).total : cfg.saldoHoy}
          onGuardar={guardarMov} onBorrar={(id) => borrarVarios([id])} onCerrar={() => setEditando(null)}
        />
      )}
      {sinActualizar.length > 0 && !postergado && (
        <ActualizarCiclos
          pendientes={sinActualizar} medios={medios}
          onGuardar={guardarMedios} onPostergar={() => setPostergado(true)}
        />
      )}
      {verCompartir && (
        <Compartir sesion={sesion} medios={medios}
          onListo={(m) => { setM([...movs, m]); refrescarDeudas(); }}
          onCerrar={() => setVerCompartir(false)} />
      )}
      {verReporte && (
        <Reportar sesion={sesion} cfg={cfg} movs={movs} medios={medios} tab={tab}
          onCerrar={() => setVerReporte(false)} />
      )}
      {verFinanciar && (
        <Financiar medios={medios} cfg={cfg} onCerrar={() => setVerFinanciar(false)} />
      )}
      {verImportar && (
        <ImportarResumen
          medios={medios} movs={movs} anotador={cfg.anotador || []} aprendido={cfg.anotadorAprende || {}}
          resumenes={cfg.resumenes || {}} tc={cfgTC.tc || cfg.tc || 0}
          onImportar={(datos) => {
            marcarUndo("la importación del resumen");
            // Todo en UN solo cambio de configuración: si se guardan por separado, el segundo pisa al primero
            const r = aplicarResumenImportado(cfg, movs, medios, datos);
            // Movimientos y configuración se guardan JUNTOS. Antes setCfg guardaba la config nueva con los
            // movimientos viejos: en pantalla se veía bien, pero al recargar se perdían las compras importadas.
            const limpio = { ...r.cfg, desdeMes: null };
            setMovs(r.movs); setCfgRaw(limpio); persistir(limpio, r.movs);
          }}
          onCerrar={() => setVerImportar(false)} />
      )}
      {verRapido && (
        <Rapido medios={medios} movs={movs} cfg={cfgTC}
          onGuardar={(m) => { marcarUndo("la carga de " + (m.detalle || "un gasto")); setM([...movs, m]); }}
          onDetallado={() => { setVerRapido(false); setEditando({}); }}
          onImportar={() => { setVerRapido(false); setVerImportar(true); }}
          onCerrar={() => setVerRapido(false)} />
      )}
      {verMedios && (
        <Medios medios={medios} movs={movs} onGuardar={guardarMedios} onCerrar={() => setVerMedios(false)} />
      )}
      {verCuenta && (
        <Cuenta
          perfil={perfil} estado={estado} onCerrar={() => setVerCuenta(false)}
          onSalir={async () => { await sb.auth.signOut(); setVerCuenta(false); }}
        />
      )}
      {verAjustes && (
        <Ajustes
          cfg={cfg} setCfg={setCfg} medios={medios} movs={movs}
          onBorrarVarios={borrarVarios} onReiniciar={reiniciar} onImportar={importar}
          onCargarEjemplo={cargarEjemplo}
          onAbrirMedios={() => { setVerAjustes(false); setVerMedios(true); }}
          onAbrirImportar={() => { setVerAjustes(false); setVerImportar(true); }}
          onReportar={() => { setVerAjustes(false); setVerReporte(true); }}
          onAplicarCambios={aplicarPaquete}
          onCerrar={() => setVerAjustes(false)}
        />
      )}
    </div>
  );
}