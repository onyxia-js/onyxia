"""Validate the release inputs shared by the Flatpak distribution commands."""

import re
import sys
from urllib.parse import urlsplit

app_id, branch, url, fingerprint, mode = sys.argv[1:]

if mode not in ("", "--test-loopback"):
    raise SystemExit("Unknown option")
if len(app_id) > 255 or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_-]*){2,}", app_id):
    raise SystemExit("Invalid Flatpak app ID")
if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", branch):
    raise SystemExit("Invalid Flatpak branch")
if not re.fullmatch(r"[A-Fa-f0-9]{40}|[A-Fa-f0-9]{64}", fingerprint):
    raise SystemExit("Signing key must be a full fingerprint")

loopback = mode == "--test-loopback"
if loopback != (app_id == "dev.onyxia.Devtools.Experiment"):
    raise SystemExit("Loopback mode requires the experimental app and vice versa")

try:
    parsed = urlsplit(url)
    valid = (
        parsed.hostname
        and not parsed.username
        and not parsed.password
        and not parsed.query
        and not parsed.fragment
        and parsed.port != 0
        and not any(c.isspace() for c in url)
    )
    if loopback:
        valid = valid and parsed.scheme == "http" and parsed.hostname == "127.0.0.1"
    else:
        valid = valid and parsed.scheme == "https"
except ValueError:
    valid = False

if not valid:
    raise SystemExit("Invalid update URL")
