// Read-only visual regression check. Use a fresh browser context without a session.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright-core";
import { mkdir } from "node:fs/promises";

const [base, output, engine = "chrome"] = process.argv.slice(2);
const origin = new URL(base).origin;
if (output) await mkdir(output, { recursive: true });
const browser = await (engine === "webkit"
  ? webkit.launch()
  : chromium.launch({ channel: "chrome" }));
try {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  await page.goto(origin + "/login", { timeout: 90000 });
  await page.getByRole("tab").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 960 });
    for (const index of [0, 1]) {
      const tab = page.getByRole("tab").nth(index);
      await tab.click();
      await page.waitForTimeout(260);
      const result = await page.evaluate(() => {
        const list = document
          .querySelector("[role=tablist]")
          .getBoundingClientRect();
        const tabs = [...document.querySelectorAll("[role=tab]")];
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          tabs: tabs.every((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.top - list.top >= 3.9 &&
              list.bottom - r.bottom >= 3.9 &&
              r.left >= list.left &&
              r.right <= list.right &&
              r.height >= 44 &&
              el.scrollWidth <= el.clientWidth
            );
          }),
          fields: [
            ...document.querySelectorAll(
              "input:not([type=checkbox]),button[type=submit]",
            ),
          ].map((e) => e.offsetHeight),
          checkbox:
            document.querySelector("input[type=checkbox]")?.offsetHeight ?? 0,
        };
      });
      assert.deepEqual(
        result,
        {
          overflow: false,
          tabs: true,
          fields: Array(index ? 6 : 3).fill(44),
          checkbox: index ? 20 : 0,
        },
        engine + " " + width + " " + JSON.stringify(result),
      );
      if (output && [320, 390, 1280].includes(width))
        await page.screenshot({
          fullPage: true,
          path: output + "/" + engine + width + "-" + index + ".png",
        });
    }
  }
  console.log(engine + " passed both auth modes at all nine widths");
} finally {
  await browser.close();
}
