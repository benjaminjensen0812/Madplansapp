# Familiens madplan

En dansk madplansapp med React, TypeScript og Supabase. Vercel bruges til hosting og serverfunktionen, der importerer opskrifter. Projektet er tænkt til en enkelt privat familiegruppe; alle medlemmer kan redigere og invitere andre.

## Forudsætninger

- Node.js 22.18 eller nyere og npm
- En gratis Supabase-konto og et projekt
- Til offentlig adgang: en Vercel-konto. En gratis `vercel.app`-adresse er tilstrækkelig.

## Opsætning af database og login

1. Opret et Supabase-projekt, og kør hele filen `supabase/schema.sql` én gang i projektets SQL Editor. Den opretter tabeller, funktioner, adgangsregler og Realtime-publicering. Kør den på et nyt, tomt projekt. Hvis databasen allerede er sat op, skal du i stedet køre `supabase/migrate-family-guest-access.sql` én gang. Migreringen gør den tidligst oprettede konto i hver familie til ejer og fjerner de øvrige medlemskaber, så de skal ind igen med familiens to koder. Den sletter ikke konti eller madplansdata.
2. Kopiér projektets URL og **publishable/anon key** fra Supabases API-indstillinger. Kopiér `.env.example` til `.env.local`, og indsæt værdierne. Brug aldrig `service_role`-nøglen i appen.
3. Aktivér e-mail/adgangskode under Authentication. Aktivér også **Anonymous Sign-Ins**, så gæster kan få en enhedssession uden e-mail eller adgangskode. Tilføj `http://localhost:5173` og den endelige Vercel-adresse til Auth URL Configuration; sæt Site URL til produktionsadressen, når den kendes.
4. Opret ejerens konto med e-mail og adgangskode. Ejerens konto kan bruges til nulstilling af adgangskode; det kræver korrekt URL-konfiguration og en SMTP-udbyder, hvis Supabases indbyggede e-mailtjeneste ikke er nok.
5. Ejeren opretter familien og sætter en familiekode på mindst 12 tegn under familiens menu. Andre vælger **Jeg har familiens koder** og indtaster både invitationskoden og familiekoden. De får en anonym session, som huskes på enheden. Gæster behøver ikke en konto med e-mail.

Ejeren kan skifte invitationskoden og familiekoden under familiens menu. Begge handlinger lukker eksisterende gæsteadgange og fjerner andre familiemedlemmers adgang; gæsterne skal indtaste de nye koder igen. Almindelig log ud eller sletning af browserdata fjerner en anonym sessions adgang på den enhed. Gæster kan ikke genskabe samme session på en anden enhed.

Hvis et eksisterende projekt viser `permission denied for table members`, kør `supabase/fix-authenticated-permissions.sql` i SQL Editor. Kør ikke hele `schema.sql` igen på en eksisterende database.

Hvis appen viser, at databasen mangler opdateringen til gæsteadgang (eller `column members.is_owner does not exist`), skal du køre `supabase/migrate-family-guest-access.sql` i det Supabase-projekt, som appen bruger. Genindlæs derefter madplanen.

Hvis gæsteadgang allerede er migreret, og appen viser `function crypt(text, text) does not exist`, skal du køre `supabase/fix-family-pgcrypto.sql` i SQL Editor. Prøv derefter gæsteadgang igen. Rettelsen kræver ingen ny udgivelse på Vercel.

Databasens Row Level Security begrænser opskrifter, retter og indkøbslister til brugerens familie. Familiekoden gemmes som hash og vises ikke igen efter ændring. Kun ejeren kan ændre koderne; koderne og familiens navn kan kun hentes af medlemmer. Realtime opdaterer visningen ved ændringer; en periodisk genindlæsning fanger også slettede poster og genopretter visningen efter forbindelsesafbrydelser.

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

Opskriftsimport læser strukturerede opskriftsdata fra offentligt tilgængelige sider. Den prøver først JSON-LD af typen `Recipe` og derefter Schema.org-mikrodata i HTML, som blandt andet bruges af Valdemarsro. Sider, som blokerer automatiske forespørgsler, kræver login, mangler strukturerede data eller anvender andre formater, kan ikke nødvendigvis importeres. Mængder, enheder og fremgangsmåde er fortolkninger og skal altid kontrolleres inden gemning. Hvis importen mislykkes, kan opskriften indtastes manuelt. Serverfunktionen afviser interne adresser og begrænser viderestillinger, størrelse og ventetid.

Ugens ingredienser samles efter navn og enhed. Kg/g og l/dl/cl/ml omregnes; øvrige enheder holdes adskilt. Indtast mængder numerisk og brug ens navne for at samle dem. Ukendte mængder registreres som 0 og skal vurderes manuelt. Det, familien har hjemme, gælder kun den valgte uge. En afkrydset ingrediens bliver aktiv igen, hvis den manglende mængde stiger. Retter og opskrifter er fælles; sletning af en opskrift fjerner dens planlagte retter.

## Inspiration

Inspirationssiden blander tilfældige aftensmadsopskrifter fra Mummum, Arla og Valdemarsro via serverfunktionen `api/inspiration.js`. Hvert udvalg har seks kort: op til to opskrifter fra hver kilde, blandet i tilfældig rækkefølge. Hvis en kilde ikke svarer, fyldes udvalget op med andre tilgængelige opskrifter. Knappen “Vis flere opskrifter” føjer næste udvalg til de viste kort, bevarer sidens position og springer allerede viste retter over. Opskrifterne vises med kildelink og billeder fra den pågældende kilde. Antal portioner og importerede ingredienser kan kontrolleres og rettes, før en ret tilføjes. Når retten tilføjes til madplanen, gemmes en kopi i familiens opskrifter og ingredienserne indgår i indkøbslisten. Kilderne kan være midlertidigt utilgængelige eller ændre format. Billeder og opskrifter bliver på kildesiderne. Den automatiske hentning kræver Vercels serverfunktioner; kør `npx vercel dev` for at teste den lokalt.
