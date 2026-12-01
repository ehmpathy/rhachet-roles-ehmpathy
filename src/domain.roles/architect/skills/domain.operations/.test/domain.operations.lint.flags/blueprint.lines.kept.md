# blueprint: board rental, with a keep

## facts

| fact | op | inputs | rests on | readers |
|---|---|---|---|---|
| boards in stock | getOneBoardStock | shop, day | inventory | setBoardRental |
| boards counted | getOneBoardCount | shop, day | inventory | setBoardRental |

## flow

setBoardRental reads getOneBoardStock and getOneBoardCount.

domain.operations.lint: keep getOneBoardCount — the count and the stock split by shop next season
