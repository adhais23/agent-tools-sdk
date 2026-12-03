# agenttools — Python

Give your AI agents real tools without wiring every integration by hand.

Full documentation lives in the repository root: [README.md](../README.md)
and [docs/](../docs/) — installation, quick start, providers, custom
provider/toolkit guides, and the error reference.

```bash
pip install -e .
PYTHONPATH=src python -m unittest discover -s tests -v
PYTHONPATH=src python examples/hackernews_agent.py  # live HN example, no LLM key
```

```python
from agenttools import Client
from agenttools.providers import convert_tools

client = Client(api_key=os.environ.get("AGENT_TOOLS_API_KEY"))
session = client.session("user_123")
tools = session.tools(toolkit="hackernews")
declarations = convert_tools(tools, "anthropic")
result = session.execute("hackernews_search", {"query": "AI agents"})
```
