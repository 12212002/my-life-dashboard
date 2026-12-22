"""Run with Python Playwright and Chromium. All requests stay offline."""
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = (Path(__file__).resolve().parents[1] / "index.html").read_text()


def run(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 900}, timezone_id="America/Toronto")
    page.route("**/*", lambda r: r.fulfill(body=HTML, content_type="text/html")
               if r.request.url == "https://dashboard.test/" else r.abort())
    page.clock.install(time="2026-06-15T12:00:00Z")
    page.goto("https://dashboard.test/")
    page.evaluate("""() => {
      cloudReady=true; cloudSave=data=>window.saved=data;
      state.forecastExpenseMode='scheduled';
      state.transactions=[{id:'legacy',title:'Synthetic',type:'Expense',category:'Other',
        amount:19,date:'2026-06-01',repeat:'Once',end:''}];
      document.body.classList.add('authenticated'); $('authGate').hidden=true;render();
    }""")
    page.locator('[data-page="Finances"]').first.click()
    assert page.get_by_text("Balance as of today", exact=True).is_visible()
    tx = page.locator('form[data-form="transactions"]')
    assert [tx.locator(f'[name="{k}"]').input_value() for k in ("type", "category", "repeat")] == ["Expense", "Other", "Once"]
    page.get_by_text("Set up manual account tracking").click()
    opening = page.locator('[data-form="accountOpening"]')
    for name, value in {"cutoff": "2026-06-01", "Chequing": "100", "Budget account": "40", "Mastercard": "20"}.items():
        opening.locator(f'[name="{name}"]').fill(value)
    opening.locator("button").click()

    def check(c, b, owed, net, expense, missing=0):
        actual = page.evaluate("""() => {const b=trackedBalances(today());
          return [b.balances.Chequing,b.balances['Budget account'],b.balances.Mastercard,b.net,
          totals('2026-06',today()).expense,b.missing]}""")
        assert actual == [c*100, b*100, owed*100, net*100, expense, missing], actual

    def enter(kind, account, amount, date="2026-06-10", repeat="Once"):
        page.locator('[data-add-tx="Expense"]').click()
        tx.locator('[name=type]').select_option(kind)
        tx.locator('[name=account]').select_option(account)
        tx.locator('[name=amount]').fill(str(amount))
        tx.locator('[name=date]').fill(date)
        tx.locator('[name=repeat]').select_option(repeat)
        tx.locator('[data-save-form]').click()
        assert not tx.locator(".form-error").is_visible()

    check(100, 40, 20, 120, 19)
    enter("Expense", "Budget account", 8)
    check(100, 32, 20, 112, 27)
    enter("Expense", "Mastercard", 12)
    check(100, 32, 32, 100, 39)
    enter("Card repayment", "Chequing", 10)
    check(90, 32, 22, 100, 39)
    enter("Card refund", "Mastercard", 3)
    check(90, 32, 19, 103, 36)
    enter("Expense", "Unassigned", 2)
    check(90, 32, 19, 103, 38, 1)
    assert page.get_by_text("Account totals and the forecast starting balance are incomplete.", exact=False).is_visible()
    enter("Expense", "Chequing", 4, "2026-06-18", "Weekly")
    check(90, 32, 19, 103, 38, 1)
    page.locator('[data-bank-view="forecast"]').click()
    assert page.evaluate("buildCashForecast().rows[0].Average.balance") == 95
    assert page.evaluate("buildCashForecast().rows[0].Average.income") == 0
    page.locator('[data-bank-view="tracking"]').click()
    page.get_by_role("button", name="View full history").click()
    assert page.locator("#transactionHistoryDialog").get_by_text("Card repayment · Savings").is_visible()
    assert page.evaluate("saved.transactions[0].account === undefined")
    page.close()
    print(f"Passed Finances entry, balances, register and projection at {width}px")


with sync_playwright() as playwright:
    bundled = Path(playwright.chromium.executable_path)
    browser = playwright.chromium.launch(
        executable_path=str(bundled) if bundled.is_file() else shutil.which("chromium")
    )
    for width in (1280, 390):
        run(browser, width)
    browser.close()
