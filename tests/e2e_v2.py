"""Proves de navegador de les millores (Desfés, barra, pes, fases, repàs, ritme, Avui toca, notes,
dia d'estudi, notificacions i migració de dades antigues)."""
import json, re, sys, datetime
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173/"
results = []

def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("✅" if cond else "❌"), name, detail)

def card(pg, title):
    return pg.locator('[data-testid="task-card"]', has_text=title).first

def pct(pg, title):
    return int(card(pg, title).get_by_role("button", name=re.compile(r"^Progrés \d+%")).inner_text().strip().rstrip("%"))

def nav(pg, name):
    pg.get_by_label("Navegació principal").get_by_role("link", name=name).click()
    pg.wait_for_timeout(400)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ca-ES", reduced_motion="reduce")
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and "api/push" not in m.text and errors.append(m.text))
    pg.goto(URL); pg.wait_for_timeout(700)

    exam = (datetime.date.today() + datetime.timedelta(days=10)).isoformat()
    pg.get_by_role("button", name="Crea la primera assignatura").click()
    pg.get_by_placeholder("Ex.: Psicologia Social").fill("Psicologia Social")
    pg.locator('input[type="date"]').fill(exam)
    pg.get_by_role("button", name="Crea l’assignatura").click(); pg.wait_for_timeout(400)

    for title, size in [("Tema gran", "Gran"), ("Tasca petita", "Petita")]:
        pg.get_by_role("button", name="Afegeix tema o tasca").click()
        pg.get_by_label("Títol").fill(title)
        pg.get_by_role("tab", name=size, exact=True).click()
        pg.get_by_role("button", name="Afegeix", exact=True).click(); pg.wait_for_timeout(200)
    pg.wait_for_timeout(2800)  # que marxi l'avís
    card(pg, "Tema gran").get_by_role("button", name="Marca com a completada").click(); pg.wait_for_timeout(300)
    check("Pes: gran (×3) al 100% + petita (×1) al 0% = 75%", pg.get_by_test_id("subject-progress").inner_text() == "75%", pg.get_by_test_id("subject-progress").inner_text())
    check("Xip de mida a la targeta", "Petita" in card(pg, "Tasca petita").inner_text())

    # Desfés
    card(pg, "Tasca petita").get_by_role("button", name="Augmenta un 10%").click()
    check("Canvi de progrés: 10%", pct(pg, "Tasca petita") == 10)
    pg.get_by_role("status").get_by_role("button", name="Desfés").click(); pg.wait_for_timeout(200)
    check("Desfés el canvi de progrés", pct(pg, "Tasca petita") == 0)

    # Barra: un toc no canvia res; arrossegar el cercle sí
    s = card(pg, "Tasca petita").get_by_role("slider")
    s.evaluate("e => e.scrollIntoView({block: 'center'})"); pg.wait_for_timeout(300)
    box = s.bounding_box()
    pg.touchscreen.tap(box["x"] + box["width"] * 0.8, box["y"] + box["height"] / 2); pg.wait_for_timeout(300)
    check("Barra: un toc al mig de la barra no canvia el progrés", pct(pg, "Tasca petita") == 0)
    cdp = ctx.new_cdp_session(pg)
    y = box["y"] + box["height"] / 2
    x0 = box["x"] + 12
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x0, "y": y}]})
    for k in range(1, 11):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x0 + (box["width"] * 0.4 - 12) * k / 10, "y": y}]})
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    pg.wait_for_timeout(300)
    v = pct(pg, "Tasca petita")
    check("Barra: arrossegar el cercle amb el dit sí que canvia", 35 <= v <= 45, f"{v}%")
    pg.get_by_role("status").get_by_role("button", name="Desfés").click(); pg.wait_for_timeout(200)

    # Eliminar + Desfés
    card(pg, "Tasca petita").get_by_role("button", name="Més opcions").click()
    pg.get_by_role("menuitem", name="Elimina").click()
    pg.get_by_role("button", name="Elimina", exact=True).click(); pg.wait_for_timeout(200)
    pg.get_by_role("status").get_by_role("button", name="Desfés").click(); pg.wait_for_timeout(300)
    check("Desfés l'eliminació d'una tasca", pg.locator('[data-testid="task-card"]', has_text="Tasca petita").count() == 1)

    # Fases → suggeriment
    c = card(pg, "Tasca petita")
    c.get_by_role("button", name=re.compile("^Fases")).click()
    for ph in ["Apunts fets", "Llegit", "Esquema fet", "Entès", "Memoritzat"]:
        c.get_by_role("checkbox", name=ph).click()
    sug = c.get_by_test_id("phase-suggestion")
    check("Suggeriment segons fases (5 de 7 → 70%)", sug.is_visible() and "70%" in sug.inner_text())
    sug.click(); pg.wait_for_timeout(300)
    check("Aplicar el suggeriment", pct(pg, "Tasca petita") == 70)

    # Repàs
    c.get_by_role("button", name="He repassat avui").click(); pg.wait_for_timeout(200)
    check("Registrar un repàs", "Repassat avui" in c.get_by_test_id("review-label").inner_text())

    # Ritme orientatiu
    pace = pg.get_by_test_id("pace")
    check("Ritme orientatiu a l'assignatura", pace.count() > 0 and "al dia" in pace.first.inner_text(), pace.first.inner_text() if pace.count() else "")

    # Nota
    pg.get_by_role("button", name="Més opcions").first.click()
    pg.get_by_role("menuitem", name=re.compile("Edita l")).click()
    pg.get_by_placeholder("Ex.: 8,5").fill("8,5")
    pg.get_by_role("button", name="Desa els canvis").click(); pg.wait_for_timeout(300)
    check("Nota de l'assignatura", pg.get_by_text("Nota: 8,5").is_visible())

    # Sessió d'estudi vinculada → Avui toca
    nav(pg, "Calendari")
    pg.get_by_role("button", name="Nou esdeveniment").click()
    pg.get_by_role("button", name="Sessió d’estudi").click()
    pg.get_by_role("checkbox", name=re.compile("Tasca petita")).click()
    pg.get_by_role("button", name="Afegeix al calendari").click(); pg.wait_for_timeout(300)
    nav(pg, "Inici")
    plan = pg.get_by_test_id("today-plan")
    check("Inici: «Avui toca» amb el tema de la sessió", plan.is_visible() and "Tasca petita" in plan.inner_text())
    plan.get_by_role("button", name=re.compile("Augmenta un 5% Tasca petita")).click(); pg.wait_for_timeout(300)
    check("Avançar des de «Avui toca» (+5)", "75%" in plan.inner_text())
    check("Inici: targeta de ritme per als exàmens", pg.get_by_text("Ritme per als exàmens").is_visible())
    pg.screenshot(path="/tmp/shots/v2-home.png", full_page=True)

    # Configuració
    nav(pg, "Configuració")
    check("Configuració: el dia acaba a les 04:00", pg.get_by_label("Hora en què acaba el dia").input_value() == "4")
    ns = pg.get_by_test_id("notification-settings")
    check("Configuració: secció de notificacions", ns.is_visible() and ("Activa les notificacions" in ns.inner_text() or "pantalla d'inici" in ns.inner_text()))
    ns.get_by_role("switch", name=re.compile("Recordatori diari")).click()
    check("Preferència de recordatori diari amb hora", pg.locator('input[type="time"]').count() >= 1)
    pg.get_by_role("switch", name=re.compile("Ritme orientatiu")).click()
    nav(pg, "Inici")
    check("Amagar el ritme orientatiu", pg.get_by_text("Ritme per als exàmens").count() == 0)
    pg.screenshot(path="/tmp/shots/v2-settings.png", full_page=True)
    w = pg.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
    check("Sense desplaçament horitzontal", w[0] <= w[1], str(w))

    # Migració: dades en el format antic
    old = json.load(open("/tmp/seed.json"))["data"]
    pg.evaluate("d => { localStorage.setItem('paurv-data', JSON.stringify({ state: { ...d, savedAt: Date.now() + 1e10 }, version: 1 })); }", old)
    pg.reload(); pg.wait_for_timeout(1200)
    g = pg.get_by_test_id("global-progress")
    check("Migració de dades antigues sense errors", g.is_visible(), g.inner_text() if g.count() else "")
    nav(pg, "Assignatures")
    check("Les assignatures antigues hi són", pg.locator('[data-testid="subject-row"]').count() == 2)
    nav(pg, "Activitat")
    check("Activitat funciona amb dades antigues", pg.get_by_test_id("period-gain").is_visible())

    check("Sense errors de consola", len(errors) == 0, "; ".join(errors[:3]))
    b.close()

print(f"\n{sum(1 for r in results if r[1])}/{len(results)} proves superades")
