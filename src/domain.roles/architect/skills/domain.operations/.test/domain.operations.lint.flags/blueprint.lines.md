# blueprint: board rental

## facts

| fact | op | inputs | rests on | readers |
|---|---|---|---|---|
| boards in stock | getOneBoardStock | shop, day | inventory | setBoardRental |
| boards free | getOneBoardStock | shop, slot | rentals | setBoardRental |
| boards counted | getOneBoardCount | shop, day | inventory | setBoardRental |
| slot open | getOneSurfSlotOpen | slot | schedule | setBoardRental |

## flow

setBoardRental reads getOneBoardStock and getOneBoardCount.
