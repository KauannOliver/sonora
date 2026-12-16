// Spec 0003. Execute com Playwright e axe-core instalados para a verificação local.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.SONORA_TEST_URL || "http://127.0.0.1:3148/";
const sample = Buffer.alloc(32044);
sample.write("RIFF"); sample.writeUInt32LE(sample.length-8,4);
sample.write("WAVEfmt ",8); sample.writeUInt32LE(16,16);
sample.writeUInt16LE(1,20); sample.writeUInt16LE(1,22);
sample.writeUInt32LE(8000,24); sample.writeUInt32LE(16000,28);
sample.writeUInt16LE(2,32); sample.writeUInt16LE(16,34);
sample.write("data",36); sample.writeUInt32LE(sample.length-44,40);

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion:"reduce" });
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    page.on("console", msg => { if (/hydrat/i.test(msg.text())) errors.push(msg.text().slice(-280)); });
    await page.route("**/api/usage", r => r.fulfill({json:{tts:{remaining:1000,limit:1000},transcribe:{remaining:10,limit:10}}}));
    await page.route("**/api/voices", r => r.fulfill({json:{voices:["Luiza","Miguel","Júlia","Marcelo","Sophia"].map((name,i)=>({voiceId:i+"br",name,isPtBr:true,category:"Narração",previewUrl:"/sample.wav"})),hasPtBr:true}}));
    await page.route("**/sample.wav", r => r.fulfill({body:sample,contentType:"audio/wav"}));
    await page.route("**/api/tts", r => r.fulfill({body:sample,contentType:"audio/wav"}));
    let attempt=0;
    await page.route("**/api/transcribe", r => ++attempt===1 ?
      r.fulfill({status:503,json:{error:"Serviço indisponível"}}) :
      r.fulfill({json:{text:"Um teste de áudio.",filename:"teste.wav",filesize:sample.length,duration:2,elapsedSeconds:"1",segments:[],timestamp:new Date().toISOString(),language:"pt"}}));
    await page.goto(base,{waitUntil:"networkidle",timeout:45000});
    await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
    const check = async label => {
      const issues = await page.evaluate(async () => (await window.axe.run(document,{
        runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21aa"]}
      })).violations.map(v => [v.id,v.nodes.map(n => n.target.join(" "))]));
      if(issues.length) errors.push([label,issues]);
      console.log(label,JSON.stringify(issues));
    };
    const sizes = async (label) => {
      for(const w of [320,375,768,1280,1920]){
        await page.setViewportSize({width:w,height:w===1920?1080:768});
        const out = await page.evaluate(()=>[...document.querySelectorAll("main button, main input, main textarea, main a, .mast a, .keys, .overlay button, .overlay input")].filter(x=>{
          const b=x.getBoundingClientRect();
          return b.width && (b.left < -1 || b.right > innerWidth+1);
        }).map(x=>x.className));
        if(out.length) errors.push([label,w,out]);
        if (label==="R1" && w>=1280) assert(await page.locator(".choice").last().evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
      }
    };
    await sizes("R1");
    await check("R1 Abertura");
    await page.locator(".choice.voice").press("Enter");
    await page.waitForSelector(".voice-item");
    await page.fill("textarea","Olá, Sonora!");
    await sizes("Voice");
    await page.getByText("Ajustes avançados").click();
    await check("R2 Voice");
    await page.getByText("Ocultar ajustes").click();
    await page.getByLabel("Buscar voz").fill("Miguel");
    await page.locator(".voice-item [aria-pressed]").click();
    await page.getByLabel("Ouvir amostra de Miguel").click();
    await page.click(".mast nav .scribe");
    await page.locator("input[type=file]").setInputFiles({name:"teste.wav",mimeType:"audio/wav",buffer:sample});
    await page.waitForSelector('text=teste.wav');
    await sizes("Scribe");
    await check("R2 Scribe");
    await page.locator(".mast nav .voice").press("Enter");
    assert.equal(await page.inputValue("textarea"),"Olá, Sonora!");
    await page.click(".generate button");
    await page.getByLabel("Reproduzir áudio").click();
    await page.getByLabel("Pausar áudio").click();
    const download = async button => {
      const [file] = await Promise.all([page.waitForEvent("download"),button.click()]);
      return file.suggestedFilename();
    };
    assert.match(await download(page.getByText("Baixar arquivo MP3")),/\.mp3$/);
    await sizes("Player");
    await check("R3 Player");
    await page.locator(".voice .workspace-heading button").click();
    await page.waitForSelector("dialog[open]");
    await check("R3 Histórico Voice");
    await page.keyboard.press("Escape");
    await page.click(".mast nav .scribe");
    await page.click("button.btn-scribe");
    await page.getByText("Falhou",{exact:true}).waitFor();
    assert.equal(await page.getByText("Transcrição concluída").count(),0);
    await page.click("button.btn-scribe");
    await page.getByText("Transcrição concluída").waitFor();
    assert.match(await download(page.getByText("Baixar TXT",{exact:true})),/\.txt$/);
    await sizes("Resultados");
    await page.getByText("Ver",{exact:true}).first().click();
    await page.waitForSelector("dialog[open]");
    await check("R3 Transcrição");
    await page.keyboard.press("Escape");
    await page.setViewportSize({width:320,height:740});
    await page.click(".keys");
    await page.waitForSelector("[role=dialog]");
    await page.locator("input[type=password]").scrollIntoViewIfNeeded();
    await check("R2 Chaves");
    assert(await page.locator("input[type=password]").evaluate(e => e.getBoundingClientRect().right <= innerWidth));
    await sizes("Chaves");
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("[role=dialog]").count(),0);
    await page.click(".brand");
    await page.waitForSelector(".opening");
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(err=>{ console.error(err);process.exitCode=1; });
