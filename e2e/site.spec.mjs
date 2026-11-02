import {test,expect} from "@playwright/test";
import {readdirSync} from "node:fs";
import {join} from "node:path";
for(const width of [320,390]){
 test("campanha e PG Bot funcionam em "+width+"px",async({page})=>{
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewportSize({width,height:844});
  await page.goto("./");
  await expect(page.locator("#hero-title")).toBeVisible();
  await expect(page.locator("#result-count")).toContainText("150");
  await page.locator("#pg-bot-open").click();
  await expect(page.locator("#pg-bot-dialog")).toBeVisible();
  await page.locator("#pg-bot-close").click();
  await expect(page.locator("#pg-bot-open")).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
 });
}
test("clássicos preservam URLs reais do Arcade",async({page})=>{
 await page.goto("./");
 const original=page.locator("#classics-list a[data-arcade-game]").first();
 await expect(original).toBeVisible();
 const id=await original.getAttribute("data-arcade-game");
 await original.click();
 await expect(page.locator("#classic-player")).toBeVisible();
 await expect(page.locator("#classic-open-new")).toHaveAttribute("href","https://pabloguilherme1121.github.io/PG-Arcade/#/jogar/"+id);
 await page.locator("#classic-player-close").click();
});
const games=readdirSync(join(process.cwd(),"independentes"),{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name);
for(const slug of games){
 test("jogo independente abre PG Bot: "+slug,async({page})=>{
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewportSize({width:320,height:844});
  await page.goto("./independentes/"+slug+"/");
  const bot=page.locator("#pg-bot");
  await expect(bot).toBeVisible();
  await bot.locator("summary").click();
  await expect(bot).toHaveAttribute("open","");
  await bot.locator("button").first().click();
  await expect(bot.locator("#bot-answer,[data-bot-answer],[role=status]").last()).not.toBeEmpty();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
 });
}
