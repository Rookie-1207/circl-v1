// Run against a loopback production build configured with placeholder.supabase.co.
// All private data lives in this test browser. No real sign-in or network writes.
import { chromium, webkit } from "playwright-core";
import assert from "node:assert/strict";
const [url, engine = "chrome"] = process.argv.slice(2);
const base = new URL(url).origin;
assert.equal(new URL(base).hostname, "127.0.0.1");
const b = await (engine === "webkit"
  ? webkit.launch()
  : chromium.launch({ channel: "chrome" }));
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(15000);
  const failures = [];
  p.on("pageerror", (e) => failures.push(e.message));
  const me = {
    id: 1,
    name: "Test student",
    university: "University of Design and Technology",
    interests: ["Photography", "Coffee"],
    lookingFor: [],
    availability: ["Thursday evenings"],
    goals: [],
  };
  const other = {
    ...me,
    interests: ["photography", "Art"],
    id: 2,
    name: "Alexandra A Very Long Example Name",
  };
  const history = Array.from({ length: 30 }, (_, i) => ({
    id: i + 1,
    content: "Meeting near the library at five? " + i,
    senderId: 2,
    createdAt: new Date().toISOString(),
  }));
  let people = false,
    chat = false,
    activities = false;
  const plan = (id, day, title) => {
    const at = new Date();
    at.setDate(at.getDate() + day);
    at.setHours(16, 30, 0, 0);
    return {
      id,
      title,
      scheduledAt: at.toISOString(),
      category: "study",
      location: "Library courtyard",
      status: "open",
      participantCount: 2,
      maxParticipants: 5,
    };
  };
  await p.route("**/*", (route) => {
    const req = route.request(),
      u = new URL(req.url());
    if (u.origin !== base) return route.abort();
    if (!u.pathname.startsWith("/api/"))
      return req.method() === "GET" ? route.continue() : route.abort();
    if (
      u.pathname === "/api/conversations/1/messages" &&
      req.method() === "POST"
    ) {
      const sent = {
        ...history[0],
        id: 32,
        content: req.postDataJSON().content,
        senderId: me.id,
      };
      history.push(sent);
      return route.fulfill({ json: sent });
    }
    const data = {
      "/api/users/me": me,
      "/api/users": people ? [{ user: other }] : [],
      "/api/users/3": {
        ...other,
        id: 3,
        name: "Mira",
        interests: ["Poetry"],
        availability: [],
      },
      "/api/notifications": [
        {
          id: 1,
          isRead: true,
          createdAt: new Date().toISOString(),
          type: "match",
          message: "Read alert",
        },
      ],
      "/api/activities": activities
        ? [plan(1, 1, "Sketch club"), plan(2, 3, "Design study group")]
        : [],
      "/api/users/2": other,
      "/api/dashboard/stats": {
        recentMatches: [],
        upcomingPlans: 0,
        totalMatches: 0,
        newMessages: 0,
      },
      "/api/conversations": chat
        ? [
            {
              id: 1,
              otherUser: other,
              lastMessage: history.at(-1).content,
              updatedAt: new Date().toISOString(),
              unreadCount: 0,
            },
            {
              id: 2,
              otherUser: { ...other, id: 3, name: "Mira" },
              lastMessage: "See you at the library!",
              updatedAt: new Date().toISOString(),
              unreadCount: 2,
            },
          ]
        : [],
      "/api/conversations/1/messages": history,
    };
    return route.fulfill({ json: data[u.pathname] ?? [] });
  });
  await p.addInitScript(() =>
    localStorage.setItem(
      "sb-placeholder-auth-token",
      JSON.stringify({
        access_token: "fixture",
        refresh_token: "fixture",
        expires_at: Date.now() / 1000 + 3600,
        user: { id: "test", user_metadata: {} },
      }),
    ),
  );
  async function screen(path, selector) {
    await p.goto(base + "/" + path);
    await p.locator(selector).first().waitFor();
    await p.evaluate(() => document.fonts.ready);
    for (let width of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
      await p.setViewportSize({ width, height: 844 });
      await p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
          ),
      );
      assert.deepEqual(
        await p.evaluate(() => [
          document.documentElement.scrollWidth,
          ...Array.from(document.querySelectorAll("button,.way,.chat-wall"))
            .filter(
              (e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2,
            )
            .map((e) => e.innerText.slice(0, 32)),
        ]),
        [width],
        path + " " + width,
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    console.log(engine, path, "9 widths");
  }
  await p.goto(base + "/dashboard");
  const intro = p.getByRole("button", { name: "Skip Circl introduction" });
  await intro.waitFor();
  await intro.tap();
  await intro.waitFor({ state: "detached" });
  await screen("dashboard", ".kinds");
  assert.equal(await intro.count(), 0);
  const dock = p.locator(".dock a");
  await p.locator(".kinds").getByText("Travel", { exact: true }).tap();
  await p.evaluate(() => scrollTo(0, 340));
  await p.waitForTimeout(120);
  const top = await p.evaluate(() => scrollY);
  await dock.nth(1).tap();
  await p.waitForURL("**/discover");
  await dock.nth(2).tap();
  await p.waitForURL("**/happening-now");
  await p.goBack();
  await p.waitForURL("**/discover");
  await dock.first().tap();
  await p.waitForURL("**/dashboard");
  await p.waitForSelector("html[data-crossing]", { state: "detached" });
  await p.locator(".kinds").waitFor();
  await p.waitForTimeout(450);
  assert.ok(
    top > 100 && Math.abs((await p.evaluate(() => scrollY)) - top) < 5,
    "restore dashboard scroll position",
  );
  assert.equal(
    await p
      .locator(".kinds")
      .getByText("Travel", { exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  const pair = p.locator(".print-pair").first();
  const start = await pair.getAttribute("style");
  await p.getByRole("button", { name: "Study", exact: true }).tap();
  assert.notEqual(await pair.getAttribute("style"), start);
  assert.match(
    await p.getByLabel("Specific intention").getAttribute("placeholder"),
    /Review notes/,
  );
  const more = p.locator(".kinds button[aria-expanded]");
  const box = await more.boundingBox();
  await p.mouse.move(box.x + 14, box.y + 18);
  await p.mouse.down();
  assert.equal(await more.getAttribute("data-contact"), "plain");
  assert.match(
    await more.evaluate((el) => getComputedStyle(el).backgroundImage),
    /radial-gradient/,
  );
  await p.mouse.move(1, 1);
  await p.mouse.up();
  assert.equal(await p.locator("[data-contact]").count(), 0);
  assert.equal(await more.getAttribute("aria-expanded"), "false");
  await more.focus();
  await p.keyboard.down("Space");
  assert.equal(await more.getAttribute("data-contact"), "plain");
  await p.keyboard.up("Space");
  await p.waitForSelector(".kinds button[aria-expanded=true]");
  await p.waitForSelector("[data-contact]", { state: "detached" });
  await more.dispatchEvent("pointerdown", {
    isPrimary: true,
    pointerId: 19,
    button: 0,
  });
  await more.dispatchEvent("pointercancel", { pointerId: 19 });
  assert.equal(await p.locator("[data-contact]").count(), 0);
  await p.locator(".kinds button[aria-pressed]").last().tap();
  await p.getByRole("button", { name: "Find my people" }).tap();
  await p.locator(".intersections").waitFor();
  await p.getByRole("button", { name: /Preview a Signal/ }).tap();
  await p.locator("#publish[open]").waitFor();
  await p.locator("#publish summary").tap();
  await p.locator(".week button").nth(3).tap();
  assert.equal(
    await p.locator(".week button").nth(3).getAttribute("aria-pressed"),
    "true",
  );
  activities = true;
  await p.reload();
  await p.getByText("Sketch club", { exact: true }).first().waitFor();
  await p.locator(".week button").nth(3).tap();
  await p.locator(".selection-date").filter({ hasText: "1 open" }).waitFor();
  assert.equal(
    await p.locator(".home-grid").getByText("Sketch club").count(),
    0,
  );
  await p.locator(".all-dates").tap();
  await p.locator(".home-grid").getByText("Sketch club").waitFor();
  await p.locator(".shade-toggle").tap();
  await p.waitForSelector("html.dark");
  await p.locator(".shade-toggle").tap();
  await p.waitForSelector("html:not(.dark)");
  activities = false;
  people = true;
  await screen("discover", ".profile-cover");
  await p.getByLabel("Skip " + other.name).tap();
  await p.getByText("Undo last").tap();
  await p.getByText(/In common ·/).tap();
  await p.getByRole("dialog").getByText("Living Intersection").waitFor();
  await p.keyboard.press("Escape");
  people = false;
  await screen("discover", ".campus-print");
  assert.equal(await p.getByText("Next people").count(), 0);
  await p.getByText("Explore plans", { exact: true }).tap();
  await p.getByText("Start a plan", { exact: true }).tap();
  await p.getByRole("dialog").waitFor();
  await p.keyboard.press("Escape");
  await screen("happening-now", ".campus-print");
  await p.getByText("My plans", { exact: true }).tap();
  await p.getByText("Explore plans", { exact: true }).tap();
  await p.locator(".filter-strip button").last().click();
  await p.getByText("Show all activities").click();
  await p.waitForFunction(
    () => document.querySelector(".filter-strip")?.scrollLeft < 2,
  );
  await screen("matches", ".campus-print");
  await screen("conversations", ".campus-print");
  await p.getByText("View connections").tap();
  await p.waitForURL("**/matches");
  await screen("notifications", ".alert-row");
  await p.getByLabel("Hide read alert for this visit").tap();
  assert.equal(await p.locator(".alert-row").count(), 0);
  await p.getByText("Undo", { exact: true }).tap();
  await p.getByText("Read alert", { exact: true }).waitFor();
  await screen("settings", ".materials");
  await p.getByText("Replay opening").tap();
  await intro.waitFor();
  await p.keyboard.press("Escape");
  await intro.waitFor({ state: "detached" });
  const intensity = p.getByRole("slider", { name: "Artwork intensity" });
  await intensity.press("ArrowLeft");
  assert.equal(await intensity.inputValue(), "64");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.locator(".materials button").nth(2).tap();
  assert.equal(await p.locator("html").getAttribute("data-material"), "Cobalt");
  await p.getByLabel("Graphic language").selectOption("Topographical");
  await p.getByText("Apply and save", { exact: true }).tap();
  await p.getByText("Appearance saved").waitFor();
  assert.equal(await p.locator("[data-contact]").count(), 0);
  await p.getByText("Previous look", { exact: true }).tap();
  assert.notEqual(
    await p.locator("html").getAttribute("data-material"),
    "Cobalt",
  );
  await p.getByText("Cancel", { exact: true }).first().tap();
  assert.equal(await p.locator("html").getAttribute("data-material"), "Cobalt");
  await p.goto(base + "/profile/3");
  await p.locator(".intersection-trigger").tap();
  await p.getByText(/No shared profile tags/).waitFor();
  chat = true;
  await screen("profile/2", ".intersection-trigger");
  await p.locator(".intersection-trigger").tap();
  await p.getByRole("dialog").getByText("Thursday evenings").waitFor();
  assert.equal(await p.getByRole("dialog").getByText("Coffee").count(), 0);
  await p
    .getByRole("dialog")
    .getByText("Suggest a plan", { exact: false })
    .tap();
  await p.getByLabel("Proposed time").waitFor();
  await p.getByRole("button", { name: "Suggest a plan", exact: true }).tap();
  await p.getByLabel("Quote message").last().tap();
  const draft = p.getByLabel("Message", { exact: true });
  assert.match(await draft.inputValue(), /library/);
  await draft.fill("");
  const bubble = p.locator(".reply-bubble").last();
  for (const [event, clientX] of [
    ["pointerdown", 75],
    ["pointermove", 110],
    ["pointerup", 140],
  ]) {
    await bubble.dispatchEvent(event, {
      pointerId: 12,
      pointerType: "touch",
      isPrimary: true,
      clientX,
      clientY: 300,
    });
  }
  assert.match(await draft.inputValue(), /library/);
  await draft.fill("Unsent\n🙂");
  await p.getByLabel("Back to messages").tap();
  await p.getByText("Unsent draft").tap();
  await draft.waitFor();
  assert.equal(await draft.inputValue(), "Unsent\n🙂");
  assert.equal(history.length, 30);
  await screen("conversations", ".pin-chat");
  const names = p.locator(".thread-row h2");
  await p.getByLabel("Pin chat with Mira").tap();
  assert.equal(await names.first().textContent(), "Mira");
  await p.reload();
  await p.locator(".pin-chat[aria-pressed=true]").waitFor();
  assert.equal(await names.first().textContent(), "Mira");
  await p.getByRole("button", { name: "Unread", exact: true }).tap();
  assert.equal(await names.count(), 1);
  await p.getByLabel("Search conversations").fill("missing");
  await p.getByText("Show all chats").tap();
  assert.equal(await names.count(), 2);
  await p.getByLabel("Pin chat with Mira").press("Enter");
  assert.equal(await names.first().textContent(), other.name);
  await screen("conversations/1", ".chat-wall");
  const wall = p.locator(".chat-wall");
  await wall.evaluate((el) => (el.scrollTop = 90));
  await p.waitForTimeout(180);
  history.push({ ...history[0], id: 31, content: "hey" });
  await p.getByText("New messages", { exact: true }).waitFor();
  assert(Math.abs((await wall.evaluate((el) => el.scrollTop)) - 90) < 3);
  await p.getByText("New messages", { exact: true }).tap();
  assert(
    await wall.evaluate(
      (el) => el.scrollHeight - el.clientHeight - el.scrollTop < 3,
    ),
  );
  await p.getByLabel("Message", { exact: true }).fill("See you at five");
  await p.getByRole("button", { name: "Send", exact: true }).tap();
  await p
    .getByText("Message sent", { exact: true })
    .waitFor({ state: "attached" });
  await p.getByText("See you at five", { exact: true }).waitFor();
  await p.evaluate(() => sessionStorage.removeItem("circl:intro-seen"));
  await p.goto(base + "/dashboard");
  await p.locator(".kinds").waitFor();
  assert.equal(await intro.count(), 0);
  assert.deepEqual(failures, []);
  console.log(engine, "passed");
} finally {
  await b.close();
}
