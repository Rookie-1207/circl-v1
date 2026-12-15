// Run against an isolated local API with a disposable database and local test JWT secret.

import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";

const base = process.env.CIRCL_TEST_API;
const secret = process.env.CIRCL_TEST_JWT_SECRET;

assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const issuer = process.env.CIRCL_TEST_ISSUER;
assert.ok(
  issuer,
  "Set CIRCL_TEST_ISSUER to the local API's expected test issuer",
);
function user(name) {
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const claims = {
    sub: randomUUID(),
    aud: "authenticated",
    iss: issuer,
    exp: Math.floor(Date.now() / 1000) + 600,
    user_metadata: {
      name,
      discoverable: true,
      university: "Westbridge University",
    },
  };
  const parts = encode({ alg: "HS256" }) + "." + encode(claims);
  return (
    parts + "." + createHmac("sha256", secret).update(parts).digest("base64url")
  );
}
import { chromium } from "playwright-core";
const errors = [];
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const token = user("Priya Shah");
  const auth = {
    access_token: token,
    token_type: "bearer",
    refresh_token: "local",
    expires_in: 600,
    expires_at: Math.floor(Date.now() / 1000) + 600,
    user: {
      id: JSON.parse(Buffer.from(token.split(".")[1], "base64url")).sub,
      email: "test@example.invalid",
      user_metadata: { name: "Priya Shah" },
    },
  };
  const page = await browser.newPage({
    timezoneId: "Asia/Kolkata",
    permissions: [],
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      value: {
        getCurrentPosition(success) {
          window.locationRequested = true;
          success({ coords: { latitude: 12, longitude: 77 } });
        },
      },
    });
  });
  page.on("request", (req) => {
    if (
      new URL(req.url()).searchParams.has("lat") ||
      new URL(req.url()).searchParams.has("lng")
    )
      errors.push("location sent");
  });
  page.on("pageerror", (e) => errors.push(e.message));
  let simulatingDenial = false;
  page.on("response", (r) => {
    if (
      simulatingDenial &&
      r.url() === base + "/api/users/me" &&
      r.status() === 403
    )
      return;
    if (r.status() >= 400 && r.url().startsWith(base))
      errors.push(r.status() + " " + r.url().split("?")[0]);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 135));
  });
  await page.goto(base + "/dashboard");
  await page.getByText("Welcome back", { exact: true }).waitFor();
  await page.waitForLoadState("networkidle");
  if (process.env.CIRCL_SCREENSHOTS)
    await page.screenshot({ path: "docs/sign-in.png" });
  const previewStart = Date.now();
  await page.getByRole("button", { name: "15 min", exact: true }).click();
  await page.getByText("10 minutes + 5 to walk").waitFor();
  console.log(
    "PASS unauthenticated break in one click",
    Date.now() - previewStart,
    "ms after login loaded",
  );
  async function api(t, path, data, method = data ? "POST" : "GET") {
    const r = await fetch(base + "/api" + path, {
      method,
      headers: {
        authorization: "Bearer " + t,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });
    assert.ok(r.ok, path + " " + r.status);
    return r.json();
  }
  const other = user("Ishaan Mehta");
  const guest = await api(
    other,
    "/users/me",
    {
      interests: ["Badminton", "Design"],
      bio: "Design student and weekend runner.",
    },
    "PATCH",
  );
  await api(
    token,
    "/users/me",
    {
      interests: ["Badminton"],
      availability: ["Evenings"],
      lookingFor: ["Sports"],
    },
    "PATCH",
  );
  const c = await api(token, "/connections", {
    action: "connect",
    toUserId: guest.id,
  });
  await api(other, "/connections/" + c.id, { status: "accepted" }, "PATCH");
  const [chat] = await api(token, "/conversations");
  await api(other, "/conversations/" + chat.id + "/messages", {
    content: "See you at the courts!",
  });
  let invitation;
  for (const [i, [category, title, location]] of [
    ["study", "Algorithms study circle", "Central Library · Room 4"],
    ["badminton", "Evening doubles", "North Court"],
    ["coffee", "Coffee between classes", "Student Centre"],
  ].entries()) {
    const plan = await api(i === 1 ? token : other, "/activities", {
      title,
      location,
      category,
      scheduledAt: new Date(Date.now() + 3600000 * (i + 2)).toISOString(),
      maxParticipants: 4,
    });
    if (i === 2) invitation = "/happening-now?plan=" + plan.id;
    if (i === 1) await api(other, "/activities/" + plan.id + "/join", {});
    if (i === 0) {
      await api(token, "/activities/" + plan.id + "/join", {});
      const detail = await api(other, "/activities/" + plan.id);
      await api(
        other,
        "/activities/" + plan.id + "/participants/" + detail.requests[0].id,
        { status: "accepted" },
        "PATCH",
      );
    }
  }
  await page.goto(base + invitation);
  await page.waitForURL("**/login");
  await page.addInitScript(
    (session) =>
      localStorage.setItem(
        "sb-placeholder-auth-token",
        JSON.stringify(session),
      ),
    auth,
  );
  page.setDefaultTimeout(12000);
  await page.reload();
  await page.waitForURL(base + invitation);
  await page.getByRole("heading", { name: "Coffee between classes" }).waitFor();
  console.log("PASS invitation after session restoration");
  simulatingDenial = true;
  await page.route(
    "**/api/users/me",
    (route) =>
      route.fulfill({
        status: 403,
        json: { error: "Campus approval required" },
      }),
    { times: 1 },
  );
  await page.goto(base + "/dashboard");
  await page
    .getByRole("heading", { name: "Campus approval required" })
    .waitFor();
  assert.equal(await page.getByText("Circl Now", { exact: true }).count(), 0);
  simulatingDenial = false;
  await page.getByRole("button", { name: "Check again" }).click();
  await page.getByText("Circl Now", { exact: true }).waitFor();
  console.log("PASS blocked campus shell and restored access");
  for (const width of [390, 1366]) {
    await page.setViewportSize({ width, height: 850 });
    for (const route of [
      "dashboard",
      "discover",
      "matches",
      "conversations",
      "conversations/" + chat.id,
      "notifications",
      "profile",
      "profile/" + guest.id,
      "settings",
      "happening-now",
    ]) {
      await page.goto(base + "/" + route);
      await page.waitForLoadState("networkidle");
      console.log(
        width,
        route,
        await page.evaluate(() => document.documentElement.scrollWidth),
        (await page.locator("body").innerText())
          .slice(-88)
          .replaceAll("\n", " "),
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      if (route === "conversations/" + chat.id) {
        await page
          .getByText("See you at the courts!", { exact: true })
          .first()
          .waitFor();
        const composer = page.getByRole("textbox", {
          name: "Message",
          exact: true,
        });
        const short = page.locator(".chat-wall p").filter({ hasText: /^hey$/ });
        const count = await short.count();
        await composer.fill("hey");
        await composer.press("Enter");
        await short.nth(count).waitFor();
        assert.ok(
          await short
            .nth(count)
            .evaluate(
              (text) =>
                text.offsetHeight <=
                Math.ceil(parseFloat(getComputedStyle(text).lineHeight)),
            ),
          "Short outgoing messages must fit on one line",
        );
        await page
          .locator("form input")
          .first()
          .fill("I will bring the rackets");
        await page.locator("form input").first().press("Enter");
        await page
          .getByText("I will bring the rackets", { exact: true })
          .first()
          .waitFor();
      }
      if (route === "profile/" + guest.id)
        assert.equal(
          await page
            .getByRole("link", { name: "Message", exact: true })
            .getAttribute("href"),
          "/conversations/" + chat.id,
        );
      if (route === "settings") {
        await Promise.all([
          page.waitForResponse(
            (r) =>
              r.url().endsWith("/api/preferences") &&
              r.request().method() === "PATCH",
          ),
          page.locator("#activity").click(),
        ]);
        await page.waitForLoadState("networkidle");
        await page.reload();
        await page.waitForLoadState("networkidle");
        assert.equal(
          await page.locator("#activity").getAttribute("aria-checked"),
          width === 390 ? "false" : "true",
        );
      }
      if (route === "happening-now" || route === "dashboard")
        if (process.env.CIRCL_SCREENSHOTS)
          await page.screenshot({ path: "docs/" + route + width + ".png" });
    }
  }
  await page.setViewportSize({ width: 669, height: 630 });
  await page.goto(base + "/settings");
  await page.getByRole("button", { name: "Monolith" }).click();
  await page.getByLabel("Graphic language").selectOption("Topographical");
  await page.getByText("Apply and save").click();
  await page.reload();
  await page.locator(".proof").waitFor();
  assert.equal(
    await page.locator("html").getAttribute("data-material"),
    "Monolith",
  );
  assert.equal(
    await page.getByLabel("Graphic language").inputValue(),
    "Topographical",
  );
  await page.goto(base + "/dashboard");
  await page.waitForLoadState("networkidle");
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    669,
  );
  if (process.env.CIRCL_SCREENSHOTS)
    await page.screenshot({ path: "docs/dashboard-dark.png" });
  await page.getByText("My schedule").waitFor();
  await page.getByRole("button", { name: "Next week" }).click();
  await page.getByRole("link", { name: "Add plan" }).click();
  await page.getByRole("dialog").waitFor();
  assert.ok(
    new Date(await page.locator("#act-time").inputValue()) > new Date(),
  );
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.keyboard.press("Control+k");
  await page
    .getByPlaceholder("Search activities, conversations and pages…")
    .fill("Algorithms");
  await page.getByRole("option", { name: /Algorithms/ }).click();
  await page
    .getByRole("heading", { name: "Algorithms study circle" })
    .waitFor();
  await page.getByText("← All activities").click();
  await page.getByRole("button", { name: "Create activity" }).first().click();

  await page.getByRole("combobox").first().click();
  await page.getByRole("option", { name: /Badminton/ }).click();
  await page.locator("#act-title").fill("Sunset badminton");
  await page.locator("#act-location").fill("North Court");
  await page.locator("form button[type=submit]").click();
  await page.getByRole("button", { name: "My plans" }).click();
  await page.getByText("Sunset badminton").first().waitFor();
  await page
    .locator(".activity-card")
    .filter({
      has: page.getByRole("heading", { name: "Sunset badminton", exact: true }),
    })
    .getByRole("button", { name: "Manage requests" })
    .click();
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Cancel activity" }).click();
  await page.getByText("Activity cancelled").first().waitFor();
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(base + "/dashboard");
  await page.getByRole("button", { name: /Solo focus/ }).click();
  await page.getByRole("button", { name: "Interview", exact: true }).click();
  await page.getByRole("button", { name: "5 min", exact: true }).click();
  await page.reload();
  await page.getByRole("timer").waitFor();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await page.getByText(/1 finished · 7 days/).click();
  await page.getByText(/1 finished · 1 useful/).waitFor();
  const download = page.waitForEvent("download");
  await page.getByText("Export", { exact: true }).click();
  assert.equal((await download).suggestedFilename(), "circl-focus.json");
  await page.getByRole("button", { name: "Erase", exact: true }).click();
  await page.reload();
  await page.getByText(/Try a short task/).waitFor();
  await page.route("**/api/activities*", (r) => r.abort());
  await page.reload();
  await page.getByText(/Schedule unavailable/).waitFor();
  await page.unroute("**/api/activities*");
  console.log(
    "PASS solo task, reload, feedback, export, erasure, feed unavailable",
  );
  await api(other, "/activities", {
    title: "Sketch break",
    category: "study",
    location: "Courtyard",
    durationMinutes: 40,
    scheduledAt: new Date(Date.now() + 15 * 60000).toISOString(),
  });
  await page.goto(base + "/dashboard");
  await page.getByRole("button", { name: "30 min", exact: true }).click();
  const finder = page.locator(".break-card");
  await finder.getByText("No open plans fit this break yet.").waitFor();
  await page.route("**/api/activities?*finishBy*", (route) => route.abort(), {
    times: 1,
  });
  await finder.getByText("1 hr", { exact: true }).click();
  await finder.getByText("Sketch break").waitFor();
  await finder.getByText("Instant join only", { exact: true }).click();
  await finder.getByText(/No instant places fit/).waitFor();
  await finder.getByText("✓ Instant join only").click();
  await finder.getByText("Sketch break").waitFor();
  await finder.getByLabel("Keep 10 min to get to class").check();
  await finder.getByText("No open plans fit this break yet.").waitFor();
  await finder.getByLabel("Keep 10 min to get to class").uncheck();
  await finder.getByText("Sketch break").click();
  await page.getByRole("heading", { name: "Sketch break" }).waitFor();
  await page.goto(base + "/dashboard");
  await page.getByRole("button", { name: "30 min", exact: true }).click();
  await finder.getByText("Quiet study sprint").click();
  assert.equal(
    await page.locator("#act-title").inputValue(),
    "Quiet study sprint",
  );
  assert.ok(Number(await page.locator("#duration").inputValue()) <= 25);
  await page.locator("#act-location").fill("Library");
  await page.locator("form button[type=submit]").click();
  await page.getByText("Activity created!", { exact: true }).first().waitFor();
  console.log("PASS break finder, time filtering and quick creation");
  const visitor = user("Asha Kapoor");
  const sender = await api(visitor, "/users/me");
  const me = await api(token, "/users/me");
  await api(visitor, "/connections", { action: "connect", toUserId: me.id });
  await page.goto(base + "/profile/" + sender.id);
  await page.getByText("Review request").click();
  const clickButton = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await clickButton("Accept");
  await page.getByRole("tab", { name: "Friends" }).click();
  await page.getByText("Asha Kapoor", { exact: true }).first().waitFor();
  await page.goto(base + "/notifications");
  const another = user("Ravi Kumar");
  await api(another, "/connections", { action: "connect", toUserId: me.id });
  await page.reload();
  await page
    .getByRole("link", { name: /Ravi Kumar/ })
    .first()
    .click();
  await clickButton("Decline");
  await page.getByText("No pending requests right now.").waitFor();
  assert.ok(
    (await api(token, "/notifications")).some(
      (n) => n.isRead && n.message.includes("Ravi Kumar"),
    ),
  );
  await page.goto(base + "/notifications");
  await clickButton("Mark all read");
  await clickButton("Clear read");
  await clickButton("Cancel");
  await clickButton("Clear read");
  await clickButton("Clear read alerts");
  await page.getByRole("heading", { name: "All caught up" }).waitFor();
  assert.deepEqual(await api(token, "/notifications"), []);
  await page.goto(base + "/profile/" + sender.id);
  await clickButton("More actions");
  await page.getByRole("menuitem", { name: "Block Asha" }).click();
  await clickButton("Block");
  await page.waitForURL("**/discover");
  await page.goto(base + "/settings");
  await clickButton("Unblock");
  await page.getByText("You haven't blocked anyone.").waitFor();
  const recipient = await api(user("Mira Patel"), "/users/me");
  await page.goto(base + "/discover");
  await clickButton("Skip Mira Patel");
  await clickButton("Show again");
  await page.getByRole("button", { name: "Skip Mira Patel" }).waitFor();
  await page.goto(base + "/profile/" + recipient.id);
  await clickButton("Connect");
  await page.getByRole("button", { name: "Requested" }).waitFor();
  await page.goto(base + "/matches");
  await page.getByRole("tab", { name: "Sent" }).click();
  await page.getByText("Mira Patel", { exact: true }).first().waitFor();
  console.log("PASS mobile requests, clear alerts, block and unblock");
  await page.goto(base + "/settings");
  await Promise.all([
    page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/preferences") &&
        r.request().method() === "PATCH",
    ),
    page.locator("#directory").click(),
  ]);
  await page.reload();
  await page.waitForLoadState("networkidle");
  assert.equal((await api(token, "/preferences")).discoverable, false);
  assert.equal(
    await page.locator("#directory").getAttribute("aria-checked"),
    "false",
  );
  await api(token, "/activities", {
    title: "My campus session",
    location: "Student centre",
    category: "study",
    durationMinutes: 15,
    scheduledAt: new Date(Date.now() + 21600000).toISOString(),
    latitude: 12,
    longitude: 77,
  });
  const nearby = await api(other, "/activities", {
    title: "Library lab",
    durationMinutes: 15,
    category: "study",
    location: "Central",
    latitude: 12,
    longitude: 77,
    scheduledAt: new Date(Date.now() + 5400000).toISOString(),
  });
  await page.goto(base + "/happening-now");
  await page.getByText("Library lab", { exact: true }).first().waitFor();
  assert.equal(
    await page.evaluate(() => Boolean(window.locationRequested)),
    false,
  );
  await clickButton("Filters");
  await clickButton("Sort by distance on this device");
  await page.getByText("0 m", { exact: true }).first().waitFor();
  await clickButton("Stop using location");
  await page.route("**/api/activities?*", (r) => r.fulfill({ json: [] }));
  await page.goto(base + "/happening-now?plan=" + nearby.id);
  await page.getByRole("heading", { name: "Library lab" }).waitFor();
  await clickButton("Request spot");
  await page.getByRole("button", { name: "Pending · Review" }).waitFor();
  console.log(
    "PASS reversible skip, directory opt-out, local distance, direct invite without feed and request",
  );
  if (process.env.VITE_OUTCOMES === "true") {
    await page.goto(base + "/dashboard");
    await page.getByText("How did your campus plan go?").click();
    await clickButton("Enable diary");
    await clickButton("Saved time");
    await page.getByText("Saved on this device · Saved time").waitFor();
    await clickButton("Erase and turn off");
    await page.getByRole("button", { name: "Enable diary" }).waitFor();
    console.log("PASS voluntary feedback and erasure");
  }
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(base + "/settings");
  const world = () => page.locator("html").getAttribute("data-material");
  await page.getByRole("button", { name: "Mineral" }).click();
  assert.equal(await world(), "Mineral");
  await page.locator(".gallery").getByText("Cancel").click();
  assert.equal(await world(), "Monolith");
  await page.getByRole("button", { name: "Mineral" }).click();
  await page.getByLabel("Visual quality").selectOption("Lite");
  await page.getByText("Apply and save").click();
  await page.reload();
  await page.locator(".proof").waitFor();
  assert.equal(await world(), "Mineral");
  assert.equal(await page.locator("html").getAttribute("data-quality"), "Lite");
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  await page.locator(".dock a").first().click();
  await page.locator(".time-orbit").waitFor();
  await page.locator(".break-times button").first().click();
  await page.locator(".time-orbit strong").waitFor();
  await page.goBack();
  await page.locator(".proof").waitFor();
  assert.equal(await world(), "Mineral");
  console.log(
    "PASS world preview, apply, quality, narrow screen, time orbit and browser history",
  );
  await page.locator('.dock a[href="/happening-now"]').click();
  const createTrigger = page.getByRole("button", {
    name: "Create activity",
    exact: true,
  });
  await createTrigger.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.waitForFunction(
    () =>
      document.activeElement?.getAttribute("aria-label") === "Create activity",
  );
  console.log("PASS keyboard sheet focus restoration");
  assert.deepEqual(errors, []);
  console.log("PASS creation, plans, cancellation");
} finally {
  await browser.close();
}
