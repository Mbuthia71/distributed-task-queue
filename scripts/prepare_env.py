#!/usr/bin/env python3
import json
import os
import secrets
import sys


def dotenv_value(v: str) -> str:
    """Return a dotenv-safe value. Bare values are fine unless they contain
    whitespace, quotes, comments, or equals ambiguity, in which case wrap in
    double quotes and escape backslashes and quotes."""
    if not v:
        return '""'
    # If the value is a simple unquoted-looking token, keep it bare.
    if v.isalnum() or all(c.isalnum() or c in "._-:/" for c in v):
        return v
    escaped = v.replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


def toml_value(v: str) -> str:
    """Return a TOML basic-string safe value. JSON-style double-quoted strings
    are valid TOML basic strings."""
    return json.dumps(v)


def main():
    raw = os.environ.get("ENV_VARS", "{}").strip() or "{}"
    try:
        env = json.loads(raw)
    except json.JSONDecodeError as e:
        print(f"ERROR: env_vars is not valid JSON: {e}", file=sys.stderr)
        sys.exit(1)

    if not isinstance(env, dict):
        print("ERROR: env_vars must be a JSON object", file=sys.stderr)
        sys.exit(1)

    # Auto-issue placeholders for common build-time required variables so
    # builds do not crash. Third-party credentials must still be provided by
    # the user for real app behaviour.
    defaults = {
        "NEXTAUTH_SECRET": secrets.token_urlsafe(32),
        "NEXTAUTH_URL": "http://localhost:3000",
        "NEXT_PUBLIC_APP_URL": "http://localhost:3000",
        "GITHUB_CLIENT_ID": "placeholder-client-id",
        "GITHUB_CLIENT_SECRET": "placeholder-client-secret",
        "GITHUB_ACCESS_TOKEN": "placeholder-access-token",
        "SMTP_FROM": "hello@example.com",
        "POSTMARK_API_TOKEN": "placeholder-api-token",
        "POSTMARK_SIGN_IN_TEMPLATE": "placeholder-sign-in",
        "POSTMARK_ACTIVATION_TEMPLATE": "placeholder-activation",
        "STRIPE_API_KEY": "placeholder-stripe-key",
        "STRIPE_WEBHOOK_SECRET": "placeholder-webhook-secret",
        "STRIPE_PRO_MONTHLY_PLAN_ID": "placeholder-plan-id",
    }
    for k, v in defaults.items():
        if not env.get(k):
            env[k] = v

    # .env for dotenv / Next.js
    with open(".env", "w") as f:
        for k, v in env.items():
            f.write(f"{k}={dotenv_value(v)}\n")

    # nixpacks.toml for build-time env in Nixpacks
    with open("nixpacks.toml", "w") as f:
        f.write("[variables]\n")
        for k, v in env.items():
            f.write(f"{k} = {toml_value(v)}\n")

    print(f"Wrote .env and nixpacks.toml with {len(env)} variables")


if __name__ == "__main__":
    main()
