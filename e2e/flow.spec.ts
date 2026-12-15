// Playwright 用例（交付阶段执行；本环境无 npm，尚未运行，仓库里不作"已全绿"声明）
// 运行：npm i -D @playwright/test && npx playwright test
import { test, expect } from '@playwright/test';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787';

test.use({ viewport: { width: 390, height: 844 } });

test('不勾同意无法开始报名', async ({ page }) => {
  await page.goto(BASE);
  await page.getByRole('button', { name: '开始报名' }).click();
  await expect(page.getByRole('button', { name: '同意并继续' })).toBeDisabled();
  await page.getByRole('checkbox').check();
  await expect(page.getByRole('button', { name: '同意并继续' })).toBeEnabled();
});

test('拒绝同意走出口并清空', async ({ page }) => {
  await page.goto(BASE);
  await page.getByRole('button', { name: '开始报名' }).click();
  await page.getByRole('button', { name: '不同意，退出报名' }).click();
  await expect(page.getByText('已退出报名')).toBeVisible();
});

test('完整报名链路到预约号', async ({ page }) => {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '开始报名' }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: '同意并继续' }).click();
  await page.getByLabel('姓名').fill('张三');
  await page.getByLabel('手机号').fill('13800138000');
  await page.getByLabel('期望城市').fill('北京');
  await page.getByLabel('交通工具').selectOption('电动车');
  await page.getByLabel('跑单经验').selectOption('无');
  await page.getByLabel('可跑时段').selectOption('全天');
  await page.getByLabel('身份证后四位').fill('1234');
  await page.getByRole('button', { name: '保存并进入政策问答' }).click();
  await page.getByRole('button', { name: '下一步：选站点' }).click();
  await page.getByRole('button', { name: '选这里' }).first().click();
  await page.getByRole('button', { name: '下一步：预约到站' }).click();
  await page.getByRole('button', { name: '选这个' }).first().click();
  await page.getByRole('button', { name: '提交预约' }).click();
  await expect(page.getByText('已提交')).toBeVisible();
  await expect(page.getByText('bk-')).toBeVisible();
});

test('已满站点不可预约', async ({ page }) => {
  await page.goto(BASE + '/?demo=1&s=station');
  await expect(page.getByText('已满')).toBeVisible();
});

test('AI 身份标识每屏可见', async ({ page }) => {
  for (const s of ['entry', 'consent', 'apply', 'policy', 'station', 'booking', 'result']) {
    await page.goto(`${BASE}/?demo=1&s=${s}`);
    await expect(page.getByLabel('AI 辅助提示')).toBeVisible();
  }
});

test('三档宽度无横向溢出', async ({ page }) => {
  for (const w of [375, 390, 414]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.goto(`${BASE}/?demo=1&s=apply`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBeFalsy();
  }
});
