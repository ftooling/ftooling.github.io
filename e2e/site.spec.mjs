// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Real-browser Playwright E2E for the built ftooling.dev portal site.

import { test, expect } from "playwright/test";

const SITE_ORIGIN = "http://127.0.0.1:4175";

function trackPage(page) {
  const errors = [];
  const badResponses = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("response", (response) => {
    if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`);
  });
  return { errors, badResponses };
}

async function expectNoOverflow(page, label) {
  const report = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    body: document.body.scrollWidth - document.body.clientWidth,
  }));
  expect(report.document, `${label}: document horizontal overflow`).toBeLessThanOrEqual(0);
  expect(report.body, `${label}: body horizontal overflow`).toBeLessThanOrEqual(0);
}

async function brokenImages(page) {
  return page.evaluate(() =>
    [...document.images]
      .map((image) => ({ src: image.src, ok: image.complete && image.naturalWidth > 0 }))
      .filter((item) => !item.ok),
  );
}

test("search opens, returns index results, and closes after selection", async ({ page }) => {
  const tracker = trackPage(page);
  await page.goto(`${SITE_ORIGIN}/`, { waitUntil: "networkidle" });
  await expectNoOverflow(page, "home desktop");
  const searchButton = page.locator(".VPNavBarSearchButton");
  await expect(searchButton).toBeVisible();
  await searchButton.click();
  const input = page.locator("#localsearch-input");
  await expect(input).toBeVisible();
  await input.fill("fcode");
  const results = page.locator(".VPLocalSearchBox .result");
  await expect(results.first()).toBeVisible();
  expect(await results.count()).toBeGreaterThan(0);
  await results.first().click();
  await expect(page.locator(".VPLocalSearchBox")).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`^${SITE_ORIGIN}/(#.*)?$`));
  expect(tracker.errors, "console errors").toEqual([]);
  expect(tracker.badResponses, "HTTP failures").toEqual([]);
});


test("brand wordmark rests on ftooling, reveals f*cktooling with zero layout shift and no typo", async ({ page }) => {
  const tracker = trackPage(page);
  await page.goto(`${SITE_ORIGIN}/`, { waitUntil: "networkidle" });
  const wordmark = page.locator(".brand-wordmark");
  await expect(wordmark).toBeVisible();
  await expect(wordmark).toHaveAttribute("aria-label", "ftooling");
  await expect(wordmark.locator(".wordmark-formal")).toHaveText("ftooling");
  await expect(wordmark.locator(".wordmark-playful")).toHaveText("f*cktooling");

  const bodyText = await page.locator("body").innerText();
  expect(bodyText).not.toContain("f*ccode");
  expect(bodyText).not.toContain("f*ccotooling");
  expect(await page.content()).not.toContain("f*ccotooling");

  const beforeBox = await wordmark.boundingBox();
  const beforeScroll = await page.evaluate(() => document.documentElement.scrollWidth);
  await wordmark.hover();
  await expect(wordmark.locator(".wordmark-playful")).toHaveCSS("opacity", "1");
  const hoverBox = await wordmark.boundingBox();
  expect(Math.abs((hoverBox?.width ?? 0) - (beforeBox?.width ?? 0))).toBeLessThanOrEqual(0.5);
  expect(Math.abs((hoverBox?.height ?? 0) - (beforeBox?.height ?? 0))).toBeLessThanOrEqual(0.5);
  await wordmark.click();
  await expect(wordmark).toHaveClass(/is-revealed/);
  await expect(wordmark.locator(".wordmark-playful")).toHaveCSS("opacity", "1");
  const afterBox = await wordmark.boundingBox();
  expect(Math.abs((afterBox?.width ?? 0) - (beforeBox?.width ?? 0))).toBeLessThanOrEqual(0.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(beforeScroll);

  const reduced = await page.evaluate(() => {
    const face = document.querySelector(".wordmark-face");
    return face ? getComputedStyle(face).transitionDuration : "0s";
  });
  expect(reduced.length).toBeGreaterThan(0);
  await expectNoOverflow(page, "wordmark reveal");
  expect(tracker.errors, "console errors").toEqual([]);
  expect(tracker.badResponses, "HTTP failures").toEqual([]);
});

test("theme toggle, code copy, navigation, images, and mobile drawer work", async ({ page }) => {
  const tracker = trackPage(page);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`${SITE_ORIGIN}/`, { waitUntil: "networkidle" });
  const html = page.locator("html");
  const beforeDark = await html.evaluate((el) => el.classList.contains("dark"));
  await page.locator(".VPSwitchAppearance").click();
  await expect.poll(() => html.evaluate((el) => el.classList.contains("dark"))).not.toBe(beforeDark);
  await page.locator(".VPSwitchAppearance").click();
  await expect.poll(() => html.evaluate((el) => el.classList.contains("dark"))).toBe(beforeDark);

  const copyButton = page.locator("div[class*='language-'] > button.copy").first();
  await expect(copyButton).toBeVisible();
  await copyButton.click();
  await expect(copyButton).toHaveClass(/copied/);

  const navLinks = page.locator(".VPNavBarMenuLink");
  expect(await navLinks.count()).toBeGreaterThanOrEqual(3);
  for (const link of await navLinks.all()) {
    await expect(link).toHaveAttribute("href", /^https:\/\//);
  }
  await expectNoOverflow(page, "home desktop after interactions");
  expect(await brokenImages(page), "broken images").toEqual([]);
  expect(tracker.errors, "console errors").toEqual([]);
  expect(tracker.badResponses, "HTTP failures").toEqual([]);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${SITE_ORIGIN}/`, { waitUntil: "networkidle" });
  await expectNoOverflow(page, "home mobile");
  const hamburger = page.locator(".VPNavBarHamburger");
  await expect(hamburger).toBeVisible();
  await hamburger.click();
  await expect(page.locator(".VPNavScreen")).toBeVisible();
  await expectNoOverflow(page, "mobile drawer open");
  await hamburger.click();
  await expect(page.locator(".VPNavScreen")).toBeHidden();
  expect(await brokenImages(page), "mobile broken images").toEqual([]);
  expect(tracker.errors, "console errors").toEqual([]);
  expect(tracker.badResponses, "HTTP failures").toEqual([]);
});

test("all internal links and local assets resolve", async ({ page, request }) => {
  const tracker = trackPage(page);
  const response = await request.get(`${SITE_ORIGIN}/`);
  expect(response.status()).toBeLessThan(400);
  const html = await response.text();
  const internal = new Set();
  const assets = new Set();
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const value = match[1];
    if (!value || value.startsWith("#") || value.startsWith("mailto:") || value.startsWith("data:")) continue;
    if (value.startsWith("https://") || value.startsWith("http://")) {
      expect(value, "external links must be absolute https URLs").toMatch(/^https:\/\//);
      continue;
    }
    const resolved = new URL(value, `${SITE_ORIGIN}/`).href;
    if (resolved.includes("/assets/") || /\.(css|js|png|jpe?g|gif|svg|ico|webp|woff2?)(\?|$)/i.test(resolved)) {
      assets.add(resolved);
    } else {
      internal.add(resolved.split("#")[0]);
    }
  }
  for (const link of internal) {
    const res = await request.get(link);
    expect(res.status(), `internal link ${link}`).toBeLessThan(400);
  }
  for (const asset of assets) {
    const res = await request.get(asset);
    expect(res.status(), `asset ${asset}`).toBeLessThan(400);
  }
  await page.goto(`${SITE_ORIGIN}/`, { waitUntil: "networkidle" });
  expect(await brokenImages(page), "broken images").toEqual([]);
  await expectNoOverflow(page, "home audit");
  expect(tracker.errors, "console errors").toEqual([]);
  expect(tracker.badResponses, "HTTP failures").toEqual([]);
});
