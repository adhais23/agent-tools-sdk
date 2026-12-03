# Error reference

Every error thrown by the SDK is an `AgentToolsError` (TS) /
`AgentToolsError` (Python) with a stable `code` and a message that says
what went wrong and what to do about it. Catch the base class to handle
all SDK errors, or a specific class for one failure mode.

## Codes

| Code | Class | When it happens | What to do |
| --- | --- | --- | --- |
| `CONFIGURATION_ERROR` | `ConfigurationError` | The SDK is misconfigured (e.g. no `fetch` available in the environment) | Pass `Client({ fetch })` or use Node 18+ |
| `AUTHENTICATION_ERROR` | `AuthenticationError` | Credentials are missing or malformed; `connectAccount` got an empty object | Complete the provider's OAuth flow, then pass the tokens to `connectAccount` |
| `TOOLKIT_NOT_FOUND` | `ToolkitNotFoundError` | `client.toolkit("…")` / `session.tools({ toolkit })` named an unknown toolkit | Check `client.listToolkits()` / `list_toolkits()` or `registerToolkit` your own |
| `TOOL_NOT_FOUND` | `ToolNotFoundError` | `execute("…")` named an unknown tool | Discover tools with `session.tools()` or `searchTools` / `search_tools` |
| `TOOL_EXECUTION_ERROR` | `ToolExecutionError` | The tool ran and failed (API 5xx, network down, …) | Read the message — it includes the HTTP status or the underlying reason; retry later for transient failures |
| `VALIDATION_ERROR` | `ValidationError` | Arguments failed JSON Schema validation | Fix the named argument (missing, wrong type, not in `enum`) |
| `PROVIDER_NOT_INSTALLED` | `ProviderNotInstalledError` | `to<Provider>NativeTools` needs a provider SDK that isn't installed | Install the named package (the message gives the exact command), or use the portable declarations |
| `UNKNOWN_PROVIDER` | `AgentToolsError` | `convertTools` / `convert_tools` named an unknown provider | Use one of the nine supported providers, or add your own (see `custom-provider.md`) |
| `AGENTTOOLS_ERROR` | `AgentToolsError` | Anything else from the SDK | Read the message; the original error is in `cause` |

## Examples

```typescript
import { AgentToolsError, ValidationError } from "agenttools";

try {
  await session.execute("hackernews_search", {});
} catch (err) {
  if (err instanceof ValidationError) {
    console.log("Fix the call:", err.message);
    // Invalid arguments for tool "hackernews_search": argument "query" is required
  } else if (err instanceof AgentToolsError) {
    console.log(err.code, err.message);
  }
  throw err;
}
```

```python
from agenttools import AgentToolsError, ValidationError

try:
    session.execute("hackernews_search", {})
except ValidationError as err:
    print("Fix the call:", err)
except AgentToolsError as err:
    print(err.code, err)
```

## Notes

- **Validation happens before execution.** A bad call never reaches the
  network, so you never pay for a malformed tool call.
- **Tool errors keep their cause.** `err.cause` (TS) / `err.cause`
  (Python) holds the original error for debugging; the message stays
  safe to show to a developer.
- **Never trust `err.message` for control flow** — match on `code`
  instead; messages are human-readable and may be reworded.
