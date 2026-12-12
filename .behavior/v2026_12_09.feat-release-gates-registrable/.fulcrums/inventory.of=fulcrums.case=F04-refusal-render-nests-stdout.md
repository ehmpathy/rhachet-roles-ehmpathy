# F04 — a refusal nests the gate's whole stdout under its line

## .the fork
- (a) parse the gate's stdout into a reason line and a fix line, as #1763's sample render shows
- (b) show the gate's verdict glyph on its own line, and nest its stdout beneath, unparsed

## .taken: (b)
- the first consumer (bhuild#810) prints a whole tree: one line per record, then three fixes. a two-line parse would drop the records and two of three fixes
- the gate owns what it says; the release owns only where it is shown. no parse contract to drift between two repos

## .rework: clean
- one render function

## .confidence: 85%, why low
- #1763's sample shows the reason inline beside the gate's name; (b) shows it one line down

## .where
- the gate run operation, its render

## .verdict
- open: for the commander, at review
