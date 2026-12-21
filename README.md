# Familiens madplan

En dansk madplansapp med React, TypeScript og Supabase. Vercel bruges til hosting og serverfunktionen, der importerer opskrifter. Projektet er tænkt til en enkelt privat familiegruppe; alle medlemmer kan redigere og invitere andre.

## Forudsætninger

- Node.js 22.18 eller nyere og npm
- En gratis Supabase-konto og et projekt
- Til offentlig adgang: en Vercel-konto. En gratis `vercel.app`-adresse er tilstrækkelig.

## Opsætning af database og login

1. Opret et Supabase-projekt, og kør hele filen `supabase/schema.sql` én gang i projektets SQL Editor. Den opretter tabeller, funktioner, adgangsregler og Realtime-publicering. Kør den på et nyt, tomt projekt.
2. Kopiér projektets URL og **publishable/anon key** fra Supabases API-indstillinger. Kopiér `.env.example` til `.env.local`, og indsæt værdierne. Brug aldrig `service_role`-nøglen i appen.
3. Aktivér e-mail/adgangskode under Authentication. Tilføj `http://localhost:5173` og den endelige Vercel-adresse til Auth URL Configuration; sæt Site URL til produktionsadressen, når den kendes. Bekræftelse og nulstilling af adgangskode kræver korrekt URL-konfiguration.
4. For at oprette familiemedlemmer uden bekræftelsesmail skal **Confirm email** være slået fra under Authentication → Sign In / Providers i Supabase. E-mailadresser bliver dermed ikke verificeret. Invitér kun personer, der skal have adgang, og del kun invitationskoden med familien. Nulstilling af adgangskoder kræver stadig e-mail; Supabases indbyggede e-mailtjeneste er begrænset, så opsæt en ekstern SMTP-udbyder, hvis familien skal kunne modtage nulstillingsmails.
5. Første bruger opretter familien i appen. Under familienavnet vises en invitationskode, som kan deles sikkert med resten af familien. Hver person opretter sin egen bruger og indtaster koden. Koden giver adgang til alle familiens data; del den kun med personer, der skal være medlemmer.

Hvis et eksisterende projekt viser `permission denied for table members`, kør `supabase/fix-authenticated-permissions.sql` i SQL Editor. Kør ikke hele `schema.sql` igen på en eksisterende database.

Databasens Row Level Security begrænser opskrifter, retter og indkøbslister til brugerens familie. Koden og familiens navn kan kun hentes af familiens medlemmer. Realtime opdaterer visningen ved ændringer; en periodisk genindlæsning fanger også slettede poster og genopretter visningen efter forbindelsesafbrydelser.

## Lokal udvikling

```sh
npm install
npm run dev
```

Åbn adressen, som Vite viser. Den lokale Vite-server kører brugerfladen, men ikke Vercels serverfunktion. Brug `npx vercel dev` og følg Vercels opsætningsguide for også at teste import lokalt; tilføj den lokale adresse fra Vercel CLI til Supabases tilladte redirect-adresser. Miljøvariablerne i `.env.local` bruges også her.

```sh
npm test
npm run build
```

## Udgivelse på Vercel

Importér projektets repository i Vercel. Framework-presettet er Vite; build-kommandoen er `npm run build`, og outputmappen er `dist`. Tilføj `VITE_SUPABASE_URL` og `VITE_SUPABASE_ANON_KEY` som miljøvariabler i Vercel, og genudgiv derefter. Variablerne er offentlige klientoplysninger, ikke administrative nøgler. Serverfunktionen bruger dem også til at kontrollere, at importøren er logget ind. Opsæt den endelige adresse i Supabase Auth som beskrevet ovenfor.

Gratisplaner har kvoter og kan ændres. Supabase kan sætte inaktive gratisprojekter på pause, og gratisplanen har ikke automatiske sikkerhedskopier. Tag regelmæssigt en selvstændig eksport af databasen, og opbevar den sikkert.

## Opskrifter og indkøb

Opskriftsimport læser JSON-LD af typen `Recipe` fra offentligt tilgængelige sider. Sider, som blokerer automatiske forespørgsler, kræver login, mangler strukturerede data eller anvender andre formater, kan ikke nødvendigvis importeres. Mængder, enheder og fremgangsmåde er fortolkninger og skal altid kontrolleres inden gemning. Import fejler sikkert til manuel indtastning. Serverfunktionen afviser interne adresser og begrænser viderestillinger, størrelse og ventetid.

Ugens ingredienser samles efter navn og enhed. Kg/g og l/dl/cl/ml omregnes; øvrige enheder holdes adskilt. Indtast mængder numerisk og brug ens navne for at samle dem. Ukendte mængder registreres som 0 og skal vurderes manuelt. Det, familien har hjemme, gælder kun den valgte uge. En afkrydset ingrediens bliver aktiv igen, hvis den manglende mængde stiger. Retter og opskrifter er fælles; sletning af en opskrift fjerner dens planlagte retter.

## Inspiration

Inspirationssiden blander tilfældige aftensmadsopskrifter fra Mummum, Arla og Valdemarsro via serverfunktionen `api/inspiration.js`. Hvert udvalg har seks kort: op til to opskrifter fra hver kilde, blandet i tilfældig rækkefølge. Hvis en kilde ikke svarer, fyldes udvalget op med andre tilgængelige opskrifter. Knappen “Vis flere opskrifter” føjer næste udvalg til de viste kort, bevarer sidens position og springer allerede viste retter over. Opskrifterne vises med kildelink og billeder fra den pågældende kilde. Antal portioner og importerede ingredienser kan kontrolleres og rettes, før en ret tilføjes. Når retten tilføjes til madplanen, gemmes en kopi i familiens opskrifter og ingredienserne indgår i indkøbslisten. Kilderne kan være midlertidigt utilgængelige eller ændre format. Billeder og opskrifter bliver på kildesiderne. Den automatiske hentning kræver Vercels serverfunktioner; kør `npx vercel dev` for at teste den lokalt.
