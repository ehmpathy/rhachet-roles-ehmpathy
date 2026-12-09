# rule.forbid.nonidempotent-operations

never declare a domain.operation whose re-run with the same input adds an effect. a re-run converges to the same end, or the operation says why it cannot
smell: a verb that appends (create · insert · add · send, with no key) · a mutation that duplicates on retry · an incremental effect (`count + 1`) where a declared end would serve · a caller that guards the call to make it safe
test: run it twice with one input. is the world the same as after one run? no → non-idempotent
cure: name the verb for convergence (findsert · upsert · delete) · key on the natural identity · carry an idempotency key where the boundary cannot dedupe on it · converge toward a declared end
the exception: an intrinsic append (audit log, monotonic counter, one-time token), named so, its reason recorded, isolated so composers see the retry hazard
enforcement: non-idempotent by accident = blocker; a mutation verb that duplicates on retry with no key or natural-key upsert = blocker; an intrinsic exception with no recorded reason = blocker
full: rule.require.idempotent-operations · mechanic twin: rule.forbid.nonidempotent-mutations
