# jobhunt

Ett CRM för din egen jobbsökning: håll koll på varje ansökan, vem du pratat med, premisserna för varje process och vad som händer härnäst.

## Funktioner (v0.1)

- **Kanban** per steg i processen, med dra-och-släpp och "Närmaste 7 dagarna" (möten, deadlines, väntade besked, jobb som legat tysta).
- **Lista** med sortering och filter på steg, taggar, ursprung och kanal.
- **Jobbsida** med premisser (sökte jag eller kom de till mig?), kontakter, logg, möten, inskickat material (CV-version, personligt brev, screeningsvar) och sparad annonstext.
- **Intervjuvy** med Anslut-knapp, talpunkter att bocka av och anteckningar som sparas i loggen.
- **Kalender** med möten, sista ansökningsdagar och väntade besked.
- **Adressbok** med kontakttyper: intern rekryterare, intern (ej rekryterare), extern rekryterare.
- **Mitt material**: CV-versioner med olika betoning, och personliga brev.
- **Statistik**: ansökningar per vecka, tratt, callback- och intervjufrekvens per bransch, rolltyp, ursprung och CV-version.
- **Arkiv** med sök och arkiv-PDF per jobb (via webbläsarens "Spara som PDF").
- **Taggar i Notion-stil**: skriv en ny tagg så skapas den.

Data sparas i webbläsarens localStorage i den här versionen. Exportera en säkerhetskopia under Inställningar.

## Kom igång

```bash
npm install
npm run dev
```

Öppna http://localhost:3000. Under **Inställningar** kan du ladda exempeldata för att prova.

## Teknik

Next.js (App Router), TypeScript, Tailwind CSS. Lagringslagret ligger i `src/lib/store.tsx` och är byggt för att kunna bytas mot en databas (t.ex. Supabase) när appen får inloggning.

## Planen framåt

1. ~~Spec~~
2. ~~Första versionen~~ (den här)
3. Import från Gmail, CV-uppladdning och AI-coach (matchning, talpunkter, daglig genomgång)
4. Inloggning, molnlagring, automatisk mejlinläsning och delning
