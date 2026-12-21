# AGENTS.md

## Projektbeskrivelse

Projektet er en privat madplansapp til en familie.

Appen skal gøre det nemt at planlægge ugens måltider, gemme opskrifter og holde styr på en fælles indkøbsliste.

## Målgruppe og sprog

- Appen er til brug for en familie.
- Alt synligt indhold skal være på dansk.
- Appen skal være nem at bruge på både mobil og computer.

## Funktioner

### Familie og adgang

- Én ejer logger ind med sin konto; øvrige medlemmer får en anonym enhedssession med invitationskode og separat familiekode.
- Familien skal have adgang til en fælles, privat familiegruppe.
- Kun ejeren kan ændre invitationskoden og familiekoden; ændring lukker eksisterende gæsteadgange.
- Madplan, opskrifter og indkøbsliste skal gemmes og synkroniseres mellem familiens enheder.
- Familiens oplysninger må kun være tilgængelige for medlemmer af gruppen.

### Ugeplan

- Ugeplanen skal vise alle dage fra mandag til søndag.
- Opskrifter skal kunne trækkes fra opskriftsbiblioteket op på en dag.
- Der skal også være en nem måde at tilføje en opskrift på mobil uden at bruge træk og slip.
- Retter skal kunne flyttes og fjernes fra ugeplanen.
- Antallet af portioner skal kunne ændres for en planlagt ret.
- Ingrediensmængderne skal tilpasses antallet af portioner.

### Opskrifter

- Opskrifter skal vises som overskuelige kort.
- Brugeren skal kunne søge efter opskrifter.
- Opskrifter skal kunne filtreres efter kategori og tilberedningstid.
- Brugeren skal kunne oprette og redigere opskrifter manuelt.
- Brugeren skal kunne importere en opskrift ved at indsætte et link.
- Appen skal så vidt muligt hente opskriftens navn, ingredienser, mængder og øvrige tilgængelige oplysninger.
- Brugeren skal kunne gennemgå og rette de importerede oplysninger, før opskriften gemmes.
- Hvis importen ikke lykkes, skal brugeren kunne indtaste oplysningerne manuelt.

### Indkøbsliste

- Indkøbslisten skal være på en separat side eller fane.
- Manglende ingredienser fra ugeplanens retter skal automatisk tilføjes til indkøbslisten.
- Brugeren skal kunne markere ingredienser, som familien allerede har.
- Brugeren skal kunne angive en delvis mængde af en ingrediens.
- Hvis en ret kræver 900 g kylling, og familien har 500 g, skal indkøbslisten vise de manglende 400 g.
- Brugeren skal kunne tilføje varer manuelt.
- Varer skal kunne krydses af under indkøb.
- Ændringer i ugeplanen og ingrediensmængderne skal afspejles på indkøbslisten.

## Design

- Designet skal være enkelt, moderne og overskueligt.
- De vigtigste funktioner skal være lette at finde.
- Undgå unødvendig tekst og visuelle elementer.
- Sørg for god læsbarhed og tydelige knapper.
- Designet skal tilpasse sig mobil, tablet og computer.

## Teknologi og kode

- Undersøg den eksisterende projektstruktur, før der foretages ændringer.
- Følg projektets eksisterende teknologier og kodestil, når det er relevant.
- Hold koden overskuelig, struktureret og let at vedligeholde.
- Genbrug komponenter, hvor det giver mening.
- Brug sigende navne til filer, funktioner, variabler og komponenter.
- Gem ikke adgangskoder, API-nøgler eller andre følsomme oplysninger direkte i koden.
- Tilføj kun afhængigheder, når de er relevante for løsningen.

## Test og dokumentation

- Test de centrale funktioner, herunder login, ugeplan, opskriftsimport og indkøbsliste.
- Kontrollér især beregningen af manglende ingredienser og ændringer i antal portioner.
- Kontrollér, at appen fungerer på både mobil og computer.
- Dokumentér, hvordan projektet startes, og hvordan nødvendige tjenester og miljøvariabler opsættes.
- Forklar eventuelle begrænsninger ved import af opskrifter.
