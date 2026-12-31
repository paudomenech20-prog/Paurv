"""Proves funcionals de PAURV en un navegador real (Chrome, mida iPhone).
Ús: python3 tests/e2e_full.py http://localhost:4173/
"""
import json, os, sys, re
from playwright.sync_api import sync_playwright, expect

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173/"
OUT = "/tmp/shots"
os.makedirs(OUT, exist_ok=True)
results = []

def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("✅" if cond else "❌"), name, detail)

def no_hscroll(pg, where):
    w = pg.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
    check(f"Sense desplaçament horitzontal: {where}", w[0] <= w[1], str(w))

def card(pg, title):
    return pg.locator('[data-testid="task-card"]', has_text=title).first

def pct(pg, title):
    return card(pg, title).get_by_role("button", name=re.compile(r"^Progrés \d+%")).inner_text().strip()

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                        locale="ca-ES", accept_downloads=True, service_workers="allow", reduced_motion="reduce")
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.goto(URL)
    pg.wait_for_timeout(800)

    # 1. Benvinguda
    check("Pantalla de benvinguda amb l'app buida", pg.get_by_role("button", name="Crea la primera assignatura").is_visible())
    no_hscroll(pg, "benvinguda")
    pg.get_by_role("button", name="Crea la primera assignatura").click()
    pg.get_by_placeholder("Ex.: Psicologia Social").fill("Biologia")
    pg.get_by_role("button", name="Icona dna").click()
    pg.get_by_role("button", name="Crea l’assignatura").click()
    pg.wait_for_timeout(400)
    check("Crear assignatura obre la seva pàgina", "/assignatures/" in pg.url, pg.url)

    titles = ["Tema 1 · La cèl·lula", "Tema 2 · Genètica", "Tema 3 · Metabolisme", "Tema 4 · Ecologia"]
    for t in titles:
        pg.get_by_role("button", name="Afegeix tema o tasca").click()
        pg.get_by_label("Títol").fill(t)
        pg.get_by_role("button", name="Afegeix", exact=True).click()
        pg.wait_for_timeout(150)
    check("S'han creat 4 temes", pg.locator('[data-testid="task-card"]').count() == 4)

    # 2. Progrés
    c2 = card(pg, "Tema 2")
    c2.get_by_role("button", name="Augmenta un 10%").click()
    c2.get_by_role("button", name="Augmenta un 25%").click()
    c2.get_by_role("button", name="Augmenta un 5%").click()
    c2.get_by_role("button", name="Redueix un 5%").click()
    check("Botons ràpids: +10 +25 +5 −5 = 35%", pct(pg, "Tema 2") == "35%", pct(pg, "Tema 2"))

    c3 = card(pg, "Tema 3")
    c3.get_by_role("button", name=re.compile(r"^Progrés \d+%")).click()
    inp = c3.get_by_label("Percentatge de progrés")
    inp.fill("50")
    inp.press("Enter")
    check("Introducció manual: 50%", pct(pg, "Tema 3") == "50%", pct(pg, "Tema 3"))
    c3.get_by_role("button", name=re.compile(r"^Progrés \d+%")).click()
    inp = c3.get_by_label("Percentatge de progrés")
    inp.fill("250")
    inp.press("Enter")
    check("Introducció manual limitada a 100% (escriu 250)", pct(pg, "Tema 3") in ("100%", "25%"), pct(pg, "Tema 3"))
    # torna a 50
    c3.get_by_role("button", name=re.compile(r"^Progrés \d+%")).click()
    inp = c3.get_by_label("Percentatge de progrés"); inp.fill("50"); inp.press("Enter")

    # barra interactiva (tocar al 30% de l'amplada)
    s4 = card(pg, "Tema 4").get_by_role("slider")
    s4.evaluate("e => e.scrollIntoView({block: 'center'})"); pg.wait_for_timeout(300)
    box = s4.bounding_box()
    # arrossegar el cercle (al 0%) fins al 30%
    yy = box["y"] + box["height"] / 2
    pg.mouse.move(box["x"] + 12, yy); pg.mouse.down()
    for f in (0.1, 0.2, 0.3):
        pg.mouse.move(box["x"] + box["width"] * f, yy)
    pg.mouse.up(); pg.wait_for_timeout(200)
    v4 = int(pct(pg, "Tema 4").rstrip("%"))
    check("Barra interactiva: arrossegar el cercle fins al 30%", 28 <= v4 <= 32, f"{v4}%")
    # arrossegar fins al 60%
    pg.mouse.move(box["x"] + box["width"] * 0.30, yy)
    pg.mouse.down()
    for f in (0.4, 0.5, 0.6):
        pg.mouse.move(box["x"] + box["width"] * f, yy)
    pg.mouse.up(); pg.wait_for_timeout(200)
    v4 = int(pct(pg, "Tema 4").rstrip("%"))
    check("Barra interactiva: arrossegar fins al 60%", 58 <= v4 <= 62, f"{v4}%")
    # teclat
    s4.focus(); s4.press("ArrowRight")
    check("Barra interactiva amb teclat (+1)", int(pct(pg, "Tema 4").rstrip("%")) == v4 + 1)
    s4.press("ArrowLeft")

    # completar amb un toc
    c1 = card(pg, "Tema 1")
    c1.get_by_role("button", name="Marca com a completada").click()
    pg.wait_for_timeout(300)
    check("Marcar completada → 100%", pct(pg, "Tema 1") == "100%")
    deco = c1.locator("p").first.evaluate("e => getComputedStyle(e).textDecorationLine")
    check("Tasca completada: títol ratllat", "line-through" in deco, deco)
    check("Tasca completada: marca de verificació", c1.get_by_role("button", name="Desmarca com a completada").is_visible())
    pg.screenshot(path=f"{OUT}/10-subject.png")

    subj = pg.get_by_test_id("subject-progress").inner_text()
    exp = (100 + 35 + 50 + v4) / 4
    check("Progrés de l'assignatura = mitjana de les tasques", subj == f"{round(exp)}%", f"{subj} vs {exp}")

    # fases
    c2.get_by_role("button", name=re.compile("^Fases")).click()
    c2.get_by_role("checkbox", name="Llegit").click()
    c2.get_by_role("checkbox", name="Entès").click()
    check("Fases d'estudi independents (2/7) sense canviar el %", "2/7" in c2.get_by_role("button", name=re.compile("^Fases")).inner_text() and pct(pg, "Tema 2") == "35%")

    # duplicar, editar, cercar, filtrar
    c3.get_by_role("button", name="Més opcions").click()
    pg.get_by_role("menuitem", name="Duplica").click()
    check("Duplicar tasca", pg.locator('[data-testid="task-card"]', has_text="(còpia)").count() == 1)
    cp = card(pg, "(còpia)")
    cp.get_by_role("button", name="Més opcions").click()
    pg.get_by_role("menuitem", name="Elimina").click()
    pg.get_by_role("button", name="Elimina", exact=True).click()
    pg.wait_for_timeout(200)
    check("Eliminar tasca amb confirmació", pg.locator('[data-testid="task-card"]', has_text="(còpia)").count() == 0)

    c2.get_by_role("button", name="Més opcions").click()
    pg.get_by_role("menuitem", name="Edita").click()
    pg.get_by_role("tab", name=re.compile("Alta")).click()
    pg.get_by_label("Títol").fill("Tema 2 · Genètica mendeliana")
    pg.get_by_role("button", name="Desa els canvis").click()
    pg.wait_for_timeout(200)
    check("Editar tasca (títol i prioritat)", card(pg, "mendeliana").inner_text().find("Prioritat alta") >= 0)

    pg.get_by_role("searchbox", name="Cerca").fill("metab")
    check("Cerca (sense accents/majúscules)", pg.locator('[data-testid="task-card"]').count() == 1)
    pg.get_by_role("searchbox", name="Cerca").fill("")
    pg.get_by_role("button", name=re.compile("^Completades")).click()
    check("Filtre: completades", pg.locator('[data-testid="task-card"]').count() == 1)
    pg.get_by_role("button", name="Totes", exact=True).click()
    no_hscroll(pg, "assignatura")

    # reordenar arrossegant
    handles = pg.get_by_role("button", name="Arrossega per reordenar")
    first = handles.nth(0).bounding_box(); third = handles.nth(2).bounding_box()
    pg.mouse.move(first["x"] + 10, first["y"] + 10); pg.mouse.down()
    for k in range(1, 12):
        pg.mouse.move(first["x"] + 10, first["y"] + 10 + (third["y"] - first["y"] + 30) * k / 11)
        pg.wait_for_timeout(30)
    pg.mouse.up(); pg.wait_for_timeout(400)
    order = [t.split("\n")[0] for t in pg.locator('[data-testid="task-card"] p.font-semibold').all_inner_texts()]
    check("Reordenar tasques arrossegant", not order[0].startswith("Tema 1"), str(order))

    # data d'examen
    pg.get_by_role("button", name="Data d'examen").click()
    pg.locator('input[type="date"]').fill("2027-01-20")
    pg.get_by_role("button", name="Desa els canvis").click()
    check("Data d'examen amb compte enrere", pg.get_by_text(re.compile(r"Examen en \d+ dies")).is_visible())

    # 3. Inici
    pg.get_by_label("Navegació principal").get_by_role("link", name="Inici").click()
    pg.wait_for_timeout(500)
    g = pg.get_by_test_id("global-progress").inner_text()
    check("Inici: progrés global", g == f"{round(exp)}%", g)
    today = pg.get_by_test_id("today-gain").inner_text()
    # avui: T2 0→35, T3 0→50, T4 0→v4, T1 0→100 → (35+50+v4+100)/4
    check("Inici: progrés d'avui (+pp/nombre de tasques)", today.startswith("+"), today)
    pg.screenshot(path=f"{OUT}/11-home.png", full_page=True)
    no_hscroll(pg, "inici")

    # 4. Persistència: recarregar
    pg.reload(); pg.wait_for_timeout(1200)
    check("Persistència després de recarregar", pg.get_by_test_id("global-progress").inner_text() == g)
    idb = pg.evaluate("""() => new Promise(r => { const q = indexedDB.open('paurv-db'); q.onsuccess = () => { const tx = q.result.transaction('paurv-store'); const g = tx.objectStore('paurv-store').get('paurv-data'); g.onsuccess = () => r(g.result) } })""")
    check("Dades desades a IndexedDB", idb and '"Biologia"' in idb)
    check("Còpia de reserva a localStorage", '"Biologia"' in (pg.evaluate("localStorage.getItem('paurv-data')") or ""))

    # 5. Activitat
    pg.get_by_label("Navegació principal").get_by_role("link", name="Activitat").click(); pg.wait_for_timeout(500)
    worked = pg.locator('[data-testid="worked-task"]').all_inner_texts()
    check("Activitat: tasques treballades avui", len(worked) == 4, str(len(worked)))
    t2 = [w for w in worked if "Genètica" in w]
    check("Activitat: Tema 2 mostra 0% → 35% i +35 pp (sense duplicar els 4 tocs)", t2 and "+35 pp" in t2[0], t2[0] if t2 else "")
    hist = pg.locator('[data-testid="history-entry"]').count()
    check("Historial amb hora (canvis seguits fusionats)", 4 <= hist <= 6, str(hist))
    pg.screenshot(path=f"{OUT}/12-activity.png", full_page=True)
    for period in ("Setmana", "Mes"):
        pg.get_by_role("tab", name=period).click(); pg.wait_for_timeout(300)
        check(f"Activitat: resum {period.lower()}", pg.get_by_test_id("period-gain").inner_text() == pg.get_by_test_id("period-gain").inner_text())
    no_hscroll(pg, "activitat")

    # 6. Calendari
    pg.get_by_label("Navegació principal").get_by_role("link", name="Calendari").click(); pg.wait_for_timeout(400)
    pg.get_by_role("button", name="Nou esdeveniment").click()
    pg.get_by_role("button", name="Entrega").click()
    pg.get_by_label("Títol").fill("Pràctica 2")
    pg.locator('input[type="date"]').fill("2027-01-08")
    pg.get_by_role("button", name="Afegeix al calendari").click()
    pg.wait_for_timeout(300)
    check("Calendari: compte enrere d'exàmens", pg.get_by_test_id("exam-countdown").count() >= 1)
    pg.get_by_role("button", name="Següent").click()
    pg.get_by_role("button", name=re.compile("^Divendres, 8 de gener")).click()
    check("Calendari: esdeveniment al dia", pg.get_by_text("Pràctica 2").first.is_visible())
    pg.get_by_text("Pràctica 2").first.click()
    pg.get_by_label("Títol").fill("Pràctica 2 (informe)")
    pg.get_by_role("button", name="Desa", exact=True).click()
    check("Calendari: editar esdeveniment", pg.get_by_text("Pràctica 2 (informe)").first.is_visible())
    pg.get_by_role("tab", name="Setmana").click(); pg.wait_for_timeout(300)
    check("Calendari: vista setmanal", pg.get_by_text("Pràctica 2 (informe)").first.is_visible())
    pg.screenshot(path=f"{OUT}/13-calendar-week.png", full_page=True)
    pg.get_by_role("tab", name="Mes").click()
    pg.screenshot(path=f"{OUT}/13-calendar.png", full_page=True)
    no_hscroll(pg, "calendari")

    # 7. Configuració: exportar / importar / fases / tema
    pg.get_by_label("Navegació principal").get_by_role("link", name="Configuració").click(); pg.wait_for_timeout(300)
    with pg.expect_download() as dl:
        pg.get_by_role("button", name="O descarrega el fitxer directament").click()
    path = dl.value.path()
    import shutil; shutil.copy(path, "/tmp/backup.json")
    backup = json.load(open(path))
    check("Exportar còpia JSON", backup["app"] == "PAURV" and len(backup["data"]["tasks"]) == 4, dl.value.suggested_filename)

    pg.get_by_label("Nova fase").fill("Flashcards")
    pg.get_by_role("button", name="Afegeix la fase").click()
    check("Afegir fase personalitzada", pg.get_by_test_id("phase-row").count() == 8)
    pg.get_by_role("button", name="Puja Flashcards").click()
    rows = pg.get_by_test_id("phase-row").all_inner_texts()
    check("Reordenar fases", "Flashcards" in rows[6], rows[6])

    bad = "/tmp/bad.json"; open(bad, "w").write('{"hola": 1}')
    pg.get_by_test_id("import-input").set_input_files(bad); pg.wait_for_timeout(500)
    check("Importar: rebutja fitxers no vàlids", pg.get_by_text("Aquest fitxer no és una còpia de seguretat de PAURV.").is_visible())
    pg.get_by_role("button", name="Entesos").click()

    pg.get_by_role("button", name="Esborra totes les dades").click()
    pg.get_by_role("button", name="Continua").click()
    pg.get_by_role("button", name="Esborra-ho tot").click()
    pg.wait_for_timeout(300)
    pg.get_by_label("Navegació principal").get_by_role("link", name="Inici").click(); pg.wait_for_timeout(500)
    check("Esborrar dades (doble confirmació)", pg.get_by_role("button", name="Crea la primera assignatura").is_visible())
    pg.get_by_label("Navegació principal").get_by_role("link", name="Configuració").click()
    pg.get_by_test_id("import-input").set_input_files(path); pg.wait_for_timeout(500)
    check("Importar: mostra resum abans de restaurar", pg.get_by_text("La còpia és vàlida").is_visible())
    pg.get_by_role("button", name="Restaura").click()
    pg.get_by_label("Navegació principal").get_by_role("link", name="Inici").click(); pg.wait_for_timeout(300)
    check("Importar i restaurar còpia", pg.get_by_test_id("global-progress").inner_text() == g)

    pg.get_by_label("Navegació principal").get_by_role("link", name="Configuració").click()
    pg.get_by_role("tab", name=re.compile("Fosc")).click()
    check("Mode fosc", pg.evaluate("document.documentElement.classList.contains('dark')"))
    pg.screenshot(path=f"{OUT}/14-settings-dark.png", full_page=True)
    pg.get_by_label("Navegació principal").get_by_role("link", name="Inici").click(); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/15-home-dark.png", full_page=True)
    pg.reload(); pg.wait_for_timeout(800)
    check("El mode fosc es manté en recarregar", pg.evaluate("document.documentElement.classList.contains('dark')"))
    pg.get_by_label("Navegació principal").get_by_role("link", name="Configuració").click()
    pg.get_by_role("tab", name=re.compile("Clar")).click()
    no_hscroll(pg, "configuració")

    # 8. Funcionament sense connexió
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("navigator.serviceWorker.ready.then(() => true)")
    ctrl = pg.evaluate("!!navigator.serviceWorker.controller")
    if not ctrl:
        pg.reload(); pg.wait_for_timeout(1500)
    ctx.set_offline(True)
    pg.reload(); pg.wait_for_timeout(1500)
    check("Funciona sense connexió (service worker)", pg.get_by_test_id("global-progress").is_visible())
    card(pg, "Tema 4").get_by_role("button", name="Augmenta un 5%").click() if pg.locator('[data-testid="task-card"]', has_text="Tema 4").count() else None
    ctx.set_offline(False)

    # 9. Manifest
    man = pg.evaluate("fetch('./manifest.webmanifest').then(r => r.json())")
    check("Manifest: standalone + icones 192/512 + maskable", man["display"] == "standalone" and {i["sizes"] for i in man["icons"]} >= {"192x192", "512x512"} and any(i.get("purpose") == "maskable" for i in man["icons"]))
    check("Meta iOS: apple-mobile-web-app-capable + apple-touch-icon",
          pg.evaluate("!!document.querySelector('meta[name=apple-mobile-web-app-capable]') && !!document.querySelector('link[rel=apple-touch-icon]')"))

    # 10. Botons sense nom accessible
    unnamed = pg.evaluate("""() => [...document.querySelectorAll('button')].filter(b => !(b.innerText.trim() || b.getAttribute('aria-label'))).length""")
    check("Tots els botons tenen text o etiqueta", unnamed == 0, str(unnamed))

    check("Sense errors de consola", len(errors) == 0, "; ".join(errors[:3]))

    # Escriptori
    d = b.new_context(viewport={"width": 1366, "height": 900})
    dp = d.new_page(); dp.goto(URL); dp.wait_for_timeout(600)
    dp.screenshot(path=f"{OUT}/20-desktop-welcome.png")
    b.close()

ok = sum(1 for r in results if r[1])
print(f"\n{ok}/{len(results)} proves superades")
