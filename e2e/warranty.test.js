import test from "node:test";
import assert from "node:assert/strict";
import { By, Key } from "selenium-webdriver";
import { join } from "node:path";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { startApp } from "./server.js";
import { openBrowser } from "./browser.js";

test("WarrantyOps • Selenium + Express + MongoDB", async (t) => {
  const app = await startApp(t);
  const { api, tmp } = app;
  const { driver, js, wait, check, click, btn, see, find, fill, go, path, value, mobile, fits } =
    await openBrowser(t, app);
  const password = "SamplePass2026!";
  const account = async (name) => {
    const result = await api("/auth/register", {
      method: "POST",
      body: { fullname: "QA " + name, email: name + "@example.com", password },
    });
    assert.equal(result.status, 201, result.message);
    return result;
  };
  const owner = await account("owner");
  const token = owner.access_token;
  const make = (serialNumber, productName, extra = {}) =>
    api("/records", {
      token,
      method: "POST",
      body: {
        serialNumber,
        productName,
        warrantyProvider: "FPT Shop",
        customerName: "QA Test",
        customerPhone: "0900000001",
        periodMonths: 12,
        ...extra,
      },
    });
  const ago = (days) => new Date(Date.now() - days * 86400000).toISOString();
  const phone = await make("QA-PHONE", "Điện thoại Pixel", { purchaseDate: ago(350) });
  assert.equal(phone.status, 201, phone.message);
  assert.equal(phone.data.computedStatus, "expiring");
  assert.equal((await make("QA-LAPTOP", "Laptop QA")).data.computedStatus, "active");
  assert.equal(
    (await make("QA-OLD", "Máy ảnh QA", { purchaseDate: ago(450) })).data.computedStatus,
    "expired",
  );

  await check("HERO01 Mobile sample certificates and keyboard navigation", null, async () => {
    await mobile();
    await go("/");
    assert.match(await (await find(".wd-id")).getText(), /phiếu minh họa/i);
    await see("MacBook Air M3");
    await click(btn("Phiếu tiếp theo"));
    await see("iPhone 15 Pro");
    await (await find(btn("Phiếu tiếp theo"))).sendKeys(Key.ARROW_LEFT);
    await see("MacBook Air M3");
    await fits();
  });

  await check("HERO02 Real expiry and deep link to the selected certificate", owner, async () => {
    await go("/");
    await find(".wd-stats");
    await see("Điện thoại Pixel");
    assert.equal(await (await find(".wd-time b")).getText(), String(phone.data.daysRemaining));
    await click(btn("Phiếu tiếp theo"));
    await see("Laptop QA");
    await click(".wd-sheet");
    await path("/lookup?q=QA-LAPTOP");
  });

  await check("AUTH01 Guest access and private page redirects", null, async () => {
    for (const route of ["/home", "/my-devices?add=1", "/lookup?q=QA-PHONE", "/stores"]) {
      await go(route);
      await path("/auth");
      await find(".ops-auth form");
      assert.equal(await js("return document.body.innerText.includes('Điện thoại Pixel')"), false);
    }
    await go("/");
    await click(".ops-ghost");
    await path("/auth");
  });

  await check("AUTH02 Register, return to requested page, logout, login", null, async () => {
    await go("/lookup");
    await path("/auth");
    await click(btn("Tạo tài khoản"));
    await fill('[placeholder="Nguyễn Văn Minh"]', "QA Browser");
    await fill('[placeholder="minh.nguyen@email.com"]', "browser@example.com");
    await fill('[placeholder="0909123456"]', "0900123899");
    await fill(".ops-auth input[type=password]", password);
    await click(".ops-auth [type=submit]");
    await path("/lookup");
    await see("Thêm thiết bị đầu tiên");
    await click('[title="Đăng xuất"]');
    await wait(() => js("return !localStorage.getItem('wops_access_token')"), "logout");
    await go("/home");
    await path("/auth");
    await fill('.ops-auth [placeholder="tuan.tran@gmail.com"]', "browser@example.com");
    await fill(".ops-auth input[type=password]", password);
    await click(".ops-auth [type=submit]");
    await path("/home");
    await see("QA Browser");
  });

  await check(
    "DEVICE01 Add device, QR certificate, print, PNG, renewal and calendar",
    await account("device"),
    async () => {
      await go("/my-devices");
      await click(btn("Thêm thiết bị"));
      await fill('[placeholder*="MBP16"]', "CERT-001");
      await fill('[placeholder*="MacBook Pro"]', "MacBook QA");
      await fill("[name=warrantyProvider]", "FPT Shop");
      await fill('[placeholder^="Họ và tên chủ"]', "QA Device");
      await fill('[placeholder^="Số điện thoại"]', "0900000023");
      await click(btn("Lưu thiết bị"));
      await find("canvas");
      await click(btn("In chứng từ"));
      await wait(() => js("return window.printRequested"), "Print not requested");
      // Chrome emits a /Page dictionary per printed sheet and a separate /Pages tree.
      const pdf = await driver.printPage({ width: 21, height: 29.7, background: true });
      const sheets = Buffer.from(pdf, "base64").toString("latin1").match(/\/Type\s*\/Page\b/g);
      assert.equal(sheets?.length, 1, "Certificate must fit on one A4 sheet");
      const download = async (ext) =>
        wait(async () => (await readdir(tmp)).find((f) => f.endsWith(ext)), "Missing download " + ext);
      await click(btn("Tải ảnh chứng nhận (PNG)"));
      const png = await readFile(join(tmp, await download(".png")));
      assert.equal(png.toString("ascii", 1, 4), "PNG");
      await go("/my-devices");
      await see("MacBook QA");
      await click('[title*="(.ics)"]');
      assert.match(await readFile(join(tmp, await download(".ics")), "utf8"), /BEGIN:VEVENT/);
      await click(btn("Gia hạn"));
      await click(btn("Xác nhận gia hạn"));
      await wait(
        async () =>
          (
            await api("/records/lookup?q=CERT-001", {
              token: await js("return localStorage.getItem('wops_access_token')"),
            })
          ).data?.renewalHistory.length === 1,
        "Renewal not persisted",
      );
    },
  );

  await check(
    "LOOKUP01 Quick search, accent-insensitive search, detail, QR deep link",
    owner,
    async () => {
      await go("/");
      await click(".ops-ghost");
      await fill("dialog input", "dien thoai");
      await click("dialog [data-device]");
      await path("/lookup?q=QA-PHONE");
      await see("Điện thoại Pixel");
      await click(btn("Chọn thiết bị khác"));
      await fill(".device-field input", "notfound");
      await see("Không tìm thấy thiết bị");
      await click(btn("xem tất cả"));
      await fill(".device-field input", "QA-LAPTOP");
      await (await find(".device-field input")).sendKeys(Key.ENTER);
      await path("/lookup?q=QA-LAPTOP");
      await see("Laptop QA");
      await go("/lookup?q=QA-OLD");
      await see("Máy ảnh QA");
    },
  );

  await check("LOOKUP02 Batch comparison and missing codes", owner, async () => {
    await go("/lookup");
    await click(btn("Tra nhiều mã"));
    await fill("textarea", "QA-PHONE\nQA-OLD\nNO-SERIAL");
    await click(btn("Kiểm tra danh sách"));
    await see("Chưa đăng ký trong kho chứng từ");
    await see("Máy ảnh QA");
    await click(btn("QA-PHONE"));
    await path("/lookup?q=QA-PHONE");
    await see("Điện thoại Pixel");
  });

  await check("FILTER01 Expiry alerts and search across both inventories", owner, async () => {
    await go("/home?filter=expiring");
    await see("Điện thoại Pixel");
    assert(!(await js("return document.body.innerText.includes('Laptop QA')")));
    await fill(".ops-filters input", "no-match-00000");
    await see("Không tìm thấy hồ sơ phù hợp");
    await click(btn("Xóa bộ lọc"));
    await see("Laptop QA");
    await click(".expiry-fold summary");
    await find(".expiry-fold .locator-panel");
    await click(".expiry-fold summary");
    await wait(() => js("return !document.querySelector('.expiry-fold .locator-panel')"), "collapse store finder");
    for (const route of ["/home", "/my-devices"]) {
      await go(route);
      await see("Laptop QA");
      await fill(".ops-filters input", "may anh");
      await see("Máy ảnh QA");
      await wait(() => js("return !document.body.innerText.includes('Laptop QA')"), "filter list");
    }
  });

  await check("AI01 Receipt upload requires consent, OCR preview and apply", owner, async () => {
    const image = join(tmp, "receipt.png");
    await go("/my-devices?add=1");
    // Generate a real PNG that exceeds the free provider's limit after base64 encoding.
    const png = await js(`
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1100;
      const ctx = canvas.getContext("2d");
      const pixels = ctx.createImageData(1100, 1100);
      for (let i=0; i<pixels.data.length; i+=4) {
        pixels.data[i] = Math.random()*255;
        pixels.data[i+1] = Math.random()*255;
        pixels.data[i+2] = Math.random()*255;
        pixels.data[i+3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      return canvas.toDataURL().split(",")[1];
    `);
    assert(png.length > 4000000);
    await writeFile(image, Buffer.from(png, "base64"));
    await (
      await driver.wait(
        async () => (await driver.findElements(By.css(".wa-import input[type=file]")))[0],
        5000,
      )
    ).sendKeys(image);
    await find('.wa-receipt[src^="data:image/jpeg"]');
    assert(await js("return document.querySelector('.wa-receipt').src.length < 3800000"));
    assert.equal(await (await find(btn("Đọc chứng từ"))).isEnabled(), false);
    await click(".wa-import input[type=checkbox]");
    await click(btn("Đọc chứng từ"));
    await see("Kiểm tra ngày mua");
    await click(btn("Áp dụng vào form"));
    assert.equal(await value('[placeholder*="MBP16"]'), "OCR-2026");
    assert.equal(await value("[name=warrantyProvider]"), "FPT Shop");
  });
  await check("HOME01 Register certificate from the dashboard", await account("home"), async () => {
    await go("/home");
    await click(btn("Thêm hồ sơ"));
    await fill('[placeholder*="DLXPS"]', "HOME-2026");
    await fill('[placeholder*="MacBook Air"]', "MacBook Air QA");
    await fill("[name=warrantyProvider]", "FPT Shop");
    await fill('[placeholder="Nguyễn Minh Quân"]', "QA Home");
    await fill('[placeholder="0912.345.678"]', "0900000045");
    // HTML date inputs use different field orders depending on Chrome's locale.
    await js(
      `const input=arguments[0];
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,arguments[1]);
      input.dispatchEvent(new Event('input',{bubbles:true}));`,
      await find("input[type=date]"),
      ago(1).slice(0, 10),
    );
    await click(btn("Lưu & tạo thẻ QR"));
    await find("canvas");
    await go("/lookup?q=HOME-2026");
    await see("MacBook Air QA");
  });

  await check("STORE01 Area, map markers, directions, review filtering and cache", owner, async () => {
    await go("/stores?serial=QA-PHONE");
    await click(".store-cities button");
    await click(".locator-area");
    await see("2 địa điểm");
    await click(btn("Gần nhất"));
    await click(By.xpath('//*[contains(@class,"locator-pin") and normalize-space(.)="2"]'));
    const selected = (address) =>
      wait(
        () =>
          js(
            "return document.querySelector('.locator-place h3')?.innerText.includes(arguments[0])",
            address,
          ),
        address,
      );
    await selected("13 Hàm Nghi");
    await click(".store-choices button");
    await selected("12 Hàm Nghi");
    await click(btn("Vẽ đường ô tô"));
    await see("900 m · khoảng 3 phút");
    await click(btn("Ẩn tuyến đường"));
    await click(btn("Xem phản hồi 1–4 sao"));
    await find(".review-themes");
    assert.equal(await (await find(".branch-score strong")).getText(), "4.6");
    await click(btn("Điểm cao"));
    await selected("12 Hàm Nghi");
    await see("2/3 bài có nội dung phù hợp");
    await click(btn("Xem thêm trên Google Maps"));
    await see("325 lượt đánh giá");
    await click(btn("Quay lại bản đồ"));
    await driver.navigate().refresh();
    await find(".review-themes");
    assert.equal(app.calls.filter((x) => x === "google_maps_reviews").length, 1);
  });

  await check("STORE02 Mobile GPS and persistent provider change", owner, async () => {
    await mobile();
    await go("/stores?serial=QA-LAPTOP");
    await click(btn("Dùng vị trí hiện tại"));
    await see("GPS · 16.0600, 108.2100");
    await find(".store-choices button");
    await fits();
    await click(".locator-provider button");
    await fill("[name=warrantyProvider]", "QA Center");
    await click(btn("Lưu đơn vị"));
    await see("QA Center");
    assert.equal(
      (await api("/records/lookup?q=QA-LAPTOP", { token })).data.warrantyProvider,
      "QA Center",
    );
    await go("/lookup");
    await see("Laptop QA");
    await fits();
  });

  await check("STORE03 Fall back to area selection when GPS permission is denied", owner, async () => {
    await go("/stores?serial=QA-PHONE");
    await js("navigator.geolocation.getCurrentPosition = (_, fail) => fail({code:1})");
    await click(btn("Dùng vị trí hiện tại"));
    await see("Không lấy được GPS");
    await click(".store-cities button");
    await click(".locator-area");
    await see("Khu vực đã chọn");
    await find(".store-choices button");
  });

  await check("AI02 Consent, warranty preparation and editable summary", owner, async () => {
    await go("/stores?serial=QA-PHONE");
    await click(btn("Chuẩn bị bảo hành ↗"));
    await fill(".wa-prepare textarea", "Màn hình bị nhấp nháy khi đang sạc điện thoại");
    const prepare = btn("Nhờ AI hoàn thiện");
    assert.equal(await (await find(prepare)).isEnabled(), false);
    await click(".wa-prepare input[type=checkbox]");
    await click(prepare);
    const draft = 'textarea[aria-label="Sửa bản nháp AI"]';
    assert.equal(await value(draft), "Màn hình nhấp nháy khi sạc.");
    await fill(draft, "Đã thử cáp mới");
    assert.equal(await value(draft), "Đã thử cáp mới");
  });

  await check("NEWS01 Read and bookmark a guide across reloads", null, async () => {
    await go("/news");
    await click(btn("Cẩm nang"));
    const headline = ".press-front h2 button";
    const title = await (await find(headline)).getText();
    await click(".press-front .press-bookmark");
    await click(headline);
    assert.equal(await (await find("#reader-title")).getText(), title);
    await click('[aria-label="Đóng bài viết"]');
    await driver.navigate().refresh();
    await click(btn("Đã lưu (1)"));
    await see(title);
    await click(".press-front .press-bookmark");
    await see("Nhấn biểu tượng đánh dấu");
  });

  await check("NEWS02 Search by device when external news is unavailable", null, async () => {
    await go("/news");
    await fill('[aria-label="Tên dòng máy"]', "TestPhone");
    await click('[aria-label="Tìm tin"]');
    await path("/news?device=TestPhone");
    await see("Chưa có bài báo hoặc thảo luận khớp với TestPhone");
    await see("Gợi ý kiểm tra chung");
    await click(btn("Cẩm nang"));
    await find(".press-front h2 button");
  });

  const reader = await account("reader");
  const articleRecord = await api("/records", {
    token: reader.access_token, method: "POST",
    body: { serialNumber: "NEWS-001", productName: "Pixel 8", warrantyProvider: "FPT Shop",
      customerName: "QA News", customerPhone: "0900000009", periodMonths: 12 },
  });
  assert.equal(articleRecord.status, 201);
  await check("NEWS03 Model-specific articles from home, inventory and store finder", reader, async () => {
    await mobile();
    await go("/");
    await click(btn("Tìm bài báo và lỗi thường gặp"));
    const article = await find(".device-headlines .press-grid a");
    assert.equal(await article.getAttribute("href"), "https://example.org/pixel-8");
    await fits();
    for (const route of ["/my-devices", "/stores?serial=NEWS-001"]) {
      await go(route);
      await click(By.linkText("Bài báo và lỗi thường gặp"));
      await path("/news?device=Pixel%208");
      await see("Gợi ý kiểm tra cho Pixel 8");
      await see("Pixel 8 battery issue after update");
      await see("Pin và sạc");
      assert(await js("return !document.querySelector('.press-front .press-cover') && !/BIOS|quạt/.test(document.querySelector('.device-notes').textContent)"));
      await click(".device-notes details summary");
      await find(".device-notes details[open] p");
      await click(".press-notes summary");
      await click(".press-notes input");
      await see("1/3");
      await fits();
    }
  });

  await check("AI03 Public assistant and saved device insights without news", owner, async () => {
    await go("/");
    await click(btn("Hỏi trợ lý"));
    await fill('[aria-label="Tên dòng thiết bị"]', "Pixel QA");
    await click('[aria-label="Tìm lỗi"]');
    await see("Chưa có bài viết khớp");
    await go("/my-devices");
    await click('button[title^="Quét lỗi"]');
    await see("Bài viết đã quét");
  });

  await t.test("API01 Owner isolation for read, batch, edit, renewal and deletion", async () => {
    const other = (await account("other")).access_token;
    const url = "/records/" + phone.data._id;
    assert.equal((await api(url)).status, 401);
    for (const [method, suffix, body] of [
      ["GET", ""],
      ["PATCH", "", { warrantyProvider: "Wrong" }],
      ["POST", "/renew", { months: 3 }],
      ["DELETE", ""],
    ]) {
      assert.equal((await api(url + suffix, { token: other, method, body })).status, 404, method);
    }
    assert.equal((await api("/records/lookup?q=QA-PHONE", { token: other })).found, false);
    const batch = await api("/records/batch-check", {
      method: "POST",
      token: other,
      body: { serials: ["QA-PHONE"] },
    });
    assert.equal(batch.data[0].found, false);
    assert.equal((await api(url, { token })).data.warrantyProvider, "FPT Shop");
  });
  await t.test("API02 Duplicate serial rejected and deleted records disappear", async () => {
    const item = await make("QA-DELETE", "Tablet QA");
    assert.equal(item.status, 201);
    assert.equal((await make("QA-DELETE", "Tablet QA")).status, 409);
    assert.equal((await api("/records/" + item.data._id, { token, method: "DELETE" })).success, true);
    assert.equal((await api("/records/lookup?q=QA-DELETE", { token })).found, false);
  });
  await t.test("API03 Refresh session, logout and reject revoked tokens", async () => {
    const session = await account("session");
    const refresh = (refresh_token) =>
      api("/auth/refresh-token", { method: "POST", body: { refresh_token } });
    const renewed = await refresh(session.refresh_token);
    assert.equal(renewed.status, 200);
    const token = renewed.access_token;
    assert.equal((await api("/auth/me", { token })).status, 200);
    assert.equal((await api("/auth/logout", { token, method: "POST" })).status, 200);
    assert.equal((await api("/auth/me", { token })).status, 401);
    assert.equal((await refresh(renewed.refresh_token)).status, 401);
  });
  await t.test("CRAWL01 One feed worker, duplicate removal and ad exclusion", async () => {
    const { runFeed } = await import("../backend/src/services/warrantyCrawler.js");
    const source = { id: "qa-feed", host: "voz.vn", url: "https://voz.vn/feed" };
    const item = {
      title: "Tôi đã đi bảo hành tại FPT Shop và phải chờ linh kiện hai tuần",
      link: "https://voz.vn/t/qa",
      pubDate: ago(1),
    };
    let loads = 0;
    const load = async () => {
      loads++;
      return {
        items: [item, item, { ...item, link: item.link + "2", title: "Khuyến mãi " + item.title }],
      };
    };
    const results = await Promise.all([runFeed(app.db, source, load), runFeed(app.db, source, load)]);
    assert.equal(loads, 1);
    assert.equal(results.find(Boolean).added, 1);
    assert.equal(await app.db.collection("warrantySignals").countDocuments(), 1);
  });
  await t.test(
    "CRAWL02 Daily quota holds under concurrency and resets at midnight in Vietnam",
    async () => {
      const { reserveCredit } = await import("../backend/src/services/branchReviews.js");
      const now = Date.parse("2026-01-01T23:59:00+07:00");
      const requests = await Promise.allSettled(
        Array.from({ length: 12 }, () => reserveCredit(app.db, "quota-test", now)),
      );
      assert.equal(requests.filter((x) => x.status === "fulfilled").length, 10);
      for (const failure of requests.filter((x) => x.status === "rejected"))
        assert.equal(failure.reason.statusCode, 429);
      await reserveCredit(app.db, "quota-test", now + 60000);
    },
  );
});
