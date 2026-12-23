// Índices públicos para el crédito de la casa: CER (inflación, BCRA) y CVS (salarios, INDEC).
// SOLO LECTURA, datos públicos de la API de Series de Tiempo de datos.gob.ar. No usa claves.
//
// GET /api/indices → { ok, cer: [{mes, var}], cvs: [{mes, var}], fuente }
//   mes: "YYYY-MM" (fin de mes), var: variación mensual en % (2.5 = 2,5%)

const API = "https://apis.datos.gob.ar/series/api";

// Busca la serie por nombre (así no dependemos de un id que puede cambiar)
async function buscarSerie(q, filtro) {
  const r = await fetch(`${API}/search/?q=${encodeURIComponent(q)}&limit=25`);
  if (!r.ok) throw new Error("search " + r.status);
  const j = await r.json();
  const lista = (j.data || []).map((x) => x.field || x).filter(Boolean);
  const ok = lista.filter((f) => filtro(`${f.title || ""} ${f.description || ""} ${f.id || ""}`.toLowerCase(), f));
  ok.sort((a, b) => String(b.time_index_end || "").localeCompare(String(a.time_index_end || "")));
  return ok[0] ? ok[0].id : null;
}

async function variacionesMensuales(id) {
  const url = `${API}/series/?ids=${encodeURIComponent(id)}&collapse=month&collapse_aggregation=end_of_period` +
              `&representation_mode=percent_change&last=13&format=json`;
  const r = await fetch(url);
  if (!r.ok) throw new Error("series " + r.status);
  const j = await r.json();
  return (j.data || [])
    .filter((f) => f && f[1] != null && isFinite(+f[1]))
    .map((f) => ({ mes: String(f[0]).slice(0, 7), var: Math.round(+f[1] * 100000) / 1000 }));
}

export default async function handler(req, res) {
  try {
    const [idCer, idCvs] = await Promise.all([
      process.env.SERIE_CER || buscarSerie("coeficiente de estabilizacion de referencia CER",
        (t) => t.includes("cer") && t.includes("estabiliz") && !t.includes("uva") && !t.includes("tasa")),
      process.env.SERIE_CVS || buscarSerie("coeficiente de variacion salarial CVS",
        (t) => t.includes("variaci") && t.includes("salarial")),
    ]);
    if (!idCer || !idCvs) throw new Error("no encontré las series");
    const [cer, cvs] = await Promise.all([variacionesMensuales(idCer), variacionesMensuales(idCvs)]);
    res.setHeader("Cache-Control", "s-maxage=43200, stale-while-revalidate=86400");
    res.status(200).json({ ok: true, cer, cvs, fuente: { cer: idCer, cvs: idCvs }, al: new Date().toISOString().slice(0, 10) });
  } catch (e) {
    res.status(200).json({ ok: false, error: String(e && e.message || e) });
  }
}
