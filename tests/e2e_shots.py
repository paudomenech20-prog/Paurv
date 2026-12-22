"""Recorregut visual ràpid: crea dades i fa captures en mida iPhone."""
import sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173/"
OUT = "/tmp/shots"
import os
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ca-ES")
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.goto(URL)
    pg.wait_for_timeout(800)
    pg.screenshot(path=f"{OUT}/01-welcome.png")
    pg.get_by_role("button", name="Crea la primera assignatura").click()
    pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/02-subject-form.png")
    pg.get_by_placeholder("Ex.: Psicologia Social").fill("Biologia")
    pg.get_by_role("button", name="Icona dna").click()
    pg.get_by_role("button", name="Crea l’assignatura").click()
    pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/03-subject-empty.png")
    for i, (title, prog) in enumerate([("Tema 1 · La cèl·lula", 100), ("Tema 2 · Genètica", 40), ("Tema 3 · Metabolisme", 0), ("Tema 4 · Ecologia", 20)]):
        pg.get_by_role("button", name="Afegeix tema o tasca").click()
        pg.wait_for_timeout(250)
        pg.get_by_label("Títol").fill(title)
        pg.get_by_role("button", name="Afegeix", exact=True).click()
        pg.wait_for_timeout(250)
    pg.wait_for_timeout(900)
    pg.screenshot(path=f"{OUT}/04-subject-tasks.png", full_page=True)
    print("errors:", errors)
    b.close()
