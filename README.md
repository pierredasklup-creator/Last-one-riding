# wheee: last one riding

A play-money battle royale on the live SOL or BTC price. 24 riders share one price line in a glass slide.
Steer off the closing walls, grab the gold beside them, bail early, or be one of the last and split the pot.

"wheee" is a working name. It lives in `src/brand.js`.

    npm install
    npm run dev      # play locally
    npm test         # money, price feed and wallet tests
    npm run sim      # does any way of riding dominate?
    node sim/record.mjs 10 sim/real-tape.json && node sim/real.mjs   # bot rounds on recorded real prices

## How the money works

- Everyone starts with $500 of play money. It can't be bought or cashed out, and resets for free.
- Everyone in a round pays the same stake. The house takes 3% once. The rest is the pot, and all of it is paid out.
- Half the pot rains as wall coins over 60 seconds, more the closer you ride to a wall. You keep them even if you crash. Ungrabbed coins stay in the pot.
- What is left is split equally between the last ones riding.
- Bailing pays 80% of an equal slice, half a second after you press. The other 20% stays in the pot.
- If the price feed drops for 3 seconds the round is void and every stake is returned in full.
- `src/engine.js` holds every rule, uses whole micro-units, and checks each step that paid + pot + house = stakes.

## Live prices

Straight from public exchange websockets in the browser (Binance, then Coinbase, then Kraken). No keys, no server.
A round stays on one exchange. If none can be reached the game says "simulated price".

## Not built yet

- Real multiplayer. All other riders are bots and are labelled as bots. A server must run `engine.js` before real people can share a round.
- Anything with real SOL. Connecting a wallet only signs a message. Before real money: a server-side price built from several exchanges
  (a size-weighted price from one exchange can be nudged), protection against automated steering and people teaming up, an audit, and legal advice.
