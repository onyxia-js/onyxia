"""Run against the installed starter on a booted test device. Reads accessibility data only."""
import argparse
import json
import re
import subprocess
import time
import xml.etree.ElementTree as ET

parser = argparse.ArgumentParser()
device = parser.add_mutually_exclusive_group(required=True)
device.add_argument("--android", metavar="ADB_SERIAL")
device.add_argument("--ios", metavar="SIMULATOR_UDID")
parser.add_argument("--companion", help="idb socket for the selected iOS simulator")
args = parser.parse_args()
app = "dev.onyxia.octaneshared"


def run(*command):
    return subprocess.check_output(command, text=True, timeout=20)


if args.android:
    adb = ["adb", "-s", args.android]
    run(*adb, "shell", "am", "start", "-W", "-S", "-n", app + "/dev.peach.core.PeachActivity")

    def read():
        data = run(*adb, "exec-out", "uiautomator", "dump", "/dev/tty")
        if "</hierarchy>" not in data:
            return {}
        root = ET.fromstring(data.split("</hierarchy>")[0] + "</hierarchy>")
        nodes = {}
        for node in root.iter("node"):
            if node.get("package") != app:
                continue
            name = node.get("content-desc") or node.get("text")
            left, top, right, bottom = map(int, re.findall(r"-?\d+", node.get("bounds")))
            nodes.setdefault(name, ((left + right) // 2, (top + bottom) // 2))
        return nodes

    def key(code):
        time.sleep(0.5)
        run(*adb, "shell", "input", "keyevent", "KEYCODE_" + code)

    def tap(x, y):
        run(*adb, "shell", "input", "tap", str(x), str(y))

else:
    if not args.companion:
        parser.error("--ios requires --companion")
    idb = ["idb", "--companion", args.companion, "ui"]
    run("xcrun", "simctl", "launch", "--terminate-running-process", args.ios, app)

    def read():
        nodes = {}
        for node in json.loads(run(*idb, "describe-all")):
            frame = node["frame"]
            nodes[node.get("AXLabel")] = (int(frame["x"] + frame["width"] / 2),
                                          int(frame["y"] + frame["height"] / 2))
        return nodes

    def tap(x, y):
        run(*idb, "tap", str(x), str(y))


def wait(label):
    for _ in range(5):
        time.sleep(0.4)
        nodes = read()
        if label in nodes:
            return nodes
    raise AssertionError("Expected " + label)


def press(label):
    tap(*wait(label)[label])


home = wait("0 of 2 enabled")
tap(*home["Alerts"])
press("Daily digest")
wait("2 of 2 enabled")
if args.ios:
    # UIKit exposes button text relative to its parent. Use the starter's
    # fixed 48pt action rows below the More examples heading.
    x, y = home["More examples"]
    tap(x, y + 170)
else:
    press("04 / Choices")
choices = wait("Day / Email / 0 topics")
tap(*choices["Period, Year"])
wait("Day / Email / 0 topics")
if args.android:
    tap(*choices["Period, Day"])
    key("DPAD_RIGHT")
else:
    tap(*choices["Period, Week"])
wait("Week / Email / 0 topics")
tap(*choices["Delivery, SMS"])
wait("Week / SMS / 0 topics")
if args.android:
    key("TAB")
    key("SPACE")
else:
    tap(*choices["Topics, News"])
wait("Week / SMS / 1 topic")
tap(*choices["Topics, Events"])
wait("Week / SMS / 2 topics")
tap(*choices["Reset topics"])
wait("Week / SMS / 0 topics")
tap(*choices["Back"])
wait("Component showcase")
print("Verified native switch, checkbox, radio, segments, multiselect, reset and navigation")
