/** Layout programs scripted as LLM answers in the compose tests. */

/** A valid layout for a run named `leads`. */
export const GOOD_LAYOUT = `root = Stack([head, kpi, table])
head = CardHeader("Farmacie senza sito web")
kpi = TextContent("{{leads.metrics.leadCount}} farmacie da contattare")
q = Query("get_report_data", {key: "leads.all"}, [])
table = Table([Col("Nome", q.name), Col("Punteggio", q.score)])`;

export const BAD_LAYOUT = `root = Stack([head])
head = CardHeader("Le 5 migliori farmacie")`;
