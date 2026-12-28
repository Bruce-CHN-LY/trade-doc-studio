import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

// Reuse installed playwright from local Codex work dir if not installed in project node_modules
const req = createRequire(import.meta.url);
let playwright;
try {
  playwright = req('playwright');
} catch {
  playwright = req('/Users/bruce/Documents/Codex/2026-12-25/new-chat-3/work/node_modules/playwright');
}
const { chromium } = playwright;

const execPath = '/Users/bruce/Library/Caches/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const htmlPath = path.resolve('dist/index.html');
assert(fs.existsSync(htmlPath), 'dist/index.html must exist before running e2e tests');

const outDir = path.resolve('tests/out');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  ...(fs.existsSync(execPath) ? { executablePath: execPath } : {})
});

const errors = [];
try {
  // Exercise the style nonce added by Tauri in a packaged app. A nonce in
  // style-src makes its unsafe-inline fallback ineffective for style attributes.
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 920 } });
  desktop.on('pageerror', e => errors.push('DESKTOP_PAGEERROR: ' + e.message));
  const { app } = JSON.parse(fs.readFileSync('src-tauri/tauri.conf.json', 'utf8'));
  const policy = app.security.csp.replace("style-src 'unsafe-inline'", "style-src 'unsafe-inline' 'nonce-cHJldmlldw=='");
  const packaged = fs.readFileSync(htmlPath, 'utf8').replace('<style>', '<style nonce="cHJldmlldw==">');
  await desktop.route('https://studio.test/', route => route.fulfill({
    contentType: 'text/html; charset=utf-8', headers: { 'Content-Security-Policy': policy }, body: packaged
  }));
  await desktop.goto('https://studio.test/');
  const swatches = await desktop.locator('.look-sw i').evaluateAll(nodes =>
    nodes.map(el => getComputedStyle(el).backgroundImage));
  assert.equal(swatches.length, 6);
  assert(swatches.every(v => v.includes('linear-gradient')), 'All six swatches must show both colors');
  const checkPreview = async (primary, accent) => {
    assert.deepEqual(await desktop.evaluate(() => [
      getComputedStyle(document.querySelector('#miniA4 .mini-th')).backgroundColor,
      getComputedStyle(document.querySelector('#miniA4 .mini-mast')).borderBottomColor
    ]), [primary, accent], 'Document preview must render the selected palette');
  };
  await desktop.locator('[data-action="homeTheme:industrial-orange"]').click();
  await checkPreview('rgb(41, 61, 80)', 'rgb(196, 93, 32)');
  await desktop.locator('[data-home-hex="primary"]').fill('#012345');
  await checkPreview('rgb(1, 35, 69)', 'rgb(196, 93, 32)');
  await desktop.locator('[data-action="newOrderBlank"]').first().click();
  await desktop.locator('#sec-items [data-action="addItem"]').click();
  await desktop.locator('#sec-items [data-action="item:0"]').click();
  assert.equal(await desktop.locator('#modal').evaluate(el => el.open), true, 'Item modal must open under desktop CSP');
  const dimCols = await desktop.locator('#modal .grid.extra.cols-3').evaluate(el =>
    getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length);
  assert.equal(dimCols, 3, 'L/W/H dimensions row must render 3 columns under desktop CSP');
  await desktop.close();

  const page = await browser.newPage({ viewport: { width: 1440, height: 920 } });
  page.setDefaultTimeout(6000);
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push('CONSOLE_ERROR: ' + msg.text());
  });

  const shot = async name => {
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  };
  const action = a => page.locator(`[data-action="${a}"]`).first().click();
  const modalAction = a => page.locator(`#modal [data-action="${a}"]`).first().click();

  await page.goto(pathToFileURL(htmlPath).toString());
  await page.evaluate(async () => {
    localStorage.clear();
    if (window.indexedDB) indexedDB.deleteDatabase('export_doc_studio_files_v1');
  });
  await page.reload();

  // 1. Verify COMPLETELY BLANK initial state on Home
  assert.equal(await page.evaluate(() => document.body.dataset.mode), 'home');
  const homeText = await page.locator('#homeView').innerText();
  assert(homeText.includes('新建空白订单'), 'Home missing blank order card');
  assert(homeText.includes('引用旧单新建'), 'Home missing duplicate order card');
  assert(homeText.includes('订单管理'), 'Home missing orders card');
  assert(homeText.includes('全新空白工作台已就绪'), 'Home must show blank empty-state message');
  const counts = await page.evaluate(() => ({
    orders: state.orders.length,
    firms: state.firms.length,
    customers: state.customers.length,
    catalog: state.catalog.length,
    items: state.items.length,
    draft: state.draft
  }));
  assert.deepEqual(counts, { orders: 0, firms: 0, customers: 0, catalog: 0, items: 0, draft: false });

  // 2. Verify live :root dynamic theme switching
  await page.locator('#homeView [data-action="homeTheme:emerald"]').click();
  const emeraldBlue = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--blue').trim().toUpperCase());
  assert.equal(emeraldBlue, '#16483E', 'Theme switching must update :root --blue');
  await page.locator('#homeView [data-action="homeTheme:red-navy"]').click();
  await page.locator('#uiThemeBtn').click();
  await action('pickUiTheme:classic-blue');
  await action('done');
  await shot('01-home-blank');

  // 3. Create Enterprise from scratch via dedicated Enterprise Library modal
  await page.locator('#homeView [data-action="firms"]').click();
  await modalAction('newFirmForm');
  await page.fill('[data-fform="6"]', '测试贸易有限公司');
  await page.fill('[data-fform="7"]', 'ALPHA EXPORT CO., LTD.');
  await page.fill('[data-fform="8"]', '100 Harbor Ave, Shanghai, China');
  await page.fill('[data-fform="9"]', '中国上海市浦东新区海港大道100号');
  await page.fill('[data-fform="11"]', 'BANK OF TESTING SHANGHAI');
  await page.fill('[data-fform="12"]', '6222000011112222');
  await page.fill('[data-fform="13"]', 'TESTCNSHXXX');
  await modalAction('submitFirmForm');
  assert.equal(await page.evaluate(() => state.firms.length), 1);
  await modalAction('done');

  // 4. Create Customer from scratch via Customer Library modal
  await page.locator('#homeView [data-action="customers"]').click();
  await modalAction('newCustForm');
  await page.fill('[data-cform="name"]', 'BETA GLOBAL IMPORTS INC.');
  await page.fill('[data-cform="address"]', '200 Market St, Los Angeles, USA');
  await page.fill('[data-cform="consignee"]', 'BETA RECEIVING WAREHOUSE');
  await page.fill('[data-cform="consigneeAddr"]', '55 Port Way, Long Beach, USA');
  await page.fill('[data-cform="bankName"]', 'CITIBANK NA');
  await modalAction('submitCustForm:');
  assert.equal(await page.evaluate(() => state.customers.length), 1);
  await modalAction('done');

  // 5. Create Product in Catalog with custom EUR price
  await page.locator('#homeView [data-action="catalog"]').click();
  await modalAction('newCatForm');
  await page.fill('[data-pform="name"]', 'INDUSTRIAL VALVE DN50');
  await page.fill('[data-pform="unit"]', 'PCS');
  await page.fill('[data-pform="hs"]', '8481.80.40');
  await page.fill('[data-pform="rate"]', '125.00');
  await page.fill('[data-pprice="EUR"]', '110.00');
  await modalAction('submitCatForm:');
  assert.equal(await page.evaluate(() => state.catalog.length), 1);
  await modalAction('done');

  // 6. Start blank order & verify SEPARATED firm/customer editor + DRAFT checkbox
  await action('newOrderBlank');
  assert.equal(await page.evaluate(() => document.body.dataset.mode), 'editor');
  assert(await page.locator('#orderFirmSel').isVisible(), 'Separated firm dropdown must exist');
  assert(await page.locator('#orderCustSel').isVisible(), 'Separated customer dropdown must exist');
  assert.equal(await page.locator('#editor [data-key="6"]').count(), 0, 'Firm name input must NOT be repeated in editor');
  assert.equal(await page.locator('#editor [data-key="15"]').count(), 0, 'Customer name input must NOT be repeated in editor');

  // Pick customer via dropdown
  const custId = await page.evaluate(() => state.customers[0].id);
  await page.selectOption('#orderCustSel', custId);
  await page.waitForTimeout(100);
  const custCardTxt = await page.locator('#sec-buyer').innerText();
  assert(custCardTxt.includes('BETA GLOBAL IMPORTS INC.'));

  // Add product from catalog
  await page.locator('#editor [data-action="catalog"]').click();
  await page.locator('#modal [data-action^="pickCat:"]').first().click();
  await modalAction('done');

  // Verify line-item "..." button opens detail modal without error, edits, copies, deletes, and undoes
  await page.locator('#sec-items [data-action="item:0"]').click();
  assert.equal(await page.locator('#modal').evaluate(el => el.open), true, 'Item detail modal must open on "..." click');
  assert((await page.locator('#modalTitle').innerText()).includes('商品明细'), 'Modal title must show 商品明细');
  await page.locator('#modal [data-key="box"]').fill('1-2');
  await page.locator('#modal [data-key="pkg"]').fill('2');
  await page.locator('#modal [data-key="nw"]').fill('40');
  await page.locator('#modal [data-key="gw"]').fill('45');
  await page.locator('#modal [data-key="l"]').fill('60');
  await page.locator('#modal [data-key="w"]').fill('40');
  await page.locator('#modal [data-key="h"]').fill('30');
  assert.equal(await page.evaluate(() => state.items[0].box), '1-2');
  assert.equal(await page.evaluate(() => state.items[0].gw), '45');
  await modalAction('saveCat');
  await modalAction('copy');
  assert.equal(await page.evaluate(() => state.items.length), 2, 'Copy inside item modal must duplicate row');
  assert.equal(await page.evaluate(() => state.items[1].box), '', 'Copied row must clear box number');
  await page.locator('#sec-items [data-action="item:1"]').click();
  await modalAction('del');
  assert.equal(await page.evaluate(() => state.items.length), 1, 'Delete inside item modal must remove row');
  await page.locator('#toast [data-action="undo"]').click();
  assert.equal(await page.evaluate(() => state.items.length), 2, 'Undo toast must restore deleted row');
  await page.locator('#sec-items [data-action="item:1"]').click();
  await modalAction('del');
  assert.equal(await page.evaluate(() => state.items.length), 1);

  // Verify DRAFT checkbox inside editor (default unchecked = formal official doc)
  assert.equal(await page.locator('#draftChk').isChecked(), false);
  assert(await page.locator('.paper.formal').count() === 1, 'Preview must be formal by default (no DRAFT)');
  await page.locator('#draftChk').check();
  assert.equal(await page.evaluate(() => state.draft), true);
  assert.equal(await page.locator('.paper.formal').count(), 0, 'Checking DRAFT must show DRAFT mark');
  await page.locator('#draftChk').uncheck();
  assert.equal(await page.locator('.paper.formal').count(), 1);

  // Verify temporary consignee override does NOT alter Customer Library
  await page.locator('[data-action="toggle:shipping"]').click();
  await page.fill('[data-key="38"]', 'ONE-TIME AGENT WAREHOUSE');
  assert.equal(await page.evaluate(() => state.customers[0].consignee), 'BETA RECEIVING WAREHOUSE');

  // Save order & verify snapshots frozen
  await page.locator('#save').click();
  await shot('02-editor-separated');

  // 7. Snapshot isolation test: mutate Enterprise Library name and confirm saved order keeps original snapshot!
  await page.locator('#sec-company [data-action="firms"]').click();
  await page.locator('#modal [data-action^="editFirmForm:"]').first().click();
  await page.fill('[data-fform="6"]', '改名后的新企业抬头');
  await modalAction('submitFirmForm');
  await modalAction('done');
  assert.equal(await page.evaluate(() => state.firmSnapshot[6]), '测试贸易有限公司', 'Frozen firm snapshot must remain unchanged after master library edit');
  assert((await page.locator('#sec-company').innerText()).includes('快照已冻结'), 'Snapshot badge must appear');
  assert((await page.locator('#sec-company').innerText()).includes('更新本单为最新企业资料'), 'Sync snapshot action must appear when drifted');

  // 8. Export Word, Excel, and Order Pack ZIP bytes check
  const exportSizes = await page.evaluate(async () => {
    const qtDocx = await buildDocxBytes('QT');
    const allXlsx = await buildXlsxBytes(['QT', 'PI', 'CI', 'PL']);
    return { qtDocx: qtDocx.length, allXlsx: allXlsx.length };
  });
  assert(exportSizes.qtDocx > 3000, `QT docx too small: ${exportSizes.qtDocx}`);
  assert(exportSizes.allXlsx > 3000, `4-in-1 xlsx too small: ${exportSizes.allXlsx}`);

  // 9. Verify Orders page & Back Home
  await action('goHome');
  assert((await page.locator('#homeView').innerText()).includes('测试贸易有限公司') || (await page.locator('#homeView').innerText()).includes('BETA GLOBAL IMPORTS INC.'));
  await action('goOrders');
  assert.equal(await page.evaluate(() => document.body.dataset.mode), 'orders');
  await shot('03-orders');

  // 10. Verify Tauri 2 desktop bridge mock contract
  // The browser mock cannot exercise AppKit. Guard the scheduling boundary as well.
  const rust = fs.readFileSync('src-tauri/src/lib.rs', 'utf8');
  for (const command of ['pick_and_set_data_root', 'save_file_dialog']) {
    const body = rust.split('async fn ' + command + '(')[1]?.split('\n}')[0];
    assert(body?.includes('spawn_blocking('), command + ' must run off the UI thread');
  }
  await page.evaluate(() => {
    window.__mockCalls = [];
    window.__TAURI__ = {
      core: {
        invoke: async (cmd, args) => {
          window.__mockCalls.push({ cmd, args: Object.keys(args || {}) });
          if (cmd === 'get_app_status') return { configured: false, dataRoot: '', dbPath: '', lastExportDir: '', autoArchiveOnExport: false, os: 'windows' };
          if (cmd === 'use_default_data_root') return { configured: true, dataRoot: 'D:\\外贸订单档案', dbPath: 'D:\\外贸订单档案\\database.sqlite', lastExportDir: '', autoArchiveOnExport: false, os: 'windows' };
          if (cmd === 'pick_and_set_data_root') return window.__pickedRoot ?? null;
          if (cmd === 'load_workspace_state') return null;
          if (cmd === 'save_file_dialog' && window.__cancelSave) return { cancelled: true };
          if (cmd === 'save_workspace_state') return null;
          if (cmd === 'count_all_order_files') return {};
          if (cmd === 'save_file_dialog') return { cancelled: false, path: 'D:\\Exports\\test.docx', parentDir: 'D:\\Exports' };
          return null;
        }
      }
    };
  });
  const initRes = await page.evaluate(() => desk.init());
  assert.equal(initRes.isDesktop, true);
  assert.equal(initRes.configured, false);
  await page.evaluate(() => onboardingModal());
  await modalAction('useDefaultDataRoot');
  await page.waitForTimeout(100);
  const afterRoot = await page.evaluate(() => ({ configured: desk.configured, dataRoot: desk.dataRoot, calls: window.__mockCalls.map(x => x.cmd) }));
  assert.equal(afterRoot.configured, true);
  assert.equal(afterRoot.dataRoot, 'D:\\外贸订单档案');
  assert(afterRoot.calls.includes('use_default_data_root'));
  assert(afterRoot.calls.includes('save_workspace_state'));

  // Cancelling a switch must not reload the old workspace or overwrite edits.
  await page.evaluate(() => { window.__mockCalls = []; storageModal(); });
  await modalAction('pickDataRoot');
  assert.deepEqual(await page.evaluate(() => window.__mockCalls.map(x => x.cmd)), ['pick_and_set_data_root']);
  assert.equal(await page.evaluate(() => desk.dataRoot), afterRoot.dataRoot);
  await page.evaluate(() => {
    window.__pickedRoot = { configured: true, dataRoot: '/tmp/测试 目录', dbPath: '/tmp/测试 目录/database.sqlite' };
  });
  await modalAction('pickDataRoot');
  await page.waitForFunction(() => window.__mockCalls.some(x => x.cmd === 'save_workspace_state'));
  assert.equal(await page.evaluate(() => desk.dataRoot), '/tmp/测试 目录');
  const cancelled = await page.evaluate(async () => {
    window.__cancelSave = true;
    const result = await desk.exportWithDialog({ bytes: new Uint8Array([1]), defaultName: 'test.docx' });
    window.__cancelSave = false;
    return result;
  });
  assert.deepEqual(cancelled, { saved: false, cancelled: true });
  assert.equal(await page.evaluate(() => desk.lastExportDir), '');

  const saveRes = await page.evaluate(() => desk.exportWithDialog({
    bytes: new Uint8Array([1, 2, 3, 4]),
    defaultName: 'test.docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    filterName: 'Word 文档',
    extensions: ['docx']
  }));
  assert.equal(saveRes.saved, true);
  assert.equal(saveRes.path, 'D:\\Exports\\test.docx');

  assert.equal(errors.length, 0, 'Unexpected runtime errors:\n' + errors.join('\n'));
  console.log('E2E_ALL_PASSED', { exportSizes, afterRoot: afterRoot.dataRoot });
} finally {
  await browser.close();
}
