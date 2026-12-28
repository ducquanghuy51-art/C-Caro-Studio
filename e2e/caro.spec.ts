import { test, expect } from '@playwright/test';
for (const size of [{width:390,height:844},{width:873,height:393},{width:800,height:1280},{width:1280,height:800}]) {
  test('board fits '+size.width+'x'+size.height, async ({page}) => {
    await page.setViewportSize(size); await page.goto('/');
    await page.getByRole('button',{name:'Hai người'}).click();
    await page.getByRole('button',{name:'Ván mới'}).click();
    const board = page.getByRole('application',{name:/Bàn cờ vô hạn/});
    await expect(board).toBeVisible();
    const r = (await board.boundingBox())!;
    expect(r.x).toBeGreaterThanOrEqual(0); expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.x+r.width).toBeLessThanOrEqual(size.width); expect(r.y+r.height).toBeLessThanOrEqual(size.height);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight)).toBe(true);
  });
}
test('pan does not place; play, undo and resume', async ({page}) => {
  await page.setViewportSize({width:800,height:1280}); await page.goto('/');
  await page.getByRole('button',{name:'Hai người'}).click(); await page.getByRole('button',{name:'Ván mới'}).click();
  const board = page.getByRole('application',{name:/Bàn cờ vô hạn/}), r = (await board.boundingBox())!;
  await page.mouse.move(r.x+r.width/2,r.y+r.height/2); await page.mouse.down();
  await page.mouse.move(r.x+r.width/2+70,r.y+r.height/2,{steps:6}); await page.mouse.up();
  await expect(page.getByText(/0 nước/)).toBeVisible();
  await board.click(); await expect(page.getByText(/1 nước/)).toBeVisible();
  await page.getByRole('button',{name:'Đi lại'}).click(); await expect(page.getByText(/0 nước/)).toBeVisible();
  await board.click(); await page.getByRole('button',{name:'Tạm dừng'}).click();
  await expect(page.getByText('Đã tạm dừng')).toBeVisible();
  await page.getByRole('button',{name:'Trang chủ'}).click(); await page.reload();
  await page.getByRole('button',{name:'Tiếp tục'}).click(); await expect(page.getByText(/1 nước/)).toBeVisible();
});

test('home tools and gameplay toggles remain consistent', async ({page}) => {
  await page.setViewportSize({width:1280,height:800}); await page.goto('/');
  for (const name of ['Luật','Âm thanh','Giao diện','Kỷ lục']) {
    await page.getByRole('button',{name,exact:true}).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button',{name:'Đóng'}).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await page.getByRole('button',{name:'Hai người'}).click();
  await page.getByRole('button',{name:'Ván mới'}).click();
  const pause=page.getByRole('button',{name:'Tạm dừng'}), rect=(await pause.boundingBox())!;
  await pause.click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Đã tạm dừng')).toBeVisible();
  const resume=page.getByRole('button',{name:'Tiếp tục'}), next=(await resume.boundingBox())!;
  expect(next.width).toBe(rect.width); expect(next.height).toBe(rect.height);
  await resume.click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button',{name:'Tắt âm thanh'}).click();
  await expect(page.getByRole('button',{name:'Bật âm thanh'})).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button',{name:'Chơi lại'}).click();
  await expect(page.getByRole('dialog',{name:'Chơi lại'})).toBeVisible();
  await page.getByRole('button',{name:'Hủy'}).click();
});
test('settings freeze the match clock', async ({page}) => {
  await page.setViewportSize({width:800,height:1280}); await page.goto('/');
  await page.getByRole('button',{name:'Hai người'}).click();
  await page.getByRole('button',{name:'Ván mới'}).click();
  await page.getByRole('button',{name:'Lịch sử nước đi'}).click();
  const clock=page.locator('.caro-clock span'), before=await clock.textContent();
  await page.waitForTimeout(1300); await expect(clock).toHaveText(before!);
  await page.getByRole('button',{name:'Đóng'}).click();
});
