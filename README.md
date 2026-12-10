# Breathe

## Objava na Vercel
- Brez Gita: v mapi projekta zaženi `npx vercel` (predogled), nato `npx vercel --prod`.
- Z GitHubom: naloži datoteke v repozitorij, na vercel.com izberi Add New > Project, Framework Preset "Other", brez build ukaza.

## Lokalni preizkus
`npx serve .` (odpiranje index.html z dvojnim klikom ne deluje).

## Nov jezik
1. Kopiraj `lang/en.json` v npr. `lang/de.json` in prevedi vrednosti.
2. V `lang/index.json` dodaj `{"code":"de","label":"Deutsch"}`.

## Nova tehnika
Dodaj vrstico v `TECHNIQUES` v `app.js` in opis z istim id v vsak jezik.

## Nova različica
Povečaj `VERSION` v `app.js` in dodaj vnos v `CHANGELOG.md`.

Po spremembah za uporabo brez povezave povečaj `CACHE` v `sw.js`.
