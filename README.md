# Draft trip 2027

A shared map of places for the 2027 fantasy draft. No sign-in: anyone with the link can add a place, and nobody can remove one.

## Deploy

1. In Vercel, import this repo and deploy. No build settings to change.
2. In the project, open **Storage**, add **Upstash for Redis** (free plan) and connect it to the project.
3. Redeploy so the app picks up the storage settings.

## Rules

- Places are picked from a city list, so the same city can only be added once.
- Anything more than 9 hours ahead of PST is refused. Hours are compared in standard (winter) time.
- Regions: North America, Central America, Caribbean, South America, Europe, Africa.

## Code

- `public/index.html`: the whole interface. `public/map.json`: the map shapes.
- `api/`: search, and list/add places. `lib/store.js`: storage, one Redis hash called `places`.
- `data/cities.js`: the city list.

`npm start` runs a local preview that keeps places in memory. `npm test` checks the rules.

To take out a mistaken entry, delete its field from the `places` hash in the Upstash console.

City data: [GeoNames](https://www.geonames.org), CC BY 4.0. Map shapes: Natural Earth, public domain.
