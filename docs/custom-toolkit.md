# Adding a custom toolkit

A toolkit is a named bundle of tools. A tool is a slug, a description, a
JSON Schema for its arguments, and an executor function.

## TypeScript

```typescript
import { defineTool } from "../tool.js";
import type { ToolContext } from "../types.js";
import { ToolExecutionError } from "../errors.js";

const weather = defineTool({
  slug: "weather_current",
  name: "Current weather",
  description: "Get the current weather for a city.",
  toolkit: "weather",
  parameters: {
    type: "object",
    properties: {
      city: { type: "string", description: "City name, e.g. 'Jakarta'" },
    },
    required: ["city"],
    additionalProperties: false,
  },
  async execute(args, ctx: ToolContext) {
    const res = await ctx.fetch(
      `https://api.example.com/weather?q=${encodeURIComponent(String(args.city))}`,
    );
    if (!res.ok) {
      throw new ToolExecutionError("weather_current", `HTTP ${res.status}`);
    }
    return res.json();
  },
});

export const weatherToolkit = {
  name: "weather",
  description: "Current weather from Example Weather API.",
  version: "1.0.0",
  tools: [weather],
};
```

Register it once, then it works everywhere:

```typescript
import { registerToolkit } from "agenttools";
registerToolkit(weatherToolkit);

const tools = await client.session("user_1").tools({ toolkit: "weather" });
```

## Python

```python
from agenttools import define_tool

def _current_weather(args, ctx):
    return ctx.http_client(
        "https://api.example.com/weather?q=%s" % args["city"]
    )

weather_current = define_tool(
    slug="weather_current",
    name="Current weather",
    description="Get the current weather for a city.",
    toolkit="weather",
    parameters={
        "type": "object",
        "properties": {"city": {"type": "string"}},
        "required": ["city"],
    },
    execute=_current_weather,
)

class WeatherToolkit:
    name = "weather"
    description = "Current weather from Example Weather API."
    version = "1.0.0"
    tools = [weather_current]
```

```python
from agenttools import register_toolkit
register_toolkit(WeatherToolkit())
```

## Using connected accounts

When a user connected an account for your toolkit, the executor receives
its credentials as `ctx.credentials` (TS) / `ctx.credentials` (Python):

```typescript
async execute(args, ctx) {
  const token = ctx.credentials?.accessToken;
  if (!token) {
    throw new AuthenticationError(
      'No Gmail account connected for this user. Call session.connectAccount("gmail", { accessToken }) first.',
    );
  }
  // …call the provider API with the token…
}
```

## Rules for a good toolkit

1. **Validate through the schema.** Declare `required` and `type` for
   every argument — the SDK validates before your code runs, and the
   model sees the same schema.
2. **Throw typed errors.** `ToolExecutionError` for API failures (include
   the HTTP status), `AuthenticationError` when credentials are missing.
   Never leak raw stack traces or tokens in messages.
3. **Keep executors small and honest.** A toolkit calls a real API (or a
   local function). Don't fake results, and don't invent a cloud backend
   the SDK doesn't have.
4. **No secrets in code.** Keys and tokens come from the session's
   connected account or the environment — never hard-code them.
5. **Add a test.** Use an injected stub fetch / HTTP client (see
   `ts/test/helpers.ts` and `python/tests/helpers.py`) — tests must not
   hit the network.
