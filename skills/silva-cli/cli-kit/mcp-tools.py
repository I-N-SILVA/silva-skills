"""Agent-native parity: expose the silva-cli actions as MCP tools so agents/phones use the same path.
Drop these into a FastMCP server that can reach your app's messenger route (here on :4321)."""
import json
import urllib.request

BASE = "http://localhost:4321"


def _post(path, data, timeout=220):
    req = urllib.request.Request(BASE + path, data=json.dumps(data).encode(),
                                 headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())


# @mcp.tool
def messenger_send(prompt: str, provider: str = "claude") -> str:
    """Send a message to an AI provider on your own subscription (no API billing). provider = claude | codex (GPT)."""
    r = _post("/api/messenger", {"provider": provider, "prompt": prompt})
    return r.get("reply") or r.get("error", "(no reply)")


# @mcp.tool
def generate_image(prompt: str) -> str:
    """Generate an image on your ChatGPT subscription (codex image_gen, no API key). Returns the served image path."""
    r = _post("/api/messenger", {"mode": "image", "prompt": prompt})
    return r.get("image") or r.get("error", "(no image)")


# @mcp.tool
def run_skill(skill: str, input: str = "") -> str:
    """Run a Claude Code / silva skill headless and return its output."""
    r = _post("/api/messenger", {"mode": "skill", "prompt": (skill + " " + input).strip()})
    return r.get("reply") or r.get("error", "(no output)")
