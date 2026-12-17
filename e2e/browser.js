import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Builder, By, Key, error } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";
import { browserServices } from "./services.js";

export async function openBrowser(t, { base, tmp, live }) {
  const options = new chrome.Options()
    .addArguments("--disable-background-networking", "--disable-dev-shm-usage", "--window-size=1360,960")
    .setUserPreferences({
      "download.default_directory": tmp,
      "download.prompt_for_download": false,
      credentials_enable_service: false,
      "profile.password_manager_enabled": false,
    });
  if (!live)
    options.addArguments("--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1");
  if (!process.env.SHOW_BROWSER) options.addArguments("--headless=new");
  const driver = await new Builder().forBrowser("chrome").setChromeOptions(options).build();
  t.after(() => driver.quit());
  const cdp = (method, params) => driver.sendDevToolsCommand(method, params);
  if (!live)
    await cdp("Page.addScriptToEvaluateOnNewDocument", {
      source: "(" + browserServices.toString() + ")()",
    });
  const js = (script, ...args) => driver.executeScript(script, ...args);
  const go = (path) => driver.get(base + path);
  const wait = (fn, label) =>
    driver.wait(
      async () => {
        try {
          return await fn();
        } catch (e) {
          if (e instanceof error.StaleElementReferenceError || e instanceof error.NoSuchElementError)
            return false;
          throw e;
        }
      },
      live ? 25000 : 8000,
      label,
      100,
    );
  const find = (selector) =>
    wait(async () => {
      const nodes = await driver.findElements(
        typeof selector === "string" ? By.css(selector) : selector,
      );
      for (const node of nodes) if (await node.isDisplayed()) return node;
    }, "Missing " + selector);
  const btn = (label) => By.xpath(`//button[normalize-space(.)="${label}" or @aria-label="${label}"]`);
  const click = async (selector) =>
    wait(async () => {
      const node = await find(selector);
      await js("arguments[0].scrollIntoView({block:'center',behavior:'instant'})", node);
      if (!(await node.isEnabled())) return false;
      try {
        await node.click();
        return true;
      } catch (e) {
        if (e instanceof error.ElementClickInterceptedError) return false;
        throw e;
      }
    }, "Cannot click " + selector);
  const fill = async (selector, value) => {
    const field = await find(selector);
    await field.sendKeys(Key.chord(Key.CONTROL, "a"), Key.BACK_SPACE, value);
  };
  const see = (text) =>
    wait(() => js("return document.body.innerText.includes(arguments[0])", text), "Expected " + text);
  const path = (part) =>
    wait(async () => (await driver.getCurrentUrl()).startsWith(base + part), "Expected URL " + part);
  const value = async (css) => (await find(css)).getAttribute("value");
  const check = async (name, session, fn) =>
    t.test(name, async (context) => {
      await go("/");
      await js(
        `localStorage.clear();sessionStorage.clear();
      if(arguments[0]) {
        localStorage.setItem("wops_access_token",arguments[0].access_token);
        localStorage.setItem("wops_refresh_token",arguments[0].refresh_token);
      }`,
        session,
      );
      try {
        await fn(context);
      } catch (e) {
        const filename = join("test-results", name.split(" ")[0] + ".png");
        await mkdir("test-results", { recursive: true });
        await writeFile(filename, await driver.takeScreenshot(), "base64");
        console.error(
          "Screenshot:",
          filename,
          await driver.getCurrentUrl(),
          (await js("return document.body.innerText")).slice(-360),
        );
        throw e;
      } finally {
        await cdp("Emulation.clearDeviceMetricsOverride", {});
      }
    });
  const mobile = async () =>
    cdp("Emulation.setDeviceMetricsOverride", {
      mobile: true,
      width: 375,
      height: 812,
      deviceScaleFactor: 1,
    });
  const fits = async () =>
    assert(await js("return document.documentElement.scrollWidth<=innerWidth"), "Horizontal overflow");
  return { driver, js, wait, check, click, btn, see, find, fill, go, path, value, mobile, fits };
}
