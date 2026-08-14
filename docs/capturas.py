"""Captura las pantallas del sistema en ejecucion (evidencia de implementacion)."""
import pathlib, time
from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
OUT = pathlib.Path(__file__).parent / "capturas"
OUT.mkdir(exist_ok=True)

CUENTAS = {
    "estudiante": ("jlizano@udp.ac.cr", "Estudiante123"),
    "docente": ("lrodriguez@udp.ac.cr", "Docente123"),
    "coordinador": ("coordinador@udp.ac.cr", "Coordinador123"),
}


def entrar(page, rol):
    page.goto(f"{BASE}/login", wait_until="networkidle")
    correo, clave = CUENTAS[rol]
    page.fill("#correo", correo)
    page.fill("#clave", clave)
    page.click("button[type=submit]")
    page.wait_for_load_state("networkidle")
    time.sleep(1.2)


def salir(page):
    try:
        page.click("text=Salir")
        page.wait_for_load_state("networkidle")
    except Exception:
        page.evaluate("localStorage.clear()")
    time.sleep(0.6)


def shot(page, nombre):
    page.screenshot(path=str(OUT / f"{nombre}.png"), full_page=True)
    print("captura", nombre)


with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=2)

    # ---------------------------------------------------------- login
    page.goto(f"{BASE}/login", wait_until="networkidle")
    time.sleep(0.8)
    shot(page, "01_login")

    # ---------------------------------------------------------- estudiante
    entrar(page, "estudiante")
    shot(page, "02_oferta_academica")

    # matricular ADS-201 para poblar las vistas siguientes
    fila = page.locator("tr", has=page.locator("td", has_text="ADS-201")).first
    if fila.locator("button", has_text="Agregar").count():
        fila.locator("button", has_text="Agregar").click()
        page.wait_for_load_state("networkidle")
        time.sleep(1.5)
    shot(page, "03_oferta_con_validaciones")

    page.click("text=Mi Matrícula"); page.wait_for_load_state("networkidle"); time.sleep(1.2)
    shot(page, "04_mi_matricula")

    page.click("text=Historial"); page.wait_for_load_state("networkidle"); time.sleep(1.2)
    shot(page, "05_historial_academico")

    salir(page)

    # ---------------------------------------------------------- docente
    entrar(page, "docente")
    shot(page, "06_docente_secciones")
    if page.locator("button", has_text="Ver estudiantes").count():
        page.locator("button", has_text="Ver estudiantes").first.click()
        page.wait_for_load_state("networkidle"); time.sleep(1.2)
        shot(page, "07_docente_calificaciones")
    salir(page)

    # ---------------------------------------------------------- coordinador
    entrar(page, "coordinador")
    shot(page, "08_coordinador_reportes")

    page.click("text=Secciones y Horarios"); page.wait_for_load_state("networkidle"); time.sleep(1.5)
    shot(page, "09_coordinador_secciones")

    page.click("text=Cursos"); page.wait_for_load_state("networkidle"); time.sleep(1.2)
    shot(page, "10_coordinador_cursos")

    b.close()
print("listo")
