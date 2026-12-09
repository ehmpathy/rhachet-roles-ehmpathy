# rule.forbid.symptom-workarounds

never ship a change that quiets a symptom while its cause stands
smell: a wait, retry, or timer that undoes what another part did · a patch at the caller for a defect in the callee · a second code path "for that one case" · a fix whose comment says "for some reason"
test: did the cause of the failure change, or only what happens after it? only after → a workaround
cure: diagnose (what causes it?) → evaluate (an intended api, a config, an extension point at the source?) → solve there
👎 an autocmd that waits 60ms, then restores the width a plugin changed · 👍 the plugin's own `explorer = { width = 30 }` and its `CodeDiffFileSelect` event
enforcement: a symptom patched while its cause stands = blocker; a workaround recorded as the fix = blocker
full: rule.require.solve-at-cause
