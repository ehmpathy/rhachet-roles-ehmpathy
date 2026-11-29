# rule.require.skill-output-streams

## .what

skill output must always go to stdout. on errors, output must also go to stderr.

## .why

max observability:
- stdout is visible in terminal for all cases
- stderr captures errors for log aggregation and error streams
- both streams ensure output is never lost

## .scope

rhx skills and claude hooks. out of scope: the husky git hooks (`.husky/*`). git shows a git hook's stderr in the terminal, and the husky practice owns their shape.

## .pattern

### success: stdout only

```bash
output_success "$WHAT" "$LOG_PATH"
```

### failure: both stdout and stderr

```bash
# print stdin to stdout and to stderr
emit_both() {
  local text
  text=$(cat)
  printf '%s\n' "$text"
  printf '%s\n' "$text" >&2
}

output_failure "$WHAT" "$LOG_PATH" | emit_both
```

`emit_both` sends output to both streams. never `| tee /dev/stderr`: where stderr is a socket
(node spawn, rhx), the open of `/dev/stderr` fails with "No such device or address", and under
`pipefail` each refusal turns into a tee fault on exit 1.

## .examples

### good

```bash
# success case - stdout only
if [[ "$HAS_ERRORS" == "false" ]]; then
  output_success "$WHAT" "$REL_STDOUT_LOG" "$REL_STDERR_LOG"
  exit 0
fi

# failure case - both streams
if [[ "$HAS_ERRORS" == "true" ]]; then
  output_failure "$WHAT" "$REL_STDOUT_LOG" "$REL_STDERR_LOG" | emit_both
  exit 2
fi

# validation error - both streams
if [[ -z "$REQUIRED_ARG" ]]; then
  {
    print_turtle_header "bummer dude..."
    print_tree_start "skill-name"
    echo "   └─ error: --required-arg is required"
  } | emit_both
  exit 2
fi
```

### bad

```bash
# bad: success to stderr only (invisible in terminal)
output_success "$WHAT" "$LOG_PATH" >&2

# bad: failure to stderr only (invisible in terminal)
output_failure "$WHAT" "$LOG_PATH" >&2

# bad: error to stderr only
{
  echo "error: task broke"
} >&2

# bad: tee to /dev/stderr (a socket stderr refuses the open; the refusal exits 1, not 2)
echo "✋ ConstraintError: --path is required" | tee /dev/stderr
```

## .rule

| case | stdout | stderr |
|------|--------|--------|
| success | yes | no |
| failure | yes | yes |
| validation error | yes | yes |
| malfunction | yes | yes |

## .enforcement

- skill output to stderr only = blocker
- error output without stdout = blocker
- `| tee /dev/stderr` as the both-streams write = blocker
