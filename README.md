# 🐻 Cal Fantasy League Draft Trip 2027

A shared map of places for the 2027 fantasy draft. No sign-in: anyone with the link can add a place, and nobody can remove one.

## Deploy

Pushing to `main` deploys to Vercel automatically. The project needs one private Vercel Blob store connected to it (Storage tab).

## Rules

- Places are picked from a city list, so the same city can only be added once.
- Whole countries, US states and national parks can be added too, for people who haven't picked a city.
- Anything more than 9 hours ahead of PST is refused. Hours are compared in standard (winter) time.
- Places the league has already been are refused and greyed out. The list is in `lib/past.js`.
- Regions: North America, Central America, Caribbean, South America, Europe, Africa.

## Code

- `public/index.html`: the whole interface. `public/map.json`: the map shapes.
- `api/`: search, and list/add places. `lib/store.js`: storage, one file called `places.json` in Vercel Blob.
- `data/`: the city, country, state and national park lists.

`npm start` runs a local preview that keeps places in memory. `npm test` checks the rules.

To take out a mistaken entry, download `places.json` from the Blob store in Vercel, delete that entry, and upload it again under the same name.

City data: [GeoNames](https://www.geonames.org), CC BY 4.0. Map shapes: Natural Earth, public domain.
