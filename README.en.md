[Original guide](README.md)

# ScholarNexus

ScholarNexus is an interactive literature map. The demo uses papers on attention and Transformers to explore how a reader can follow a connection back to its evidence.

## Getting started

With Node.js installed, run `npm run check` to check the scripts and `npm start` to launch the local server. Open the address printed by the server. Inspect [src/demo-data.js](src/demo-data.js) to see which examples drive the map and [scripts/browser-smoke.mjs](scripts/browser-smoke.mjs) for the browser checks.

## Reading the demo map

The [curated example](src/demo-data.js) loads locally without an account or an API key. It includes both citation links and illustrative similarity scores. Check each source paper before using the map as evidence of a citation or a research trend.
