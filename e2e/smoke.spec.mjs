import {test,expect} from "@playwright/test";
test("save workflow and create/remove schedule",async({page})=>{await page.goto("http://127.0.0.1:3000");await page.locator("#token").fill("test-token-123456789012345678901234567890");await page.locator("#save").click();await expect(page.locator("#status")).toHaveText("Done");await page.locator("#scheduleAdd").click();await expect(page.locator("#schedules")).toContainText("Demo");await page.locator("#schedules button").click();await expect(page.locator("#schedules")).toBeEmpty();});

test("approve and reject workflows through dashboard",async({page})=>{
 await page.goto("http://127.0.0.1:3000");
 await page.locator("#token").fill("test-token-123456789012345678901234567890");
 await page.locator("#kind").selectOption("approval");
 await page.locator("#add").click();
 await page.locator("#run").click();
 await expect(page.locator("#approvals button").filter({hasText:"approve"})).toHaveCount(1);
 page.on("dialog",d=>d.accept());
 await page.locator("#approvals button").filter({hasText:"approve"}).click();
 await expect(page.locator("#approvals")).toBeEmpty();
 await expect(page.locator("#runs")).toContainText("completed");
 await page.locator("#run").click();
 await expect(page.locator("#approvals button").filter({hasText:"reject"})).toHaveCount(1);
 await page.locator("#approvals button").filter({hasText:"reject"}).click();
 await expect(page.locator("#approvals")).toBeEmpty();
 await expect(page.locator("#runs")).toContainText("rejected");
});
