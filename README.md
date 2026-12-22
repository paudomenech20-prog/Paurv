# PAURV — Cada petit progrés compta

Aplicació web progressiva (PWA) per organitzar els estudis i registrar qualsevol avenç parcial.
React + TypeScript + Tailwind CSS + Vite. Les dades es desen només al dispositiu (IndexedDB amb còpia a localStorage).

## Publicació (GitHub + Netlify)

El repositori està connectat a Netlify: cada canvi que es puja a la branca `main` es compila i es publica sol
(`npm run build` → carpeta `dist`, i les funcions de `netlify/functions`).

Les dades de l'estudiant són al seu mòbil i depenen de l'adreça exacta del lloc: **no canvieu el nom del lloc** un cop
l'estigui fent servir, o l'app començarà buida a la nova adreça.

## Notificacions
- iPhone amb iOS 16.4 o posterior i PAURV **instal·lada a la pantalla d'inici**. S'activen a Configuració › Notificacions.
- Servidor: funcions de Netlify (`/api/push/key`, `/api/push/sync`, `/api/push/test`) i una funció programada cada 5 minuts.
- Les claus VAPID es generen soles el primer cop i es guarden a Netlify Blobs (no cal configurar cap secret).
- El servidor només guarda la subscripció i els avisos programats (títol, text i hora).

## Instal·lar-la a l'iPhone
1. Obre l'enllaç amb **Safari**.
2. Botó Compartir › **Afegir a la pantalla d'inici**.
3. Obre PAURV sempre des de la icona: l'app instal·lada i Safari tenen emmagatzematges separats.

## Desenvolupament
```bash
npm install
npm run dev        # servidor de desenvolupament
npm test           # proves dels càlculs (Vitest)
npm run build      # genera dist/
npm run preview    # serveix dist/ a http://localhost:4173
python3 tests/e2e_full.py http://localhost:4173/   # proves de navegador (Playwright + Chrome)
python3 tests/e2e_v2.py http://localhost:4173/     # proves de les millores
```

## Com es calcula el progrés
- Cada tasca: 0–100 %. 0 % = sense començar, 1–99 % = en procés, 100 % = completada.
- Assignatura: mitjana ponderada per mida (petita ×1, mitjana ×2, gran ×3).
- Global: mitjana ponderada de totes les tasques de les assignatures no arxivades.
- El «dia d'estudi» acaba a les 4:00 per defecte (configurable).
- Progrés del dia: per a cada tasca, valor al final del dia − valor a l'inici (no es duplica si es toca diverses vegades).
  L'aportació al global és la suma d'aquests canvis dividida pel nombre de tasques actives.
