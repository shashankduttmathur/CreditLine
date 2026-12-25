"""Optional visual smoke test. Start Python service and Node server first.
Requires pip install playwright and chromium (or playwright install chromium).
Use BROWSER_EXECUTABLE env var to choose system Chromium.
"""
import os
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base=os.environ.get("APP_URL","http://127.0.0.1:3001")
out=Path(__file__).resolve().parents[1]/"docs"
out.mkdir(exist_ok=True)
errors=[]
with sync_playwright() as p:
    options={"headless":True,"args":["--no-sandbox","--disable-dev-shm-usage"]}
    if os.environ.get("BROWSER_EXECUTABLE"): options["executable_path"]=os.environ["BROWSER_EXECUTABLE"]
    browser=p.chromium.launch(**options)
    page=browser.new_page(viewport={"width":1440,"height":1020},device_scale_factor=1)
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(base)
    expect(page.get_by_text("Services connected")).to_be_visible()
    expect(page.get_by_text("A clearer view of credit risk.")).to_be_visible()
    page.get_by_role("button",name="Run synthetic assessment").click()
    expect(page.get_by_text("SYNTHETIC EVENT PROBABILITY")).to_be_visible()
    expect(page.locator(".record")).to_be_visible()
    page.screenshot(path=str(out/"01_assessment.png"),full_page=True)
    page.get_by_role("button",name="History & audit").click()
    expect(page.get_by_role("columnheader",name="Reference")).to_be_visible()
    expect(page.get_by_text("Artificial assessment created").first).to_be_visible()
    page.screenshot(path=str(out/"02_history.png"),full_page=True)
    page.get_by_role("button",name="View →").first.click()
    expect(page.get_by_text("SYNTHETIC EVENT PROBABILITY")).to_be_visible()
    page.get_by_role("button",name="Model details").click()
    expect(page.get_by_text("Synthetic ROC-AUC")).to_be_visible()
    page.screenshot(path=str(out/"03_model.png"),full_page=True)
    page.get_by_role("button",name="Assessment",exact=True).click()
    page.get_by_label("Monthly debt obligations").fill("100000")
    page.get_by_role("button",name="Run synthetic assessment").click()
    expect(page.get_by_role("alert")).to_contain_text("Monthly debt must not exceed 150%")
    page.screenshot(path=str(out/"04_validation.png"),full_page=True)
    page.get_by_role("button",name="Reset example").click()
    expect(page.get_by_label("Monthly debt obligations")).to_have_value("18000")
    page.set_viewport_size({"width":390,"height":844})
    page.screenshot(path=str(out/"05_mobile.png"),full_page=True)
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "Horizontal overflow on mobile"
    assert not errors, errors
    browser.close()
print("PASS: browser connected, assessment, history/audit, reopen, model view, DTI validation, reset, responsive width; no uncaught page errors.")
