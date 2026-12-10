import { expect, test } from "@playwright/test";
import { startPreviewServer } from "../dashboard-preview-server.mjs";

const FIXED_TIME = new Date("2026-08-24T12:00:00.000Z");
let previewServer;
let previewOrigin;

test.beforeAll(async () => {
  previewServer = await startPreviewServer(0);
  const address = previewServer.address();
  previewOrigin = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  previewServer.closeAllConnections?.();
  await new Promise((resolve) => previewServer.close(resolve));
});

test("public demo works without authentication or telemetry requests", async ({ page }) => {
  const sensitiveRequests = [];
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(/\/(api|auth)\//, async (route) => {
    sensitiveRequests.push(route.request().url());
    await route.abort();
  });
  await page.goto(`${previewOrigin}/demo/`, { waitUntil: "networkidle" });
  await expect(page.locator(".node-card")).toHaveCount(6);
  await expect(page.locator("#demo-notice")).toContainText("虚构数据");
  await openNodeDetail(page.locator('.node-card[data-node="transit-la"]'));
  await expect(page.locator("#node-detail")).toBeVisible();
  // 服务只显示状态图标与名称，状态文字保留在 aria-label / title 中
  await expect(page.locator(".detail-service")).toHaveText(["nftables"]);
  await expect(page.locator(".detail-service")).toHaveAttribute("aria-label", /运行正常/);
  await expect(page.locator("#latency-plot svg")).toBeVisible();
  await page.locator('#detail-range-switch button[data-hours="168"]').click();
  await expect(page.locator("#latency-plot svg")).toBeVisible();
  await page.locator("#detail-back").click();
  expect(new URL(page.url()).pathname).toBe("/demo/");
  await page.locator("#theme-button").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expectNoHorizontalOverflow(page);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator(".node-card")).toHaveCount(6);
  expect(sensitiveRequests).toEqual([]);
  expect(errors).toEqual([]);
});

async function openNodeDetail(row) {
  if ((await row.getAttribute("data-expanded")) !== "true") {
    await row.locator(".matrix-row-main").click();
  }
  await row.locator(".open-detail-button").click();
}

async function openDashboard(page) {
  await page.clock.install({ time: FIXED_TIME });
  await page.goto(`${previewOrigin}/dashboard/`, { waitUntil: "networkidle" });
  await expect(page.locator("#loading-view")).toBeHidden();
  await expect(page.locator("#dashboard-view")).toBeVisible();
  await expect(page.locator(".node-card")).toHaveCount(6);
}

for (const online of [true, false]) {
  test(`missing service reports stay neutral when the node is ${online ? "online" : "offline"}`, async ({ page }) => {
    await page.route("**/api/v1/dashboard/latest*", async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      Object.assign(data.nodes[0], { services: [], probes: [], online });
      await route.fulfill({ response, json: data });
    });
    await openDashboard(page);
    await openNodeDetail(page.locator(".node-card").first());
    // 节点只有“在线 + 运行时长”和置灰的“下线”两种状态
    await expect(page.locator("#detail-hero .node-status")).toHaveText(online ? /^\s*在线\s+\d/ : "下线");
    await expect(page.locator(".detail-service")).toHaveCount(1);
    await expect(page.locator(".detail-service")).toHaveClass(/\bis-neutral\b/);
    await expect(page.locator(".detail-service")).toHaveText("服务监测：暂无上报");
    await expect(page.locator("#detail-hero")).not.toContainText("基础监测正常");
  });
}

async function expectNoHorizontalOverflow(page) {
  const geometry = await page.evaluate(() => ({
    viewport: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
  }));
  expect(geometry.documentWidth).toBeLessThanOrEqual(geometry.viewport + 1);
  expect(geometry.bodyWidth).toBeLessThanOrEqual(geometry.viewport + 1);
}

// 信号矩阵行：桌面端 7 列对齐，移动端自动堆叠；主行展示三网 24h 波形与资源刻度，点击左侧箭头可内联展开全部探针光带。
async function expectCompactNodeCards(page) {
  const firstRow = page.locator(".node-card").first();
  await expect(firstRow.locator(".node-network-row")).toHaveCount(2);
  await expect(firstRow.locator(".node-status")).toHaveText(/^\s*在线\s+\d/);
  await expect(firstRow.locator('[data-metric="latency"] svg')).toHaveCount(3);
  await expect(firstRow.locator('[data-value="latency"]')).toHaveCount(3);
  await expect(firstRow.locator('[data-value="loss"]')).toHaveCount(3);

  const layout = await page.locator(".node-card").evaluateAll((rows) =>
    rows.map((row) => {
      const rect = row.getBoundingClientRect();
      return {
        height: rect.height,
        titleSize: parseFloat(getComputedStyle(row.querySelector(".node-title")).fontSize),
        footerText: /前更新|线路中转机/.test(row.textContent),
      };
    }),
  );
  const maxHeight = page.viewportSize().width < 768 ? 220 : 120;
  for (const row of layout) {
    expect(row.height).toBeLessThan(maxHeight);
    expect(row.titleSize).toBeGreaterThanOrEqual(13.5);
    expect(row.footerText).toBe(false);
  }
}

async function expectInlineProbeDrawer(page) {
  const firstRow = page.locator(".node-card").first();
  await firstRow.locator(".matrix-row-main").click();
  await expect(firstRow).toHaveAttribute("data-expanded", "true");
  // 全部探测都可在内联抽屉中展开查看：三网 + 两条节点互联
  await expect(firstRow.locator(".probe-row")).toHaveCount(5);
  await expect(firstRow.locator(".probe-row").last().locator(".probe-name")).toHaveText(
    "Egress-Las-Vegas",
  );
  await expect(firstRow.locator('.probe-row [data-metric="latency"] .energy-cell')).toHaveCount(
    5 * 24,
  );
  await expectNoHorizontalOverflow(page);
  await firstRow.locator(".matrix-row-main").click();
  await expect(firstRow).toHaveAttribute("data-expanded", "false");
}

async function expectSmallPhoneAndLandscapeLayout(page) {
  for (const viewport of [
    { width: 375, height: 812 },
    { width: 812, height: 375 },
  ]) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(280);
    await expectNoHorizontalOverflow(page);
    await expectCompactNodeCards(page);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(280);
}

async function focusByKeyboard(page, selector) {
  for (let step = 0; step < 40; step += 1) {
    await page.keyboard.press("Tab");
    if (await page.evaluate((selector) => document.activeElement?.matches(selector), selector)) return;
  }
  throw new Error(`Keyboard focus never reached ${selector}`);
}

async function attachScreenshot(page, testInfo, name) {
  await testInfo.attach(name, {
    body: await page.screenshot({ fullPage: true, animations: "disabled" }),
    contentType: "image/png",
  });
}

test("fleet page keeps its visual and responsive contract", async ({ page }, testInfo) => {
  await openDashboard(page);
  await expectNoHorizontalOverflow(page);
  await expectCompactNodeCards(page);
  await expectInlineProbeDrawer(page);
  await expect(page.locator("#settings-button")).toHaveCount(0);
  await expect(page.locator("#summary-strip")).toHaveCount(0);
  await expect(page.locator("#fleet-view")).not.toContainText(/拖动可调整顺序/);
  // 顶栏吸顶并带背景模糊
  const header = await page.locator("header").first().evaluate((element) => {
    const style = getComputedStyle(element);
    return { position: style.position, backdrop: style.backdropFilter };
  });
  expect(header.position).toBe("sticky");
  expect(header.backdrop).toMatch(/blur/);
  // 搜索框在顶栏右侧、宽度有限；手机竖屏不显示
  if (page.viewportSize().width >= 640) {
    const search = await page.locator("#node-search").boundingBox();
    expect(search.width).toBeLessThanOrEqual(260);
    expect(search.x).toBeGreaterThan(page.viewportSize().width / 2);
  } else await expect(page.locator("#node-search")).toBeHidden();

  await focusByKeyboard(page, ".node-card");
  const focusRing = await page.evaluate(() => getComputedStyle(document.activeElement).boxShadow);
  expect(focusRing).not.toBe("none");

  if (testInfo.project.name === "mobile-390") await expectSmallPhoneAndLandscapeLayout(page);

  await attachScreenshot(page, testInfo, `${testInfo.project.name}-fleet-dark`);

  await page.locator("#theme-button").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expectNoHorizontalOverflow(page);
  await expectCompactNodeCards(page);
  await attachScreenshot(page, testInfo, `${testInfo.project.name}-fleet-light`);
});

test("node detail renders charts, color keys and mobile controls", async ({ page }, testInfo) => {
  await openDashboard(page);
  await openNodeDetail(page.locator(".node-card").first());
  await expect(page.locator("#node-detail")).toBeVisible();
  await expect(page.locator("#latency-plot svg")).toBeVisible();
  await expect(page.locator("#traffic-plot svg")).toBeVisible();
  await expect(page.locator(".detail-probe-card")).toHaveCount(5);
  // 延迟曲线画全部 5 条线路，横轴下方每条线路一行丢包时段（TCP 的丢包是超时未完成的握手）
  await expect(page.locator("#latency-plot .line-layer path[stroke]")).toHaveCount(5);
  await expect(page.locator("#latency-plot .loss-bands [data-band]")).toHaveCount(5);
  await expect(page.locator("#node-detail")).not.toContainText(/建连失败|可达性/);
  await expect(page.locator("#counter-section")).toHaveCount(0);
  await expectNoHorizontalOverflow(page);

  // 每个探针卡片的色块与图表曲线颜色一致；同类链路共用一种颜色
  const swatches = await page
    .locator(".detail-probe-swatch")
    .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor));
  expect(swatches).toHaveLength(5);
  expect(new Set(swatches).size).toBe(4);
  const lineColors = await page
    .locator("#latency-plot .line-layer path[stroke]")
    .evaluateAll((paths) => paths.map((path) => getComputedStyle(path).stroke));
  expect(new Set(lineColors)).toEqual(new Set(swatches));

  await focusByKeyboard(page, ".detail-probe-card");
  const focusRing = await page.evaluate(() => getComputedStyle(document.activeElement).boxShadow);
  expect(focusRing).not.toBe("none");

  // 详情顶部不显示国旗，保持紧凑；唯一的图形是服务的状态图标
  await expect(page.locator("#detail-hero img")).toHaveCount(0);
  await expect(page.locator("#detail-hero svg")).toHaveCount(await page.locator("#detail-hero .detail-service svg").count());
  const narrow = page.viewportSize().width < 640;
  if (narrow) {
    const hero = await page.locator("#detail-hero").boundingBox();
    expect(hero.height).toBeLessThan(200);
    // 手机上探测点两列排列，5 个探测点不超过 3 行
    const probeRows = await page
      .locator(".detail-probe-card")
      .evaluateAll((cards) => new Set(cards.map((card) => Math.round(card.getBoundingClientRect().top))).size);
    expect(probeRows).toBeLessThanOrEqual(3);
  }

  // 图表按容器宽度绘制，手机上不会整体缩小；纵轴刻度为整数加单位，单位完整显示不换行
  const plot = await page.locator("#latency-plot svg").boundingBox();
  expect(plot.height).toBeGreaterThanOrEqual(220);
  for (const id of ["#latency-plot", "#traffic-plot"]) {
    const axis = await page.locator(`${id} svg`).evaluate((svg) => {
      const frame = svg.getBoundingClientRect();
      const labels = [...svg.querySelectorAll("text")].filter((text) => !text.closest(".x-axis, .loss-bands"));
      return {
        clipped: labels.some((text) => text.getBoundingClientRect().left < frame.left - 0.5),
        axisWidth: Math.max(...labels.map((text) => text.getBoundingClientRect().right)) - frame.left,
        integerWithUnit: labels.every((text) =>
          /^\d+(ms|%|[KMGT]?B\/s)$/.test(text.textContent.trim()),
        ),
      };
    });
    expect(axis.clipped).toBe(false);
    expect(axis.integerWithUnit).toBe(true);
    if (narrow) expect(axis.axisWidth).toBeLessThanOrEqual(64);
  }

  if (testInfo.project.use.hasTouch) {
    // 点按图表出现提示，点按图表外部即可收起
    await page.locator("#latency-plot").scrollIntoViewIfNeeded();
    const host = await page.locator("#latency-plot").boundingBox();
    await page.touchscreen.tap(host.x + host.width / 2, host.y + 80);
    await expect(page.locator("#latency-plot .plot-tooltip")).toBeVisible();
    await page.touchscreen.tap(5, 5);
    await expect(page.locator("#latency-plot .plot-tooltip")).toHaveCount(0);
  }

  await attachScreenshot(page, testInfo, `${testInfo.project.name}-detail-dark`);
});

test("probe chips show their state immediately and drive the latency curves and loss bands", async ({ page }, testInfo) => {
  await openDashboard(page);
  await openNodeDetail(page.locator(".node-card").first());
  // 点击后指针仍停在按钮上（触屏上悬停状态会一直保留），状态也必须立即正确显示
  const press = (locator) => (testInfo.project.use.hasTouch ? locator.tap() : locator.click());

  const chip = page.locator(".detail-probe-card").first();
  const swatchColor = () => chip.locator(".detail-probe-swatch").evaluate((element) => getComputedStyle(element).backgroundColor);
  const selectedColor = await swatchColor();
  await press(chip);
  await expect(chip).toHaveAttribute("aria-pressed", "false");
  // 未选中的线路色块立即变灰
  await expect.poll(swatchColor).not.toBe(selectedColor);
  await expect(page.locator("#latency-plot .line-layer path[stroke]")).toHaveCount(4);
  await expect(page.locator("#latency-plot .loss-bands [data-band]")).toHaveCount(4);
  // 探测点按钮没有外框
  expect(
    await page.locator(".detail-probe-card").evaluateAll((elements) =>
      elements.filter((element) => parseFloat(getComputedStyle(element).borderTopWidth) > 0).length,
    ),
  ).toBe(0);

  await press(page.locator('[data-probe-action="none"]'));
  await expect(page.locator("#latency-empty")).toHaveText("未选择要显示的线路");
  await press(page.locator('[data-probe-action="all"]'));
  await expect(page.locator("#latency-plot svg")).toBeVisible();
  await expect(page.locator("#latency-plot .loss-bands [data-band]")).toHaveCount(5);
});

test("a node with a single probe still shows its ribbon, loss value and loss band", async ({ page }) => {
  await page.route("**/api/v1/dashboard/latest*", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    data.nodes[0].probes = data.nodes[0].probes.slice(-1);
    await route.fulfill({ response, json: data });
  });
  await openDashboard(page);
  const card = page.locator(".node-card").first();
  await expect(card.locator('[data-metric="latency"]')).toHaveCount(1);
  await expect(card.locator('[data-value="loss"]')).toHaveCount(1);
  await card.locator(".matrix-row-main").click();
  await expect(card.locator(".probe-row")).toHaveCount(1);
  await card.locator(".open-detail-button").click();
  await expect(page.locator("#latency-plot svg")).toBeVisible();
  await expect(page.locator("#latency-plot .loss-bands [data-band]")).toHaveCount(1);
});
