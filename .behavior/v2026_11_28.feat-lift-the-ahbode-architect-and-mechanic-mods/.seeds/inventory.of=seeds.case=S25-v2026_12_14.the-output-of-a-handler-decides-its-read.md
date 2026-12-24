# S25: the output of an event handler decides what it reads

## .said
what is unclear here? if it's to update an entity, you must get the latest, and the event is only a signal. if it's a reaction to an event to feed another event, then the signal is sufficient, and the payload of the event should have the full dobj in it already to respond to whatever is needed at that point in time. what's unclear?

ok so let's make them all more clear so it's not confusable

## .settled
- a handler that produces another event uses the payload: the event carries the whole domain object as of the moment it occurred
- a handler that updates an entity reads the latest from the owner: the event is a signal that a change occurred
- the two do not contrast: the handler's output picks which applies
- a read of the owner to learn what is true now is not the callback that the thin-notification rule bars

## .landed
| artifact | where |
|---|---|
| not a callback | `src/domain.roles/architect/briefs/practices/domain.events/rule.forbid.thin-notifications.md` |
| the same, condensed | `src/domain.roles/architect/briefs/practices/domain.events/rule.forbid.thin-notifications.md.min` |
